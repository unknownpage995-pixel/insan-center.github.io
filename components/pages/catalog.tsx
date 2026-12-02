"use client";
import { Empty, Toolbar } from "@/components/ui/primitives";
import { useWorkspaceContext } from "@/components/workspace-context";
import { days, type Row } from "@/components/workspace-shared";
import { csrfFetch } from "@/lib/client-request";
import {
  Clock,
  Heart,
  LoaderCircle,
  Plus,
  Stethoscope,
  Trash2,
} from "lucide-react";
import { useState } from "react";
export default function CatalogPage() {
  const {
    setup,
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
        `هل أنت متأكد من الحذف النهائي؟ لا يمكن التراجع. (${recordName})`,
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
              {data(page)
                .filter((s) => (s.full_name || s.name).includes(search))
                .map((s) => (
                  <article className="record-card" key={s.id}>
                    <div className="record-top">
                      <span
                        className={
                          "quick-icon " +
                          (page === "services" ? "pink" : "blue")
                        }
                      >
                        {page === "services" ? <Heart /> : <Stethoscope />}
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
                    <p>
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
                          {s.price === null ? "السعر غير محدد" : money(s.price)}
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
                        <button
                          disabled={
                            setup || !s.active || processingId !== null
                          }
                          title={
                            setup
                              ? "اربط Supabase لتفعيل الأرشفة"
                              : !s.active
                                ? "هذا السجل مؤرشف بالفعل"
                                : "أرشفة السجل دون حذف بياناته"
                          }
                          className="danger full"
                          onClick={() => void archiveRecord(s)}
                        >
                          {processingId === s.id ? (
                            <>
                              <LoaderCircle size={16} className="spinner" />
                              جارٍ التنفيذ…
                            </>
                          ) : (
                            "أرشفة"
                          )}
                        </button>
                        <button
                          disabled={setup || processingId !== null}
                          title="حذف نهائي"
                          aria-label={`حذف ${s.full_name || s.name} نهائياً`}
                          className="hard-delete full"
                          onClick={() => void deleteRecord(s)}
                        >
                          {processingId === s.id ? (
                            <LoaderCircle size={17} className="spinner" />
                          ) : (
                            <Trash2 size={17} />
                          )}
                          حذف نهائي
                        </button>
                      </div>
                    )}
                  </article>
                ))}
            </div>
            {!data(page).length && (
              <Empty
                icon={Stethoscope}
                title={
                  page === "specialists"
                    ? "فريق الرعاية يبدأ من هنا"
                    : "أضف خدمات المركز"
                }
                text="إدارة منظمة للخدمات والفريق وأوقات العمل."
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
