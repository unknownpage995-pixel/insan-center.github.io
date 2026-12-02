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
import dynamic from "next/dynamic";
import { useWorkspace } from "./use-workspace";
import { WorkspaceContext } from "./workspace-context";
const DashboardPage = dynamic(() => import("@/components/pages/dashboard"));
const PatientsPage = dynamic(() => import("@/components/pages/patients"));
const AppointmentsPage = dynamic(
  () => import("@/components/pages/appointments"),
);
const CatalogPage = dynamic(() => import("@/components/pages/catalog"));
const PaymentsPage = dynamic(() => import("@/components/pages/payments"));
const ReportsPage = dynamic(() => import("@/components/pages/reports"));
const HelpPage = dynamic(() => import("@/components/pages/help"));
const SettingsPage = dynamic(() => import("@/components/pages/settings"));
const EditorPage = dynamic(() => import("@/components/modals/editor"));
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
  } = value;
  return (
    <WorkspaceContext.Provider value={value}>
      <div className="app-shell">
        <aside className={"sidebar " + (mobile ? "open" : "")}>
          <a className="brand" href="/">
            <img
              className="brand-image"
              src={center?.logo_url || "/brand/idrak-symbol.webp"}
              alt="شعار مركز إدراك"
              width={50}
              height={56}
            />
            <div>
              <strong className="brand-center-name">{centerName}</strong>
              <small>{center?.tagline || "من الإدراك تبدأ الرحلة"}</small>
            </div>
          </a>
          <div className="workspace-tag">
            <span className="green-dot" /> نظام إدارة المركز <span>V 1.0</span>
          </div>
          <span className="nav-label">مساحة العمل</span>
          <nav>
            {nav
              .filter(
                ([id]) =>
                  !(
                    role === "reception" && ["reports", "settings"].includes(id)
                  ),
              )
              .map(([id, label, Icon]) => (
                <button
                  key={id}
                  className={page === id ? "active" : ""}
                  onClick={() => navigate(id)}
                >
                  <Icon size={20} />
                  <span>{label}</span>
                  {id === "appointments" && daily.length > 0 && (
                    <b>{daily.length}</b>
                  )}
                  {page === id && <span className="active-dot" />}
                </button>
              ))}
          </nav>
          <div className="sidebar-bottom">
            <div className="care-note">
              <div className="care-icon">
                <Heart size={23} />
                <span>+</span>
              </div>
              <strong>كل خطوة صغيرة، أثر كبير</strong>
              <p>معًا نصنع فرصًا أفضل للتعلّم والنمو.</p>
            </div>
            <div className="secure-note">
              <ShieldCheck size={15} /> بيئة آمنة · بيانات محمية
            </div>
            <div className="staff">
              <div className="avatar blue">
                {profile?.full_name?.slice(0, 1) || "إ"}
              </div>
              <div>
                <strong>{profile?.full_name || "فريق مركز إدراك"}</strong>
                <small>
                  {setup ? "بانتظار إعداد النظام" : statusLabels[role]}
                </small>
              </div>
              {!setup && (
                <LogoutForm>
                  <LogOut size={18} />
                </LogoutForm>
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
              <span>مساحة العمل</span>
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
              <span className="avatar blue small-avatar">
                {profile?.full_name?.slice(0, 1) || "إ"}
              </span>
            </div>
          </header>
          {notifications && (
            <div className="notification-panel">
              <h3>
                التنبيهات الداخلية{" "}
                <button
                  className="icon-button"
                  onClick={() => setNotifications(false)}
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
              المواعيد والأرصدة المعروضة لشهر {month} فقط. الدفعات: الصفحة{" "}
              {paymentPage} (حتى 50 دفعة). التقارير والتصدير تخص البيانات
              المحمّلة، وليست إجمالي المركز.
            </p>
            {setup && (
              <div className="setup-banner">
                <ShieldCheck size={19} />
                <span>
                  <strong>مساحة النظام جاهزة للإعداد</strong> — اربط Supabase
                  وطبّق الترحيل لتفعيل الدخول والحفظ. لا توجد بيانات تجريبية.
                </span>
                <a href="/login">
                  تسجيل الدخول <ArrowLeft size={14} />
                </a>
              </div>
            )}
            {loadError && (
              <div className="alert">
                تعذّر تحميل بعض البيانات. تحقق من تطبيق الترحيل وصلاحيات الحساب؛
                قد تكون الإحصائيات غير مكتملة.
              </div>
            )}
            <div className="page-heading">
              <div>
                <span className="eyebrow">
                  {page === "dashboard"
                    ? "رعاية باهتمام، وإدارة بثقة"
                    : centerName}
                </span>
                <h1>
                  {page === "dashboard"
                    ? `أهلاً بك${profile ? "، " + profile.full_name.split(" ")[0] : " في إدراك"}`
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
                {canManage && ["services", "specialists"].includes(page) && (
                  <button className="primary" onClick={() => open(page)}>
                    <Plus size={18} />
                    إضافة {page === "services" ? "خدمة" : "أخصائي"}
                  </button>
                )}
              </div>
            </div>
            {page === "dashboard" && <DashboardPage />}

            {page === "patients" && <PatientsPage />}
            {page === "appointments" && <AppointmentsPage />}
            {["specialists", "services"].includes(page) && <CatalogPage />}
            {page === "payments" && <PaymentsPage />}
            {page === "reports" && <ReportsPage />}
            {page === "help" && <HelpPage />}
            {page === "settings" && <SettingsPage />}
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
          <div role="status" className="toast">
            <Check size={18} />
            {toast}
            <button className="icon-button" onClick={() => setToast("")}>
              <X size={15} />
            </button>
          </div>
        )}
        <EditorPage />
      </div>
    </WorkspaceContext.Provider>
  );
}
