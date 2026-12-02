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
export default function SettingsPage() {
  const { profile, page, data, role, admin, currency, center, open } =
    useWorkspaceContext();
  return (
    <>
      {page === "settings" && admin && (
        <>
          <section className="panel profile-panel">
            <h2>هوية المركز والإعدادات</h2>
            <p>
              {data("center_settings")[0]?.name ||
                "مركز إدراك للتعليم والتمكين"}
            </p>
            <p>{center?.tagline || "من الإدراك تبدأ الرحلة"}</p>
            <p>
              هاتف المركز: {center?.phone || "لم يُضف بعد"} · العنوان:{" "}
              {center?.address || "لم يُضف بعد"}
            </p>
            <p className="muted">
              المنطقة الزمنية: فلسطين · Asia/Gaza | العملة: {currency}
            </p>
            <button
              className="primary"
              onClick={() =>
                open("center_settings", data("center_settings")[0])
              }
            >
              تعديل إعدادات المركز والشعار
            </button>
          </section>
          <section className="panel">
            <div className="panel-title">
              <div>
                <h2>الموظفون والصلاحيات</h2>
                <p>
                  تُنشأ حسابات الدخول بشكل آمن عبر Supabase Auth. راجع دليل
                  الإدارة.
                </p>
              </div>
              <ShieldCheck size={22} />
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>الموظف</th>
                    <th>الصلاحية</th>
                    <th>الحالة</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {data("profiles").map((p) => (
                    <tr key={p.id}>
                      <td>{p.full_name}</td>
                      <td>{statusLabels[p.role]}</td>
                      <td>{p.active ? "نشط" : "معطل"}</td>
                      <td>
                        <button
                          className="link"
                          onClick={() => open("profiles", p)}
                        >
                          إدارة الصلاحيات
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
          <section className="panel profile-panel">
            <h2>الأمان والنسخ الاحتياطي</h2>
            <p>
              لا تُخزّن الأطفال والأهالي دون اتصال. يجب تفعيل النسخ الاحتياطي
              اليومي وPITR وسياسة الاحتفاظ في مشروع Supabase، واختبار الاستعادة
              قبل التشغيل.
            </p>
            <p>
              إرسال الرسائل الخارجية غير مفعّل. لا تُرسل أي رسائل واتساب تلقائيًا.
            </p>
          </section>
        </>
      )}
    </>
  );
}
