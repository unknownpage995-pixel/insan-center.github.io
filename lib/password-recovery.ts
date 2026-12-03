import { createHmac, timingSafeEqual } from "node:crypto";
import { csrfSecret } from "@/lib/csrf";

export const RECOVERY_COOKIE_NAME =
  process.env.NODE_ENV === "production"
    ? "__Host-idrak-password-recovery"
    : "idrak-password-recovery";
export const RECOVERY_COOKIE_MAX_AGE = 15 * 60;

function signature(userId: string, expiresAt: string) {
  return createHmac("sha256", csrfSecret())
    .update(`idrak-password-recovery:v1:${userId}:${expiresAt}`)
    .digest("hex");
}

export function createRecoveryCookie(userId: string, now = Date.now()) {
  const expiresAt = String(Math.floor(now / 1000) + RECOVERY_COOKIE_MAX_AGE);
  return `${expiresAt}.${signature(userId, expiresAt)}`;
}

export function isValidRecoveryCookie(
  token: string | undefined,
  userId: string,
  now = Date.now(),
) {
  if (!token || token.length > 96) return false;
  const match = /^(\d{10})\.([0-9a-f]{64})$/.exec(token);
  if (!match) return false;
  const expiresAt = Number(match[1]);
  const seconds = Math.floor(now / 1000);
  if (expiresAt <= seconds || expiresAt > seconds + RECOVERY_COOKIE_MAX_AGE + 60)
    return false;
  const expected = Buffer.from(signature(userId, match[1]));
  const actual = Buffer.from(match[2]);
  return timingSafeEqual(expected, actual);
}
