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
export default function PaymentsPage() {
  const {
    paymentPage,
    paymentCount,
    changePaymentPage,
    page,
    setForm,
    canManage,
    money,
    payments,
    activeAppts,
    due,
    totalDue,
    dailyRevenue,
    open,
    appointmentName,
    paymentTable,
  } = useWorkspaceContext();
  return (
    <>
      {page === "payments" && canManage && (
        <>
          <div className="stats-grid three">
            <Stat
              title="تحصيلات اليوم"
              value={money(dailyRevenue)}
              icon={Wallet}
              color="green"
              detail="الدفعات المسجلة اليوم"
            />
            <Stat
              title="إجمالي التحصيل"
              value={money(payments.reduce((s, p) => s + Number(p.amount), 0))}
              icon={CreditCard}
              color="blue"
              detail="دفعات الصفحة الحالية"
            />
            <Stat
              title="أرصدة مستحقة"
              value={money(totalDue)}
              icon={Clock}
              color="pink"
              detail="المواعيد غير الملغاة"
            />
          </div>
          <section className="panel">
            <div className="panel-title">
              <h2>المواعيد غير المسددة</h2>
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>صاحب الملف</th>
                    <th>الموعد</th>
                    <th>الرسوم</th>
                    <th>المتبقي</th>
                    <th></th>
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
                        <td>
                          <strong className="pink-text">{money(due(a))}</strong>
                        </td>
                        <td>
                          <button
                            className="link"
                            onClick={() => {
                              open("payments");
                              setForm({
                                appointment_id: a.id,
                                amount: due(a),
                                method: "cash",
                                idempotency_key: crypto.randomUUID(),
                              });
                            }}
                          >
                            تسجيل دفعة
                          </button>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
            {!activeAppts.some((a) => due(a) > 0) && (
              <p className="muted activity-empty">لا توجد مستحقات غير مسددة.</p>
            )}
          </section>
          <section className="panel">
            <div className="panel-title">
              <h2>سجل المدفوعات — {paymentCount} دفعة</h2>
              <div>
                <button
                  className="secondary"
                  disabled={paymentPage <= 1}
                  onClick={() => changePaymentPage(paymentPage - 1)}
                >
                  السابق
                </button>
                <span> صفحة {paymentPage} </span>
                <button
                  className="secondary"
                  disabled={paymentPage * 50 >= paymentCount}
                  onClick={() => changePaymentPage(paymentPage + 1)}
                >
                  التالي
                </button>
              </div>
            </div>
            {paymentTable(payments)}
          </section>
        </>
      )}
    </>
  );
}
