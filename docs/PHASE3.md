# Phase 3 — security

Changes: Next 16 `proxy.ts` (the supported successor to middleware.ts), nonce
CSP forwarded to Next rendering, common security response headers including
redirects/errors/assets, shared PostgreSQL rate-limit counters, migration 005,
strict payment schema, payment RPC and UI retry key, CI secret-pattern gate.

Login POST is capped at 5/minute/trusted-ingress IP. Authenticated API requests
are capped at 60/minute/user, across server instances. Storage errors fail closed.
Ingress MUST strip/overwrite x-forwarded-for and x-real-ip. Configure canonical
NEXT_PUBLIC_SITE_URL and a strong shared CSRF_SECRET. With no configured database,
setup stays available, but no login or mutation can succeed. Rate windows are
fixed calendar minutes. The public rate RPC accepts only hashed login keys or
the current user's API scope; the server hashes the trusted IP.

DB serializes last-admin demotions/deletions using a guard row. Payment RPC
serializes each actor/key and verifies identical payloads; uniqueness is enforced
in DB. Backdated timestamps are rejected; new timestamps are DB-owned. Existing
rows retain their original timestamps and nullable historical idempotency keys.

Manual staging: inspect headers and distinct nonces on repeated pages; log in
six times/minute from one trusted IP (sixth 429); request API 61 times as the
same user (61st 429). Submit identical payment/key twice, then conflicting amount
(same id, then 409). Backdate a direct payment insert (I0012). Attempt to disable,
demote or delete the last admin (I0011). Test simultaneous admin changes and
payment retries against real Postgres connections before release; local PGlite
checks execute the SQL but do not prove hosted multi-connection behavior.

## Exact commit file list

- `.github/workflows/ci.yml`
- `app/api/[entity]/route.ts`
- `app/layout.tsx`
- `components/workspace.tsx`
- `docs/PHASE3.md`
- `lib/database-errors.ts`
- `lib/domain.ts`
- `lib/rate-limit.ts`
- `lib/security-headers.ts`
- `next.config.ts`
- `proxy.ts`
- `supabase/migrations/005_security.sql`
- `tests/access-security.test.ts`
- `tests/current-database.test.ts`
