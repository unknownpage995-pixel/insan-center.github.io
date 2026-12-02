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
export default function AppointmentsPage() {
  const {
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
    canManage,
    today,
    find,
    appointments,
    open,
    appointmentName,
    appointmentTable,
    filteredAppointments,
    shiftDate,
  } = useWorkspaceContext();
  return (
    <>
      {page === "appointments" && (
        <section className="panel">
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
                  onClick={() => setCalendarView(v)}
                >
                  {l}
                </button>
              ))}
            </div>
            <div className="date-nav">
              <button
                className="icon-button"
                aria-label="الفترة السابقة"
                onClick={() => shiftDate(-1)}
              >
                <ChevronRight size={18} />
              </button>
              <input
                type="date"
                value={chosenDate}
                onChange={(e) => {
                  setChosenDate(e.target.value);
                  if (e.target.value.slice(0, 7) !== month)
                    loadMonth(e.target.value.slice(0, 7));
                }}
              />
              <button
                className="icon-button"
                aria-label="الفترة التالية"
                onClick={() => shiftDate(1)}
              >
                <ChevronLeft size={18} />
              </button>
              <button
                className="secondary"
                onClick={() => setChosenDate(today)}
              >
                اليوم
              </button>
            </div>
          </div>
          <div className="filters">
            <div className="search-box">
              <Search size={17} />
              <input
                placeholder="بحث عن ملف..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <select
              value={specialistFilter}
              onChange={(e) => setSpecialistFilter(e.target.value)}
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
              onChange={(e) => setServiceFilter(e.target.value)}
              aria-label="تصفية الخدمة"
            >
              <option value="">جميع الخدمات</option>
              {data("services").map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
          {calendarView === "month" ? (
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
                          setChosenDate(day);
                          setCalendarView("day");
                        }}
                      >
                        {i + 1}
                      </button>
                      {filteredAppointments
                        .filter((a) => localDate(a.starts_at) === day)
                        .map((a) => (
                          <button
                            className="calendar-event"
                            key={a.id}
                            onClick={() =>
                              canManage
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
                          className="week-event"
                          key={a.id}
                          onClick={() =>
                            canManage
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
            appointmentTable(filteredAppointments)
          )}
          <p className="calendar-foot">
            <ShieldCheck size={15} /> التوقيت المعتمد: فلسطين (Asia/Gaza). يتم
            التحقق من التعارض وأوقات الدوام عند الحفظ.
          </p>
        </section>
      )}
    </>
  );
}
