"use client";
import { Stat } from "@/components/ui/primitives";
import { useWorkspaceContext } from "@/components/workspace-context";
import {
dateLabel,
days,
localDate,
time
} from "@/components/workspace-shared";
import {
Activity,
ArrowLeft,
ArrowUpLeft,
CalendarDays,
ChartNoAxesCombined,
Check,
CheckCheck,
ChevronLeft,
Clock,
CreditCard,
ShieldCheck,
SlidersHorizontal,
Stethoscope,
Users,
Wallet
} from "lucide-react";
import { formatNumber } from "@/lib/format";
export default function DashboardPage() {
  const {
    setup,
    month,
    router,
    pathname,
    params,
    page,
    data,
    canOperate,
    admin,
    today,
    money,
    find,
    patients,
    appointments,
    payments,
    daily,
    activeAppts,
    totalDue,
    dailyRevenue,
    navigate,
    open,
    appointmentTable,
  } = useWorkspaceContext();
  return (
    <>
      {page === "dashboard" && (
        <>
          {admin && (
            <section className="getting-started">
              <div>
                <strong>تهيئة المركز</strong>
                <small>
                  ابدئي بالخدمات والفريق، ثم أضيفي أول ملف ونظّمي الموعد.
                </small>
              </div>
              <div className="start-steps">
                {[
                  {
                    id: "services",
                    label: `${formatNumber(1)}. الخدمات والأسعار`,
                    done: data("services").some(
                      (s) => s.active && s.price !== null,
                    ),
                  },
                  {
                    id: "specialists",
                    label: `${formatNumber(2)}. الفريق والدوام`,
                    done: data("specialists").some(
                      (s) =>
                        s.active &&
                        data("working_hours").some(
                          (w) => w.specialist_id === s.id,
                        ),
                    ),
                  },
                  {
                    id: "patients",
                    label: `${formatNumber(3)}. الأطفال والأهالي`,
                    done: patients.length > 0,
                  },
                  {
                    id: "appointments",
                    label: `${formatNumber(4)}. أول موعد`,
                    done: appointments.length > 0,
                  },
                ].map((step) => (
                  <button
                    key={step.id}
                    onClick={() => navigate(step.id)}
                    className={step.done ? "done" : ""}
                  >
                    {step.done ? (
                      <Check size={15} />
                    ) : (
                      <span className="step-circle" />
                    )}
                    {step.label}
                    <ChevronLeft size={13} />
                  </button>
                ))}
              </div>
              <button className="link" onClick={() => navigate("help")}>
                اشرح لي الطريقة <ArrowLeft size={14} />
              </button>
            </section>
          )}
          <div className="overview-label">
            <span>
              <span className="green-dot" /> ملخص أداء المركز
            </span>
            <small>
              مؤشرات اليوم والشهر <Activity size={13} />
            </small>
          </div>
          <div className="stats-grid">
            <Stat
              title="مواعيد اليوم"
              value={daily.length}
              icon={CalendarDays}
              color="blue"
              detail={`${formatNumber(daily.filter((a) => ["scheduled", "confirmed"].includes(a.status)).length)} مواعيد بانتظار الجلسة`}
              hint="هذا اليوم"
              empty={
                daily.length
                  ? undefined
                  : {
                      message: "لا توجد مواعيد لهذا اليوم بعد",
                      actionLabel: "حجز موعد",
                      onAction: () => open("appointments"),
                    }
              }
            />
            <Stat
              title="إجمالي الملفات"
              value={patients.filter((p) => p.active).length}
              icon={Users}
              color="pink"
              detail="ملفات نشطة مسجلة في المركز"
              hint="ملف نشط"
              empty={
                patients.some((patient) => patient.active)
                  ? undefined
                  : {
                      message: "لا توجد ملفات نشطة بعد",
                      actionLabel: "إضافة ملف",
                      onAction: () => open("patients"),
                    }
              }
            />
            <Stat
              title="الجلسات المكتملة"
              value={daily.filter((a) => a.status === "completed").length}
              icon={CheckCheck}
              color="green"
              detail={`${formatNumber(daily.filter((a) => a.attendance === "absent").length)} حالات غياب اليوم`}
              hint="هذا اليوم"
              empty={
                daily.some((appointment) => appointment.status === "completed")
                  ? undefined
                  : {
                      message: "لم تُسجّل جلسات مكتملة اليوم",
                      actionLabel: "عرض المواعيد",
                      onAction: () => navigate("appointments"),
                    }
              }
            />
            <Stat
              title={canOperate ? "تحصيلات اليوم" : "الأخصائيون النشطون"}
              value={
                canOperate
                  ? money(dailyRevenue)
                  : data("specialists").filter((s) => s.active).length
              }
              icon={canOperate ? Wallet : Stethoscope}
              color="yellow"
              detail={
                canOperate ? "دفعات مسجلة ومؤكدة" : "فريق الرعاية والتمكين"
              }
              hint={canOperate ? "التحصيل المالي" : "فريق المركز"}
              empty={
                canOperate && dailyRevenue === 0
                  ? {
                      message: "لا توجد تحصيلات مسجلة اليوم",
                      actionLabel: "تسجيل دفعة",
                      onAction: () => open("payments"),
                    }
                  : undefined
              }
            />
          </div>
          <div className="dashboard-columns">
            <section className="panel chart-panel">
              <div className="panel-title">
                <div>
                  <h2>نشاط المواعيد</h2>
                  <p>متابعة الجلسات خلال الأيام السبعة الأخيرة</p>
                </div>
                <span className="subtle-select">
                  آخر {formatNumber(7)} أيام <ChevronLeft size={13} />
                </span>
              </div>
              {appointments.length ? (
                <>
                  <div className="chart-legend">
                    <span>
                      <i className="legend-blue" />
                      جميع المواعيد
                    </span>
                    <span>
                      <i className="legend-pink" />
                      الجلسات المكتملة
                    </span>
                  </div>
                  <div className="bar-chart">
                    <div className="chart-grid">
                      <span>{formatNumber(100)}٪</span>
                      <span>{formatNumber(75)}٪</span>
                      <span>{formatNumber(50)}٪</span>
                      <span>{formatNumber(25)}٪</span>
                      <span>{formatNumber(0)}</span>
                    </div>
                    {Array.from({ length: 7 }, (_, i) => {
                      const d = new Date();
                      d.setDate(d.getDate() - 6 + i);
                      const day = localDate(d);
                      const count = appointments.filter(
                        (a) => localDate(a.starts_at) === day,
                      ).length;
                      const complete = appointments.filter(
                        (a) =>
                          localDate(a.starts_at) === day &&
                          a.status === "completed",
                      ).length;
                      const max = Math.max(
                        1,
                        ...Array.from({ length: 7 }, (_, j) => {
                          const v = new Date();
                          v.setDate(v.getDate() - j);
                          return appointments.filter(
                            (a) => localDate(a.starts_at) === localDate(v),
                          ).length;
                        }),
                      );
                      return (
                        <div
                          className={"bar-group " + (i === 6 ? "current" : "")}
                          key={i}
                        >
                          <div
                            className="bar-columns"
                            title={`${count} موعد، ${complete} مكتمل`}
                          >
                            <div style={{ height: `${(count / max) * 100}%` }} />
                            <div
                              style={{ height: `${(complete / max) * 100}%` }}
                            />
                          </div>
                          <span>{days[new Date(day + "T12:00:00").getDay()]}</span>
                        </div>
                      );
                    })}
                  </div>
                  <div className="chart-footer">
                    <span>
                      <Activity size={15} /> أرقام حقيقية، رؤية أوضح
                    </span>
                    <strong>
                      {
                        appointments.filter((a) =>
                          localDate(a.starts_at).startsWith(today.slice(0, 7)),
                        ).length
                      }{" "}
                      <small>موعد هذا الشهر</small>
                    </strong>
                  </div>
                </>
              ) : (
                <div className="chart-empty">
                  <span className="chart-empty-icon">
                    <CalendarDays size={23} aria-hidden="true" />
                  </span>
                  <strong>سيظهر نشاط المواعيد هنا</strong>
                  <p>أضيفي أول موعد لتبدئي بمتابعة الجلسات خلال الأسبوع.</p>
                  <button type="button" onClick={() => open("appointments")}>
                    <CalendarDays size={16} aria-hidden="true" />
                    حجز أول موعد
                  </button>
                </div>
              )}
            </section>
            <section className="panel quick-panel">
              <div className="panel-title">
                <div>
                  <h2>إجراءات سريعة</h2>
                  <p>خطوتك التالية، على بُعد نقرة</p>
                </div>
                <span className="light-icon">
                  <SlidersHorizontal size={19} />
                </span>
              </div>
              <div className="quick-grid">
                {(canOperate
                  ? [
                      [
                        "patients",
                        "إضافة ملف",
                        "ملف ورعاية جديدة",
                        Users,
                        "pink",
                      ],
                      [
                        "appointments",
                        "حجز موعد",
                        "تنظيم جلسة جديدة",
                        CalendarDays,
                        "blue",
                      ],
                      [
                        "payments",
                        "تسجيل دفعة",
                        "متابعة مالية دقيقة",
                        CreditCard,
                        "yellow",
                      ],
                      [
                        "reports",
                        "عرض التقارير",
                        "رؤية أوضح للأداء",
                        ChartNoAxesCombined,
                        "green",
                      ],
                    ]
                  : [
                      [
                        "appointments",
                        "مواعيدي",
                        "جلساتك القادمة",
                        CalendarDays,
                        "blue",
                      ],
                      [
                        "patients",
                        "ملفات المستفيدين",
                        "متابعة الملفات",
                        Users,
                        "pink",
                      ],
                    ]
                )
                  .filter(([id]) => admin || id !== "reports")
                  .map(([id, title, desc, Icon, color]: any) => (
                    <button
                      disabled={setup}
                      title={setup ? "اربط Supabase لتفعيل الإضافة" : undefined}
                      key={id}
                      onClick={() =>
                        id === "reports" ? navigate(id) : open(id)
                      }
                    >
                      <span className={"quick-icon " + color}>
                        <Icon size={22} />
                      </span>
                      <strong>{title}</strong>
                      <small>{desc}</small>
                      <ArrowUpLeft size={14} className="quick-arrow" />
                    </button>
                  ))}
              </div>
            </section>
          </div>
          <div className="dashboard-bottom">
            <section className="panel appointments-panel">
              <div className="panel-title">
                <div>
                  <h2>
                    مواعيد اليوم
                    <span className="count">{formatNumber(daily.length)}</span>
                  </h2>
                  <p>جدول اليوم، رعاية في وقتها</p>
                </div>
                <button
                  className="link"
                  onClick={() => navigate("appointments")}
                >
                  جميع المواعيد <ArrowLeft size={15} />
                </button>
              </div>
              {appointmentTable(
                daily.sort((a, b) => a.starts_at.localeCompare(b.starts_at)),
                true,
              )}
            </section>
            <section className="panel day-summary">
              <div className="panel-title">
                <h2>نبض المركز</h2>
                <span className="light-icon">
                  <Activity size={19} />
                </span>
              </div>
              <div className="summary-row">
                <span className="quick-icon blue">
                  <Stethoscope size={19} />
                </span>
                <div>
                  الأخصائيون النشطون<small>فريق يصنع الفارق</small>
                </div>
                <strong>
                  {formatNumber(
                    data("specialists").filter((s) => s.active).length,
                  )}
                </strong>
              </div>
              <div className="summary-row">
                <span className="quick-icon pink">
                  <Clock size={19} />
                </span>
                <div>
                  المواعيد القادمة<small>جلسات مجدولة ومؤكدة</small>
                </div>
                <strong>
                  {
                    formatNumber(
                      activeAppts.filter(
                        (a) => new Date(a.starts_at) > new Date(),
                      ).length,
                    )
                  }
                </strong>
              </div>
              {canOperate && (
                <div className="balance-box">
                  <span>إجمالي الأرصدة المستحقة</span>
                  <strong>{money(totalDue)}</strong>
                  <button onClick={() => navigate("payments")}>
                    متابعة المستحقات <ArrowLeft size={14} />
                  </button>
                </div>
              )}
              <div className="tiny-note">
                <ShieldCheck size={15} /> خصوصية الأطفال والأهالي أولويتنا دائمًا
              </div>
            </section>
          </div>
          {admin && (
            <section className="panel activity-panel">
              <div className="panel-title">
                <h2>آخر نشاط في النظام</h2>
                <button
                  className="link"
                  onClick={() =>
                    router.push(pathname + "?auditPage=1&month=" + month)
                  }
                >
                  تحميل سجل التدقيق
                </button>
                <button
                  className="link"
                  disabled={
                    !params.get("auditPage") ||
                    Number(params.get("auditPage")) <= 1
                  }
                  onClick={() =>
                    router.push(
                      pathname +
                        "?auditPage=" +
                        (Number(params.get("auditPage")) - 1) +
                        "&month=" +
                        month,
                    )
                  }
                >
                  السابق
                </button>
                <button
                  className="link"
                  disabled={data("audit_logs").length < 50}
                  onClick={() =>
                    router.push(
                      pathname +
                        "?auditPage=" +
                        (Number(params.get("auditPage") || 1) + 1) +
                        "&month=" +
                        month,
                    )
                  }
                >
                  التالي
                </button>
                <span className="muted">سجل تدقيق آمن</span>
              </div>
              {data("audit_logs").length ? (
                data("audit_logs")
                  .slice(0, 5)
                  .map((a) => (
                    <div className="activity-row" key={a.id}>
                      <span className="green-dot" />
                      <span>
                        {find("profiles", a.actor_id)?.full_name || "النظام"} ·{" "}
                        {a.action} · {a.entity}
                      </span>
                      <small>
                        {dateLabel(a.created_at)} {time(a.created_at)}
                      </small>
                    </div>
                  ))
              ) : (
                <p className="muted activity-empty">
                  ستظهر هنا العمليات المسجلة بعد بدء استخدام النظام.
                </p>
              )}
            </section>
          )}
        </>
      )}
    </>
  );
}
