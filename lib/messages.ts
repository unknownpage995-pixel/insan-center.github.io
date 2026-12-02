export const DEFAULT_REMINDER =
  "مرحبًا {{name}}، نذكّركم بموعدكم لدى {{center}} بتاريخ {{date}} الساعة {{time}}. للاستفسار: {{phone}}. من الإدراك تبدأ الرحلة";
export function renderTemplate(body: string, values: Record<string, string>) {
  return body.replace(/\{\{(.*?)\}\}/g, (_, key: string) => values[key] ?? "");
}
export function whatsappNumber(input: string) {
  let n = input.replace(/[\s()\-]/g, "");
  if (n.startsWith("00")) n = "+" + n.slice(2);
  if (/^05\d{8}$/.test(n)) n = "970" + n.slice(1);
  n = n.replace(/^\+/, "");
  if (!/^[1-9]\d{7,14}$/.test(n))
    throw new Error("راجع رقم الهاتف بصيغة دولية.");
  return n;
}
export function whatsappLink(phone: string, text: string) {
  return (
    "https://wa.me/" +
    whatsappNumber(phone) +
    "?text=" +
    encodeURIComponent(text)
  );
}
export function reminderValues(
  patient: {
    guardian_name?: string | null;
    full_name?: string | null;
  },
  appointment: { starts_at: string },
  center: { name?: string | null; phone?: string | null },
) {
  return {
    name: patient.guardian_name || "أهلًا بكم",
    date: new Date(appointment.starts_at).toLocaleDateString("ar-PS", {
      timeZone: "Asia/Gaza",
    }),
    time: new Date(appointment.starts_at).toLocaleTimeString("ar-PS", {
      timeZone: "Asia/Gaza",
      hour: "2-digit",
      minute: "2-digit",
    }),
    center: center.name || "مركز إدراك",
    phone: center.phone || "",
  };
}
