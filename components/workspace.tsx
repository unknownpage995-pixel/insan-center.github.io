"use client";
import LogoutForm from "@/components/logout-form";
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
  Check,
  ChevronLeft,
  Download,
  Heart,
  LogOut,
  Menu,
  Plus,
  Settings,
  ShieldCheck,
  X,
} from "lucide-react";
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
    canManage,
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
  return (
    <WorkspaceContext.Provider value={value}>
      <div className="app-shell" aria-busy={value.refreshing}>
        <aside className={"sidebar " + (mobile ? "open" : "")}>
          <a className="brand" href="/">
            <img
              className="brand-image"
              src={center?.logo_url || "/brand/idrak-symbol.webp"}
              alt="شعار مركز إدراك"
              width={68}
              height={68}
            />
            <div>
              <strong className="brand-center-name">{centerName}</strong>
            </div>
          </a>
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
                      onClick={() => navigate(id)}
                    >
                      <Icon size={20} aria-hidden="true" />
                      <span>{label}</span>
                      {id === "appointments" && daily.length > 0 && (
                        <b>{daily.length}</b>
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
                <img
                  src="/brand/idrak-symbol.webp"
                  alt="Logo"
                  style={{
                    width: "100%",
                    height: "100%",
                    objectFit: "contain",
                    padding: "2px",
                  }}
                />
              </div>
              <div>
                <strong>{staffName}</strong>
                <small>
                  {setup ? "بانتظار إعداد النظام" : statusLabels[role]}
                </small>
              </div>
              {!setup && (
                <>
                  <a
                    className="sidebar-account-link"
                    href="/account"
                    aria-label="إعدادات الحساب"
                    title="إعدادات الحساب"
                  >
                    <Settings size={18} aria-hidden="true" />
                  </a>
                  <LogoutForm>
                    <LogOut size={18} />
                  </LogoutForm>
                </>
              )}
            </div>
          </div>
        </aside>
        {mobile && <div className="overlay" onClick={() => setMobile(false)} />}
        <div className="main-shell">
          <header className="topbar">
            <div className="breadcrumb">
              <button
                className="mobile-menu icon-button"
                onClick={() => setMobile(!mobile)}
                aria-label="القائمة"
              >
                <Menu />
              </button>
              <span>{centerName}</span>
              <ChevronLeft size={14} />
              <strong>{pageTitle}</strong>
            </div>
            <div className="header-tools">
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
              <span className="avatar blue small-avatar" aria-hidden="true" />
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
                  {canManage && due(a) > 0 && (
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
            <p className="form-note">
              المواعيد والأرصدة لشهر {month}، مع هامش أسبوع للجدولة. جدول
              الدفعات: الصفحة {paymentPage} (حتى 50 دفعة). الإجماليات من قاعدة
              البيانات، وتصدير الدفعات يشمل كامل الشهر المختار.
            </p>
            {setup && (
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
            <div
              className={
                "page-heading" + (page === "dashboard" ? " dashboard-hero" : "")
              }
            >
              <div>
                {page !== "dashboard" && (
                  <button
                    className="secondary"
                    onClick={() => navigate("dashboard")}
                    style={{
                      marginBottom: "15px",
                      padding: "6px 12px",
                      fontSize: "12px",
                    }}
                  >
                    ← العودة للرئيسية
                  </button>
                )}
                <span className="eyebrow">
                  {page === "dashboard"
                    ? "رعاية باهتمام، وإدارة بثقة"
                    : centerName}
                </span>
                <h1 className={page === "dashboard" ? "welcome-title" : undefined}>
                  {page === "dashboard"
                    ? role === "admin"
                      ? "مرحبًا بكِ يا مديرة المركز"
                      : role === "reception"
                        ? "مرحبًا بكِ"
                        : "أهلاً بك في إدراك"
                    : pageTitle}
                </h1>
                <p>
                  {page === "dashboard"
                    ? "إليك نظرة على يومك في المركز. لنصنع معًا فرقًا جديدًا."
                    : page === "appointments"
                      ? "كل جلسة هي خطوة للأمام. نظّم مواعيدك من مكان واحد."
                      : page === "patients"
                        ? "ملفات مترابطة، ومتابعة أكثر اهتمامًا لكل ملف."
                        : "مساحة منظمة لمتابعة العمل والعناية بالتفاصيل."}
                </p>
              </div>
              <div className="heading-actions">
                {page === "dashboard" && admin && (
                  <button
                    className="secondary"
                    onClick={() => navigate("reports")}
                  >
                    <Download size={16} /> التقارير
                  </button>
                )}
                {canManage &&
                  [
                    "dashboard",
                    "appointments",
                    "patients",
                    "payments",
                  ].includes(page) && (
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
            </div>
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
          <div
            role="status"
            aria-live="polite"
            aria-atomic="true"
            className="toast"
          >
            <Check size={18} />
            {toast}
            <button
              className="icon-button"
              onClick={() => setToast("")}
              aria-label="إغلاق الإشعار"
              title="إغلاق الإشعار"
            >
              <X size={15} aria-hidden="true" />
            </button>
          </div>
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
