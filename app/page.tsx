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

  const { data: profile, error: profileError } = await c
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();

  if (
    profileError ||
    !profile ||
    !profile.active ||
    !["admin", "reception"].includes(profile.role)
  ) {
    redirect("/login");
  }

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

  let loadError = false;
  let paymentCount = 0;
  const bounds = monthBounds(month);
  const [paymentFrom, paymentTo] = pageRange(paymentPage, 50);

  try {
    const financialReport =
      profile.role === "admin"
        ? c.rpc("financial_report", { p_month: month })
        : Promise.resolve({ data: null, error: null });
    const [
      paymentsResult,
      financeResult,
      reportResult,
      appointmentsResult,
    ] = await Promise.all([
      c
        .from("payments")
        .select(
          "id,patient_id,appointment_id,created_at,amount,method,receipt_no",
          { count: "exact" },
        )
        .gte("created_at", bounds.start)
        .lt("created_at", bounds.end)
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .range(paymentFrom, paymentTo),
      c.rpc("payment_summary", { p_month: month }),
      financialReport,
      c.from("appointments").select("*").order("starts_at"),
    ]);

    if (paymentsResult.error) {
      loadError = true;
      initial.payments = [];
    } else {
      initial.payments = paymentsResult.data || [];
      paymentCount = paymentsResult.count || 0;
    }

    if (financeResult.error || !financeResult.data) {
      loadError = true;
      initial._finance = [];
    } else {
      initial._finance = [financeResult.data];
    }

    if (reportResult.error) {
      loadError = true;
      initial._report = [];
    } else if (reportResult.data) {
      initial._report = [reportResult.data];
    } else {
      initial._report = [];
    }

    if (appointmentsResult.error) {
      loadError = true;
      initial.appointments = [];
    } else {
      const appointments = appointmentsResult.data || [];
      if (appointments.length === 0) {
        initial.appointments = [];
      } else {
        const { data: paidRows, error: paidError } = await c.rpc(
          "appointment_paid",
          { p_ids: appointments.map((appointment) => appointment.id) },
        );

        if (paidError) {
          loadError = true;
          initial.appointments = [];
        } else {
          const paidByAppointment = new Map(
            (paidRows || []).map(
              (row: { appointment_id: string; paid: number | string }) => [
              row.appointment_id,
              Number(row.paid || 0),
              ],
            ),
          );
          initial.appointments = appointments.map((appointment) => ({
            ...appointment,
            paid_total: paidByAppointment.get(appointment.id) || 0,
          }));
        }
      }
    }
  } catch {
    loadError = true;
    initial.payments = [];
    initial._finance = [];
    initial._report = [];
    initial.appointments = [];
  }

  return (
    <Suspense fallback={<main className="content"><Skeleton label="جارٍ التحميل..." /></main>}>
      <Workspace
        key={`${initialPage}:${month}:${paymentPage}`}
        initialPage={initialPage}
        profile={profile}
        initial={initial}
        month={month}
        paymentPage={paymentPage}
        paymentCount={paymentCount}
        loadError={loadError}
      />
    </Suspense>
  );
}