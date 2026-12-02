# Phase 4 — component boundaries and bounded financial loading

Workspace now delegates to lazy `components/pages/*`, modal editor in
`components/modals/*`, reusable UI primitives in `components/ui/*`, and a shared
state hook/context. `useMemo` builds patient/date/specialist/status indexes.
The appointment loader is bounded to the requested Asia/Gaza calendar month;
change month through the calendar or report selector. Payments are 50/page with
server pagination; audit is loaded only on explicit request with 50-row pages.
Migration 006 adds query indexes and an invoker/RLS-respecting paid-amount RPC,
so appointment balances are not computed from an incomplete payment page.
No appointment history is requested or displayed. Loading boundaries and lazy
sections provide fallbacks. Patient/catalog data is still fully loaded: this
phase does not promise a full patient search backend.

Files: app page/routes/loading files, component pages/UI/modal/hook/context,
pagination/index helpers, migration 006, regression tests.

Manual tests: create appointments in two months, change calendar month and
inspect server requests. Create >50 payments, navigate next/back and verify
balances do not change with payment page. Check the audit query is absent on
initial dashboard, appears on explicit load and pages in chunks of 50. Check
catalog/patient/calendar lazy sections under mobile throttling and Arabic RTL.
The initial phase-4 commit explicitly scoped payment figures/export to the loaded
page. Phase 5 adds migration 007 and an admin-only on-demand export endpoint:
DB aggregates are now independent of payment pagination and exports include the
whole selected month. This follow-up is included in the final tests.
A measured authenticated Lighthouse/5000-appointment run is still required.

## Exact commit file list

- `app/loading.tsx`
- `app/login/loading.tsx`
- `app/page.tsx`
- `app/reports/loading.tsx`
- `app/reports/page.tsx`
- `app/settings/loading.tsx`
- `app/settings/page.tsx`
- `components/modals/editor.tsx`
- `components/pages/appointments.tsx`
- `components/pages/catalog.tsx`
- `components/pages/dashboard.tsx`
- `components/pages/help.tsx`
- `components/pages/patients.tsx`
- `components/pages/payments.tsx`
- `components/pages/reports.tsx`
- `components/pages/settings.tsx`
- `components/ui/primitives.tsx`
- `components/use-workspace.tsx`
- `components/workspace-context.tsx`
- `components/workspace-shared.tsx`
- `components/workspace.tsx`
- `docs/PHASE4.md`
- `lib/appointment-index.ts`
- `lib/data-tables.ts`
- `lib/pagination.ts`
- `supabase/migrations/006_pagination.sql`
- `tests/pagination.test.ts`
- `tests/write-validation.test.ts`
