"use client";
import {
  CalendarDays,
  ChartNoAxesCombined,
  FileText,
  Heart,
  LayoutDashboard,
  Mail,
  Settings,
  Stethoscope,
  Users,
  Wallet,
} from "lucide-react";
export type Row = Record<string, any>;
export type Props = {
  initial: Record<string, Row[]>;
  profile: Row | null;
  setup?: boolean;
  loadError?: boolean;
  initialPage?: string;
  month?: string;
  paymentPage?: number;
  paymentCount?: number;
};
export const nav = [
  ["dashboard", "نظرة عامة", LayoutDashboard],
  ["appointments", "المواعيد", CalendarDays],
  ["patients", "الأطفال والأهالي", Users],
  ["specialists", "الأخصائيون", Stethoscope],
  ["services", "الخدمات والبرامج", Heart],
  ["payments", "الإدارة المالية", Wallet],
  ["expenses", "المصروفات", Wallet],
  ["reports", "التقارير والإحصائيات", ChartNoAxesCombined],
  ["emails", "البريد الجماعي", Mail],
  ["settings", "إعدادات المركز", Settings],
  ["help", "كيف أستخدم النظام؟", FileText],
] as const;
export const statusLabels: Row = {
  scheduled: "مجدول",
  confirmed: "مؤكد",
  completed: "مكتمل",
  cancelled: "ملغي",
  rescheduled: "أُعيدت جدولته",
  present: "حاضر",
  absent: "غائب",
  pending: "بانتظار الحضور",
  excused: "بعذر",
  admin: "مديرة المركز",
  reception: "موظفة الاستقبال",
  cash: "نقدي",
  bank: "تحويل بنكي",
  card: "بطاقة",
  other: "أخرى",
};
export const fields: Record<string, [string, string, string?][]> = {
  expenses: [
    ["description", "وصف المصروف"],
    ["category", "الفئة"],
    ["amount", "المبلغ", "number"],
    ["incurred_on", "تاريخ المصروف", "date"],
  ],
  message_templates: [
    ["subject", "عنوان الإيميل"],
    ["body", "نص التذكير", "textarea"],
  ],
  patients: [
    ["full_name", "اسم الطفل / صاحب الملف"],
    ["beneficiary_type", "نوع الملف", "beneficiary_type"],
    ["date_of_birth", "تاريخ الميلاد", "date"],
    ["guardian_name", "ولي الأمر / جهة التواصل"],
    ["phone", "رقم الهاتف", "tel"],
    ["alternative_phone", "هاتف بديل", "optional"],
    ["gender", "الجنس", "gender"],
    ["address", "المنطقة / العنوان", "optional"],
    ["requested_service_id", "الخدمة المطلوبة", "services"],
    ["responsible_specialist_id", "الأخصائي المسؤول", "specialists"],
    ["guardian_email", "إيميل ولي الأمر", "email"],
    [
      "communication_consent",
      "موافقة ولي الأمر على تذكير المواعيد خارجيًا",
      "checkbox",
    ],
    ["administrative_notes", "ملاحظات إدارية", "textarea"],
  ],
  specialists: [
    ["full_name", "الاسم الكامل"],
    ["specialty", "التخصص"],
    ["phone", "الهاتف", "optional"],
    ["email", "البريد الإلكتروني", "email"],
    ["preferred_duration", "مدة الجلسة المفضلة (دقيقة)", "number"],
  ],
  services: [
    ["name", "اسم الخدمة"],
    ["description", "وصف الخدمة", "textarea"],
    ["duration", "مدة الجلسة بالدقائق", "number"],
    ["price", "رسوم الجلسة", "number"],
  ],
  appointments: [
    ["patient_id", "صاحب الملف", "patients"],
    ["specialist_id", "الأخصائي", "specialists"],
    ["service_id", "الخدمة", "services"],
    ["starts_at", "تاريخ ووقت الموعد", "datetime-local"],
    ["duration", "مدة الجلسة (دقيقة)", "number"],
    ["fee", "رسوم الجلسة", "number"],
    ["notes", "ملاحظات إدارية", "textarea"],
  ],
  payments: [
    ["appointment_id", "الموعد المستحق", "appointment"],
    ["amount", "المبلغ المدفوع", "number"],
    ["method", "طريقة الدفع", "method"],
  ],
  working_hours: [
    ["specialist_id", "الأخصائي", "specialists"],
    ["day_of_week", "اليوم", "day"],
    ["start_time", "بداية الدوام", "time"],
    ["end_time", "نهاية الدوام", "time"],
  ],
  profiles: [["full_name", "الاسم الكامل"]],
  center_settings: [
    ["name", "اسم المركز"],
    ["tagline", "عبارة المركز", "optional"],
    ["phone", "هاتف المركز", "optional"],
    ["address", "عنوان المركز", "optional"],
    ["currency", "العملة", "currency"],
  ],
};
export const days = [
  "الأحد",
  "الإثنين",
  "الثلاثاء",
  "الأربعاء",
  "الخميس",
  "الجمعة",
  "السبت",
];
export const localDate = (d: Date | string) =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Gaza",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(d));
export const time = (d: string) =>
  new Date(d).toLocaleTimeString("ar-PS", {
    timeZone: "Asia/Gaza",
    hour: "2-digit",
    minute: "2-digit",
  });
export const dateLabel = (d: Date | string) =>
  new Date(d).toLocaleDateString("ar-PS", {
    timeZone: "Asia/Gaza",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
