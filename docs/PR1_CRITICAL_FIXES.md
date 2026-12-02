# PR 1 — Origin, CSRF, validation and stable database errors

## Scope

Phase 1 only. No role removal, no new clinical/financial features, no rate limiter,
no CSP/nonce changes, no pagination or workspace decomposition in this PR.
Those belong to the later, separately reviewed phases. Auth/RLS are still
required after CSRF validation; a token is not an authentication credential.

The application already defined `shiftDate`, `exportExcel`, `paymentTable`,
`Stat`, `Empty`, and `Toolbar`. They were verified by TypeScript and an AST
regression test rather than duplicated or replaced.

## Changes

- `lib/origin.ts`: `isSameOrigin()` rejects missing/opaque/malformed origins.
  `NEXT_PUBLIC_SITE_URL` is authoritative when configured. Otherwise it uses
  a validated, single `x-forwarded-host`/`x-forwarded-proto` pair, or Host and
  the protocol for local use. Ingress must overwrite forwarded headers.
  Set the canonical URL in production; do not rely on arbitrary client headers.
- `lib/csrf.ts`, `lib/request-protection.ts`, `app/api/csrf/route.ts`:
  signed, expiring double-submit tokens; constant-time checks; HttpOnly,
  SameSite=Strict cookies, with the Secure `__Host-` prefix in production.
  Missing Origin or a missing/invalid token is rejected before database access.
  The read-only GET bootstrap does not enable CORS or authorize database access.
- `lib/client-request.ts`, `components/logout-form.tsx`:
  existing write actions and both logout controls submit the token. Tokens are
  not put in localStorage. Mutations are not automatically retried.
- `app/api/[entity]/route.ts`, `lib/validate-write.ts`, `lib/domain.ts`:
  Zod UUID and object validation; all business rules use parsed data; validated
  logo data; own-property entity allowlist; bounded JSON request size checks;
  generic unexpected errors without database details.
- `app/auth/logout/route.ts`: same protection, error handling, cookie removal,
  and a redirect to the validated public origin instead of an internal host.
- `lib/data-tables.ts`, `app/page.tsx`:
  explicit sort-column map for every queried table, with a schema-based test.
  Only working_hours lacks created_at in the current schema; center_settings
  already has it. Bulk-loading behavior is intentionally left for phase 4.
- `lib/database-errors.ts`, `003_critical_fixes.sql`:
  errors mapped by SQLSTATE only, never by message text.

## Migration and environment

`001_core.sql` and `002_center_identity.sql` are unchanged. Apply the new
`003_critical_fixes.sql` after them. It replaces trigger function definitions
with equivalent checks and explicit error codes; it does not change policies,
roles, tables, existing records or constraints. Never modify a migration that
has already been applied.

PostgreSQL requires **five-character** SQLSTATE values, so `IDRAK1` is invalid.
This migration uses:

| Code | Meaning |
|---|---|
| I0001 | Outside working hours |
| I0002 | Invalid payment/appointment association |
| I0003 | Payment exceeds remaining balance |
| I0004 | Prohibited change to paid appointment |
| I0005 | Inactive patient, specialist or service |
| I0006 | Specialist changes protected fields (legacy rule, until PR 2) |
| I0007 | Specialist changes a prohibited status (legacy rule) |
| I0008 | Notification content mutation |
| I0009 | Currency change after appointments exist |
| I0010 | Fee below the already paid amount |

`23P01` remains the native overlap code and produces HTTP 409.
Unrecognized errors return a generic HTTP 500, not raw database text.
Deploy migration 003 before enabling the corresponding API release; older
P0001 errors are intentionally not guessed from English message text.

Because this PR now occupies migration version **003**, the subsequent role
removal must have a unique later version (e.g. 004_remove_specialist_role.sql),
not another 003 migration. No role-removal migration has been started here.

Production environment additions:

```text
NEXT_PUBLIC_SITE_URL=https://your-real-host.example
CSRF_SECRET=<server-only random secret, at least 32 bytes>
```

Generate the secret locally (do not put its real value in Git or PR comments):

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

All instances must share this secret. Production fails closed with HTTP 503
if the secret is absent/too short. Development without a configured secret
uses a process-local random secret; hot reload may require obtaining a fresh
token. Rebuild/redeploy after changing public URL environment configuration.
There is no Supabase project or real user provisioning in this PR.

## Changed-file checklist (relative to the preserved baseline commit)

- .env.example
- README.md
- app/api/[entity]/route.ts
- app/api/csrf/route.ts
- app/auth/logout/route.ts
- app/page.tsx
- components/workspace.tsx
- components/logout-form.tsx
- lib/origin.ts
- lib/csrf.ts
- lib/request-protection.ts
- lib/client-request.ts
- lib/data-tables.ts
- lib/database-errors.ts
- lib/validate-write.ts
- lib/domain.ts
- supabase/migrations/003_critical_fixes.sql
- tests/database.test.ts
- tests/client-request.test.ts
- tests/request-security.test.ts
- tests/write-validation.test.ts
- scripts/test-ui.ts
- docs/OPERATIONS.md
- docs/FREE_HOSTING_AR.md
- docs/PR1_CRITICAL_FIXES.md

## Results executed locally

- `npm test`: 40 tests passed, including migration 003 in an in-memory PGlite database.
- `npm run typecheck`: passed.
- `npm run build`: passed with Next.js production build.
- `npm audit --omit=dev`: zero known production vulnerabilities reported.
- `npm run test:ui`: desktop/mobile setup navigation and RTL smoke checks passed.
  Browser web security is enabled; automatic Origin and HttpOnly cookie
  submission was tested (valid CSRF reaches the setup database guard).
- Live local HTTP checks: API and logout reject evil/missing Origin and missing
  or tampered tokens with 403; the bootstrap issues HttpOnly/Secure/Strict
  cookies. Valid protection reaches the unconfigured-database 503 guard.
- Simulated Netlify/Vercel HTTPS forwarding headers pass origin validation.
  This is not a deployment test on those providers.
- 001 and 002 are byte-for-byte unchanged from the baseline commit.

No real Supabase login, authorized cloud mutation or logout was executed.
No role-removal or other later phase has been implemented.

## Automated checks

```bash
npm test
npm run typecheck
npm run build
npm audit --omit=dev
# With the app running on port 3000, a valid CSRF_SECRET in production,
# and no Supabase variables (setup-mode UI smoke tests):
npm run test:ui
```

Tests cover local and proxy origins (Vercel/Netlify style), canonical-host
spoofing, missing/invalid/expired/tampered CSRF, secure cookie scope, production
secret enforcement, both protected POST handlers, UUIDs, parsed account guards,
logo validation, all six workspace helpers, actual sort-column existence and
PostgreSQL error codes in PGlite. Existing RLS and finance tests remain enabled.
They do not prove real hosted authentication, proxy deployment, or concurrent
PostgreSQL transactions. Lighthouse/3G performance targets are not tested here.

## Manual review / staging checklist

1. Set SITE_URL and CSRF_SECRET, apply 001 → 002 → 003 in a staging project.
2. On localhost, then on the actual HTTPS preview, open the app and inspect
   GET /api/csrf: no-store, HttpOnly, SameSite=Strict; Secure and no Domain
   in production. Do not paste the token or cookies into public reports.
3. Run `curl -i -H 'Origin: https://evil.example' -X POST <site>/api/patients`:
   expect 403, including when Supabase is not yet configured.
4. POST from the correct origin without a CSRF header/cookie: expect 403.
   With a tampered or mismatched token: expect 403.
5. Obtain a token using same-origin GET /api/csrf; submit it as x-csrf-token
   along with its cookie and the correct Origin. Without a logged-in user on
   configured staging expect 401; with no database config expect 503; with an
   authorized staging user, normal validated writes should succeed.
6. Log in with staging credentials. Add/edit a synthetic child/family record,
   add a valid appointment, trigger an overlap and an outside-hours rejection.
   Verify the correct Arabic errors and no blank page.
7. Register a synthetic partial payment, then attempt an overpayment. Expect
   I0003 handling. Never use real child records for this test.
8. Confirm the self-account guard rejects a role change or deactivation of the
   current admin through the application. Database-level last-admin protection
   is a later change, not claimed here.
9. Test logout from both the workspace and inactive-account screen. Verify the
   session is cleared and the redirect stays on the public HTTPS domain.
10. Repeat on the deployed proxy. Verify it overwrites forwarded headers.

The base branch previously contained only README. The first commit in the PR
preserves all pre-existing Workspace application files, independently tested;
the following commit contains only Phase 1 fixes for focused review.
