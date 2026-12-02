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
export default function CatalogPage() {
  const {
    profile,
    page,
    search,
    setSearch,
    data,
    canManage,
    money,
    find,
    open,
  } = useWorkspaceContext();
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
                    {canManage && (
                      <button
                        className="secondary full"
                        onClick={() => open(page, s)}
                      >
                        تعديل {page === "services" ? "الخدمة" : "الملف"}
                      </button>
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
          {page === "specialists" && canManage && (
            <section className="panel profile-panel">
              <div className="panel-title">
                <div>
                  <h2>أوقات عمل الأخصائيين</h2>
                  <p>يجب إضافة الدوام قبل حجز أول موعد للأخصائي.</p>
                </div>
                <button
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
