import { test } from "node:test";
import assert from "node:assert/strict";
import {
  createRecoveryCookie,
  isValidRecoveryCookie,
} from "../lib/password-recovery";

test("recovery cookie is time-limited and bound to its Auth user", () => {
  const now = 1_800_000_000_000;
  const token = createRecoveryCookie(
    "10000000-0000-4000-8000-000000000001",
    now,
  );

  assert.equal(
    isValidRecoveryCookie(
      token,
      "10000000-0000-4000-8000-000000000001",
      now + 1_000,
    ),
    true,
  );
  assert.equal(
    isValidRecoveryCookie(
      token,
      "10000000-0000-4000-8000-000000000002",
      now + 1_000,
    ),
    false,
  );
  assert.equal(
    isValidRecoveryCookie(
      token,
      "10000000-0000-4000-8000-000000000001",
      now + 16 * 60 * 1_000,
    ),
    false,
  );
  assert.equal(
    isValidRecoveryCookie(
      token.slice(0, -1) + (token.endsWith("0") ? "1" : "0"),
      "10000000-0000-4000-8000-000000000001",
      now + 1_000,
    ),
    false,
  );
});
