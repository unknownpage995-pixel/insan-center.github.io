import { test } from "node:test";
import assert from "node:assert/strict";
import { canWrite, schemas } from "../lib/domain";
import { securityHeaders } from "../lib/security-headers";
import { validateWrite } from "../lib/validate-write";
import { consumeLimit } from "../lib/rate-limit";
import type { SupabaseClient } from "@supabase/supabase-js";
for (const role of ["admin", "reception", "specialist", "unknown"])
  for (const entity of Object.keys(schemas)) {
    test(`write permission ${role}/${entity}`, () =>
      assert.equal(
        canWrite(role, entity),
        role === "admin" ||
          (role === "reception" &&
            ![
              "profiles",
              "center_settings",
              "services",
              "specialists",
              "working_hours",
              "expenses",
              "message_templates",
            ].includes(entity)),
      ));
  }
for (const role of ["admin", "reception", "specialist"])
  for (const entity of [
    "audit_logs",
    "clinical_notes",
    "toString",
    "__proto__",
  ])
    test(`unknown entity is denied ${role}/${entity}`, () =>
      assert.equal(canWrite(role, entity), false));
for (const name of [
  "Content-Security-Policy",
  "X-Frame-Options",
  "Referrer-Policy",
  "Permissions-Policy",
  "Strict-Transport-Security",
  "X-Content-Type-Options",
  "Cache-Control",
] as const)
  test(`security response header ${name}`, () =>
    assert.ok(securityHeaders("random-test-nonce")[name]));
test("CSP uses a per-response nonce and forbids script unsafe-inline", () => {
  const a = securityHeaders("first")["Content-Security-Policy"],
    b = securityHeaders("second")["Content-Security-Policy"];
  assert.notEqual(a, b);
  assert.match(a, /script-src 'self' 'nonce-first' 'strict-dynamic';/);
  assert.match(a, /frame-ancestors 'none'/);
});
test("production CSP has no eval allowance", () =>
  assert.doesNotMatch(
    securityHeaders("test")["Content-Security-Policy"],
    /unsafe-eval/,
  ));
test("client-supplied payment timestamp is rejected", () =>
  assert.equal(
    validateWrite("payments", "admin", "10000000-0000-4000-8000-000000000001", {
      patient_id: "10000000-0000-4000-8000-000000000001",
      appointment_id: "10000000-0000-4000-8000-000000000002",
      amount: 1,
      method: "cash",
      idempotency_key: "10000000-0000-4000-8000-000000000003",
      created_at: "2020-01-01",
    }).ok,
    false,
  ));
test("rate storage failure fails closed", async () =>
  assert.deepEqual(
    await consumeLimit(
      {
        rpc: async () => ({ data: null, error: { code: "XX000" } }),
      } as unknown as SupabaseClient,
      "api:test",
      60,
    ),
    { ok: false, status: 503 },
  ));
