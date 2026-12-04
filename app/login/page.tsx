'use client';
import Image from 'next/image';
import { useState, type FormEvent } from 'react';
import { csrfFetch } from '@/lib/client-request';

const USERNAME = /^[a-z][a-z0-9._-]{2,29}$/;

export default function Login() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [show, setShow] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const form = new FormData(e.currentTarget);
    const username = String(form.get('username') ?? '').trim().toLowerCase();
    const password = String(form.get('password') ?? '');
    if (!USERNAME.test(username)) {
      setError('اسم المستخدم غير صالح.');
      return;
    }
    setBusy(true);
    setError('');
    let leaving = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const timeout = new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('timeout')), 5000);
      });
      const res = await Promise.race([
        csrfFetch('/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username, password }),
        }),
        timeout,
      ]);
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        leaving = true;
        window.location.assign('/');
        return;
      }
      setError(data.error || 'تعذّر تسجيل الدخول. حاول مجدداً.');
    } catch (err) {
      setError(
        err instanceof Error && err.message === 'timeout'
          ? 'فشل الاتصال بالخادم. تأكد من إعدادات الشبكة.'
          : 'تعذّر الاتصال بالخادم.',
      );
    } finally {
      clearTimeout(timer);
      if (!leaving) setBusy(false);
    }
  }

  return (
    <main className="login">
      <div className="login-brand">
        <Image
          className="login-official-logo"
          src="/brand/idrak-logo.webp"
          alt="مركز إدراك للتعليم والتمكين — من الإدراك تبدأ الرحلة"
          width={720}
          height={720}
          preload
          sizes="(max-width: 760px) 76vw, 360px"
        />
        <h1>
          نرافق الطفل والأسرة،
          <br />
          خطوة بخطوة.
        </h1>
        <p>مركز إدراك للتعليم والتمكين</p>
        <p className="login-tagline">من الإدراك تبدأ الرحلة</p>
        <small>نظام إدارة المركز · وصول آمن للموظفين فقط</small>
      </div>
      <form onSubmit={onSubmit} className="login-form" noValidate>
        <span className="eyebrow">IDRAK CENTER</span>
        <h2>أهلاً بعودتك</h2>
        <p>سجّل دخولك لمتابعة يومك في المركز.</p>
        {error && (
          <div className="alert" role="alert" aria-live="polite">
            {error}
          </div>
        )}
        <label>
          اسم المستخدم
          <input
            dir="ltr"
            type="text"
            name="username"
            required
            autoComplete="username"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            disabled={busy}
          />
        </label>
        <label>
          كلمة المرور
          <input
            dir="ltr"
            type={show ? 'text' : 'password'}
            name="password"
            required
            autoComplete="current-password"
            disabled={busy}
          />
        </label>
        <button type="button" onClick={() => setShow((v) => !v)} disabled={busy}>
          {show ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
        </button>
        <button className="primary" type="submit" disabled={busy}>
          {busy ? 'جارٍ تسجيل الدخول...' : 'تسجيل الدخول ←'}
        </button>
        <small>
          نظام داخلي مغلق: مديرة واحدة وموظفة استقبال واحدة فقط. لا يوجد تسجيل عام أو بوابات أخرى.
        </small>
      </form>
    </main>
  );
}