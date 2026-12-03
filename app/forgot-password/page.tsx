"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { csrfFetch } from "@/lib/client-request";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [cooldown, setCooldown] = useState(0);
  const requestLocked = useRef(false);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("error") === "link")
      setError("تعذّر التحقق من رابط الاستعادة. اطلبي رابطًا جديدًا.");
  }, []);

  useEffect(() => {
    if (cooldown <= 0) {
      requestLocked.current = false;
      return;
    }
    const timer = window.setTimeout(
      () => setCooldown((value) => Math.max(0, value - 1)),
      1000,
    );
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (requestLocked.current) return;
    requestLocked.current = true;
    setPending(true);
    setCooldown(60);
    setMessage("");
    setError("");

    try {
      const response = await csrfFetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const result = (await response.json()) as { error?: string };
      if (!response.ok)
        throw new Error(result.error || "تعذّر إرسال الرابط. حاولي لاحقًا.");
      setMessage(
        "تم إرسال الرابط، يرجى تفقد بريدك الإلكتروني (وتفقد مجلد Spam).",
      );
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "تعذّر إرسال الرابط. حاولي لاحقًا.",
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="login" dir="rtl">
      <section className="login-brand" aria-label="مركز إدراك">
        <img
          className="login-official-logo"
          src="/brand/idrak-logo.webp"
          alt="شعار مركز إدراك"
          width={300}
          height={300}
        />
        <h1>من الإدراك تبدأ الرحلة</h1>
        <p>نظام إدارة مركز إدراك للتعليم والتمكين</p>
      </section>
      <form
        className="login-form"
        aria-label="استعادة كلمة المرور"
        onSubmit={submit}
      >
        <Link className="eyebrow recovery-login-link" href="/login">
          حماية الحساب
        </Link>
        <h2>استعادة كلمة المرور</h2>
        <p>
          أدخلي بريدك الإلكتروني المسجل وسنرسل لك رابطًا لتعيين كلمة مرور جديدة.
        </p>
        <label>
          البريد الإلكتروني
          <input
            type="email"
            dir="ltr"
            name="email"
            autoComplete="email"
            maxLength={254}
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </label>
        {message && (
          <div className="empty-note" role="status" aria-live="polite">
            {message}
          </div>
        )}
        {error && (
          <div className="alert" role="alert" aria-live="assertive">
            {error}
          </div>
        )}
        <button
          className="primary"
          type="submit"
          disabled={pending || cooldown > 0}
          aria-busy={pending}
        >
          {cooldown > 0
            ? `يرجى الانتظار (${cooldown}) ثانية...`
            : pending
              ? "جارٍ إرسال الرابط..."
              : "إرسال رابط الاستعادة"}
        </button>
        <small className="recovery-cooldown-help">
          لأسباب أمنية، لا يمكنك طلب رابط جديد قبل انتهاء العد التنازلي.
        </small>
        <Link className="link" href="/login">
          العودة إلى تسجيل الدخول
        </Link>
      </form>
    </main>
  );
}
