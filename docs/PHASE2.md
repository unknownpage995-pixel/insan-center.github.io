# Phase 2 — two-role access model

Independent commit after phase 1. Migration 004 (003 already exists) preserves
all accounts and clinical records, converts former specialists to reception,
and forbids reassignment of that role. Specialists remain scheduling records.
Historical appointments have unknown ownership: payment access is admin-only
until ownership can be established through a separately reviewed migration.

Changes: domain/validation, workspace navigation/forms, server settings/reports
routes and proxy authorization, migration 004, current-database regression tests.
Reception sees payments only for appointments created by that account; cannot
read audit logs, edit settings or profiles, or open the financial reports route.

Manual staging tests: apply 001–004 in order; sign in as reception and admin.
Check reception `/settings` redirects to `/`, `/reports` returns 403, and
`POST /api/profiles` with valid Origin/CSRF returns 403. Create one appointment
per account and verify reception sees only its appointment payments. Verify
clinical notes cannot be written, and former specialist profiles are retained.
Actual cloud account/browser verification remains required before release.

## Exact commit file list

- `app/page.tsx`
- `app/reports/page.tsx`
- `app/settings/page.tsx`
- `components/workspace.tsx`
- `docs/PHASE2.md`
- `lib/data-tables.ts`
- `lib/domain.ts`
- `lib/validate-write.ts`
- `proxy.ts`
- `supabase/migrations/004_remove_specialist_role.sql`
- `tests/current-database.test.ts`
