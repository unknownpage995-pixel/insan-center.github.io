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
export default function PatientsPage() {
  const {
    profile,
    page,
    search,
    setSearch,
    setForm,
    selected,
    setSelected,
    canManage,
    money,
    patients,
    appointments,
    payments,
    indexes,
    activeAppts,
    due,
    open,
    appointmentTable,
    paymentTable,
  } = useWorkspaceContext();
  return (
    <>
      {page === "patients" &&
        (selected ? (
          <>
            <section className="panel profile-panel">
              <button className="link" onClick={() => setSelected(null)}>
                العودة إلى الملفات <ArrowLeft size={15} />
              </button>
              <h2>{selected.full_name}</h2>
              <p>رقم الملف: {selected.id}</p>
              <div className="profile-details">
                <div>
                  ولي الأمر / جهة التواصل
                  <strong>{selected.guardian_name}</strong>
                </div>
                <div>
                  الهاتف<strong dir="ltr">{selected.phone}</strong>
                </div>
                <div>
                  تاريخ الميلاد
                  <strong>{selected.date_of_birth || "غير مسجل"}</strong>
                </div>
                <div>
                  نوع الملف
                  <strong>
                    {
                      (
                        {
                          child: "طفل / طفلة",
                          adult: "ولي أمر / فرد بالغ",
                          family: "أسرة",
                        } as Row
                      )[selected.beneficiary_type || "child"]
                    }
                  </strong>
                </div>
                <div>
                  تاريخ التسجيل<strong>{dateLabel(selected.created_at)}</strong>
                </div>
                {canManage && (
                  <div>
                    الرصيد المستحق
                    <strong>
                      {money(
                        activeAppts
                          .filter((a) => a.patient_id === selected.id)
                          .reduce((s, a) => s + due(a), 0),
                      )}
                    </strong>
                  </div>
                )}
              </div>
              {canManage && (
                <>
                  <p>
                    ملاحظات إدارية: {selected.administrative_notes || "لا توجد"}
                  </p>
                  <button
                    className="secondary"
                    onClick={() => open("patients", selected)}
                  >
                    تعديل الملف
                  </button>{" "}
                  <button
                    className="primary"
                    onClick={() => {
                      open("appointments");
                      setForm({ patient_id: selected.id, duration: 45 });
                    }}
                  >
                    حجز موعد
                  </button>
                </>
              )}
            </section>
            <section className="panel">
              <div className="panel-title">
                <h2>سجل المواعيد</h2>
              </div>
              {appointmentTable(indexes.byPatient.get(selected.id) || [])}
            </section>
            {canManage && (
              <section className="panel">
                <div className="panel-title">
                  <h2>سجل الدفعات</h2>
                </div>
                {paymentTable(
                  payments.filter((p) => p.patient_id === selected.id),
                )}
              </section>
            )}
          </>
        ) : (
          <section className="panel">
            <Toolbar
              search={search}
              setSearch={setSearch}
              placeholder="ابحث باسم صاحب الملف أو رقم الهاتف..."
              count={patients.length}
            />
            {patients.filter((p) =>
              [p.full_name, p.phone, p.guardian_name].some((v) =>
                v?.includes(search),
              ),
            ).length ? (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>صاحب الملف / رقم الملف</th>
                      <th>ولي الأمر</th>
                      <th>رقم الهاتف</th>
                      <th>تاريخ التسجيل</th>
                      <th>الحالة</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {patients
                      .filter((p) =>
                        [p.full_name, p.phone, p.guardian_name].some((v) =>
                          v?.includes(search),
                        ),
                      )
                      .map((p) => (
                        <tr key={p.id}>
                          <td>
                            <button
                              className="person-link"
                              onClick={() => setSelected(p)}
                            >
                              <span className="avatar pink">
                                {p.full_name[0]}
                              </span>
                              <span>
                                {p.full_name}
                                <small>#{p.id.slice(0, 8)}</small>
                              </span>
                            </button>
                          </td>
                          <td>{p.guardian_name}</td>
                          <td dir="ltr">{p.phone}</td>
                          <td>{dateLabel(p.created_at)}</td>
                          <td>
                            <span
                              className={
                                "badge " +
                                (p.active ? "completed" : "cancelled")
                              }
                            >
                              {p.active ? "نشط" : "مؤرشف"}
                            </span>
                          </td>
                          <td>
                            <button
                              className="link"
                              onClick={() => setSelected(p)}
                            >
                              فتح الملف <ChevronLeft size={14} />
                            </button>
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <Empty
                icon={Users}
                title="لكل طفل وأسرة رحلة تستحق الاهتمام"
                text="أضف أول ملف لتبدأ متابعة المواعيد والمدفوعات في مكان واحد."
                action={canManage ? () => open("patients") : undefined}
                label="إضافة ملف"
              />
            )}
          </section>
        ))}
    </>
  );
}
