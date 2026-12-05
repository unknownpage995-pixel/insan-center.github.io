"use client";
import Image from "next/image";
import LogoutForm from "@/components/logout-form";
import { PageHeader, Toast } from "@/components/ui/primitives";
import { formatNumber } from "@/lib/format";
import {
  dateLabel,
  navGroups,
  statusLabels,
  time,
  type Props,
} from "@/components/workspace-shared";
import {
  ArrowLeft,
  Bell,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Download,
  Heart,
  LogOut,
  Menu,
  Plus,
  Search,
  Settings,
  ShieldCheck,
  X,
} from "lucide-react";
import { useState, type MouseEvent } from "react";
import DashboardPage from "./pages/dashboard";
import ExpensesPage from "./pages/expenses";
import ReceiptDialog from "./modals/receipt";
import PatientsPage from "@/components/pages/patients";
import AppointmentsPage from "@/components/pages/appointments";
import CatalogPage from "@/components/pages/catalog";
import PaymentsPage from "@/components/pages/payments";
import ReportsPage from "@/components/pages/reports";
import EmailsPage from "@/components/pages/emails";
import HelpPage from "@/components/pages/help";
import SettingsPage from "@/components/pages/settings";
import EditorPage from "@/components/modals/editor";
import { useWorkspace } from "./use-workspace";
import { WorkspaceContext } from "./workspace-context";
export default function Workspace(props: Props) {
  const value = useWorkspace(props);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [globalSearch, setGlobalSearch] = useState("");
  function confirmSidebarLogout(event: MouseEvent<HTMLDivElement>) {
    const target = event.target;
    if (
      !(target instanceof Element) ||
      !target.closest('form button[type="submit"]')
    ) {
      return;
    }
    if (!window.confirm("هل تريدين تسجيل الخروج؟")) {
      event.preventDefault();
      event.stopPropagation();
    }
  }
  const {
    profile,
    setup,
    loadError,
    month,
    paymentPage,
    page,
    mobile,
    setMobile,
    form,
    toast,
    setToast,
    selected,
    notifications,
    setNotifications,
    data,
    role,
    canOperate,
    admin,
    today,
    money,
    center,
    centerName,
    patients,
    appointments,
    payments,
    daily,
    due,
    navigate,
    open,
    write,
    appointmentName,
    attention,
    pageTitle,
    router,
  } = value;
  const roleLabel = statusLabels[role];
  const profileName =
    typeof profile?.full_name === "string" ? profile.full_name.trim() : "";
  const normalizedProfileName =
    profileName.startsWith(`${roleLabel} `)
      ? profileName.slice(roleLabel.length).trim()
      : profileName;
  const staffName =
    normalizedProfileName && normalizedProfileName !== roleLabel
      ? normalizedProfileName
      : role === "admin"
        ? "سهاد"
        : role === "reception"
          ? "فريق الاستقبال"
          : "فريق مركز إدراك";
  const globalQuery = globalSearch.trim().toLocaleLowerCase("ar");
  const globalResults = globalQuery
    ? [
        ...patients
          .filter((patient) =>
            String(patient.full_name || "")
              .toLocaleLowerCase("ar")
              .includes(globalQuery),
          )
          .map((patient) => ({
            id: String(patient.id),
            page: "patients",
            label: String(patient.full_name),
            detail: "ملف مستفيد",
          })),
        ...appointments
          .filter((appointment) =>
            appointmentName(appointment)
              .toLocaleLowerCase("ar")
              .includes(globalQuery),
          )
          .map((appointment) => ({
            id: String(appointment.id),
            page: "appointments",
            label: appointmentName(appointment),
            detail: dateLabel(appointment.starts_at),
          })),
        ...data("specialists")
          .filter((specialist) =>
            String(specialist.full_name || specialist.name || "")
              .toLocaleLowerCase("ar")
              .includes(globalQuery),
          )
          .map((specialist) => ({
            id: String(specialist.id),
            page: "specialists",
            label: String(specialist.full_name || specialist.name),
            detail: "أخصائي",
          })),
        ...data("services")
          .filter((service) =>
            String(service.name || "")
              .toLocaleLowerCase("ar")
              .includes(globalQuery),
          )
          .map((service) => ({
            id: String(service.id),
            page: "services",
            label: String(service.name),
            detail: "خدمة",
          })),
      ].slice(0, 6)
    : [];
  const headingActions = (
    <div className="heading-actions">
      {page !== "dashboard" && (
        <button
          className="secondary"
          onClick={() => navigate("dashboard")}
          style={{
            marginBottom: "15px",
            padding: "6px 12px",
            fontSize: "14px",
          }}
        >
          ← العودة للرئيسية
        </button>
      )}
      {page === "dashboard" && admin && (
        <button className="secondary" onClick={() => navigate("reports")}>
          <Download size={16} /> التقارير
        </button>
      )}
      {canOperate &&
        ["dashboard", "appointments", "patients", "payments"].includes(page) && (
          <button
            disabled={setup}
            title={setup ? "اربط Supabase لتفعيل الإضافة" : undefined}
            className="primary"
            onClick={() =>
              open(
                page === "patients"
                  ? "patients"
                  : page === "payments"
                    ? "payments"
                    : "appointments",
              )
            }
          >
            <Plus size={18} />
            {page === "patients"
              ? "إضافة ملف"
              : page === "payments"
                ? "تسجيل دفعة"
                : "حجز موعد جديد"}
          </button>
        )}
      {admin && ["services", "specialists"].includes(page) && (
        <button
          disabled={setup}
          title={setup ? "اربط Supabase لتفعيل الإضافة" : undefined}
          className="primary"
          onClick={() => open(page)}
        >
          <Plus size={18} />
          إضافة {page === "services" ? "خدمة" : "أخصائي"}
        </button>
      )}
    </div>
  );
  return (
    <WorkspaceContext.Provider value={value}>
      <div
        className={"app-shell" + (sidebarCollapsed ? " sidebar-collapsed" : "")}
        aria-busy={value.refreshing}
      >
        <aside
          className={"sidebar " + (mobile ? "open" : "")}
          aria-label="القائمة الجانبية"
        >
          <a className="brand" href="/">
            <Image
              className="brand-image brand-image-full"
              src="/brand/idrak-logo.webp"
              alt="الشعار الكامل لمركز إدراك للتعليم والتمكين"
              width={720}
              height={720}
              preload
              sizes="56px"
            />
            <Image
              className="brand-image brand-image-symbol"
              src="/brand/idrak-symbol.webp"
              alt="رمز مركز إدراك"
              width={148}
              height={160}
            />
          </a>
          <button
            type="button"
            className="sidebar-collapse icon-button"
            onClick={() => setSidebarCollapsed((current) => !current)}
            aria-label={
              sidebarCollapsed
                ? "توسيع القائمة الجانبية"
                : "طي القائمة الجانبية"
            }
            title={sidebarCollapsed ? "توسيع القائمة" : "طي القائمة"}
          >
            {sidebarCollapsed ? (
              <ChevronLeft size={18} aria-hidden="true" />
            ) : (
              <ChevronRight size={18} aria-hidden="true" />
            )}
          </button>
          <nav aria-label="القائمة الرئيسية">
            {navGroups.map((group) => {
              const items = group.items.filter(
                ([id]) =>
                  !(
                    role === "reception" &&
                    ["reports", "settings", "expenses"].includes(id)
                  ) &&
                  !(id === "emails" && role !== "admin"),
              );
              if (!items.length) return null;
              return (
                <div className="nav-group" key={group.label}>
                  <span className="nav-label">{group.label}</span>
                  {items.map(([id, label, Icon]) => (
                    <button
                      key={id}
                      className={page === id ? "active" : ""}
                      aria-current={page === id ? "page" : undefined}
                      title={sidebarCollapsed ? label : undefined}
                      onClick={() => navigate(id)}
                    >
                      <Icon size={20} aria-hidden="true" />
                      <span>{label}</span>
                      {id === "appointments" && daily.length > 0 && (
                        <b>{formatNumber(daily.length)}</b>
                      )}
                      {page === id && <span className="active-dot" />}
                    </button>
                  ))}
                </div>
              );
            })}
          </nav>
          <div className="sidebar-bottom">
            <div className="staff">
              <div className="avatar blue center-avatar">
                <Image
                  src="/brand/idrak-symbol.webp"
                  alt="رمز مركز إدراك"
                  width={148}
                  height={160}
                  unoptimized
                />
              </div>
              <div className="staff-copy">
                <strong>{staffName}</strong>
                <small>
                  {setup ? "بانتظار إعداد النظام" : statusLabels[role]}
                </small>
              </div>
              {!setup && (
                <>
                  <div
                    className="staff-actions"
                    onClickCapture={confirmSidebarLogout}
                  >
                    <a
                      className="sidebar-account-link"
                      href="/account"
                      aria-label="حسابي"
                      title="حسابي"
                    >
                      <Settings size={18} aria-hidden="true" />
                    </a>
                    <LogoutForm title="تسجيل الخروج">
                      <LogOut size={18} aria-hidden="true" />
                    </LogoutForm>
                  </div>
                </>
              )}
            </div>
          </div>
        </aside>
        {mobile && (
          <button
            type="button"
            className="overlay"
            onClick={() => setMobile(false)}
            aria-label="إغلاق القائمة الجانبية"
          />
        )}
        <div className="main-shell">
          <header className="topbar">
            <div className="breadcrumb">
              <button
                className="mobile-menu icon-button"
                onClick={() => setMobile(!mobile)}
                aria-label="القائمة"
                aria-expanded={mobile}
              >
                <Menu />
              </button>
              <Image
                className="mobile-brand-mark"
                src="/brand/idrak-symbol.webp"
                alt="رمز مركز إدراك"
                width={148}
                height={160}
              />
              <span>{centerName}</span>
              <ChevronLeft size={14} />
              <strong>{pageTitle}</strong>
            </div>
            <div className="header-tools">
              <div className="topbar-search-wrap">
                <label className="topbar-search">
                  <Search size={17} aria-hidden="true" />
                  <input
                    type="search"
                    value={globalSearch}
                    onChange={(event) => setGlobalSearch(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Escape") setGlobalSearch("");
                    }}
                    placeholder="بحث عام..."
                    aria-label="بحث عام في الملفات والمواعيد والخدمات"
                    role="combobox"
                    aria-autocomplete="list"
                    aria-expanded={Boolean(globalQuery)}
                    aria-controls="global-search-results"
                  />
                </label>
                {globalQuery && (
                  <div
                    className="global-search-results"
                    id="global-search-results"
                    role="listbox"
                    aria-label="نتائج البحث"
                  >
                    {globalResults.length ? (
                      globalResults.map((result) => (
                        <button
                          type="button"
                          role="option"
                          aria-selected="false"
                          key={result.page + result.id}
                          onClick={() => {
                            navigate(result.page);
                            setGlobalSearch("");
                          }}
                        >
                          <span>{result.label}</span>
                          <small>{result.detail}</small>
                        </button>
                      ))
                    ) : (
                      <p role="status">لا توجد نتائج مطابقة.</p>
                    )}
                  </div>
                )}
              </div>
              <span className="today">
                <CalendarDays size={16} />
                {dateLabel(new Date())}
              </span>
              <span className="divider" />
              <button
                className={
                  "notification-button icon-button " +
                  (notifications ? "selected" : "")
                }
                aria-label="الإشعارات"
                onClick={() => setNotifications(!notifications)}
              >
                <Bell size={20} />
                {attention.length > 0 && <i />}
              </button>
              {!setup && (
                <details className="user-menu">
                  <summary aria-label="قائمة المستخدم">
                    <span className="avatar blue small-avatar" aria-hidden="true">
                      {staffName.slice(0, 1)}
                    </span>
                    <span className="user-menu-name">{staffName}</span>
                    <ChevronLeft size={15} aria-hidden="true" />
                  </summary>
                  <div className="user-menu-panel">
                    <div className="user-menu-identity">
                      <strong>{staffName}</strong>
                      <small>{statusLabels[role]}</small>
                    </div>
                    <a href="/account">
                      <Settings size={17} aria-hidden="true" />
                      حسابي
                    </a>
                    <LogoutForm title="تسجيل الخروج">
                      <LogOut size={17} aria-hidden="true" />
                      <span>تسجيل الخروج</span>
                    </LogoutForm>
                  </div>
                </details>
              )}
            </div>
          </header>
          {notifications && (
            <div className="notification-panel">
              <h3>
                التنبيهات الداخلية{" "}
                <button
                  className="icon-button"
                  onClick={() => setNotifications(false)}
                  aria-label="إغلاق التنبيهات"
                >
                  <X size={17} />
                </button>
              </h3>
              {attention.slice(0, 10).map((a) => (
                <div key={a.id}>
                  <strong>{appointmentName(a)}</strong>
                  <p>
                    {dateLabel(a.starts_at)} · {time(a.starts_at)}
                  </p>
                  {canOperate && due(a) > 0 && (
                    <small>رصيد مستحق: {money(due(a))}</small>
                  )}
                </div>
              ))}
              {!attention.length && <p>لا توجد تنبيهات حالياً</p>}
              {data("notifications")
                .filter((n) => !n.read)
                .map((n) => (
                  <div key={n.id}>
                    <p>{n.message}</p>
                    <button
                      className="link"
                      onClick={() =>
                        write("notifications", { id: n.id, read: true }).catch(
                          (err) => setToast(err.message),
                        )
                      }
                    >
                      تحديد كمقروء
                    </button>
                  </div>
                ))}
            </div>
          )}
          <main className="content">
            {setup && page === "dashboard" && (
              <div className="setup-banner">
                <ShieldCheck size={19} />
                <span>
                  <strong>النظام غير مهيأ للحفظ بعد.</strong> تواصلي مع مسؤولة
                  المركز لإكمال التفعيل.
                </span>
                <a href="/login">
                  تسجيل الدخول <ArrowLeft size={14} />
                </a>
              </div>
            )}
            {loadError && page !== "dashboard" && (
              <div className="alert" role="alert">
                <span>تعذّر تحميل بعض بيانات المركز. أعد المحاولة.</span>
                <button
                  type="button"
                  className="link"
                  onClick={() => router.refresh()}
                >
                  إعادة المحاولة
                </button>
              </div>
            )}
            <PageHeader
              className={
                "page-heading" + (page === "dashboard" ? " dashboard-hero" : "")
              }
              eyebrow={
                page === "dashboard"
                  ? "رعاية باهتمام، وإدارة بثقة"
                  : centerName
              }
              title={
                page === "dashboard"
                  ? role === "admin"
                    ? "مرحبًا بكِ يا مديرة المركز"
                    : role === "reception"
                      ? "مرحبًا بكِ"
                      : "أهلاً بك في إدراك"
                  : pageTitle
              }
              titleClassName={page === "dashboard" ? "welcome-title" : ""}
              description={
                page === "dashboard"
                  ? "إليك نظرة على يومك في المركز. لنصنع معًا فرقًا جديدًا."
                  : page === "appointments"
                    ? "كل جلسة هي خطوة للأمام. نظّم مواعيدك من مكان واحد."
                    : page === "patients"
                      ? "ملفات مترابطة، ومتابعة أكثر اهتمامًا لكل ملف."
                      : page === "specialists"
                        ? "تعرّف على فريق الرعاية وتابع التخصصات وأوقات العمل."
                        : page === "services"
                          ? "راجع خدمات المركز وبرامجه ومدد الجلسات ورسومها."
                          : page === "payments"
                            ? "تابع الدفعات والتحصيلات والأرصدة المستحقة."
                            : page === "expenses"
                              ? "سجّل مصروفات المركز وتابع سجلها."
                              : page === "reports"
                                ? "اطّلع على مؤشرات المركز وتقارير المواعيد والحضور والمالية."
                                : page === "emails"
                                  ? "أرسل رسائل جماعية إلى أولياء الأمور المسجلين بموافقتهم."
                                  : page === "settings"
                                    ? "أدِر هوية المركز وراجع حسابات الموظفين."
                                    : page === "help"
                                      ? "تعرّف على خطوات العمل واستخدام أدوات النظام."
                                      : "مساحة منظمة لمتابعة العمل والعناية بالتفاصيل."
              }
              actions={headingActions}
            >
              {page === "dashboard" && loadError && (
                <div className="hero-data-alert" role="alert">
                  <span>تعذّر تحميل بعض بيانات المركز. أعد المحاولة.</span>
                  <button
                    type="button"
                    onClick={() => router.refresh()}
                    aria-label="إعادة تحميل بيانات المركز"
                  >
                    إعادة المحاولة
                  </button>
                </div>
              )}
            </PageHeader>
            {["reports", "payments"].includes(page) && (
              <p className="month-note">
                المواعيد والأرصدة لشهر {month}، مع هامش أسبوع للجدولة. جدول
                الدفعات: الصفحة {formatNumber(paymentPage)} (حتى{" "}
                {formatNumber(50)} دفعة). الإجماليات من قاعدة البيانات، وتصدير
                الدفعات يشمل كامل الشهر المختار.
              </p>
            )}
            {page === "dashboard" && <DashboardPage />}

            {page === "patients" && <PatientsPage />}
            {page === "appointments" && <AppointmentsPage />}
            {["specialists", "services"].includes(page) && <CatalogPage />}
            {page === "payments" && <PaymentsPage />}
            {page === "expenses" && admin && <ExpensesPage />}
            {page === "reports" && admin && <ReportsPage />}
            {page === "emails" && admin && <EmailsPage />}
            {page === "help" && <HelpPage />}
            {page === "settings" && admin && <SettingsPage />}
            <footer className="footer">
              <button className="link" onClick={() => navigate("help")}>
                كيف أستخدم النظام؟
              </button>
              <span>
                © {new Date().getFullYear()} {centerName}
              </span>
              <span>
                بُني باهتمام، ليبقى التركيز على الإنسان <Heart size={12} />
              </span>
            </footer>
          </main>
        </div>
        {toast && (
          <Toast
            key={toast.id}
            kind={toast.kind}
            onClose={() => setToast("")}
          >
            {toast.message}
          </Toast>
        )}
        {value.modal && <EditorPage />}
        {value.receipt && (
          <ReceiptDialog
            receipt={value.receipt as any}
            center={centerName}
            currency={value.currency}
            onClose={() => value.setReceipt(null)}
          />
        )}
      </div>
    </WorkspaceContext.Provider>
  );
}
