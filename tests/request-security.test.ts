import { before, test } from 'node:test';
import assert from 'node:assert/strict';
import { NextRequest } from 'next/server';
import { isSameOrigin, publicOrigin } from '../lib/origin';
import { csrfCookieName, issueCsrfToken, isValidCsrfToken, verifyCsrfToken, CSRF_MAX_AGE_SECONDS } from '../lib/csrf';
import { requireMutationProtection } from '../lib/request-protection';
import { GET as bootstrap } from '../app/api/csrf/route';
import { POST as mutate } from '../app/api/[entity]/route';
import { POST as logout } from '../app/auth/logout/route';

const secret = 'synthetic-test-secret-not-for-production-'.repeat(2);
const headers = { host: 'localhost:3000', origin: 'http://localhost:3000' };
function request(extra: Record<string, string> = {}, url = 'http://localhost:3000/api/patients') {
  return new NextRequest(url, { method: 'POST', headers: { ...headers, ...extra } });
}
before(() => {
  process.env.CSRF_SECRET = secret;
  delete process.env.NEXT_PUBLIC_SITE_URL;
  delete process.env.NEXT_PUBLIC_SUPABASE_URL;
  delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
});

test('same-origin discovery supports local Host and HTTPS proxy host/protocol pairs', () => {
  assert.equal(isSameOrigin(request(), ''), true);
  const proxied = request({ host: 'internal:8888', origin: 'https://idrak.netlify.app', 'x-forwarded-host': 'idrak.netlify.app', 'x-forwarded-proto': 'https' });
  assert.equal(isSameOrigin(proxied, ''), true);
  assert.equal(publicOrigin(proxied, ''), 'https://idrak.netlify.app');
  assert.equal(isSameOrigin(request({ origin: 'https://idrak.vercel.app', 'x-forwarded-host': 'idrak.vercel.app', 'x-forwarded-proto': 'https' }), ''), true);
  assert.equal(isSameOrigin(request({ host: 'idrak.example', origin: 'https://idrak.example', 'x-forwarded-proto': 'https' }), ''), true);
});

test('configured SITE_URL is authoritative over forged proxy and Host headers', () => {
  assert.equal(isSameOrigin(request({ origin: 'https://idrak.example' }), 'https://idrak.example/'), true);
  const forged = request({ host: 'evil.example', origin: 'https://evil.example', 'x-forwarded-host': 'evil.example', 'x-forwarded-proto': 'https' });
  assert.equal(isSameOrigin(forged, 'https://idrak.example'), false);
  assert.equal(isSameOrigin(request(), 'not a URL'), false);
  assert.equal(isSameOrigin(request(), 'https://idrak.example/path'), false);
});

test('missing, opaque, malformed, credentialed and multi-valued origins are denied', () => {
  for (const origin of ['', 'null', 'https://evil.example', 'http://localhost:3000/other', 'http://user:pass@localhost:3000', 'http://localhost:3000 https://evil.example', 'http://localhost:3000#x', 'http://localhost:3000?x']) {
    assert.equal(isSameOrigin(request({ origin }), ''), false, origin);
  }
  const noOrigin = request(); noOrigin.headers.delete('origin');
  assert.equal(isSameOrigin(noOrigin, ''), false);
  for (const extra of [
    { 'x-forwarded-host': 'localhost:3000' },
    { 'x-forwarded-host': 'localhost:3000,evil.example', 'x-forwarded-proto': 'http' },
    { 'x-forwarded-host': 'localhost:3000', 'x-forwarded-proto': 'http,https' },
    { 'x-forwarded-host': 'localhost:3000', 'x-forwarded-proto': 'javascript' },
  ]) assert.equal(isSameOrigin(request(extra as Record<string, string>), ''), false);
});

test('signed double-submit token rejects missing parts, tampering, expiration and other secrets', () => {
  const now = Date.now();
  const token = issueCsrfToken(secret, now);
  assert.equal(verifyCsrfToken(token, token, secret, now), true);
  assert.equal(verifyCsrfToken(undefined, token, secret, now), false);
  assert.equal(verifyCsrfToken(token, null, secret, now), false);
  assert.equal(verifyCsrfToken(token, issueCsrfToken(secret, now), secret, now), false);
  assert.equal(verifyCsrfToken(token, token, 'another-secret', now), false);
  const tampered = token.slice(0, -1) + (token.endsWith('a') ? 'b' : 'a');
  assert.equal(verifyCsrfToken(tampered, tampered, secret, now), false);
  assert.equal(isValidCsrfToken(token, secret, now + CSRF_MAX_AGE_SECONDS * 1000), false);
  assert.equal(isValidCsrfToken(issueCsrfToken(secret, now + 120000), secret, now), false);
  assert.equal(verifyCsrfToken('x'.repeat(200), 'x'.repeat(200), secret, now), false);
  assert.notEqual(token, issueCsrfToken(secret, now));
});

test('cookie scopes are host-only in production', () => {
  assert.equal(csrfCookieName(true), '__Host-idrak-csrf');
  assert.equal(csrfCookieName(false), 'idrak-csrf');
});

test('mutation gate requires both same origin and valid signed cookie/header', () => {
  assert.equal(requireMutationProtection(request())?.status, 403);
  const token = issueCsrfToken(secret);
  const cookie = `${csrfCookieName()}=${token}`;
  assert.equal(requireMutationProtection(request({ cookie, 'x-csrf-token': token })), null);
  assert.equal(requireMutationProtection(request({ cookie, 'x-csrf-token': token, origin: 'https://evil.example' }))?.status, 403);
  assert.equal(requireMutationProtection(request({ cookie, 'x-csrf-token': token, 'sec-fetch-site': 'cross-site' }))?.status, 403);
});

test('CSRF bootstrap reuses a valid HttpOnly cookie and prohibits cross-site reads', async () => {
  const res = await bootstrap(new NextRequest('http://localhost:3000/api/csrf', { headers: { host: 'localhost:3000' } }));
  assert.equal(res.status, 200);
  const { token } = await res.json();
  assert.equal(isValidCsrfToken(token, secret), true);
  const cookie = res.cookies.get(csrfCookieName())!;
  assert.equal(cookie.httpOnly, true);
  assert.equal(cookie.sameSite, 'strict');
  assert.equal(cookie.path, '/');
  assert.equal(cookie.domain, undefined);
  assert.match(res.headers.get('cache-control')!, /no-store/);
  const reused = await bootstrap(new NextRequest('http://localhost:3000/api/csrf', { headers: { host: 'localhost:3000', cookie: `${csrfCookieName()}=${token}` } }));
  assert.equal((await reused.json()).token, token);
  assert.equal((await bootstrap(new NextRequest('http://localhost:3000/api/csrf', { headers: { 'sec-fetch-site': 'cross-site' } }))).status, 403);
});

test('API and logout reject hostile Origin before missing database configuration', async () => {
  for (const origin of ['https://evil.example', '']) {
    assert.equal((await mutate(request({ origin }), { params: Promise.resolve({ entity: 'patients' }) })).status, 403);
    assert.equal((await logout(request({ origin }, 'http://localhost:3000/auth/logout'))).status, 403);
  }
  const token = issueCsrfToken(secret);
  const signed = { cookie: `${csrfCookieName()}=${token}`, 'x-csrf-token': token };
  // 503 here proves the request passed protection but cannot access an unconfigured DB.
  assert.equal((await mutate(request(signed), { params: Promise.resolve({ entity: 'patients' }) })).status, 503);
  assert.equal((await logout(request(signed, 'http://localhost:3000/auth/logout'))).status, 503);
});

test('production CSRF fails closed without a strong shared secret and uses Secure host cookies', async () => {
  const env = process.env as Record<string, string | undefined>;
  const previousMode = env.NODE_ENV;
  const previousSecret = env.CSRF_SECRET;
  try {
    env.NODE_ENV = 'production';
    for (const value of [undefined, 'short']) {
      if (value === undefined) delete env.CSRF_SECRET; else env.CSRF_SECRET = value;
      const res = await bootstrap(new NextRequest('https://idrak.example/api/csrf'));
      assert.equal(res.status, 503);
      assert.equal(requireMutationProtection(new NextRequest('https://idrak.example/api/patients', { method: 'POST', headers: { host: 'idrak.example', origin: 'https://idrak.example' } }))?.status, 503);
    }
    env.CSRF_SECRET = secret;
    const res = await bootstrap(new NextRequest('https://idrak.example/api/csrf'));
    assert.equal(res.status, 200);
    assert.equal(res.cookies.get('__Host-idrak-csrf')?.secure, true);
    assert.equal(res.cookies.get('__Host-idrak-csrf')?.httpOnly, true);
    assert.equal(res.cookies.get('__Host-idrak-csrf')?.domain, undefined);
  } finally {
    if (previousMode === undefined) delete env.NODE_ENV; else env.NODE_ENV = previousMode;
    if (previousSecret === undefined) delete env.CSRF_SECRET; else env.CSRF_SECRET = previousSecret;
  }
});
