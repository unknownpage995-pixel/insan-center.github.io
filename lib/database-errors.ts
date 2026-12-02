type DatabaseError = { code?: string };
type PublicError = { status: number; error: string; code: string };

// PostgreSQL SQLSTATE values MUST be five characters (IDRAK1 is invalid).
// See 003_critical_fixes.sql. Never branch on database error text.
const errors: Record<string, Omit<PublicError, "code">> = {
  "23P01": {
    status: 409,
    error: "الوقت محجوز بالفعل للطفل أو فرد الأسرة أو الأخصائي.",
  },
  "23505": { status: 409, error: "يوجد سجل بهذه البيانات بالفعل." },
  "23503": {
    status: 400,
    error: "أحد السجلات المرتبطة غير موجود. حدّث الصفحة وراجع الاختيارات.",
  },
  "23514": { status: 400, error: "إحدى القيم لا تتوافق مع قواعد الحفظ." },
  "42501": { status: 403, error: "ليس لديك صلاحية لهذه العملية." },
  PGRST116: { status: 404, error: "السجل غير موجود أو غير متاح لهذا الحساب." },
  I0001: { status: 400, error: "الموعد خارج أوقات عمل الأخصائي." },
  I0002: { status: 400, error: "الدفعة لا تخص موعدًا صالحًا لهذا الملف." },
  I0003: { status: 400, error: "المبلغ يتجاوز الرصيد المتبقي." },
  I0004: {
    status: 409,
    error:
      "الموعد المدفوع لا يمكن إلغاؤه أو نقله إلى ملف آخر أو تخفيض رسومه دون المدفوع.",
  },
  I0005: { status: 400, error: "الملف أو الأخصائي أو الخدمة غير نشط." },
  I0006: { status: 403, error: "هذا الحساب غير مخوّل بتعديل هذه الحقول." },
  I0007: { status: 403, error: "تغيير حالة الموعد غير مسموح لهذا الحساب." },
  I0008: { status: 403, error: "محتوى التنبيه غير قابل للتعديل." },
  I0009: { status: 409, error: "لا يمكن تغيير العملة بعد تسجيل المواعيد." },
  I0021: {
    status: 403,
    error:
      "تعديل الرسوم للمديرة فقط. اختاري خدمة بسعر معتمد أو تواصلي مع المديرة.",
  },
  I0020: {
    status: 409,
    error:
      "النظام مغلق: مديرة واحدة وموظفة استقبال واحدة فقط، ولا يمكن تغيير دور الحساب.",
  },
  I0011: { status: 409, error: "لا يمكن تعطيل أو حذف آخر مدير نشط." },
  I0012: { status: 400, error: "تاريخ الدفعة يحدده الخادم فقط." },
  I0013: { status: 409, error: "مفتاح الدفعة مستخدم لبيانات مختلفة." },
  I0010: {
    status: 409,
    error: "لا يمكن تخفيض الرسوم إلى أقل من المبلغ المدفوع.",
  },
};

export function databaseWriteError(error: DatabaseError): PublicError {
  const code = error.code || "DATABASE_ERROR";
  return {
    ...(errors[code] || {
      status: 500,
      error:
        "تعذّر الحفظ. راجع الاتصال وإعداد قاعدة البيانات أو تواصل مع مسؤول النظام.",
    }),
    code,
  };
}

export function catalogDeleteError(error: DatabaseError): PublicError | null {
  if (error.code !== "23503") return null;
  return {
    status: 409,
    error: "لا يمكن الحذف لوجود سجلات مرتبطة. استخدم الأرشفة.",
    code: error.code,
  };
}
