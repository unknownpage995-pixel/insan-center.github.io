"use client";
import dynamic from "next/dynamic";
const AppointmentMessages=dynamic(()=>import("./appointment-messages"));
import { CENTER } from "@/lib/center-profile";
import { Empty } from "@/components/ui/primitives";
import {
  dateLabel,
  fields,
  localDate,
  nav,
  statusLabels,
  time,
  type Props,
  type Row,
} from "@/components/workspace-shared";
import { buildAppointmentIndexes } from "@/lib/appointment-index";
import { csrfFetch } from "@/lib/client-request";
import { balance } from "@/lib/domain";
import { formatMoney, formatNumber } from "@/lib/format";
import { CalendarDays, ChevronLeft, Wallet } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import type { ToastKind } from "@/components/ui/primitives";

function redirectToLoginOnUnauthorized(response: Response) {
  if (response.status !== 401) return false;
  window.location.href = "/login";
  return true;
}

export function useWorkspace({
  initial = {},
  profile,
  setup = false,
  loadError = false,
  initialPage = "dashboard",
  month = localDate(new Date()).slice(0, 7),
  paymentPage = 1,
  paymentCount = 0,
}: Props) {
  const router = useRouter();
  const [refreshing, startTransition] = useTransition();
  const [receipt, setReceipt] = useState<Row | null>(null);
  const pathname = usePathname();
  const params = useSearchParams();
  function loadMonth(value: string) {
    const p = new URLSearchParams(params);
    p.set("month", value);
    if (pathname === "/") p.set("view", page);
    router.push(pathname + "?" + p.toString());
  }
  function changePaymentPage(value: number) {
    const p = new URLSearchParams(params);
    p.set("paymentsPage", String(value));
    if (pathname === "/") p.set("view", "payments");
    router.push(pathname + "?" + p.toString());
  }
  const [page, setPage] = useState(initialPage);
  const [search, setSearch] = useState("");
  const [mobile, setMobile] = useState(false);
  const [modal, setModal] = useState<{ entity: string; row?: Row } | null>(
    null,
  );
  const [form, setForm] = useState<Row>({});
  const [initialForm, setInitialForm] = useState<Row>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [toast, setToastState] = useState<{
    id: number;
    message: string;
    kind: ToastKind;
  } | null>(null);
  const toastSequence = useRef(0);
  const [savingRowId, setSavingRowId] = useState<string | null>(null);
  const savingRowRef = useRef(false);
  const [selected, setSelected] = useState<Row | null>(null);
  const [specialistFilter, setSpecialistFilter] = useState("");
  const [serviceFilter, setServiceFilter] = useState("");
  const [calendarView, setCalendarView] = useState("day");
  const [chosenDate, setChosenDate] = useState(
    month +
      "-" +
      (month === localDate(new Date()).slice(0, 7)
        ? localDate(new Date()).slice(8)
        : "01"),
  );
  const [reportMonth, setReportMonth] = useState(month);
  const [notifications, setNotifications] = useState(false);
  const data = (key: string) =>
    initial && initial[key] ? initial[key] : [];
  const role =
    profile?.role === "admin" || profile?.role === "reception"
      ? profile.role
      : "";
  const canManage = role === "admin";
  const canOperate = canManage || role === "reception";
  const admin = canManage;
  const today = localDate(new Date());
  const currency = data("center_settings")[0]?.currency || "ILS";
  const money = (n: number | string) => formatMoney(n, currency);
  const center = data("center_settings")[0] || CENTER;
  const centerName = center?.name || "مركز إدراك للتعليم والتمكين";
  const find = (table: string, id: string) =>
    data(table).find((r) => r.id === id);
  const patients = data("patients");
  const appointments = data("appointments");
  const payments = data("payments");
  const indexes = useMemo(
    () => buildAppointmentIndexes(appointments),
    [appointments],
  );
  const daily = indexes.byDate.get(today) || [];
  const activeAppts = appointments.filter(
    (a) =>
      !["cancelled", "rescheduled"].includes(a.status) &&
      localDate(a.starts_at).startsWith(month),
  );
  const due = (a: Row) => balance(a.fee, [a.paid_total || 0]);
  const totalDue = activeAppts.reduce((s, a) => s + due(a), 0);
  const finance = data("_finance")[0] || {};
  const dailyRevenue = Number(finance.day_total || 0);
  const monthAppts = appointments.filter((a) =>
    localDate(a.starts_at).startsWith(reportMonth),
  );
  function setToast(message: string, kind: ToastKind = "info") {
    if (!message) {
      setToastState(null);
      return;
    }
    toastSequence.current += 1;
    setToastState({ id: toastSequence.current, message, kind });
  }
  useEffect(() => {
    if ("serviceWorker" in navigator)
      navigator.serviceWorker.register("/sw.js").catch(() => {});
  }, []);
  useEffect(() => {
    if (toast) {
      const id = window.setTimeout(() => setToastState(null), 4000);
      return () => clearTimeout(id);
    }
  }, [toast]);
  function navigate(p: string) {
    if (["settings", "reports", "expenses", "emails"].includes(p)) {
      router.push("/" + p);
      return;
    }
    setPage(p);
    setSearch("");
    setSelected(null);
    setMobile(false);
  }
  function open(entity: string, row?: Row) {
    if (setup) {
      setToast("اربط مشروع Supabase أولاً لتفعيل الحفظ الآمن.", "warning");
      return;
    }
    setError("");
    const nextForm = row
      ? {
          ...row,
          starts_at: row.starts_at ? toInput(row.starts_at) : undefined,
        }
      : {
          idempotency_key: crypto.randomUUID(),
          duration: 45,
          preferred_duration: 45,
          beneficiary_type: "child",
          method: "cash",
          day_of_week: 0,
          timezone: "Asia/Gaza",
          currency: "ILS",
          tagline: "من الإدراك تبدأ الرحلة",
        };
    setForm(nextForm);
    setInitialForm(nextForm);
    setModal({ entity, row });
  }
  function toInput(value: string) {
    const d = new Date(value);
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 16);
  }
  async function write(entity: string, body: Row) {
    const res = await csrfFetch("/api/" + entity, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (redirectToLoginOnUnauthorized(res)) return;
    const result = await res.json();
    if (!res.ok) throw new Error(result.error || "تعذّر تنفيذ العملية");
    if (entity === "payments" && result.data) {
      const p = result.data;
      setReceipt({
        ...p,
        patient: find("patients", p.patient_id)?.full_name || "ملف",
        method: statusLabels[p.method],
      });
    }
    startTransition(() => router.refresh());
    const successMessage =
      entity === "payments"
        ? "تم تسجيل الدفعة بنجاح."
        : entity === "expenses"
          ? "تم تسجيل المصروف بنجاح."
          : entity === "appointments"
            ? body.id
              ? "تم تحديث الموعد بنجاح."
              : "تم حجز الموعد بنجاح."
            : entity === "notifications"
              ? "تم تحديث التنبيه بنجاح."
              : "تم حفظ التغييرات بنجاح.";
    setToast(successMessage, "success");
    return result.data;
  }
  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!modal) return;
    if (busy || refreshing) return;
    setBusy(true);
    setError("");
    try {
      const entity = modal.entity;
      const payload: Row = {};
      for (const [key] of fields[entity] || [])
        if (form[key] !== undefined && form[key] !== "")
          payload[key] = form[key];
      if (modal.row) payload.id = modal.row.id;
      if (entity === "appointments") {
        payload.starts_at = new Date(form.starts_at).toISOString();
        if (modal.row) {
          payload.status = form.status;
          payload.attendance = form.attendance;
        }
      }
      if (entity === "payments") {
        payload.patient_id = find(
          "appointments",
          form.appointment_id,
        )?.patient_id;
        payload.idempotency_key = form.idempotency_key ?? crypto.randomUUID();
        setForm((f) => ({ ...f, idempotency_key: payload.idempotency_key }));
      }
      if (entity === "expenses") payload.idempotency_key = form.idempotency_key;
      if (entity === "profiles") payload.role = modal.row?.role;
      if (entity === "patients") {
        for (const key of [
          "requested_service_id",
          "responsible_specialist_id",
          "guardian_email",
          "address",
        ])
          payload[key] = form[key] || null;
      }
      if (["patients", "services", "specialists", "profiles"].includes(entity))
        payload.active = form.active ?? true;
      if (entity === "center_settings") {
        for (const key of ["phone", "address"])
          payload[key] = form[key]?.trim() || null;
        payload.tagline = form.tagline ?? "";
        payload.timezone = "Asia/Gaza";
        payload.logo_url = form.logo_url ?? null;
      }
      await write(entity, payload);
      setModal(null);
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "تعذّر حفظ التغييرات. أعد المحاولة.";
      setError(message);
      setToast(message, "error");
    } finally {
      setBusy(false);
    }
  }
  async function update(entity: string, row: Row, changes: Row) {
    if (savingRowRef.current) return;
    savingRowRef.current = true;
    setSavingRowId(row.id);
    try {
      const payload: Row = {};
      for (const [k] of fields[entity] || [])
        if (row[k] !== undefined) payload[k] = row[k];
      if (entity === "appointments") {
        payload.status = row.status;
        payload.attendance = row.attendance;
      }
      if (["patients", "services", "specialists", "profiles"].includes(entity))
        payload.active = row.active;
      await write(entity, { ...payload, id: row.id, ...changes });
    } catch (err) {
      setToast(
        err instanceof Error ? err.message : "تعذّر حفظ التغييرات.",
        "error",
      );
    } finally {
      savingRowRef.current = false;
      setSavingRowId(null);
    }
  }
  const appointmentName = (a: Row) =>
    find("patients", a.patient_id)?.full_name || "ملف";
  function appointmentTable(rows: Row[], compact = false) {
    return rows.length ? (
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>صاحب الملف</th>
              <th>الخدمة / الأخصائي</th>
              <th>الموعد</th>
              <th>الحالة</th>
              {!compact && <th>الحضور</th>}
              <th>إجراءات</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((a) => (
              <tr key={a.id}>
                <td>
                  <button
                    className="person-link"
                    onClick={() => {
                      setSelected(find("patients", a.patient_id) || null);
                      setPage("patients");
                    }}
                  >
                    <span className="avatar pink">
                      {appointmentName(a).slice(0, 1)}
                    </span>
                    <span>
                      {appointmentName(a)}
                      <small>#{a.patient_id.slice(0, 8)}</small>
                    </span>
                  </button>
                </td>
                <td>
                  {find("services", a.service_id)?.name}
                  <small>
                    {find("specialists", a.specialist_id)?.full_name}
                  </small>
                </td>
                <td>
                  {time(a.starts_at)}
                  <small>
                    {dateLabel(a.starts_at)} · {formatNumber(a.duration)} دقيقة
                  </small>
                </td>
                <td>
                  <span className={"badge " + a.status}>
                    {statusLabels[a.status]}
                  </span>
                </td>
                {!compact && (
                  <td>
                    <select
                      aria-label="تحديث الحضور"
                      value={a.attendance}
                      disabled={savingRowId !== null}
                      onChange={(e) =>
                        update("appointments", a, {
                          attendance: e.target.value,
                        })
                      }
                    >
                      {["pending", "present", "absent", "excused"].map((s) => (
                        <option key={s} value={s}>
                          {statusLabels[s]}
                        </option>
                      ))}
                    </select>
                    {savingRowId === a.id && (
                      <small className="save-pending" role="status">
                        جارٍ الحفظ...
                      </small>
                    )}
                  </td>
                )}
                <td>
                  {
                    <button
                      className="link"
                      onClick={() => open("appointments", a)}
                    >
                      التفاصيل <ChevronLeft size={14} />
                    </button>
                  }
                  {!compact && <AppointmentMessages appointment={a} />}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    ) : (
      <Empty
        icon={CalendarDays}
        title="لا توجد مواعيد بعد"
        text="ستظهر المواعيد هنا فور تسجيلها. يوم جديد، وفرصة لصنع أثر."
        action={canOperate ? () => open("appointments") : undefined}
        label="حجز موعد"
      />
    );
  }
  const attention = activeAppts.filter(
    (a) => new Date(a.starts_at) > new Date() || due(a) > 0,
  );
  const pageTitle = nav.find((n) => n[0] === page)?.[1] || "نظرة عامة";
  const filteredAppointments = appointments
    .filter(
      (a) =>
        (!specialistFilter || a.specialist_id === specialistFilter) &&
        (!serviceFilter || a.service_id === serviceFilter) &&
        appointmentName(a).includes(search),
    )
    .filter((a) => {
      const d = localDate(a.starts_at);
      if (calendarView === "month")
        return d.slice(0, 7) === chosenDate.slice(0, 7);
      if (calendarView === "week") {
        const start = new Date(chosenDate + "T00:00:00");
        const end = new Date(start);
        end.setDate(end.getDate() + 7);
        return d >= chosenDate && d < localDate(end);
      }
      return d === chosenDate;
    })
    .sort((a, b) => a.starts_at.localeCompare(b.starts_at));
  function shiftDate(n: number) {
    const d = new Date(chosenDate + "T12:00:00");
    if (calendarView === "month") {
      const day = d.getDate();
      d.setDate(1);
      d.setMonth(d.getMonth() + n);
      const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
      d.setDate(Math.min(day, last));
    } else d.setDate(d.getDate() + n * (calendarView === "week" ? 7 : 1));
    setChosenDate(localDate(d));
    if (localDate(d).slice(0, 7) !== month) loadMonth(localDate(d).slice(0, 7));
  }
  function paymentTable(rows: Row[]) {
    return rows.length ? (
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>صاحب الملف</th>
              <th>المبلغ</th>
              <th>الطريقة</th>
              <th>تاريخ التحصيل</th>
              <th>رقم الإيصال</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((p) => (
              <tr key={p.id}>
                <td>{find("patients", p.patient_id)?.full_name}</td>
                <td>
                  <strong className="green-text">{money(p.amount)}</strong>
                </td>
                <td>{statusLabels[p.method]}</td>
                <td>{dateLabel(p.created_at)}</td>
                <td>
                  #
                  {p.receipt_no
                    ? String(p.receipt_no).padStart(8, "0")
                    : p.id.slice(0, 8)}{" "}
                  <button
                    className="link"
                    onClick={() =>
                      setReceipt({
                        ...p,
                        patient:
                          find("patients", p.patient_id)?.full_name || "ملف",
                        method: statusLabels[p.method],
                      })
                    }
                  >
                    طباعة إيصال
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    ) : (
      <Empty
        icon={Wallet}
        title="لا توجد دفعات مسجلة"
        text="تظهر الدفعات هنا بعد تسجيلها وربطها بمواعيد الأطفال والأهالي."
      />
    );
  }
  async function exportExcel() {
    try {
      const response = await fetch(
        "/api/report-payments?month=" + reportMonth,
        { cache: "no-store", credentials: "same-origin" },
      );
      if (redirectToLoginOnUnauthorized(response)) return;
      const report = await response.json();
      if (!response.ok) throw new Error("Report unavailable");
      const reportPayments: Row[] = report.data;
      const ExcelJS = await import("exceljs");
      const book = new ExcelJS.Workbook();
      const reportSummary = data("_report")[0];
      if (admin && reportSummary) {
        const summary = book.addWorksheet("صافي الإيرادات", {
          views: [{ rightToLeft: true }],
        });
        summary.addRow(["الشهر", "الإيرادات", "المصروفات", "صافي الإيرادات"]);
        summary.addRow([
          reportMonth,
          Number(reportSummary.revenue),
          Number(reportSummary.expenses),
          Number(reportSummary.net),
        ]);
      }

      const sheet = book.addWorksheet("المواعيد", {
        views: [{ rightToLeft: true }],
      });
      sheet.addRow([
        "التاريخ",
        "صاحب الملف",
        "الأخصائي",
        "الخدمة",
        "الحالة",
        "الحضور",
        "الرسوم",
        "المتبقي",
      ]);
      monthAppts.forEach((a) =>
        sheet.addRow([
          dateLabel(a.starts_at),
          appointmentName(a),
          find("specialists", a.specialist_id)?.full_name,
          find("services", a.service_id)?.name,
          statusLabels[a.status],
          statusLabels[a.attendance],
          Number(a.fee),
          due(a),
        ]),
      );
      const finance = book.addWorksheet("التحصيلات", {
        views: [{ rightToLeft: true }],
      });
      finance.addRow(["صاحب الملف", "التاريخ", "المبلغ", "الطريقة"]);
      reportPayments.forEach((p) =>
        finance.addRow([
          find("patients", p.patient_id)?.full_name,
          dateLabel(p.created_at),
          Number(p.amount),
          statusLabels[p.method],
        ]),
      );
      const workload = book.addWorksheet("الأخصائيون", {
        views: [{ rightToLeft: true }],
      });
      workload.addRow(["الأخصائي", "المواعيد", "المكتملة", "حضور", "غياب"]);
      data("specialists").forEach((s) => {
        const r = monthAppts.filter((a) => a.specialist_id === s.id);
        workload.addRow([
          s.full_name,
          r.length,
          r.filter((a) => a.status === "completed").length,
          r.filter((a) => a.attendance === "present").length,
          r.filter((a) => a.attendance === "absent").length,
        ]);
      });
      const usage = book.addWorksheet("الخدمات", {
        views: [{ rightToLeft: true }],
      });
      usage.addRow(["الخدمة", "عدد المواعيد"]);
      data("services").forEach((s) =>
        usage.addRow([
          s.name,
          monthAppts.filter((a) => a.service_id === s.id).length,
        ]),
      );
      const outstanding = book.addWorksheet("المستحقات", {
        views: [{ rightToLeft: true }],
      });
      outstanding.addRow([
        "صاحب الملف",
        "التاريخ",
        "الرسوم",
        "المدفوع",
        "المتبقي",
      ]);
      activeAppts
        .filter((a) => due(a) > 0)
        .forEach((a) =>
          outstanding.addRow([
            appointmentName(a),
            dateLabel(a.starts_at),
            Number(a.fee),
            Number(a.fee) - due(a),
            due(a),
          ]),
        );
      book.eachSheet((s) => {
        s.getRow(1).font = { bold: true };
        s.columns.forEach((c) => (c.width = 25));
      });
      const buffer = await book.xlsx.writeBuffer();
      const url = URL.createObjectURL(
        new Blob([buffer], {
          type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        }),
      );
      const a = document.createElement("a");
      a.href = url;
      a.download = `IDRAK-${reportMonth}.xlsx`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      setToast("تعذّر تصدير التقرير. أعد المحاولة.", "error");
    }
  }
  return {
    finance,
    refreshing,
    receipt,
    setReceipt,
    initial,
    profile,
    setup,
    loadError,
    initialPage,
    month,
    paymentPage,
    paymentCount,
    router,
    pathname,
    params,
    loadMonth,
    changePaymentPage,
    page,
    setPage,
    search,
    setSearch,
    mobile,
    setMobile,
    modal,
    setModal,
    form,
    setForm,
    initialForm,
    busy,
    setBusy,
    savingRowId,
    error,
    setError,
    toast,
    setToast,
    selected,
    setSelected,
    specialistFilter,
    setSpecialistFilter,
    serviceFilter,
    setServiceFilter,
    calendarView,
    setCalendarView,
    chosenDate,
    setChosenDate,
    reportMonth,
    setReportMonth,
    notifications,
    setNotifications,
    data,
    role,
    canManage,
    canOperate,
    admin,
    today,
    currency,
    money,
    center,
    centerName,
    find,
    patients,
    appointments,
    payments,
    indexes,
    daily,
    activeAppts,
    due,
    totalDue,
    dailyRevenue,
    monthAppts,
    navigate,
    open,
    toInput,
    write,
    save,
    update,
    appointmentName,
    appointmentTable,
    attention,
    pageTitle,
    filteredAppointments,
    shiftDate,
    paymentTable,
    exportExcel,
  };
}
