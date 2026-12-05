"use client";
import {
  Badge,
  Button,
  Card,
  Empty,
  Skeleton,
  Table,
  Toolbar,
} from "@/components/ui/primitives";
import { useWorkspaceContext } from "@/components/workspace-context";
import { days, type Row } from "@/components/workspace-shared";
import { csrfFetch } from "@/lib/client-request";
import { formatNumber } from "@/lib/format";
import {
  Clock,
  LoaderCircle,
  MoreHorizontal,
  Plus,
  Sparkles,
  Stethoscope,
  Trash2,
} from "lucide-react";
import { useState } from "react";
export default function CatalogPage() {
  const {
    setup,
    loadError,
    refreshing,
    page,
    search,
    setSearch,
    data,
    admin,
    money,
    find,
    open,
    write,
    setToast,
    router,
  } = useWorkspaceContext();
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [processingAction, setProcessingAction] = useState<
    "archive" | "delete" | null
  >(null);
  const [statusFilter, setStatusFilter] = useState("all");
  const [currentPage, setCurrentPage] = useState(1);
  const [workingHoursPage, setWorkingHoursPage] = useState(1);
  const pageSize = 10;
  const searchedRecords = data(page).filter((record) =>
    (record.full_name || record.name).includes(search),
  );
  const records =
    page === "specialists"
      ? searchedRecords.filter(
          (record) =>
            statusFilter === "all" ||
            (statusFilter === "active" ? record.active : !record.active),
        )
      : searchedRecords;
  const pageCount = Math.max(1, Math.ceil(records.length / pageSize));
  const visiblePage = Math.min(currentPage, pageCount);
  const visibleSpecialists = records.slice(
    (visiblePage - 1) * pageSize,
    visiblePage * pageSize,
  );
  const workingHours = data("working_hours");
  const workingHoursPageCount = Math.max(
    1,
    Math.ceil(workingHours.length / pageSize),
  );
  const visibleWorkingHoursPage = Math.min(
    workingHoursPage,
    workingHoursPageCount,
  );
  const visibleWorkingHours = workingHours.slice(
    (visibleWorkingHoursPage - 1) * pageSize,
    visibleWorkingHoursPage * pageSize,
  );

  async function archiveRecord(record: Row) {
    const recordName = record.full_name || record.name;
    if (
      !window.confirm(
        `هل تريدين أرشفة "${recordName}"؟ سيبقى السجل محفوظاً ولن يتم حذفه نهائياً.`,
      )
    ) {
      return;
    }

    setProcessingId(record.id);
    setProcessingAction("archive");
    try {
      await write(page, { ...record, active: false });
      setToast("تمت أرشفة السجل مع الاحتفاظ ببياناته.", "success");
    } catch (error: unknown) {
      setToast(
        error instanceof Error
          ? error.message
          : "تعذّرت أرشفة السجل. أعد المحاولة.",
        "error",
      );
    } finally {
      setProcessingId(null);
      setProcessingAction(null);
    }
  }

  async function deleteRecord(record: Row) {
    const recordName = record.full_name || record.name;
    if (
      !window.confirm(
        `سيؤدي حذف "${recordName}" إلى إزالة هذا السجل نهائيًا من قاعدة البيانات، ولا يمكن التراجع عن ذلك. وقد يُرفض الحذف إذا ارتبط السجل بمواعيد. هل تريد المتابعة؟`,
      )
    ) {
      return;
    }

    setProcessingId(record.id);
    setProcessingAction("delete");
    try {
      const response = await csrfFetch(
        `/api/${page}?id=${encodeURIComponent(record.id)}`,
        { method: "DELETE" },
      );
      const result: unknown = await response.json();
      if (!response.ok) {
        const message =
          typeof result === "object" &&
          result !== null &&
          "error" in result &&
          typeof result.error === "string"
            ? result.error
            : "تعذّر حذف السجل. أعد المحاولة.";
        throw new Error(message);
      }
      setToast("تم حذف السجل نهائياً.", "success");
      router.refresh();
    } catch (error: unknown) {
      setToast(
        error instanceof Error
          ? error.message
          : "تعذّر حذف السجل. أعد المحاولة.",
        "error",
      );
    } finally {
      setProcessingId(null);
      setProcessingAction(null);
    }
  }

  return (
    <>
      {["specialists", "services"].includes(page) &&
        (page === "specialists" ? (
          <>
            <Card className="panel">
              <Toolbar
                search={search}
                setSearch={(value) => {
                  setCurrentPage(1);
                  setSearch(value);
                }}
                placeholder="ابحث عن أخصائي..."
                count={records.length}
              />
              <div className="filters">
                <select
                  aria-label="تصفية حالة الأخصائي"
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
                {admin && (
                  <Button
                    variant="primary"
                    disabled={setup}
                    title={setup ? "اربط Supabase لتفعيل الإضافة" : undefined}
                    onClick={() => open("specialists")}
                  >
                    <Plus size={17} aria-hidden="true" />
                    إضافة أخصائي
                  </Button>
                )}
              </div>
              {refreshing ? (
                <Skeleton label="جارٍ تحديث قائمة الأخصائيين" />
              ) : records.length ? (
                <>
                  <Table>
                    <thead>
                      <tr>
                        <th>الأخصائي</th>
                        <th>التخصص</th>
                        <th>رقم الهاتف</th>
                        <th>أوقات العمل</th>
                        <th>الحالة</th>
                        {admin && <th>الإجراءات</th>}
                      </tr>
                    </thead>
                    <tbody>
                      {visibleSpecialists.map((specialist) => (
                        <tr key={specialist.id}>
                          <td>{specialist.full_name || specialist.name}</td>
                          <td>{specialist.specialty || "غير محدد"}</td>
                          <td dir="ltr">{specialist.phone || "—"}</td>
                          <td>
                            <div className="working-list">
                              {workingHours
                                .filter(
                                  (hours) =>
                                    hours.specialist_id === specialist.id,
                                )
                                .map((hours) => (
                                  <small key={hours.id}>
                                    {days[hours.day_of_week]} ·{" "}
                                    {hours.start_time.slice(0, 5)} —{" "}
                                    {hours.end_time.slice(0, 5)}
                                  </small>
                                ))}
                              {!workingHours.some(
                                (hours) =>
                                  hours.specialist_id === specialist.id,
                              ) && <span className="muted">غير محدد</span>}
                            </div>
                          </td>
                          <td>
                            <Badge
                              tone={
                                specialist.active ? "success" : "warning"
                              }
                            >
                              {specialist.active ? "نشط" : "مؤرشف"}
                            </Badge>
                          </td>
                          {admin && (
                            <td>
                              <div className="catalog-actions">
                                <Button
                                  variant="secondary"
                                  disabled={setup || processingId !== null}
                                  title={
                                    setup
                                      ? "اربط Supabase لتفعيل الإضافة"
                                      : undefined
                                  }
                                  onClick={() =>
                                    open("specialists", specialist)
                                  }
                                >
                                  تعديل
                                </Button>
                                <details className="catalog-menu">
                                  <summary
                                    aria-label={`خيارات ${specialist.full_name || specialist.name}`}
                                    title="خيارات إضافية"
                                  >
                                    <MoreHorizontal aria-hidden="true" />
                                  </summary>
                                  <div className="catalog-menu-items">
                                    <button
                                      type="button"
                                      disabled={
                                        setup ||
                                        !specialist.active ||
                                        processingId !== null
                                      }
                                      className="catalog-menu-item"
                                      onClick={() =>
                                        void archiveRecord(specialist)
                                      }
                                    >
                                      {processingId === specialist.id &&
                                      processingAction === "archive" ? (
                                        <LoaderCircle
                                          size={16}
                                          className="spinner"
                                          aria-hidden="true"
                                        />
                                      ) : null}
                                      {processingId === specialist.id &&
                                      processingAction === "archive"
                                        ? "جارٍ الحفظ..."
                                        : "أرشفة"}
                                    </button>
                                    <button
                                      type="button"
                                      disabled={
                                        setup || processingId !== null
                                      }
                                      className="catalog-menu-item"
                                      aria-label={`حذف ${specialist.full_name || specialist.name} نهائيًا`}
                                      onClick={() =>
                                        void deleteRecord(specialist)
                                      }
                                    >
                                      {processingId === specialist.id &&
                                      processingAction === "delete" ? (
                                        <LoaderCircle
                                          size={16}
                                          className="spinner"
                                          aria-hidden="true"
                                        />
                                      ) : (
                                        <Trash2
                                          size={16}
                                          aria-hidden="true"
                                        />
                                      )}
                                      {processingId === specialist.id &&
                                      processingAction === "delete"
                                        ? "جارٍ الحذف..."
                                        : "حذف نهائي"}
                                    </button>
                                  </div>
                                </details>
                              </div>
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                  <div
                    className="toolbar"
                    aria-label="ترقيم صفحات الأخصائيين"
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
                          setCurrentPage((value) => Math.max(1, value - 1))
                        }
                      >
                        السابق
                      </Button>
                      <Button
                        variant="secondary"
                        disabled={visiblePage >= pageCount}
                        onClick={() =>
                          setCurrentPage((value) =>
                            Math.min(pageCount, value + 1),
                          )
                        }
                      >
                        التالي
                      </Button>
                    </div>
                  </div>
                </>
              ) : (
                !loadError && (
                  <Empty
                    icon={Stethoscope}
                    title={
                      search || statusFilter !== "all"
                        ? "لا توجد نتائج مطابقة"
                        : "فريق الرعاية يبدأ من هنا"
                    }
                    text={
                      search || statusFilter !== "all"
                        ? "غيّر البحث أو عوامل التصفية لعرض الأخصائيين."
                        : "أضف الأخصائيين ونظّم تخصصاتهم وأوقات عملهم."
                    }
                    action={
                      search || statusFilter !== "all"
                        ? () => {
                            setSearch("");
                            setStatusFilter("all");
                            setCurrentPage(1);
                          }
                        : admin
                          ? () => open("specialists")
                          : undefined
                    }
                    label={
                      search || statusFilter !== "all"
                        ? "مسح عوامل التصفية"
                        : "إضافة أخصائي"
                    }
                  />
                )
              )}
            </Card>
            {admin && (
              <Card className="panel profile-panel">
                <div className="panel-title">
                  <div>
                    <h2>أوقات عمل الأخصائيين</h2>
                    <p>يجب إضافة الدوام قبل حجز أول موعد للأخصائي.</p>
                  </div>
                  <Button
                    variant="primary"
                    disabled={setup}
                    title={setup ? "اربط Supabase لتفعيل الإضافة" : undefined}
                    onClick={() => open("working_hours")}
                  >
                    <Plus size={17} aria-hidden="true" />
                    إضافة فترة عمل
                  </Button>
                </div>
                {refreshing ? (
                  <Skeleton label="جارٍ تحديث أوقات العمل" />
                ) : workingHours.length ? (
                  <>
                    <Table>
                      <thead>
                        <tr>
                          <th>الأخصائي</th>
                          <th>اليوم</th>
                          <th>من</th>
                          <th>إلى</th>
                          <th>الإجراء</th>
                        </tr>
                      </thead>
                      <tbody>
                        {visibleWorkingHours.map((hours) => (
                          <tr key={hours.id}>
                            <td>
                              {find("specialists", hours.specialist_id)
                                ?.full_name || "غير محدد"}
                            </td>
                            <td>{days[hours.day_of_week]}</td>
                            <td>{hours.start_time}</td>
                            <td>{hours.end_time}</td>
                            <td>
                              <Button
                                variant="ghost"
                                disabled={setup}
                                title={
                                  setup
                                    ? "اربط Supabase لتفعيل الإضافة"
                                    : undefined
                                }
                                onClick={() => open("working_hours", hours)}
                              >
                                تعديل
                              </Button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </Table>
                    <div
                      className="toolbar"
                      aria-label="ترقيم صفحات أوقات العمل"
                    >
                      <span className="muted">
                        الصفحة {formatNumber(visibleWorkingHoursPage)} من{" "}
                        {formatNumber(workingHoursPageCount)}
                      </span>
                      <div className="heading-actions">
                        <Button
                          variant="secondary"
                          disabled={visibleWorkingHoursPage <= 1}
                          onClick={() =>
                            setWorkingHoursPage((value) =>
                              Math.max(1, value - 1),
                            )
                          }
                        >
                          السابق
                        </Button>
                        <Button
                          variant="secondary"
                          disabled={
                            visibleWorkingHoursPage >= workingHoursPageCount
                          }
                          onClick={() =>
                            setWorkingHoursPage((value) =>
                              Math.min(workingHoursPageCount, value + 1),
                            )
                          }
                        >
                          التالي
                        </Button>
                      </div>
                    </div>
                  </>
                ) : (
                  <Empty
                    icon={Clock}
                    title="لا توجد أوقات عمل مسجلة"
                    text="أضف فترة عمل حتى تظهر المواعيد المتاحة للأخصائيين."
                    action={() => open("working_hours")}
                    label="إضافة فترة عمل"
                  />
                )}
              </Card>
            )}
          </>
        ) : (
          <section className="panel">
            <Toolbar
              search={search}
              setSearch={setSearch}
              placeholder="ابحث عن خدمة..."
              count={data(page).length}
            />
            <div className="cards-grid">
              {records.map((s) => (
                <article className="record-card" key={s.id}>
                  <div className="record-top">
                    <span className="quick-icon pink">
                      <Sparkles aria-hidden="true" />
                    </span>
                    <span
                      className={
                        "badge " + (s.active ? "completed" : "cancelled")
                      }
                    >
                      {s.active ? "نشط" : "غير نشط"}
                    </span>
                  </div>
                  <h3>{s.full_name || s.name}</h3>
                  <p className="record-description">
                    {s.specialty ||
                      s.description ||
                      "خدمة متخصصة لدعم رحلة صاحب الملف"}
                  </p>
                  <div className="record-meta">
                    <span>
                      <Clock size={15} />
                      {formatNumber(s.duration)} دقيقة
                    </span>
                    <strong>
                      {s.price === null ? (
                        admin ? (
                          <button
                            className="price-add-link"
                            onClick={() => open("services", s)}
                          >
                            أضف سعرًا
                          </button>
                        ) : (
                          <span className="price-unset">السعر غير محدد</span>
                        )
                      ) : (
                        money(s.price)
                      )}
                    </strong>
                  </div>
                  {admin && (
                    <div className="catalog-actions">
                      <button
                        disabled={setup || processingId !== null}
                        title={
                          setup ? "اربط Supabase لتفعيل الإضافة" : undefined
                        }
                        className="secondary full"
                        onClick={() => open(page, s)}
                      >
                        تعديل الخدمة
                      </button>
                      <details className="catalog-menu">
                        <summary
                          aria-label={`خيارات ${s.full_name || s.name}`}
                          title="خيارات إضافية"
                        >
                          <MoreHorizontal aria-hidden="true" />
                        </summary>
                        <div className="catalog-menu-items">
                          <button
                            type="button"
                            disabled={
                              setup || !s.active || processingId !== null
                            }
                            className="catalog-menu-item"
                            onClick={() => void archiveRecord(s)}
                          >
                            {processingId === s.id &&
                            processingAction === "archive" ? (
                              <LoaderCircle
                                size={16}
                                className="spinner"
                                aria-hidden="true"
                              />
                            ) : null}
                            {processingId === s.id &&
                            processingAction === "archive"
                              ? "جارٍ الحفظ..."
                              : "أرشفة"}
                          </button>
                          <button
                            type="button"
                            disabled={setup || processingId !== null}
                            className="catalog-menu-item"
                            aria-label={`حذف ${s.full_name || s.name} نهائيًا`}
                            onClick={() => void deleteRecord(s)}
                          >
                            {processingId === s.id &&
                            processingAction === "delete" ? (
                              <LoaderCircle
                                size={16}
                                className="spinner"
                                aria-hidden="true"
                              />
                            ) : (
                              <Trash2 size={16} aria-hidden="true" />
                            )}
                            {processingId === s.id &&
                            processingAction === "delete"
                              ? "جارٍ الحذف..."
                              : "حذف نهائي"}
                          </button>
                        </div>
                      </details>
                    </div>
                  )}
                </article>
              ))}
            </div>
            {!loadError && !records.length && (
              <Empty
                icon={Stethoscope}
                title={
                  search
                    ? "لا توجد نتائج مطابقة"
                    : "أضف خدمات المركز"
                }
                text={
                  search
                    ? "غيّري عبارة البحث أو امسحيها لعرض جميع السجلات."
                    : "إدارة منظمة للخدمات والفريق وأوقات العمل."
                }
                action={
                  search
                    ? () => setSearch("")
                    : admin
                      ? () => open(page)
                      : undefined
                }
                label={search ? "مسح البحث" : "إضافة خدمة"}
              />
            )}
          </section>
        ))}
    </>
  );
}
