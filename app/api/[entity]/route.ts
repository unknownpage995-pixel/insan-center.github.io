import { NextRequest, NextResponse } from "next/server";
import { db, configured } from "@/lib/supabase";
import {
  recordIdSchema,
  schemas,
  canWrite,
  type Entity,
} from "@/lib/domain";
import { requireMutationProtection } from "@/lib/request-protection";
import { validateWrite } from "@/lib/validate-write";
import {
  catalogDeleteError,
  databaseWriteError,
} from "@/lib/database-errors";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ entity: string }> },
) {
  const blocked = requireMutationProtection(req);
  if (blocked) return blocked;
  if (!configured())
    return NextResponse.json(
      { error: "يجب ربط قاعدة البيانات أولاً." },
      { status: 503 },
    );
  const { entity } = await params;
  if (!Object.hasOwn(schemas, entity))
    return NextResponse.json({ error: "غير موجود." }, { status: 404 });
  try {
    const client = await db();
    const {
      data: { user },
    } = await client.auth.getUser();
    if (!user)
      return NextResponse.json(
        { error: "يرجى تسجيل الدخول." },
        { status: 401 },
      );
    const { data: profile } = await client
      .from("profiles")
      .select("role,active")
      .eq("id", user.id)
      .single();
    if (!profile?.active || !canWrite(profile.role, entity)) {
      return NextResponse.json(
        { error: "ليس لديك صلاحية لهذه العملية." },
        { status: 403 },
      );
    }
    if (
      !req.headers
        .get("content-type")
        ?.toLowerCase()
        .startsWith("application/json")
    ) {
      return NextResponse.json(
        { error: "صيغة الطلب غير مدعومة." },
        { status: 415 },
      );
    }
    if (Number(req.headers.get("content-length") || 0) > 220000) {
      return NextResponse.json({ error: "حجم الطلب كبير." }, { status: 413 });
    }
    let body: unknown;
    try {
      const text = await req.text();
      if (Buffer.byteLength(text) > 220000)
        return NextResponse.json({ error: "حجم الطلب كبير." }, { status: 413 });
      body = JSON.parse(text);
    } catch {
      return NextResponse.json(
        { error: "طلب JSON غير صالح." },
        { status: 400 },
      );
    }
    const parsed = validateWrite(entity as Entity, profile.role, user.id, body);
    if (!parsed.ok)
      return NextResponse.json(
        { error: parsed.error },
        { status: parsed.status },
      );
    if (entity === "payments") {
      const p = parsed.data;
      const { data: id, error } = await client.rpc("record_payment", {
        p_patient: p.patient_id,
        p_appointment: p.appointment_id,
        p_amount: p.amount,
        p_method: p.method,
        p_key: p.idempotency_key,
      });
      if (error) {
        const failure = databaseWriteError(error);
        return NextResponse.json(
          { error: failure.error, code: failure.code },
          { status: failure.status },
        );
      }
      const { data: payment, error: receiptError } = await client
        .from("payments")
        .select("id,receipt_no,amount,method,created_at,patient_id")
        .eq("id", id)
        .single();
      if (receiptError)
        return NextResponse.json(
          {
            error:
              "سُجلت الدفعة. تعذّر تحميل الإيصال؛ لا تُكرر الدفع، افتح سجل الدفعات.",
          },
          { status: 503 },
        );
      return NextResponse.json({ data: payment });
    }
    const query = parsed.id
      ? client.from(entity).update(parsed.data).eq("id", parsed.id)
      : client.from(entity).insert(parsed.data);
    const { data, error } = await query.select("id").single();
    if (error) {
      const failure = databaseWriteError(error);
      return NextResponse.json(
        { error: failure.error, code: failure.code },
        { status: failure.status },
      );
    }
    return NextResponse.json({ data });
  } catch {
    // Do not return exception text, database internals, tokens or child records.
    return NextResponse.json(
      { error: "تعذّر تنفيذ العملية. تحقق من الاتصال وحاول مجددًا." },
      { status: 500 },
    );
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ entity: string }> },
) {
  const blocked = requireMutationProtection(req);
  if (blocked) return blocked;
  if (!configured())
    return NextResponse.json(
      { error: "يجب ربط قاعدة البيانات أولاً." },
      { status: 503 },
    );

  try {
    const { entity } = await params;
    if (entity !== "services" && entity !== "specialists")
      return NextResponse.json(
        { error: "الحذف النهائي غير متاح لهذا السجل." },
        { status: 404 },
      );
    const parsedId = recordIdSchema.safeParse(req.nextUrl.searchParams.get("id"));
    if (!parsedId.success)
      return NextResponse.json(
        { error: "معرّف السجل غير صالح." },
        { status: 400 },
      );

    const client = await db();
    const {
      data: { user },
    } = await client.auth.getUser();
    if (!user)
      return NextResponse.json(
        { error: "يرجى تسجيل الدخول." },
        { status: 401 },
      );
    const { data: profile } = await client
      .from("profiles")
      .select("role,active")
      .eq("id", user.id)
      .single();
    if (!profile?.active || profile.role !== "admin")
      return NextResponse.json(
        { error: "الحذف النهائي متاح للمديرة فقط." },
        { status: 403 },
      );

    const { data, error } = await client
      .from(entity)
      .delete()
      .eq("id", parsedId.data)
      .select("id")
      .single();
    if (error) {
      const deleteConflict = catalogDeleteError(error);
      if (deleteConflict)
        return NextResponse.json(
          {
            error: deleteConflict.error,
            code: deleteConflict.code,
          },
          { status: deleteConflict.status },
        );
      const failure = databaseWriteError(error);
      return NextResponse.json(
        { error: failure.error, code: failure.code },
        { status: failure.status },
      );
    }
    return NextResponse.json({ data });
  } catch {
    return NextResponse.json(
      { error: "تعذّر تنفيذ الحذف. تحقق من الاتصال وحاول مجدداً." },
      { status: 500 },
    );
  }
}
