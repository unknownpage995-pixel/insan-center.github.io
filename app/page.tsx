import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/primitives";
import { db, configured } from "@/lib/supabase";
import Workspace from "@/components/workspace";
import LogoutForm from "@/components/logout-form";
import { orderBy, type DataTable } from "@/lib/data-tables";
import {
  parseMonth,
  parsePage,
  monthBounds,
  pageRange,
} from "@/lib/pagination";
export const dynamic = "force-dynamic";
type Query = {
  month?: string;
  paymentsPage?: string;
  view?: string;
  expensesPage?: string;
  auditPage?: string;
};
export default async function Page({
  section = "dashboard",
  searchParams = Promise.resolve({}),
}: {
  section?: string;
  searchParams?: Promise<Query>;
}) {
  const query = await searchParams;
  if (
    section === "dashboard" &&
    query.view &&
    [
      "dashboard",
      "appointments",
      "patients",
      "payments",
      "specialists",
      "services",
      "help",
      "expenses",
      "emails",
    ].includes(query.view)
  )
    section = query.view;
  const month = parseMonth(query.month);
  const paymentPage = parsePage(query.paymentsPage);
  const auditPage = parsePage(query.auditPage);
  if (!configured())
    return (
      <Workspace
        initial={{}}
        profile={null}
        setup
        initialPage={section}
        month={month}
        paymentPage={paymentPage}
      />
    );
  const c = await db();
  const {
    data: { user },
  } = await c.auth.getUser();
  if (!user) redirect("/login");
  const { data: profile } = await c
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();
  if (!profile?.active)
    return (
      <main className="access-denied">
        <h1>الحساب غير مفعّل</h1>
        <p>تواصل مع المدير لربط حسابك بدور وظيفي.</p>
        <LogoutForm />
      </main>
    );
  if (
    ["settings", "reports", "expenses", "emails"].includes(section) &&
    profile.role !== "admin"
  )
    redirect("/");
  const tables: DataTable[] = [
    "patients",
    "specialists",
    "services",
    "working_hours",
    "notifications",
    "center_settings",
    "message_templates",
    ...(section === "settings" && profile.role === "admin"
      ? ["profiles" as const]
      : []),
  ];
  const results = await Promise.all(
    tables.map(async (t) => {
      const rows: Record<string, unknown>[] = [];
      let failure: string | undefined;
      for (let offset = 0; ; offset += 500) {
        const { data, error } = await c
          .from(t)
          .select("*")
          .order(orderBy[t], { ascending: false })
          .order("id")
          .range(offset, offset + 499);
        if (error) {
          failure = error.code;
          break;
        }
        rows.push(...data);
        if (data.length < 500) break;
      }
      return [t, rows, failure] as const;
    }),
  );
  const bounds = monthBounds(month);
  const appointments: Record<string, any>[] = [];
  let appointmentError = false;
  for (let offset = 0; ; offset += 500) {
    const { data, error } = await c
      .from("appointments")
      .select("*")
      .gte(
        "starts_at",
        new Date(new Date(bounds.start).getTime() - 6 * 86400000).toISOString(),
      )
      .lt(
        "starts_at",
        new Date(new Date(bounds.end).getTime() + 6 * 86400000).toISOString(),
      )
      .order("starts_at")
      .order("id")
      .range(offset, offset + 499);
    if (error) {
      appointmentError = true;
      break;
    }
    appointments.push(...data);
    if (data.length < 500) break;
  }
  const { data: paid, error: paidError } = appointments.length
    ? await c.rpc("appointment_paid", { p_ids: appointments.map((a) => a.id) })
    : { data: [], error: null };
  const paidIndex = new Map(
    (paid || []).map((p: { appointment_id: string; paid: number }) => [
      p.appointment_id,
      p.paid,
    ]),
  );
  appointments.forEach((a) => (a.paid_total = paidIndex.get(a.id) || 0));
  const {
    data: payments,
    error: paymentError,
    count: paymentCount,
  } = await c
    .from("payments")
    .select("*", { count: "exact" })
    .order("created_at", { ascending: false })
    .order("id")
    .range(...pageRange(paymentPage));
  const initial: Record<string, any[]> = Object.fromEntries(
    results.map(([t, d]) => [t, d]),
  );
  const { data: finance, error: financeError } = await c.rpc(
    "payment_summary",
    { p_month: month },
  );
  initial._finance = [finance || {}];
  if (profile.role === "admin" && section === "reports") {
    const { data: report, error } = await c.rpc("financial_report", {
      p_month: month,
    });
    initial._report = [report || {}];
    if (error) appointmentError = true;
  }
  if (profile.role === "admin" && section === "expenses") {
    const { data: costs, error } = await c
      .from("expenses")
      .select("*")
      .order("incurred_on", { ascending: false })
      .order("id")
      .range(...pageRange(parsePage(query.expensesPage)));
    initial.expenses = costs || [];
    if (error) appointmentError = true;
  }
  initial.appointments = appointments;
  initial.payments = payments || [];
  if (query.auditPage && profile.role === "admin") {
    const { data, error } = await c
      .from("audit_logs")
      .select("*")
      .order("created_at", { ascending: false })
      .order("id")
      .range(...pageRange(auditPage));
    initial.audit_logs = data || [];
    if (error) appointmentError = true;
  }
  return (
    <Suspense
      fallback={
        <main className="content">
          <Skeleton label="جارٍ تحميل مساحة العمل" />
        </main>
      }
    >
      <Workspace
        key={month + paymentPage + section}
        initialPage={section}
        profile={profile}
        initial={initial}
        month={month}
        paymentPage={paymentPage}
        paymentCount={paymentCount || 0}
        loadError={
          appointmentError ||
          !!financeError ||
          !!paidError ||
          !!paymentError ||
          results.some((r) => r[2])
        }
      />
    </Suspense>
  );
}
