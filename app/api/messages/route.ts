import {sendReminderEmail} from "@/lib/email";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { limitedBody } from "@/lib/file-validation";
import { requireMutationProtection } from "@/lib/request-protection";
import { staffSession } from "@/lib/staff-session";
import {
  renderTemplate,
  reminderValues,
} from "@/lib/messages";
const schema = z
  .object({ appointment_id: z.uuid(), idempotency_key: z.uuid() })
  .strict();
export async function POST(req: NextRequest) {
  try {
    return await sendReminder(req);
  } catch {
    return NextResponse.json(
      { error: "تعذّر تنفيذ التذكير. تحقق من الاتصال وحاول مجدداً." },
      { status: 500 },
    );
  }
}

async function sendReminder(req: NextRequest) {
  const blocked = requireMutationProtection(req);
  if (blocked) return blocked;
  const session = await staffSession();
  if (!session)
    return NextResponse.json(
      { error: "يلزم حساب داخلي نشط." },
      { status: 401 },
    );
  if (!process.env.RESEND_API_KEY || !process.env.RESEND_FROM)
    return NextResponse.json(
      { error: "الإيميل غير مفعّل. اضبطي RESEND_API_KEY وRESEND_FROM أولًا." },
      { status: 503 },
    );
  let raw: string;
  try {
    raw = new TextDecoder().decode(await limitedBody(req, 2000));
  } catch {
    return NextResponse.json(
      { error: "الطلب كبير أو غير صالح." },
      { status: 413 },
    );
  }
  let input;
  try {
    input = schema.safeParse(JSON.parse(raw));
  } catch {
    return NextResponse.json({ error: "طلب غير صالح." }, { status: 400 });
  }
  if (!input.success)
    return NextResponse.json({ error: "راجعي بيانات الطلب." }, { status: 400 });
  const { client, user } = session;
  const { data: a } = await client
    .from("appointments")
    .select("id,patient_id,starts_at,status")
    .eq("id", input.data.appointment_id)
    .single();
  if (!a || ["cancelled", "rescheduled"].includes(a.status))
    return NextResponse.json(
      { error: "الموعد غير متاح للتذكير." },
      { status: 400 },
    );
  const { data: p } = await client
    .from("patients")
    .select("guardian_name,guardian_email,communication_consent")
    .eq("id", a.patient_id)
    .single();
  if (
    !p?.communication_consent ||
    !z.email().safeParse(p.guardian_email).success
  )
    return NextResponse.json(
      { error: "يلزم بريد ولي أمر صالح وموافقة التواصل المسجلة في الملف." },
      { status: 400 },
    );
  const { data: t } = await client
    .from("message_templates")
    .select("subject,body")
    .eq("key", "appointment_reminder")
    .single();
  const { data: c } = await client
    .from("center_settings")
    .select("name,phone")
    .single();
  if (!t || !c)
    return NextResponse.json(
      { error: "راجعي إعدادات القالب والمركز." },
      { status: 503 },
    );
  const { data: delivery, error } = await client
    .from("message_deliveries")
    .insert({
      appointment_id: a.id,
      idempotency_key: input.data.idempotency_key,
      actor_id: user.id,
    })
    .select("id")
    .single();
  if (error) {
    if (error.code === "23505") {
      const { data: prior } = await client
        .from("message_deliveries")
        .select("status,appointment_id")
        .eq("actor_id", user.id)
        .eq("idempotency_key", input.data.idempotency_key)
        .single();
      if (prior && prior.appointment_id === a.id && prior.status === "sent")
        return NextResponse.json({ sent: true, reused: true });
      return NextResponse.json(
        { error: "محاولة مسجلة مسبقًا. راجعي حالة الإرسال قبل التكرار." },
        { status: 409 },
      );
    }
    return NextResponse.json(
      { error: "تعذّر تسجيل محاولة الإرسال." },
      { status: 503 },
    );
  }
  try {
    const response = await sendReminderEmail(
      p.guardian_email,
      renderTemplate(t.subject, reminderValues(p, a, c)),
      renderTemplate(t.body, reminderValues(p, a, c)),
      "idrak-" + delivery.id,
    );
    const { error: saveError } = await client
      .from("message_deliveries")
      .update({ status: response.ok ? "sent" : "failed" })
      .eq("id", delivery.id);
    if (saveError || !response.ok)
      return NextResponse.json(
        { error: "تعذّر تأكيد الإرسال. راجعي الخدمة قبل تكرار المحاولة." },
        { status: 503 },
      );
    return NextResponse.json({ sent: true });
  } catch {
    await client
      .from("message_deliveries")
      .update({ status: "unknown" })
      .eq("id", delivery.id);
    return NextResponse.json(
      { error: "حالة الإرسال غير مؤكدة؛ لا تعيدي الإرسال قبل مراجعة المزود." },
      { status: 503 },
    );
  }
}
