"use client";
import { useEffect, useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import {
  Activity,
  ArrowLeft,
  ArrowUpLeft,
  Bell,
  CalendarDays,
  ChartNoAxesCombined,
  Check,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  Clock,
  CreditCard,
  Download,
  FileText,
  Heart,
  LayoutDashboard,
  LogOut,
  Menu,
  Plus,
  Search,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Stethoscope,
  Users,
  Wallet,
  X,
} from "lucide-react";
import UserGuide from "@/components/user-guide";
import { prepareLogo } from "@/lib/logo";
import { buildAppointmentIndexes } from "@/lib/appointment-index";
import { usePathname, useSearchParams } from "next/navigation";
import { balance } from "@/lib/domain";
import { csrfFetch } from "@/lib/client-request";
import LogoutForm from "@/components/logout-form";
import {
  nav,
  statusLabels,
  fields,
  days,
  localDate,
  time,
  dateLabel,
  type Row,
  type Props,
} from "@/components/workspace-shared";
import { Stat, Empty, Toolbar } from "@/components/ui/primitives";
import { useWorkspaceContext } from "@/components/workspace-context";
export default function EditorPage() {
  const {
    profile,
    modal,
    setModal,
    form,
    setForm,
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
    activeAppts,
    due,
    save,
    appointmentName,
  } = useWorkspaceContext();
  return (
    <>
      {modal && (
        <div className="modal-backdrop" onClick={() => !busy && setModal(null)}>
          <section
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="modal-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-heading">
              <div>
                <span className="eyebrow">إدارة المركز</span>
                <h2 id="modal-title">
                  {modal.row ? "تعديل" : "إضافة"}{" "}
                  {
                    (
                      {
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
                onClick={() => setModal(null)}
              >
                <X />
              </button>
            </div>
            <form onSubmit={save}>
              {modal.entity === "patients" && (
                <p className="form-note">
                  اختر ملف طفل، أو ولي أمر، أو أسرة. سجّل اسم الطفل في ملفه
                  وبيانات ولي أمره للتواصل. لا تسجّل معلومات سريرية حساسة هنا.
                </p>
              )}
              <div className="form-grid">
                {(fields[modal.entity] || []).map(([key, label, type]) => (
                  <label
                    key={key}
                    className={type === "textarea" ? "span-two" : ""}
                  >
                    {label}
                    {[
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
                      <select
                        required={type !== "profile"}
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
                                  ? days.map((name, id) => ({
                                      id: String(id),
                                      name,
                                    }))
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
                      <textarea
                        rows={3}
                        value={form[key] ?? ""}
                        onChange={(e) =>
                          setForm({ ...form, [key]: e.target.value })
                        }
                      />
                    ) : (
                      <input
                        required={
                          !["optional", "email", "date"].includes(type || "")
                        }
                        type={type === "optional" ? "text" : type || "text"}
                        value={form[key] ?? ""}
                        step={type === "number" ? "0.01" : undefined}
                        min={type === "number" ? 0 : undefined}
                        maxLength={type === "number" ? undefined : 2000}
                        onChange={(e) =>
                          setForm({ ...form, [key]: e.target.value })
                        }
                      />
                    )}
                  </label>
                ))}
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
                        {["pending", "present", "absent", "excused"].map(
                          (s) => (
                            <option key={s} value={s}>
                              {statusLabels[s]}
                            </option>
                          ),
                        )}
                      </select>
                    </label>
                  </>
                )}
                {modal.entity === "appointments" && form.starts_at && (
                  <div className="form-note span-two">
                    <Clock size={16} />
                    نهاية الجلسة:{" "}
                    {time(
                      new Date(
                        new Date(form.starts_at).getTime() +
                          Number(form.duration || 45) * 60000,
                      ).toISOString(),
                    )}{" "}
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
                <button className="primary" disabled={busy}>
                  {busy ? (
                    "جارٍ الحفظ..."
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
                  onClick={() => setModal(null)}
                >
                  إلغاء
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </>
  );
}
