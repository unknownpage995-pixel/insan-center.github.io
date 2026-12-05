"use client";
import { Button, Card, Skeleton } from "@/components/ui/primitives";
import { useWorkspaceContext } from "@/components/workspace-context";
import {
  dateLabel,
  days,
  localDate,
  time,
} from "@/components/workspace-shared";
import { formatNumber } from "@/lib/format";
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  Search,
  ShieldCheck,
} from "lucide-react";
import { useState } from "react";
export default function AppointmentsPage() {
  const {
    setup,
    refreshing,
    month,
    loadMonth,
    page,
    search,
    setSearch,
    setToast,
    specialistFilter,
    setSpecialistFilter,
    serviceFilter,
    setServiceFilter,
    calendarView,
    setCalendarView,
    chosenDate,
    setChosenDate,
    data,
    canOperate,
    today,
    find,
    appointments,
    open,
    appointmentName,
    appointmentTable,
    filteredAppointments,
    shiftDate,
  } = useWorkspaceContext();
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 10;
  const pageCount = Math.max(
    1,
    Math.ceil(filteredAppointments.length / pageSize),
  );
  const visiblePage = Math.min(currentPage, pageCount);
  const visibleAppointments = filteredAppointments.slice(
    (visiblePage - 1) * pageSize,
    visiblePage * pageSize,
  );
  return (
    <>
      {page === "appointments" && (
        <Card className="panel">
          <div className="calendar-toolbar">
            <div className="segmented">
              {[
                ["day", "يومي"],
                ["week", "أسبوعي"],
                ["month", "شهري"],
              ].map(([v, l]) => (
                <button
                  key={v}
                  className={calendarView === v ? "active" : ""}
                  onClick={() => {
                    setCurrentPage(1);
                    setCalendarView(v);
                  }}
                >
                  {l}
                </button>
              ))}
            </div>
            <div className="date-nav">
              <button
                className="icon-button"
                aria-label="الفترة السابقة"
                onClick={() => {
                  setCurrentPage(1);
                  shiftDate(-1);
                }}
              >
                <ChevronRight size={18} />
              </button>
              <input
                type="date"
                lang="en"
                dir="ltr"
                value={chosenDate}
                onChange={(e) => {
                  setCurrentPage(1);
                  setChosenDate(e.target.value);
                  if (e.target.value.slice(0, 7) !== month)
                    loadMonth(e.target.value.slice(0, 7));
                }}
              />
              <button
                className="icon-button"
                aria-label="الفترة التالية"
                onClick={() => {
                  setCurrentPage(1);
                  shiftDate(1);
                }}
              >
                <ChevronLeft size={18} />
              </button>
              <button
                className="secondary"
                onClick={() => {
                  setCurrentPage(1);
                  setChosenDate(today);
                }}
              >
                اليوم
              </button>
            </div>
          </div>
          <div className="filters">
            <div className="search-box">
              <Search size={17} />
              <input
                aria-label="بحث في المواعيد"
                placeholder="بحث عن ملف..."
                value={search}
                onChange={(e) => {
                  setCurrentPage(1);
                  setSearch(e.target.value);
                }}
              />
            </div>
            <select
              value={specialistFilter}
              onChange={(e) => {
                setCurrentPage(1);
                setSpecialistFilter(e.target.value);
              }}
              aria-label="تصفية الأخصائي"
            >
              <option value="">جميع الأخصائيين</option>
              {data("specialists").map((s) => (
                <option key={s.id} value={s.id}>
                  {s.full_name}
                </option>
              ))}
            </select>
            <select
              value={serviceFilter}
              onChange={(e) => {
                setCurrentPage(1);
                setServiceFilter(e.target.value);
              }}
              aria-label="تصفية الخدمة"
            >
              <option value="">جميع الخدمات</option>
              {data("services").map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
            <Button
              variant="primary"
              disabled={setup}
              title={setup ? "اربط Supabase لتفعيل الإضافة" : undefined}
              onClick={() => open("appointments")}
            >
              <Plus size={17} aria-hidden="true" />
              حجز موعد
            </Button>
          </div>
          {refreshing ? (
            <Skeleton label="جارٍ تحديث المواعيد" />
          ) : calendarView === "month" ? (
            <div className="month-grid">
              {days.map((d) => (
                <strong key={d}>{d}</strong>
              ))}
              {Array.from(
                {
                  length: new Date(
                    chosenDate.slice(0, 7) + "-01T12:00:00",
                  ).getDay(),
                },
                (_, i) => (
                  <div className="blank-day" key={"b" + i} />
                ),
              )}
              {Array.from(
                {
                  length: new Date(
                    Number(chosenDate.slice(0, 4)),
                    Number(chosenDate.slice(5, 7)),
                    0,
                  ).getDate(),
                },
                (_, i) => {
                  const day =
                    chosenDate.slice(0, 7) +
                    "-" +
                    String(i + 1).padStart(2, "0");
                  return (
                    <div
                      className={
                        "month-day " + (day === today ? "is-today" : "")
                      }
                      key={day}
                    >
                      <button
                        onClick={() => {
                          setCurrentPage(1);
                          setChosenDate(day);
                          setCalendarView("day");
                        }}
                      >
                        {formatNumber(i + 1)}
                      </button>
                      {filteredAppointments
                        .filter((a) => localDate(a.starts_at) === day)
                        .map((a) => (
                          <button
                            disabled={setup}
                            title={
                              setup ? "اربط Supabase لتفعيل الإضافة" : undefined
                            }
                            className="calendar-event"
                            key={a.id}
                            onClick={() =>
                              canOperate
                                ? open("appointments", a)
                                : setToast(
                                    `${appointmentName(a)} — ${time(a.starts_at)}`,
                                  )
                            }
                          >
                            {time(a.starts_at)} {appointmentName(a)}
                          </button>
                        ))}
                    </div>
                  );
                },
              )}
            </div>
          ) : calendarView === "week" ? (
            <div className="week-grid">
              {Array.from({ length: 7 }, (_, i) => {
                const d = new Date(chosenDate + "T12:00:00");
                d.setDate(d.getDate() + i);
                const ds = localDate(d);
                return (
                  <div className="week-day" key={i}>
                    <h3>
                      {days[d.getDay()]}
                      <small>{dateLabel(d)}</small>
                    </h3>
                    {filteredAppointments
                      .filter((a) => localDate(a.starts_at) === ds)
                      .map((a) => (
                        <button
                          disabled={setup}
                          title={
                            setup ? "اربط Supabase لتفعيل الإضافة" : undefined
                          }
                          className="week-event"
                          key={a.id}
                          onClick={() =>
                            canOperate
                              ? open("appointments", a)
                              : setToast(appointmentName(a))
                          }
                        >
                          <strong>{time(a.starts_at)}</strong>
                          {appointmentName(a)}
                          <small>{find("services", a.service_id)?.name}</small>
                        </button>
                      ))}
                  </div>
                );
              })}
            </div>
          ) : (
            <>
              {appointmentTable(visibleAppointments)}
              {filteredAppointments.length > 0 && (
                <div
                  className="toolbar"
                  aria-label="ترقيم صفحات المواعيد"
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
              )}
            </>
          )}
          <p className="calendar-foot">
            <ShieldCheck size={15} /> التوقيت المعتمد: فلسطين (Asia/Gaza). يتم
            التحقق من التعارض وأوقات الدوام عند الحفظ.
          </p>
        </Card>
      )}
    </>
  );
}
