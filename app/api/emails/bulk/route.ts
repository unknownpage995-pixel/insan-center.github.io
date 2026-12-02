import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { limitedBody } from "@/lib/file-validation";
import { sendBulkEmails } from "@/lib/email";
import { requireMutationProtection } from "@/lib/request-protection";
import { staffSession } from "@/lib/staff-session";

const requestSchema = z
  .object({
    patient_ids: z.array(z.uuid()).min(1).max(100),
    message: z.string().trim().min(2).max(2000),
    idempotency_key: z.uuid(),
  })
  .strict()
  .refine(
    (request) => new Set(request.patient_ids).size === request.patient_ids.length,
    "يجب ألا تتكرر الملفات المختارة.",
  );

const emailSchema = z.email();

export async function POST(req: NextRequest) {
  const blocked = requireMutationProtection(req);
  if (blocked) return blocked;

  try {
    const session = await staffSession();
    if (!session) {
      return NextResponse.json(
        { error: "يلزم حساب داخلي نشط." },
        { status: 401 },
      );
    }
    if (session.profile.role !== "admin") {
      return NextResponse.json(
        { error: "إرسال البريد الجماعي متاح للمديرة فقط." },
        { status: 403 },
      );
    }
    if (!req.headers.get("content-type")?.toLowerCase().startsWith("application/json")) {
      return NextResponse.json(
        { error: "صيغة الطلب غير مدعومة." },
        { status: 415 },
      );
    }
    if (!process.env.RESEND_API_KEY || !process.env.RESEND_FROM) {
      return NextResponse.json(
        { error: "الإيميل غير مفعّل. اضبطي RESEND_API_KEY وRESEND_FROM أولاً." },
        { status: 503 },
      );
    }

    let raw: string;
    try {
      raw = new TextDecoder().decode(await limitedBody(req, 12000));
    } catch {
      return NextResponse.json(
        { error: "الطلب كبير أو غير صالح." },
        { status: 413 },
      );
    }
    let body: unknown;
    try {
      body = JSON.parse(raw);
    } catch {
      return NextResponse.json({ error: "طلب غير صالح." }, { status: 400 });
    }
    const input = requestSchema.safeParse(body);
    if (!input.success) {
      return NextResponse.json(
        { error: "راجعي الملفات المحددة ونص الرسالة." },
        { status: 400 },
      );
    }

    const { data: patients, error } = await session.client
      .from("patients")
      .select("id,full_name,guardian_email,communication_consent,active")
      .in("id", input.data.patient_ids);
    if (error) {
      return NextResponse.json(
        { error: "تعذّر تحميل قائمة المستلمين." },
        { status: 503 },
      );
    }
    const eligiblePatients = patients?.filter(
      (
        patient,
      ): patient is typeof patient & { guardian_email: string } =>
        patient.active &&
        patient.communication_consent &&
        typeof patient.guardian_email === "string" &&
        emailSchema.safeParse(patient.guardian_email).success,
    );
    if (
      !patients ||
      patients.length !== input.data.patient_ids.length ||
      !eligiblePatients ||
      eligiblePatients.length !== patients.length
    ) {
      return NextResponse.json(
        {
          error:
            "تضمّن الاختيار ملفاً مؤرشفاً أو إيميلاً غير صالح أو بلا موافقة تواصل.",
        },
        { status: 400 },
      );
    }

    let response: Response;
    try {
      response = await sendBulkEmails(
        eligiblePatients.map((patient) => ({
          to: patient.guardian_email,
          subject: "رسالة من مركز إدراك",
          text: input.data.message,
        })),
        `idrak-bulk-${input.data.idempotency_key}`,
      );
    } catch {
      return NextResponse.json(
        {
          error:
            "تعذّر تأكيد حالة الإرسال. احتفظي بالاختيار نفسه قبل إعادة المحاولة.",
        },
        { status: 503 },
      );
    }

    if (!response.ok)
      return NextResponse.json(
        {
          error:
            "تعذّر تأكيد حالة الإرسال. احتفظي بالاختيار نفسه قبل إعادة المحاولة.",
        },
        { status: 503 },
      );

    return NextResponse.json({
      sent_ids: eligiblePatients.map((patient) => patient.id),
      failed_ids: [],
    });
  } catch {
    return NextResponse.json(
      { error: "تعذّر تنفيذ الإرسال. تحقق من الاتصال وحاول مجدداً." },
      { status: 500 },
    );
  }
}
