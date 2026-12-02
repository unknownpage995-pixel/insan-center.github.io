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
export default function ReportsPage() {
  const {
    profile,
    month,
    loadMonth,
    page,
    reportMonth,
    setReportMonth,
    data,
    admin,
    money,
    patients,
    payments,
    indexes,
    activeAppts,
    due,
    totalDue,
    monthAppts,
    appointmentName,
    appointmentTable,
    exportExcel,
  } = useWorkspaceContext();
  return (
    <>
      {page === "reports" && admin && (
        <>
          <section className="panel profile-panel">
            <div className="panel-title">
              <div>
                <h2>تقارير المركز</h2>
                <p>
                  إحصائيات الفترة المحددة من السجلات الفعلية. التقارير المالية
                  حسب تاريخ الدفع.
                </p>
              </div>
              <div className="heading-actions">
                <input
                  type="month"
                  value={reportMonth}
                  onChange={(e) => {
                    setReportMonth(e.target.value);
                    loadMonth(e.target.value);
                  }}
                />
                <button className="secondary" onClick={exportExcel}>
                  <Download size={16} />
                  Excel
                </button>
                <button className="primary" onClick={() => window.print()}>
                  <FileText size={16} />
                  طباعة / PDF
                </button>
              </div>
            </div>
          </section>
          <div className="stats-grid">
            <Stat
              title="مواعيد الشهر"
              value={monthAppts.length}
              icon={CalendarDays}
              color="blue"
              detail="جميع حالات المواعيد"
            />
            <Stat
              title="نسبة الحضور"
              value={`${monthAppts.filter((a) => ["present", "absent", "excused"].includes(a.attendance)).length ? Math.round((monthAppts.filter((a) => a.attendance === "present").length / monthAppts.filter((a) => ["present", "absent", "excused"].includes(a.attendance)).length) * 100) : 0}٪`}
              icon={Check}
              color="green"
              detail="من سجلات الحضور المحسومة"
            />
            <Stat
              title="حالات الغياب"
              value={monthAppts.filter((a) => a.attendance === "absent").length}
              icon={Clock}
              color="pink"
              detail="خلال الشهر المحدد"
            />
            <Stat
              title="إيرادات الشهر"
              value={money(
                payments
                  .filter((p) =>
                    localDate(p.created_at).startsWith(reportMonth),
                  )
                  .reduce((s, p) => s + Number(p.amount), 0),
              )}
              icon={Wallet}
              color="yellow"
              detail="الدفعات المستلمة خلال الشهر"
            />
          </div>
          <section className="panel">
            <div className="panel-title">
              <h2>أداء الأخصائيين وعبء العمل</h2>
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>الأخصائي</th>
                    <th>المواعيد</th>
                    <th>مكتملة</th>
                    <th>حضور</th>
                    <th>غياب</th>
                    <th>دقائق العمل</th>
                  </tr>
                </thead>
                <tbody>
                  {data("specialists").map((s) => {
                    const rows = indexes.bySpecialist.get(s.id) || [];
                    return (
                      <tr key={s.id}>
                        <td>{s.full_name}</td>
                        <td>{rows.length}</td>
                        <td>
                          {rows.filter((a) => a.status === "completed").length}
                        </td>
                        <td>
                          {
                            rows.filter((a) => a.attendance === "present")
                              .length
                          }
                        </td>
                        <td>
                          {rows.filter((a) => a.attendance === "absent").length}
                        </td>
                        <td>
                          {rows
                            .filter((a) => a.status === "completed")
                            .reduce((n, a) => n + a.duration, 0)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
          <section className="panel">
            <div className="panel-title">
              <h2>استخدام الخدمات</h2>
            </div>
            <div className="service-report">
              {data("services").map((s) => (
                <div key={s.id}>
                  <span>{s.name}</span>
                  <div className="progress">
                    <i
                      style={{
                        width: `${monthAppts.length ? (monthAppts.filter((a) => a.service_id === s.id).length / monthAppts.length) * 100 : 0}%`,
                      }}
                    />
                  </div>
                  <b>
                    {monthAppts.filter((a) => a.service_id === s.id).length}
                  </b>
                </div>
              ))}
            </div>
          </section>
          <section className="panel">
            <div className="panel-title">
              <h2>حضور الأطفال والأهالي</h2>
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>صاحب الملف</th>
                    <th>الجلسات</th>
                    <th>حضور</th>
                    <th>غياب</th>
                    <th>بعذر</th>
                  </tr>
                </thead>
                <tbody>
                  {patients
                    .filter((p) =>
                      monthAppts.some((a) => a.patient_id === p.id),
                    )
                    .map((p) => {
                      const rows = monthAppts.filter(
                        (a) => a.patient_id === p.id,
                      );
                      return (
                        <tr key={p.id}>
                          <td>{p.full_name}</td>
                          <td>{rows.length}</td>
                          <td>
                            {
                              rows.filter((a) => a.attendance === "present")
                                .length
                            }
                          </td>
                          <td>
                            {
                              rows.filter((a) => a.attendance === "absent")
                                .length
                            }
                          </td>
                          <td>
                            {
                              rows.filter((a) => a.attendance === "excused")
                                .length
                            }
                          </td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>
          </section>
          <section className="panel">
            <div className="panel-title">
              <h2>الأرصدة المستحقة · الشهر المعروض</h2>
              <strong>{money(totalDue)}</strong>
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>صاحب الملف</th>
                    <th>الموعد</th>
                    <th>الرسوم</th>
                    <th>المدفوع</th>
                    <th>المتبقي</th>
                  </tr>
                </thead>
                <tbody>
                  {activeAppts
                    .filter((a) => due(a) > 0)
                    .map((a) => (
                      <tr key={a.id}>
                        <td>{appointmentName(a)}</td>
                        <td>{dateLabel(a.starts_at)}</td>
                        <td>{money(a.fee)}</td>
                        <td>{money(Number(a.fee) - due(a))}</td>
                        <td>{money(due(a))}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </section>
          <section className="panel">
            <div className="panel-title">
              <h2>سجل المواعيد الشهري</h2>
              <span>{reportMonth}</span>
            </div>
            {appointmentTable(monthAppts)}
          </section>
        </>
      )}
    </>
  );
}
