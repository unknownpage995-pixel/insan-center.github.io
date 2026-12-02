import { z } from "zod";
export const recordIdSchema = z.uuid();
const id = recordIdSchema;
const name = z.string().trim().min(2).max(160);
const text = z.string().max(2000).nullable().optional();
export const schemas = {
  expenses: z
    .object({
      description: z.string().trim().min(2).max(300),
      category: z.string().trim().min(2).max(80),
      amount: z.coerce.number().positive().max(999999).multipleOf(0.01),
      incurred_on: z.iso.date(),
      idempotency_key: id,
    })
    .strict(),
  message_templates: z
    .object({
      subject: z.string().trim().min(1).max(160),
      body: z
        .string()
        .trim()
        .min(1)
        .max(2000)
        .refine(
          (v) =>
            [...v.matchAll(/\{\{(.*?)\}\}/g)].every((m) =>
              ["name", "date", "time", "center", "phone"].includes(m[1]),
            ),
          "رمز قالب غير مدعوم",
        ),
    })
    .strict(),
  notifications: z.object({ read: z.boolean() }),
  patients: z.object({
    full_name: name,
    beneficiary_type: z.enum(["child", "adult", "family"]).optional(),
    date_of_birth: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .nullable()
      .optional(),
    guardian_name: name,
    phone: z.string().min(6).max(30),
    alternative_phone: text,
    administrative_notes: text,
    gender: z.enum(["male", "female", "unspecified"]).optional(),
    address: z.string().max(300).nullable().optional(),
    requested_service_id: id.nullable().optional(),
    responsible_specialist_id: id.nullable().optional(),
    guardian_email: z
      .union([z.email().max(254), z.literal("")])
      .nullable()
      .optional(),
    communication_consent: z.boolean().optional(),
    active: z.boolean().optional(),
  }),
  specialists: z.object({
    full_name: name,
    specialty: name,
    phone: text,
    email: z
      .union([z.email(), z.literal("")])
      .nullable()
      .optional(),
    preferred_duration: z.coerce.number().int().min(5).max(240).optional(),
    active: z.boolean().optional(),
  }),
  services: z.object({
    name,
    description: text,
    duration: z.coerce.number().int().min(5).max(240),
    price: z.coerce.number().min(0).max(999999).nullable(),
    active: z.boolean().optional(),
  }),
  appointments: z.object({
    patient_id: id,
    specialist_id: id,
    service_id: id,
    starts_at: z.string().datetime({ offset: true }),
    duration: z.coerce.number().int().min(5).max(240),
    fee: z.coerce.number().min(0).max(999999),
    status: z
      .enum(["scheduled", "confirmed", "completed", "cancelled", "rescheduled"])
      .optional(),
    attendance: z.enum(["pending", "present", "absent", "excused"]).optional(),
    notes: text,
  }),
  payments: z
    .object({
      patient_id: id,
      appointment_id: id,
      amount: z.coerce.number().positive().max(999999).multipleOf(0.01),
      method: z.enum(["cash", "bank", "card", "other"]),
      idempotency_key: id,
    })
    .strict(),
  working_hours: z
    .object({
      specialist_id: id,
      day_of_week: z.coerce.number().int().min(0).max(6),
      start_time: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/),
      end_time: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/),
    })
    .refine((v) => v.end_time > v.start_time, "وقت النهاية يجب أن يلي البداية"),
  profiles: z.object({
    full_name: name,
    role: z.enum(["admin", "reception"]),
    active: z.boolean(),
  }),
  center_settings: z.object({
    name,
    tagline: z.string().trim().max(200).optional(),
    phone: z.string().trim().max(40).nullable().optional(),
    address: z.string().trim().max(300).nullable().optional(),
    timezone: z.literal("Asia/Gaza"),
    currency: z.enum(["ILS", "USD", "JOD"]),
    logo_url: z
      .string()
      .max(200000)
      .regex(/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/)
      .nullable()
      .optional(),
  }),
};
export type Entity = keyof typeof schemas;
export function canWrite(role: string, entity: string) {
  return (
    Object.hasOwn(schemas, entity) &&
    (role === "admin" ||
      (role === "reception" &&
        ![
          "profiles",
          "center_settings",
          "services",
          "specialists",
          "working_hours",
          "expenses",
          "message_templates",
        ].includes(entity)))
  );
}
export function cents(value: number | string) {
  return Math.round(Number(value) * 100);
}
export function balance(fee: number | string, paid: (number | string)[]) {
  return (cents(fee) - paid.reduce<number>((s, n) => s + cents(n), 0)) / 100;
}
export function overlaps(a: string, b: string, c: string, d: string) {
  return new Date(a) < new Date(d) && new Date(c) < new Date(b);
}
