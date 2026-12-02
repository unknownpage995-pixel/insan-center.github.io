'use client';

let pendingToken: Promise<string> | null = null;

async function requestCsrfToken(): Promise<string> {
  const response = await fetch('/api/csrf', { credentials: 'same-origin', cache: 'no-store' });
  const body = await response.json();
  if (!response.ok || typeof body.token !== 'string') {
    throw new Error(body.error || 'تعذّر التحقق من الطلب. أعد المحاولة.');
  }
  return body.token;
}

/** Coalesce simultaneous requests, but never persist tokens or patient data. */
export async function csrfFetch(url: string, init: RequestInit): Promise<Response> {
  if (!url.startsWith('/') || url.startsWith('//') || url.includes('\\')) throw new Error('وجهة الطلب غير مسموحة.');
  pendingToken ??= requestCsrfToken();
  const tokenRequest = pendingToken;
  let token: string;
  try {
    token = await tokenRequest;
  } finally {
    if (pendingToken === tokenRequest) pendingToken = null;
  }
  const headers = new Headers(init.headers);
  headers.set('x-csrf-token', token);
  // No automatic mutation retries: a network error must not duplicate a payment.
  return fetch(url, { ...init, credentials: 'same-origin', headers });
}
