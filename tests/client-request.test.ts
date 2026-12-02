import { test } from 'node:test';
import assert from 'node:assert/strict';
import { csrfFetch } from '../lib/client-request';

test('client mutation helper rejects absolute, protocol-relative and backslash URLs', async () => {
  for (const url of ['https://evil.example', '//evil.example', '/' + String.fromCharCode(92) + 'evil.example']) {
    await assert.rejects(csrfFetch(url, { method: 'POST' }), /وجهة الطلب/);
  }
});

test('simultaneous UI writes share bootstrap, submit the token, and never retry mutations', async (t) => {
  let bootstraps = 0;
  let mutations = 0;
  t.mock.method(globalThis, 'fetch', async (input: string | URL | Request, init?: RequestInit) => {
    if (input === '/api/csrf') {
      bootstraps++;
      return Response.json({ token: 'synthetic-token' });
    }
    mutations++;
    assert.equal(new Headers(init?.headers).get('x-csrf-token'), 'synthetic-token');
    assert.equal(init?.credentials, 'same-origin');
    return Response.json({ error: 'synthetic failure' }, { status: 503 });
  });
  const results = await Promise.all([
    csrfFetch('/api/patients', { method: 'POST' }),
    csrfFetch('/api/appointments', { method: 'POST' }),
  ]);
  assert.equal(bootstraps, 1);
  assert.equal(mutations, 2);
  assert.deepEqual(results.map(r => r.status), [503, 503]);
});

test('failed CSRF bootstrap prevents the mutation entirely', async (t) => {
  let requests = 0;
  t.mock.method(globalThis, 'fetch', async () => {
    requests++;
    return Response.json({ error: 'تعذّر التحقق' }, { status: 503 });
  });
  await assert.rejects(csrfFetch('/api/payments', { method: 'POST' }), /تعذّر التحقق/);
  assert.equal(requests, 1);
});
