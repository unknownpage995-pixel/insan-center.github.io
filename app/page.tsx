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
type WorkspaceQueryResult<T> = {
  data: T | null;
  error: unknown | null;
};

function workspaceErrorCode(error: unknown) {
  if (error && typeof error === "object" && "code" in error) {
    const code = error.code;
    if (typeof code === "string" || typeof code === "number")
      return String(code).slice(0, 32);
  }
  if (error instanceof Error)
    return error.message === "fetch failed" ? "fetch failed" : error.name;
  return "unknown";
}

async function workspaceQuery<T>(
  name: string,
  request: () => PromiseLike<WorkspaceQueryResult<T>>,
): Promise<WorkspaceQueryResult<T>> {
  try {
    const result = await request();
    if (result.error)
      console.error(
        `[workspace] ${name} failed (${workspaceErrorCode(result.error)})`,
      );
    return result;
  } catch (error) {
    console.error(`[workspace] ${name} failed (${workspaceErrorCode(error)})`);
    return { data: null, error };
  }
}

function WorkspaceLoadFailure() {
  return (
    <main className="access-denied" role="alert">
      <span className="eyebrow">مركز إدراك</span>
      <h1>تعذّر تحميل مساحة العمل</h1>
      <p>تعذّر التحقق من الحساب أو تحميل البيانات. تحقق من الاتصال ثم أعد المحاولة.</p>
      <a className="primary" href="/">
        إعادة المحاولة
      </a>
    </main>
  );
}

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
  const clientResult = await workspaceQuery("client initialization", async () => ({
    data: await db(),
    error: null,
  }));
  if (clientResult.error || !clientResult.data) return <WorkspaceLoadFailure />;
  const c = clientResult.data;

  const authResult = await workspaceQuery("auth.getUser", async () => {
    const { data, error } = await c.auth.getUser();
    return { data: { user: data.user }, error };
  });
  const user = authResult.data?.user;
  if (!user) redirect("/login");
  if (authResult.error || !authResult.data) return <WorkspaceLoadFailure />;
  const profileResult = await workspaceQuery<Record<string, any>>(
    "current profile",
    () => c.from("profiles").select("*").eq("id", user.id).single(),
  );
  if (
    profileResult.error &&
    workspaceErrorCode(profileResult.error) !== "PGRST116"
  )
    return <WorkspaceLoadFailure />;
  const profile = profileResult.data;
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
        const result = await workspaceQuery(`table ${t}`, () =>
          c
            .from(t)
            .select("*")
            .order(orderBy[t], { ascending: false })
            .order("id")
            .range(offset, offset + 499),
        );
        if (result.error) {
          failure = workspaceErrorCode(result.error);
          break;
        }
        const pageData = result.data || [];
        rows.push(...pageData);
        if (pageData.length < 500) break;
      }
      return [t, rows, failure] as const;
    }),
  );
  const bounds = monthBounds(month);
  const appointments: Record<string, any>[] = [];
  let appointmentError = false;
  for (let offset = 0; ; offset += 500) {
    const result = await workspaceQuery("appointments", () =>
      c
        .from("appointments")
        .select("*")
        .gte(
          "starts_at",
          new Date(
            new Date(bounds.start).getTime() - 6 * 86400000,
          ).toISOString(),
        )
        .lt(
          "starts_at",
          new Date(
            new Date(bounds.end).getTime() + 6 * 86400000,
          ).toISOString(),
        )
        .order("starts_at")
        .order("id")
        .range(offset, offset + 499),
    );
    if (result.error) {
      appointmentError = true;
      break;
    }
    const pageData = result.data || [];
    appointments.push(...pageData);
    if (pageData.length < 500) break;
  }
  const paidResult = appointments.length
    ? await workspaceQuery("appointment paid totals", () =>
        c.rpc("appointment_paid", {
          p_ids: appointments.map((a) => a.id),
        }),
      )
    : { data: [], error: null };
  const paid = paidResult.data || [];
  const paidError = paidResult.error;
  const paidIndex = new Map(
    (paid || []).map((p: { appointment_id: string; paid: number }) => [
      p.appointment_id,
      p.paid,
    ]),
  );
  appointments.forEach((a) => (a.paid_total = paidIndex.get(a.id) || 0));
  const paymentsResult = await workspaceQuery("payments", async () => {
    const { data, error, count } = await c
      .from("payments")
      .select("*", { count: "exact" })
      .order("created_at", { ascending: false })
      .order("id")
      .range(...pageRange(paymentPage));
    return {
      data: data ? { rows: data, count } : null,
      error,
    };
  });
  const payments = paymentsResult.data?.rows || [];
  const paymentCount = paymentsResult.data?.count || 0;
  const paymentError = paymentsResult.error;
  const initial: Record<string, any[]> = Object.fromEntries(
    results.map(([t, d]) => [t, d]),
  );
  const financeResult = await workspaceQuery("payment summary", () =>
    c.rpc("payment_summary", { p_month: month }),
  );
  const finance = financeResult.data;
  const financeError = financeResult.error;
  initial._finance = finance ? [finance] : [];
  if (profile.role === "admin" && section === "reports") {
    const reportResult = await workspaceQuery("financial report", () =>
      c.rpc("financial_report", { p_month: month }),
    );
    initial._report = reportResult.data ? [reportResult.data] : [];
    if (reportResult.error) appointmentError = true;
  }
  if (profile.role === "admin" && section === "expenses") {
    const costsResult = await workspaceQuery("expenses", () =>
      c
        .from("expenses")
        .select("*")
        .order("incurred_on", { ascending: false })
        .order("id")
        .range(...pageRange(parsePage(query.expensesPage))),
    );
    initial.expenses = costsResult.data || [];
    if (costsResult.error) appointmentError = true;
  }
  initial.appointments = appointments;
  initial.payments = payments || [];
  if (query.auditPage && profile.role === "admin") {
    const auditResult = await workspaceQuery("audit logs", () =>
      c
        .from("audit_logs")
        .select("*")
        .order("created_at", { ascending: false })
        .order("id")
        .range(...pageRange(auditPage)),
    );
    initial.audit_logs = auditResult.data || [];
    if (auditResult.error) appointmentError = true;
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
