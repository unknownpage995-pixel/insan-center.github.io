"use client";
import { Stat } from "@/components/ui/primitives";
import { useWorkspaceContext } from "@/components/workspace-context";
import { dateLabel } from "@/components/workspace-shared";
import { formatNumber } from "@/lib/format";
import { Clock, CreditCard, Wallet } from "lucide-react";
export default function PaymentsPage() {
  const {
    setup,
    admin,
    paymentPage,
    paymentCount,
    changePaymentPage,
    page,
    setForm,
    canOperate,
    money,
    payments,
    finance,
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
      {page === "payments" && canOperate && (
        <>
          <div className="stats-grid three">
            <Stat
              title="تحصيلات اليوم"
              value={money(dailyRevenue)}
              icon={Wallet}
              color="green"
              detail="الدفعات المسجلة اليوم"
            />
            {admin && (
              <Stat
                title="إجمالي التحصيل"
                value={money(finance.all_total || 0)}
                icon={CreditCard}
                color="blue"
                detail="جميع الدفعات المسموحة للحساب"
              />
            )}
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
                            disabled={setup}
                            title={
                              setup ? "اربط Supabase لتفعيل الإضافة" : undefined
                            }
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
              <h2>سجل المدفوعات — {formatNumber(paymentCount)} دفعة</h2>
              <div>
                <button
                  className="secondary"
                  disabled={paymentPage <= 1}
                  onClick={() => changePaymentPage(paymentPage - 1)}
                >
                  السابق
                </button>
                <span> صفحة {formatNumber(paymentPage)} </span>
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
