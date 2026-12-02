import { sendBulkEmails, sendReminderEmail } from "../lib/email";
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  whatsappNumber,
  whatsappLink,
  renderTemplate,
  reminderValues,
} from "../lib/messages";
import {
  validateAttachment,
  MAX_FILE_BYTES,
  limitedBody,
} from "../lib/file-validation";
import { schemas, canWrite } from "../lib/domain";
import { validateWrite } from "../lib/validate-write";
import { catalogDeleteError } from "../lib/database-errors";
const id = "b0000000-0000-4000-8000-000000000001";
for (const phone of [
  "0569296716",
  "+970569296716",
  "00970569296716",
  "+970 (56) 929-6716",
])
  test("WhatsApp Palestinian number normalization: " + phone, () =>
    assert.equal(whatsappNumber(phone), "970569296716"),
  );
for (const phone of [
  "javascript:alert(1)",
  "123",
  "+0000000000000",
  "https://evil.example",
])
  test("invalid WhatsApp input rejected: " + phone, () =>
    assert.throws(() => whatsappNumber(phone)),
  );
test("WhatsApp query is encoded, not interpreted as URL parameters", () => {
  const link = whatsappLink("0569296716", "موعد & ? # /");
  assert.equal(new URL(link).searchParams.get("text"), "موعد & ? # /");
  assert.equal(new URL(link).hostname, "wa.me");
});
test("only recognized template placeholders are expanded", () =>
  assert.equal(
    renderTemplate("Hello {{name}} {{date}} {{unknown}}", {
      name: "TEST",
      date: "DATE",
    }),
    "Hello TEST DATE ",
  ));
test("templates containing unknown placeholders fail validation", () =>
  assert.equal(
    schemas.message_templates.safeParse({ subject: "Test", body: "{{secret}}" })
      .success,
    false,
  ));
test("reminders use guardian identity and Palestine timezone, not diagnoses", () => {
  const r = reminderValues(
    { full_name: "CHILD PRIVATE", guardian_name: "GUARDIAN" },
    { starts_at: "2026-12-02T23:30:00Z" },
    { name: "CENTER", phone: "PHONE" },
  );
  assert.equal(r.name, "GUARDIAN");
  assert.doesNotMatch(JSON.stringify(r), /CHILD PRIVATE/);
  assert.ok(r.date);
});
for (const [mime, bytes, ext] of [
  ["application/pdf", Array.from(new TextEncoder().encode("%PDF-1.7")), "pdf"],
  ["image/png", [137, 80, 78, 71, 13, 10, 26, 10], "png"],
  ["image/jpeg", [255, 216, 255, 1], "jpg"],
  ["image/webp", Array.from(new TextEncoder().encode("RIFF1234WEBP")), "webp"],
] as const)
  test("attachment magic bytes accepted: " + mime, () =>
    assert.equal(validateAttachment(new Uint8Array(bytes), mime), ext),
  );
for (const mime of [
  "text/html",
  "image/svg+xml",
  "application/pdf",
  "image/png",
])
  test("HTML pretending to be attachment rejected: " + mime, () =>
    assert.throws(() =>
      validateAttachment(
        new TextEncoder().encode("<script>evil()</script>"),
        mime,
      ),
    ),
  );
test("oversized and empty attachments rejected", () => {
  assert.throws(() => validateAttachment(new Uint8Array(), "application/pdf"));
  assert.throws(() =>
    validateAttachment(new Uint8Array(MAX_FILE_BYTES + 1), "image/png"),
  );
});
test("request body is bounded even without Content-Length", async () => {
  const request = new Request("https://test.example", {
    method: "POST",
    body: "a".repeat(11),
  });
  await assert.rejects(limitedBody(request, 10));
});
test("bounded request reader preserves valid payload", async () =>
  assert.equal(
    new TextDecoder().decode(
      await limitedBody(
        new Request("https://test.example", { method: "POST", body: "test" }),
        10,
      ),
    ),
    "test",
  ));
test("expense accepts exact decimal minor units, rejects fractional minor units", () => {
  const input = {
    description: "TEST",
    category: "TEST",
    incurred_on: "2026-12-02",
    amount: 7.35,
    idempotency_key: id,
  };
  assert.equal(schemas.expenses.safeParse(input).success, true);
  assert.equal(
    schemas.expenses.safeParse({ ...input, amount: 7.351 }).success,
    false,
  );
});
test("profile creation and immutable expense editing rejected at validation boundary", () => {
  assert.equal(
    validateWrite("profiles", "admin", id, {
      full_name: "Test",
      role: "reception",
      active: true,
    }).ok,
    false,
  );
  assert.equal(
    validateWrite("expenses", "admin", id, { id, description: "Test" }).ok,
    false,
  );
});
for (const entity of [
  "expenses",
  "message_templates",
  "services",
  "profiles",
  "center_settings",
  "specialists",
  "working_hours",
])
  test("reception cannot write protected PR6 entity " + entity, () =>
    assert.equal(canWrite("reception", entity), false),
  );
test("Resend request is server-configured, plain text and idempotent (mocked provider)", async (t) => {
  const previous = {
    key: process.env.RESEND_API_KEY,
    from: process.env.RESEND_FROM,
  };
  process.env.RESEND_API_KEY = "synthetic-test-key";
  process.env.RESEND_FROM = "Center <sender@example.test>";
  t.mock.method(
    globalThis,
    "fetch",
    async (input: string | URL | Request, init?: RequestInit) => {
      assert.equal(input, "https://api.resend.com/emails");
      assert.equal(
        new Headers(init?.headers).get("Idempotency-Key"),
        "TEST-KEY",
      );
      const b = JSON.parse(String(init?.body));
      assert.deepEqual(b.to, ["guardian@example.test"]);
      assert.equal(b.text, "TEST TEXT");
      assert.equal(b.html, undefined);
      return Response.json({ id: "synthetic" });
    },
  );
  try {
    assert.equal(
      (
        await sendReminderEmail(
          "guardian@example.test",
          "TEST",
          "TEST TEXT",
          "TEST-KEY",
        )
      ).ok,
      true,
    );
  } finally {
    if (previous.key === undefined) delete process.env.RESEND_API_KEY;
    else process.env.RESEND_API_KEY = previous.key;
    if (previous.from === undefined) delete process.env.RESEND_FROM;
    else process.env.RESEND_FROM = previous.from;
  }
});

test("Resend bulk request keeps each recipient separate and is idempotent", async (t) => {
  const previous = {
    key: process.env.RESEND_API_KEY,
    from: process.env.RESEND_FROM,
  };
  process.env.RESEND_API_KEY = "synthetic-test-key";
  process.env.RESEND_FROM = "Center <sender@example.test>";
  t.mock.method(
    globalThis,
    "fetch",
    async (input: string | URL | Request, init?: RequestInit) => {
      assert.equal(input, "https://api.resend.com/emails/batch");
      assert.equal(
        new Headers(init?.headers).get("Idempotency-Key"),
        "TEST-BULK-KEY",
      );
      const body = JSON.parse(String(init?.body));
      assert.equal(body.length, 2);
      assert.deepEqual(body.map((email: { to: string[] }) => email.to), [
        ["first@example.test"],
        ["second@example.test"],
      ]);
      assert.equal(body[0].from, "Center <sender@example.test>");
      assert.equal(body[0].subject, "TEST");
      assert.equal(body[0].text, "TEST TEXT");
      return Response.json({ data: [{ id: "one" }, { id: "two" }] });
    },
  );
  try {
    assert.equal(
      (
        await sendBulkEmails(
          [
            {
              to: "first@example.test",
              subject: "TEST",
              text: "TEST TEXT",
            },
            {
              to: "second@example.test",
              subject: "TEST",
              text: "TEST TEXT",
            },
          ],
          "TEST-BULK-KEY",
        )
      ).ok,
      true,
    );
  } finally {
    if (previous.key === undefined) delete process.env.RESEND_API_KEY;
    else process.env.RESEND_API_KEY = previous.key;
    if (previous.from === undefined) delete process.env.RESEND_FROM;
    else process.env.RESEND_FROM = previous.from;
  }
});

test("catalog hard-delete foreign-key errors direct users to archive", () => {
  assert.deepEqual(catalogDeleteError({ code: "23503" }), {
    status: 409,
    error: "لا يمكن الحذف لوجود سجلات مرتبطة. استخدم الأرشفة.",
    code: "23503",
  });
  assert.equal(catalogDeleteError({ code: "23505" }), null);
});
