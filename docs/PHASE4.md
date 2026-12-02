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
Financial totals/export explicitly describe the loaded month/payment page;
they must not be mistaken for an all-time accounting report. Full-period
payment aggregates/export are not implemented in this bounded-list change.
A measured authenticated Lighthouse/5000-appointment run is still required.
