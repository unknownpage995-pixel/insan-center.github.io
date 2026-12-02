import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

export const CSRF_HEADER = 'x-csrf-token';
export const CSRF_MAX_AGE_SECONDS = 60 * 60;
const developmentSecret = randomBytes(32).toString('hex');
const format = /^([0-9a-z]{1,12})\.([0-9a-f]{64})\.([0-9a-f]{64})$/;

export function csrfCookieName(production = process.env.NODE_ENV === 'production') {
  // The __Host- prefix disallows a Domain attribute and subdomain injection.
  return production ? '__Host-idrak-csrf' : 'idrak-csrf';
}

export function csrfSecret(): string {
  const secret = process.env.CSRF_SECRET;
  if (secret && Buffer.byteLength(secret) >= 32) return secret;
  if (process.env.NODE_ENV !== 'production' && !secret) return developmentSecret;
  throw new Error('CSRF configuration is unavailable');
}

function equal(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

function signature(payload: string, secret: string): string {
  return createHmac('sha256', secret).update(`idrak-csrf:v1:${payload}`).digest('hex');
}

export function issueCsrfToken(secret: string, now = Date.now()): string {
  const payload = `${Math.floor(now / 1000).toString(36)}.${randomBytes(32).toString('hex')}`;
  return `${payload}.${signature(payload, secret)}`;
}

export function isValidCsrfToken(token: string, secret: string, now = Date.now()): boolean {
  if (token.length > 160) return false;
  const match = format.exec(token);
  if (!match) return false;
  const issued = Number.parseInt(match[1], 36);
  const age = Math.floor(now / 1000) - issued;
  if (age < -60 || age >= CSRF_MAX_AGE_SECONDS) return false;
  return equal(signature(`${match[1]}.${match[2]}`, secret), match[3]);
}

export function verifyCsrfToken(
  cookie: string | undefined,
  submitted: string | null,
  secret: string,
  now = Date.now(),
): boolean {
  if (!cookie || !submitted || submitted.length > 160 || cookie.length > 160) return false;
  return equal(cookie, submitted) && isValidCsrfToken(cookie, secret, now);
}
