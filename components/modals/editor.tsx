"use client";
import { useWorkspaceContext } from "@/components/workspace-context";
import {
  dateLabel,
  days,
  fields,
  statusLabels,
  time,
  type Row,
} from "@/components/workspace-shared";
import { formatLocalDateTimeHint } from "@/lib/format";
import { prepareLogo } from "@/lib/logo";
import { csrfFetch } from "@/lib/client-request";
import { Check, Clock, LoaderCircle, X } from "lucide-react";
import { useEffect, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import FocusDialog from "./focus-dialog";
export default function EditorPage() {
  const router = useRouter();
  const {
    profile,
    modal,
    setModal,
    form,
    setForm,
    initialForm,
    busy,
    setBusy,
    error,
    setError,
    data,
    role,
    admin,
    currency,
    money,
    find,
    patients,
    appointments,
    payments,
    setToast,
    activeAppts,
    due,
    save,
    appointmentName,
  } = useWorkspaceContext();
  const dirty =
    Boolean(modal) && JSON.stringify(form) !== JSON.stringify(initialForm);
  const startsAtValue =
    typeof form.starts_at === "string" ? form.starts_at : "";
  const appointmentStart = startsAtValue ? new Date(startsAtValue) : null;
  const validAppointmentStart =
    appointmentStart && !Number.isNaN(appointmentStart.getTime())
      ? appointmentStart
      : null;
  const appointmentEnd = validAppointmentStart
    ? new Date(
        validAppointmentStart.getTime() +
          Number(form.duration || 45) * 60_000,
      )
    : null;
  const multiDaySelection =
    modal?.entity === "working_hours" &&
    !modal.row &&
    ["weekdays", "all"].includes(String(form.day_of_week));
  const validAppointmentEnd =
    appointmentEnd && !Number.isNaN(appointmentEnd.getTime())
      ? appointmentEnd
      : null;

  function updateAppointmentStart(part: "date" | "time", nextValue: string) {
    setForm((current) => {
      const currentValue =
        typeof current.starts_at === "string" ? current.starts_at : "";
      const currentDate = /^(\d{4}-\d{2}-\d{2})/.exec(currentValue)?.[1] || "";
      const currentTime = /T(\d{2}:\d{2})/.exec(currentValue)?.[1] || "";
      const date = part === "date" ? nextValue : currentDate;
      const time = part === "time" ? nextValue : currentTime;
      return {
        ...current,
        starts_at: date || time ? `${date}T${time}` : "",
      };
    });
  }

  function closeEditor() {
    if (busy) return;
    if (
      dirty &&
      !window.confirm(
        "لديك تغييرات غير محفوظة. هل تريدين مغادرة النموذج وفقدانها؟",
      )
    ) {
      return;
    }
    setModal(null);
  }

  async function submitEditor(event: FormEvent<HTMLFormElement>) {
    if (!multiDaySelection) {
      await save(event);
      return;
    }

    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");

    const selectedDays =
      form.day_of_week === "all" ? days.map((_, day) => day) : [0, 1, 2, 3, 4];
    const existingDays = new Set(
      data("working_hours")
        .filter((hours) => hours.specialist_id === form.specialist_id)
        .map((hours) => Number(hours.day_of_week)),
    );
    const duplicateDays = selectedDays.filter((day) => existingDays.has(day));
    const daysToSave = selectedDays.filter((day) => !existingDays.has(day));

    try {
      if (!daysToSave.length) {
        setToast(
          `الفترات مسجلة مسبقاً للأيام: ${duplicateDays.map((day) => days[day]).join("، ")}.`,
          "warning",
        );
        return;
      }

      const payload: Row = {};
      for (const [key] of fields.working_hours) {
        if (form[key] !== undefined && form[key] !== "")
          payload[key] = form[key];
      }

      const savedDays: number[] = [];
      const failedDays: { day: number; message: string }[] = [];
      for (const day of daysToSave) {
        try {
          const response = await csrfFetch("/api/working_hours", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ ...payload, day_of_week: day }),
          });
          if (response.status === 401) {
            window.location.href = "/login";
            return;
          }
          if (!response.ok) {
            const result: unknown = await response.json();
            const message =
              typeof result === "object" &&
              result !== null &&
              "error" in result &&
              typeof result.error === "string"
                ? result.error
                : "تعذّر حفظ الفترة.";
            failedDays.push({ day, message });
            continue;
          }
          savedDays.push(day);
        } catch (requestError) {
          failedDays.push({
            day,
            message:
              requestError instanceof Error
                ? requestError.message
                : "تعذّر حفظ الفترة.",
          });
        }
      }

      if (savedDays.length) router.refresh();
      const duplicateSummary = duplicateDays.length
        ? ` وتُركت الأيام المسجلة مسبقاً: ${duplicateDays.map((day) => days[day]).join("، ")}.`
        : "";
      if (failedDays.length) {
        const failureDetails = failedDays
          .map(({ day, message }) => `${days[day]}: ${message}`)
          .join("؛ ");
        const savedSummary = savedDays.length
          ? `حُفظت فترات ${savedDays.map((day) => days[day]).join("، ")}. `
          : "";
        const message = `${savedSummary}تعذّر الحفظ في ${failureDetails}.${duplicateSummary}`;
        setError(message);
        setToast(message, "error");
        return;
      }

      setToast(
        `تمت إضافة فترات العمل للأيام: ${savedDays.map((day) => days[day]).join("، ")}.${duplicateSummary}`,
        "success",
      );
      setModal(null);
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    if (!dirty) return;
    function warnBeforeLeave(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = "";
    }
    window.addEventListener("beforeunload", warnBeforeLeave);
    return () => window.removeEventListener("beforeunload", warnBeforeLeave);
  }, [dirty]);
  return (
    <>
      {modal && (
        <FocusDialog busy={busy} onClose={closeEditor}>
          <div className="modal-heading">
            <div>
              <span className="eyebrow">إدارة المركز</span>
              <h2 id="modal-title">
                {modal.row ? "تعديل" : "إضافة"}{" "}
                {
                  (
                    {
                      expenses: "مصروف",
                      message_templates: "قالب رسالة",
                      patients: "ملف طفل أو أسرة",
                      appointments: "موعد",
                      specialists: "أخصائي",
                      services: "خدمة",
                      payments: "دفعة",
                      working_hours: "فترة عمل",
                      profiles: "حساب موظف",
                      center_settings: "إعدادات المركز",
                    } as Row
                  )[modal.entity]
                }
              </h2>
            </div>
            <button
              aria-label="إغلاق"
              className="icon-button"
              disabled={busy}
              onClick={closeEditor}
            >
              <X />
            </button>
          </div>
          <form onSubmit={submitEditor} aria-busy={busy}>
            {modal.entity === "patients" && (
              <p className="form-note">
                اختر ملف طفل، أو ولي أمر، أو أسرة. سجّل اسم الطفل في ملفه وبيانات
                ولي أمره للتواصل. لا تسجّل معلومات سريرية حساسة هنا.
              </p>
            )}
            {modal.entity==='appointments'&&!admin&&form.service_id&&find('services',form.service_id)?.price===null&&<p className="form-note">هذه الخدمة بلا سعر معتمد. تواصلي مع المديرة لتحديد السعر قبل الحجز.</p>}
            <div className="form-grid">
              {(fields[modal.entity] || []).map(([key, label, type]) => {
                const required =
                  type !== "optional" &&
                  type !== "email" &&
                  type !== "date" &&
                  type !== "checkbox" &&
                  type !== "profile" &&
                  ![
                    "requested_service_id",
                    "responsible_specialist_id",
                  ].includes(key);
                const value = form[key];
                const fieldError =
                  required && (value === undefined || value === "")
                    ? "هذا الحقل مطلوب."
                    : type === "number" &&
                        value !== undefined &&
                        value !== "" &&
                        (!Number.isFinite(Number(value)) || Number(value) < 0)
                      ? "أدخلي رقمًا يساوي صفرًا أو أكبر."
                      : type === "email" &&
                          value &&
                          !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value))
                        ? "أدخلي بريدًا إلكترونيًا صحيحًا."
                        : "";
                const errorId = `field-error-${key}`;
                if (modal.entity === "appointments" && key === "starts_at") {
                  const startValue = typeof value === "string" ? value : "";
                  const dateValue =
                    /^(\d{4}-\d{2}-\d{2})/.exec(startValue)?.[1] || "";
                  const timeValue =
                    /T(\d{2}:\d{2})/.exec(startValue)?.[1] || "";
                  return (
                    <div
                      key={key}
                      className="span-two appointment-datetime-fields"
                    >
                      <div className="appointment-datetime-grid">
                        <label htmlFor="appointment-start-date">التاريخ</label>
                        <input
                          id="appointment-start-date"
                          type="date"
                          lang="en"
                          dir="ltr"
                          required
                          value={dateValue}
                          aria-invalid={Boolean(fieldError)}
                          aria-describedby={fieldError ? errorId : undefined}
                          onChange={(event) =>
                            updateAppointmentStart("date", event.target.value)
                          }
                        />
                        <label htmlFor="appointment-start-time">الساعة</label>
                        <input
                          id="appointment-start-time"
                          type="time"
                          lang="en"
                          dir="ltr"
                          step={300}
                          required
                          value={timeValue}
                          aria-invalid={Boolean(fieldError)}
                          aria-describedby={fieldError ? errorId : undefined}
                          onChange={(event) =>
                            updateAppointmentStart("time", event.target.value)
                          }
                        />
                      </div>
                      {fieldError && (
                        <small id={errorId} className="field-error">
                          {fieldError}
                        </small>
                      )}
                      <small className="appointment-datetime-hint">
                        {formatLocalDateTimeHint(startValue)}
                      </small>
                    </div>
                  );
                }
                return (
                  <label
                    key={key}
                    className={type === "textarea" ? "span-two" : ""}
                  >
                  {label}
                  {type === "checkbox" ? (
                    <input aria-label={label}
                      type="checkbox"
                      checked={form[key] === true}
                      onChange={(e) =>
                        setForm({ ...form, [key]: e.target.checked })
                      }
                    />
                  ) : type === "gender" ? (
                    <select aria-label={label}
                      aria-invalid={Boolean(fieldError)}
                      aria-describedby={fieldError ? errorId : undefined}
                      value={form[key] || "unspecified"}
                      onChange={(e) =>
                        setForm({ ...form, [key]: e.target.value })
                      }
                    >
                      <option value="unspecified">غير محدد</option>
                      <option value="male">ذكر</option>
                      <option value="female">أنثى</option>
                    </select>
                  ) : [
                      "patients",
                      "specialists",
                      "services",
                      "profile",
                      "appointment",
                      "method",
                      "role",
                      "day",
                      "currency",
                      "beneficiary_type",
                    ].includes(type || "") ? (
                    <select aria-label={label}
                      aria-invalid={Boolean(fieldError)}
                      aria-describedby={fieldError ? errorId : undefined}
                      required={
                        type !== "profile" &&
                        ![
                          "requested_service_id",
                          "responsible_specialist_id",
                        ].includes(key)
                      }
                      value={form[key] ?? ""}
                      onChange={(e) => {
                        const value = e.target.value;
                        setForm((f) => {
                          const extra: Row = {};
                          if (key === "service_id") {
                            const s = find("services", value);
                            extra.duration = s?.duration || 45;
                            extra.fee = s?.price ?? "";
                          }
                          return { ...f, [key]: value, ...extra };
                        });
                      }}
                    >
                      <option value="">اختر...</option>
                      {(type === "beneficiary_type"
                        ? [
                            { id: "child", name: "طفل / طفلة" },
                            { id: "adult", name: "ولي أمر / فرد بالغ" },
                            {
                              id: "family",
                              name: "أسرة — إرشاد أو دعم أسري",
                            },
                          ]
                        : type === "method"
                          ? ["cash", "bank", "card", "other"].map((id) => ({
                              id,
                              name: statusLabels[id],
                            }))
                          : type === "role"
                            ? ["admin", "reception"].map((id) => ({
                                id,
                                name: statusLabels[id],
                              }))
                            : type === "currency"
                              ? ["ILS", "USD", "JOD"].map((id) => ({
                                  id,
                                  name: id,
                                }))
                              : type === "day"
                                ? [
                                    ...days.map((name, id) => ({
                                      id: String(id),
                                      name,
                                    })),
                                    ...(modal.entity === "working_hours" &&
                                    !modal.row
                                      ? [
                                          {
                                            id: "weekdays",
                                            name: "أيام الأسبوع (الأحد - الخميس)",
                                          },
                                          { id: "all", name: "كل الأيام" },
                                        ]
                                      : []),
                                  ]
                                : type === "appointment"
                                  ? activeAppts
                                      .filter((a) => due(a) > 0)
                                      .map((a) => ({
                                        id: a.id,
                                        name: `${appointmentName(a)} · ${dateLabel(a.starts_at)} ${time(a.starts_at)}${modal.entity === "payments" ? " · " + money(due(a)) : ""}`,
                                      }))
                                  : data(type || "")
                                      .filter(
                                        (r) =>
                                          r.active !== false ||
                                          r.id === form[key],
                                      )
                                      .map((r) => ({
                                        id: r.id,
                                        name: r.full_name || r.name,
                                      }))
                      ).map((o) => (
                        <option key={o.id} value={o.id}>
                          {o.name}
                        </option>
                      ))}
                    </select>
                  ) : type === "textarea" ? (
                    <textarea aria-label={label}
                      aria-invalid={Boolean(fieldError)}
                      aria-describedby={fieldError ? errorId : undefined}
                      rows={3}
                      value={form[key] ?? ""}
                      onChange={(e) =>
                        setForm({ ...form, [key]: e.target.value })
                      }
                    />
                  ) : (
                    <input aria-label={label}
                      aria-invalid={Boolean(fieldError)}
                      aria-describedby={fieldError ? errorId : undefined}
                      readOnly={key === "fee" && !admin}
                      required={
                        !["optional", "email", "date"].includes(type || "")
                      }
                      type={type === "optional" ? "text" : type || "text"}
                      value={form[key] ?? ""}
                      lang={
                        ["date", "number", "time"].includes(type || "")
                          ? "en"
                          : undefined
                      }
                      dir={
                        ["date", "number", "time"].includes(type || "")
                          ? "ltr"
                          : undefined
                      }
                      step={type === "number" ? "0.01" : undefined}
                      min={type === "number" ? 0 : undefined}
                      maxLength={type === "number" ? undefined : 2000}
                      onChange={(e) =>
                        setForm({ ...form, [key]: e.target.value })
                      }
                    />
                  )}
                  {fieldError && (
                    <small id={errorId} className="field-error">
                      {fieldError}
                    </small>
                  )}
                  </label>
                );
              })}
              {modal.entity === "appointments" && modal.row && (
                <>
                  <label>
                    حالة الموعد
                    <select
                      value={form.status}
                      onChange={(e) =>
                        setForm({ ...form, status: e.target.value })
                      }
                    >
                      {[
                        "scheduled",
                        "confirmed",
                        "completed",
                        "cancelled",
                        "rescheduled",
                      ].map((s) => (
                        <option key={s} value={s}>
                          {statusLabels[s]}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    الحضور
                    <select
                      value={form.attendance}
                      onChange={(e) =>
                        setForm({ ...form, attendance: e.target.value })
                      }
                    >
                      {["pending", "present", "absent", "excused"].map((s) => (
                        <option key={s} value={s}>
                          {statusLabels[s]}
                        </option>
                      ))}
                    </select>
                  </label>
                </>
              )}
              {modal.entity === "appointments" && startsAtValue && (
                <div className="form-note span-two">
                  <Clock size={16} />
                  نهاية الجلسة:{" "}
                  {validAppointmentEnd
                    ? time(validAppointmentEnd)
                    : "—"}{" "}
                  · الإدخال حسب المنطقة الزمنية لجهازك (
                  {Intl.DateTimeFormat().resolvedOptions().timeZone})، والعرض
                  بتوقيت فلسطين.
                </div>
              )}
              {["patients", "services", "specialists", "profiles"].includes(
                modal.entity,
              ) &&
                modal.row && (
                  <label className="checkbox-label">
                    <input
                      type="checkbox"
                      checked={form.active ?? true}
                      onChange={(e) =>
                        setForm({ ...form, active: e.target.checked })
                      }
                    />
                    حساب / سجل نشط (إلغاء التحديد للأرشفة)
                  </label>
                )}
              {modal.entity === "center_settings" && (
                <label className="span-two">
                  شعار المركز (صورة حتى 5MB؛ نُصغّرها تلقائيًا)
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      setError("");
                      setBusy(true);
                      try {
                        const logo = await prepareLogo(file);
                        setForm((f) => ({ ...f, logo_url: logo }));
                      } catch (err) {
                        setError(
                          (err as Error).message || "تعذّر قراءة الصورة.",
                        );
                      } finally {
                        setBusy(false);
                      }
                    }}
                  />
                </label>
              )}
              {modal.entity === "center_settings" && (
                <div className="logo-preview span-two">
                  <img
                    src={form.logo_url || "/brand/idrak-symbol.webp"}
                    alt="معاينة شعار المركز"
                    width={64}
                    height={64}
                  />
                  <button
                    type="button"
                    className="link"
                    onClick={() => setForm({ ...form, logo_url: null })}
                  >
                    استخدام شعار إدراك الأصلي
                  </button>
                </div>
              )}
            </div>
            {error && (
              <div role="alert" className="alert">
                {error}
              </div>
            )}
            <div className="modal-actions">
              <button className="primary" disabled={busy} aria-busy={busy}>
                {busy ? (
                  <>
                    <LoaderCircle size={17} className="spinner" />
                    جارٍ الحفظ...
                  </>
                ) : (
                  <>
                    <Check size={17} />
                    حفظ التغييرات
                  </>
                )}
              </button>
              <button
                type="button"
                className="secondary"
                disabled={busy}
                onClick={closeEditor}
              >
                إلغاء
              </button>
            </div>
          </form>
        </FocusDialog>
      )}
    </>
  );
}
