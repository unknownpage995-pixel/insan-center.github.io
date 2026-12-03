"use client";
import { Empty, Toolbar } from "@/components/ui/primitives";
import { useWorkspaceContext } from "@/components/workspace-context";
import { days, type Row } from "@/components/workspace-shared";
import { csrfFetch } from "@/lib/client-request";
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
  const records = data(page).filter((record) =>
    (record.full_name || record.name).includes(search),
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
    try {
      await write(page, { ...record, active: false });
      setToast("تمت أرشفة السجل مع الاحتفاظ ببياناته.");
    } catch (error: unknown) {
      setToast(
        error instanceof Error
          ? error.message
          : "تعذّرت أرشفة السجل. أعد المحاولة.",
      );
    } finally {
      setProcessingId(null);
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
      setToast("تم حذف السجل نهائياً.");
      router.refresh();
    } catch (error: unknown) {
      setToast(
        error instanceof Error
          ? error.message
          : "تعذّر حذف السجل. أعد المحاولة.",
      );
    } finally {
      setProcessingId(null);
    }
  }

  return (
    <>
      {["specialists", "services"].includes(page) && (
        <>
          <section className="panel">
            <Toolbar
              search={search}
              setSearch={setSearch}
              placeholder={
                page === "specialists" ? "ابحث عن أخصائي..." : "ابحث عن خدمة..."
              }
              count={data(page).length}
            />
            <div className="cards-grid">
              {records.map((s) => (
                  <article className="record-card" key={s.id}>
                    <div className="record-top">
                      <span
                        className={
                          "quick-icon " +
                          (page === "services" ? "pink" : "blue")
                        }
                      >
                        {page === "services" ? (
                          <Sparkles aria-hidden="true" />
                        ) : (
                          <Stethoscope aria-hidden="true" />
                        )}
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
                    {page === "services" ? (
                      <div className="record-meta">
                        <span>
                          <Clock size={15} />
                          {s.duration} دقيقة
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
                              <span className="price-unset">
                                السعر غير محدد
                              </span>
                            )
                          ) : (
                            money(s.price)
                          )}
                        </strong>
                      </div>
                    ) : (
                      <>
                        <p dir="ltr">{s.phone || "—"}</p>
                        <div className="working-list">
                          {data("working_hours")
                            .filter((w) => w.specialist_id === s.id)
                            .map((w) => (
                              <small key={w.id}>
                                {days[w.day_of_week]} ·{" "}
                                {w.start_time.slice(0, 5)} —{" "}
                                {w.end_time.slice(0, 5)}
                              </small>
                            ))}
                        </div>
                      </>
                    )}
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
                          {processingId === s.id ? (
                            <>
                              <LoaderCircle size={16} className="spinner" />
                              جارٍ التنفيذ…
                            </>
                          ) : (
                            `تعديل ${page === "services" ? "الخدمة" : "الملف"}`
                          )}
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
                              {processingId === s.id ? (
                                <LoaderCircle
                                  size={16}
                                  className="spinner"
                                  aria-hidden="true"
                                />
                              ) : null}
                              أرشفة
                            </button>
                            <button
                              type="button"
                              disabled={setup || processingId !== null}
                              className="catalog-menu-item"
                              aria-label={`حذف ${s.full_name || s.name} نهائيًا`}
                              onClick={() => void deleteRecord(s)}
                            >
                              {processingId === s.id ? (
                                <LoaderCircle
                                  size={16}
                                  className="spinner"
                                  aria-hidden="true"
                                />
                              ) : (
                                <Trash2 size={16} aria-hidden="true" />
                              )}
                              حذف نهائي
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
                    : page === "specialists"
                      ? "فريق الرعاية يبدأ من هنا"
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
                label={
                  page === "specialists"
                    ? search
                      ? "مسح البحث"
                      : "إضافة أخصائي"
                    : search
                      ? "مسح البحث"
                      : "إضافة خدمة"
                }
              />
            )}
          </section>
          {page === "specialists" && admin && (
            <section className="panel profile-panel">
              <div className="panel-title">
                <div>
                  <h2>أوقات عمل الأخصائيين</h2>
                  <p>يجب إضافة الدوام قبل حجز أول موعد للأخصائي.</p>
                </div>
                <button
                  disabled={setup}
                  title={setup ? "اربط Supabase لتفعيل الإضافة" : undefined}
                  className="primary"
                  onClick={() => open("working_hours")}
                >
                  <Plus size={17} />
                  إضافة فترة عمل
                </button>
              </div>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>الأخصائي</th>
                      <th>اليوم</th>
                      <th>من</th>
                      <th>إلى</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {data("working_hours").map((w) => (
                      <tr key={w.id}>
                        <td>
                          {find("specialists", w.specialist_id)?.full_name}
                        </td>
                        <td>{days[w.day_of_week]}</td>
                        <td>{w.start_time}</td>
                        <td>{w.end_time}</td>
                        <td>
                          <button
                            disabled={setup}
                            title={
                              setup ? "اربط Supabase لتفعيل الإضافة" : undefined
                            }
                            className="link"
                            onClick={() => open("working_hours", w)}
                          >
                            تعديل
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </>
      )}
    </>
  );
}
