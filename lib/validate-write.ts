import { z } from "zod";
import { recordIdSchema, schemas, type Entity } from "./domain";

type Result =
  | { ok: true; id?: string; data: Record<string, unknown> }
  | { ok: false; status: number; error: string };

const envelope = z.object({ id: recordIdSchema.optional() }).passthrough();

/** Only validated data may drive business rules or reach the database. */
export function validateWrite(
  entity: Entity,
  role: string,
  userId: string,
  body: unknown,
): Result {
  const input = envelope.safeParse(body);
  if (!input.success)
    return {
      ok: false,
      status: 400,
      error: "صيغة الطلب أو معرّف السجل غير صالح.",
    };
  const { id, ...values } = input.data;
  if (
    ["notifications", "profiles", "message_templates"].includes(entity) &&
    !id
  )
    return {
      ok: false,
      status: 403,
      error: "إنشاء التنبيهات من هذه الواجهة غير مسموح.",
    };
  if (["payments", "expenses"].includes(entity) && id) {
    return { ok: false, status: 403, error: "هذا السجل غير قابل للتعديل." };
  }
  const schema = schemas[entity];
  const parsed = schema.safeParse(values);
  if (!parsed.success)
    return {
      ok: false,
      status: 400,
      error: "يرجى مراجعة الحقول المطلوبة والقيم المدخلة.",
    };
  if (entity === "profiles" && id === userId) {
    const profile = parsed.data as z.infer<typeof schemas.profiles>;
    if (profile.role !== "admin" || !profile.active) {
      return {
        ok: false,
        status: 400,
        error: "لا يمكنك تعطيل حسابك الإداري أو تغيير دوره.",
      };
    }
  }
  return { ok: true, id, data: parsed.data };
}
