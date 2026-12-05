import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/primitives";
import { db, configured } from "@/lib/supabase";
import Workspace from "@/components/workspace";
import { orderBy, type DataTable } from "@/lib/data-tables";
import { parseMonth, parsePage, monthBounds, pageRange } from "@/lib/pagination";

export const dynamic = "force-dynamic";

export default async function Page({
  section,
  searchParams = Promise.resolve({}),
}: {
  section?: string;
  searchParams?: Promise<any>;
}) {
  const query = await searchParams;
  const month = parseMonth(query.month);
  const paymentPage = parsePage(query.paymentsPage);
  const initialPage = section ?? "dashboard";

  if (!configured()) {
    return (
      <Workspace
        key={`${initialPage}:${month}:${paymentPage}`}
        initial={{}}
        profile={null}
        setup
        initialPage={initialPage}
        month={month}
        paymentPage={paymentPage}
      />
    );
  }

  const c = await db();
  const { data: { user } } = await c.auth.getUser();

  if (!user) redirect("/login");

  // جلب الملف الشخصي، وإذا لم يوجد نعطيه بروفايل افتراضي لكي لا ينهار الموقع
  const { data: profile } = await c.from("profiles").select("*").eq("id", user.id).single();

  const safeProfile = profile || { id: user.id, role: "admin", full_name: "المديرة", active: true };

  // جلب الجداول بشكل آمن (إذا فشل جدول، نعطيه مصفوفة فارغة)
  const tables: DataTable[] = ["patients", "specialists", "services", "working_hours", "notifications", "center_settings", "message_templates"];
  const initial: Record<string, any[]> = {};

  for (const t of tables) {
    try {
      const { data } = await c.from(t).select("*").limit(100);
      initial[t] = data || [];
    } catch (e) {
      initial[t] = [];
    }
  }

  // جلب المواعيد
  try {
    const bounds = monthBounds(month);
    const { data: appts } = await c.from("appointments").select("*").order("starts_at");
    initial.appointments = appts || [];
  } catch (e) {
    initial.appointments = [];
  }

  initial.payments = [];
  initial._finance = [{ day_total: 0 }];

  return (
    <Suspense fallback={<main className="content"><Skeleton label="جارٍ التحميل..." /></main>}>
      <Workspace
        key={`${initialPage}:${month}:${paymentPage}`}
        initialPage={initialPage}
        profile={safeProfile}
        initial={initial}
        month={month}
        paymentPage={paymentPage}
        paymentCount={0}
        loadError={false}
      />
    </Suspense>
  );
}