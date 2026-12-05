"use client";
import PatientFiles from "../patient-files";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Skeleton,
  Table,
  Toolbar,
} from "@/components/ui/primitives";
import { useWorkspaceContext } from "@/components/workspace-context";
import { dateLabel, time, type Row } from "@/components/workspace-shared";
import { formatNumber } from "@/lib/format";
import { whatsappLink } from "@/lib/messages";
import {
  ArrowLeft,
  ChevronLeft,
  MessageCircle,
  Users,
} from "lucide-react";
import { useState } from "react";
export default function PatientsPage() {
  const {
    setup,
    refreshing,
    find,
    profile,
    page,
    search,
    setSearch,
    setForm,
    selected,
    setSelected,
    canOperate,
    money,
    patients,
    appointments,
    payments,
    indexes,
    activeAppts,
    due,
    centerName,
    open,
    appointmentTable,
    paymentTable,
  } = useWorkspaceContext();
  const [statusFilter, setStatusFilter] = useState("all");
  const [beneficiaryFilter, setBeneficiaryFilter] = useState("all");
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 10;
  const filteredPatients = patients.filter((patient) => {
    const matchesSearch = [
      patient.full_name,
      patient.phone,
      patient.guardian_name,
    ].some((value) => value?.includes(search));
    const matchesStatus =
      statusFilter === "all" ||
      (statusFilter === "active" ? patient.active : !patient.active);
    const matchesBeneficiary =
      beneficiaryFilter === "all" ||
      patient.beneficiary_type === beneficiaryFilter;
    return matchesSearch && matchesStatus && matchesBeneficiary;
  });
  const pageCount = Math.max(1, Math.ceil(filteredPatients.length / pageSize));
  const visiblePage = Math.min(currentPage, pageCount);
  const visiblePatients = filteredPatients.slice(
    (visiblePage - 1) * pageSize,
    visiblePage * pageSize,
  );
  const patientAppointments = selected
    ? appointments
        .filter(
          (appointment) =>
            appointment.patient_id === selected.id &&
            !["cancelled", "rescheduled"].includes(appointment.status),
        )
        .sort((a, b) => a.starts_at.localeCompare(b.starts_at))
    : [];
  const whatsappAppointment =
    patientAppointments.find(
      (appointment) => new Date(appointment.starts_at) >= new Date(),
    );
  let patientWhatsAppUrl = "";
  let patientWhatsAppError = "";
  if (selected?.communication_consent) {
    try {
      const appointmentDetails = whatsappAppointment
        ? `الموعد: ${dateLabel(whatsappAppointment.starts_at)} الساعة ${time(whatsappAppointment.starts_at)}${find("services", whatsappAppointment.service_id)?.name ? `، الخدمة: ${find("services", whatsappAppointment.service_id)?.name}` : ""}.`
        : "للاستفسار عن ملفكم لدى المركز.";
      patientWhatsAppUrl = whatsappLink(
        selected.phone,
        `السلام عليكم ${selected.guardian_name}، نود التواصل بشأن ${selected.full_name} لدى ${centerName}. ${appointmentDetails}`,
      );
    } catch (error: unknown) {
      patientWhatsAppError =
        error instanceof Error ? error.message : "راجع رقم هاتف ولي الأمر.";
    }
  }
  return (
    <>
      {page === "patients" &&
        (selected ? (
          <>
            <PatientFiles
              key={selected.id}
              patientId={selected.id}
              setup={setup}
            />
            <section className="panel profile-panel">
              <button className="link" onClick={() => setSelected(null)}>
                العودة إلى الملفات <ArrowLeft size={15} />
              </button>
              <h2>{selected.full_name}</h2>
              <div className="profile-details">
                <div>
                  الجنس
                  <strong>
                    {
                      (
                        {
                          male: "ذكر",
                          female: "أنثى",
                          unspecified: "غير محدد",
                        } as Row
                      )[selected.gender || "unspecified"]
                    }
                  </strong>
                </div>
                <div>
                  المنطقة / العنوان
                  <strong>{selected.address || "غير مسجل"}</strong>
                </div>
                <div>
                  الخدمة المطلوبة
                  <strong>
                    {find("services", selected.requested_service_id)?.name ||
                      "غير محددة"}
                  </strong>
                </div>
                <div>
                  الأخصائي المسؤول
                  <strong>
                    {find("specialists", selected.responsible_specialist_id)
                      ?.full_name || "غير محدد"}
                  </strong>
                </div>
                <div>
                  إيميل ولي الأمر
                  <strong dir="ltr">
                    {selected.guardian_email || "غير مسجل"}
                  </strong>
                </div>
                <div>
                  موافقة التواصل
                  <strong>
                    {selected.communication_consent ? "مسجلة" : "غير مسجلة"}
                  </strong>
                </div>
              </div>
              <p>رقم الملف: {selected.id}</p>
              <div className="heading-actions">
                {patientWhatsAppUrl ? (
                  <a
                    className="primary"
                    href={patientWhatsAppUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <MessageCircle size={17} />
                    فتح WhatsApp لولي الأمر
                  </a>
                ) : (
                  <button disabled>
                    {selected.communication_consent
                      ? patientWhatsAppError
                      : "يلزم تسجيل موافقة التواصل"}
                  </button>
                )}
              </div>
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
                {canOperate && (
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
              {canOperate && (
                <>
                  <p>
                    ملاحظات إدارية: {selected.administrative_notes || "لا توجد"}
                  </p>
                  <button
                    disabled={setup}
                    title={setup ? "اربط Supabase لتفعيل الإضافة" : undefined}
                    className="secondary"
                    onClick={() => open("patients", selected)}
                  >
                    تعديل الملف
                  </button>{" "}
                  <button
                    disabled={setup}
                    title={setup ? "اربط Supabase لتفعيل الإضافة" : undefined}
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
            {canOperate && (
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
          <Card className="panel">
            <Toolbar
              search={search}
              setSearch={(value) => {
                setCurrentPage(1);
                setSearch(value);
              }}
              placeholder="ابحث باسم صاحب الملف أو رقم الهاتف..."
              count={filteredPatients.length}
            />
            <div className="filters">
              <select
                aria-label="تصفية حالة الملف"
                value={statusFilter}
                onChange={(event) => {
                  setCurrentPage(1);
                  setStatusFilter(event.target.value);
                }}
              >
                <option value="all">جميع الحالات</option>
                <option value="active">نشط</option>
                <option value="archived">مؤرشف</option>
              </select>
              <select
                aria-label="تصفية نوع الملف"
                value={beneficiaryFilter}
                onChange={(event) => {
                  setCurrentPage(1);
                  setBeneficiaryFilter(event.target.value);
                }}
              >
                <option value="all">جميع أنواع الملفات</option>
                <option value="child">طفل / طفلة</option>
                <option value="adult">ولي أمر / فرد بالغ</option>
                <option value="family">أسرة</option>
              </select>
              {canOperate && (
                <Button
                  variant="primary"
                  disabled={setup}
                  title={setup ? "اربط Supabase لتفعيل الإضافة" : undefined}
                  onClick={() => open("patients")}
                >
                  <Users size={17} aria-hidden="true" />
                  إضافة ملف
                </Button>
              )}
            </div>
            {refreshing ? (
              <Skeleton label="جارٍ تحديث ملفات الأطفال والأهالي" />
            ) : filteredPatients.length ? (
              <>
                <Table>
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
                    {visiblePatients.map((p) => (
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
                            <Badge tone={p.active ? "success" : "warning"}>
                              {p.active ? "نشط" : "مؤرشف"}
                            </Badge>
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
                </Table>
                <div
                  className="toolbar"
                  aria-label="ترقيم صفحات ملفات الأطفال والأهالي"
                >
                  <span className="muted">
                    الصفحة {formatNumber(visiblePage)} من{" "}
                    {formatNumber(pageCount)}
                  </span>
                  <div className="heading-actions">
                    <Button
                      variant="secondary"
                      disabled={visiblePage <= 1}
                      onClick={() =>
                        setCurrentPage((page) => Math.max(1, page - 1))
                      }
                    >
                      السابق
                    </Button>
                    <Button
                      variant="secondary"
                      disabled={visiblePage >= pageCount}
                      onClick={() =>
                        setCurrentPage((page) =>
                          Math.min(pageCount, page + 1),
                        )
                      }
                    >
                      التالي
                    </Button>
                  </div>
                </div>
              </>
            ) : (
              <EmptyState
                icon={Users}
                title="لكل طفل وأسرة رحلة تستحق الاهتمام"
                text={
                  search || statusFilter !== "all" || beneficiaryFilter !== "all"
                    ? "لا توجد ملفات مطابقة. غيّر البحث أو عوامل التصفية."
                    : "أضف أول ملف لتبدأ متابعة المواعيد والمدفوعات في مكان واحد."
                }
                action={
                  search || statusFilter !== "all" || beneficiaryFilter !== "all"
                    ? () => {
                        setSearch("");
                        setStatusFilter("all");
                        setBeneficiaryFilter("all");
                        setCurrentPage(1);
                      }
                    : canOperate
                      ? () => open("patients")
                      : undefined
                }
                label={
                  search || statusFilter !== "all" || beneficiaryFilter !== "all"
                    ? "مسح عوامل التصفية"
                    : "إضافة ملف"
                }
              />
            )}
          </Card>
        ))}
    </>
  );
}
