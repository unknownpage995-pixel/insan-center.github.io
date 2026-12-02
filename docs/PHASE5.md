# Phase 5 — accessible interactions and receipts

Changes: all refreshes run in a React transition; save guards/loading state and
aria-busy; reusable focus-trapped modal (Tab, reverse Tab, Escape, focus restore,
inert background, scroll restoration); setup creation controls disabled with
explanatory titles; polite atomic live toast; escaped React-rendered single
payment receipt and print stylesheet; all literal font sizes below 12px raised
to 12px. Payment/month page navigation preserves the active section.

New scripts: `npm run test:accessibility` mounts the real modal and receipt in
Chromium, verifying 10 named UX behaviors. `npm run test:lighthouse` audits the
local production setup page (not authenticated production or 5000 records).
Run `npm run test:ui` first to unpack Chromium libraries in this environment.

Manual tests: keyboard-open a form, cycle Tab both directions, Escape, and check
focus returns to its trigger; while saving, Escape/close is blocked. Check save
button says جارٍ الحفظ... and aria-busy is true. Check setup buttons are disabled
and explain Supabase setup. Print one receipt, confirming only that receipt is
in the preview; recheck Arabic RTL at 390px. Screen-reader and physical-printer
verification remain manual staging tasks, not claimed by automated checks.

## Financial pagination follow-up

Migration 007 provides RLS-respecting totals independent of the 50-row list. An
admin-only GET export endpoint loads the selected month's payments on demand,
so pagination does not truncate Excel. Appointment loading includes a six-day
margin at either end for cross-month weeks. All-time outstanding balances remain
outside the month-scoped view.

The initial dashboard is eagerly rendered; other sections and the editor remain lazy.
The bundled Arabic font uses font-display: optional with Arabic-capable system
fallbacks to avoid late font swaps on slow connections.

## Exact phase-5 file list

- `README.md`
- `app/api/report-payments/route.ts`
- `app/globals.css`
- `app/page.tsx`
- `components/modals/editor.tsx`
- `components/modals/focus-dialog.tsx`
- `components/modals/receipt.tsx`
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
- `components/user-guide.tsx`
- `components/workspace-context.tsx`
- `components/workspace-shared.tsx`
- `components/workspace.tsx`
- `docs/FINAL_REPORT_AR.md`
- `docs/FREE_HOSTING_AR.md`
- `docs/OPERATIONS.md`
- `docs/PHASE2.md`
- `docs/PHASE3.md`
- `docs/PHASE4.md`
- `docs/PHASE5.md`
- `docs/TEST_RESULTS.md`
- `docs/evidence/lighthouse-summary.json`
- `package-lock.json`
- `package.json`
- `public/fonts/font.css`
- `scripts/lighthouse.ts`
- `scripts/test-accessibility.ts`
- `scripts/test-http.ts`
- `scripts/test-ui.ts`
- `supabase/migrations/007_financial_summary.sql`
- `tests/current-database.test.ts`
