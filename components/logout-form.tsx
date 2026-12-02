'use client';
import { useState, type FormEvent, type ReactNode } from 'react';
import { csrfFetch } from '@/lib/client-request';

export default function LogoutForm({ children, title = 'تسجيل الخروج' }: { children?: ReactNode; title?: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function logout(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const response = await csrfFetch('/auth/logout', { method: 'POST' });
      if (!response.ok) {
        const body = await response.json();
        throw new Error(body.error || 'تعذّر تسجيل الخروج. أعد المحاولة.');
      }
      // The protected endpoint has cleared the session before redirecting.
      window.location.assign('/login');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'تعذّر الاتصال. أعد المحاولة.');
      setBusy(false);
    }
  }
  return <form onSubmit={logout}>
    <button type="submit" title={title} aria-label={title} disabled={busy} aria-busy={busy}>
      {busy ? 'جارٍ الخروج…' : children || title}
    </button>
    {error && <span role="alert">{error}</span>}
  </form>;
}
