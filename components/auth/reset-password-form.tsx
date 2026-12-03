"use client";

import { useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { csrfFetch } from "@/lib/client-request";
import { newPasswordSchema, passwordIsUsername } from "@/lib/account";

export default function ResetPasswordForm({
  username,
}: {
  username: string;
}) {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmation, setShowConfirmation] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const rules = useMemo(
    () => ({
      length: password.length >= 10,
      letter: /\p{L}/u.test(password),
      number: /\p{N}/u.test(password),
      differs: !passwordIsUsername(password, username),
    }),
    [password, username],
  );
  const valid =
    newPasswordSchema.safeParse(password).success &&
    rules.differs &&
    password === confirmation;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError("");
    setSuccess("");

    try {
      const response = await csrfFetch("/api/auth/recovery-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          newPassword: password,
          confirmPassword: confirmation,
        }),
      });
      const result = (await response.json()) as { error?: string };
      if (!response.ok)
        throw new Error(result.error || "تعذّر تحديث كلمة المرور.");
      setSuccess("تم تحديث كلمة المرور. جارٍ تحويلك إلى صفحة الدخول.");
      window.setTimeout(() => router.push("/"), 900);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "تعذّر تحديث كلمة المرور. اطلبي رابط استعادة جديدًا.",
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <form className="login-form" onSubmit={submit} aria-label="تعيين كلمة مرور جديدة">
      <span className="eyebrow">حماية الحساب</span>
      <h2>تعيين كلمة المرور الجديدة</h2>
      <p>اختاري كلمة مرور قوية لا تطابق اسم المستخدم.</p>
      <label>
        كلمة المرور الجديدة
        <div className="password-input">
          <input
            type={showPassword ? "text" : "password"}
            dir="ltr"
            autoComplete="new-password"
            minLength={10}
            maxLength={128}
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
          <button
            className="password-visibility"
            type="button"
            aria-label={
              showPassword ? "إخفاء كلمة المرور" : "إظهار كلمة المرور"
            }
            aria-pressed={showPassword}
            onClick={() => setShowPassword((value) => !value)}
          >
            {showPassword ? "إخفاء" : "إظهار"}
          </button>
        </div>
      </label>
      <ul className="password-checklist" aria-label="شروط كلمة المرور">
        <li className={rules.length ? "met" : ""}>
          <span aria-hidden="true">{rules.length ? "✓" : "○"}</span>
          10 خانات على الأقل
        </li>
        <li className={rules.letter ? "met" : ""}>
          <span aria-hidden="true">{rules.letter ? "✓" : "○"}</span>
          تحتوي حرفًا
        </li>
        <li className={rules.number ? "met" : ""}>
          <span aria-hidden="true">{rules.number ? "✓" : "○"}</span>
          تحتوي رقمًا
        </li>
        <li className={rules.differs ? "met" : ""}>
          <span aria-hidden="true">{rules.differs ? "✓" : "○"}</span>
          لا تطابق اسم المستخدم
        </li>
      </ul>
      <label>
        تأكيد كلمة المرور
        <div className="password-input">
          <input
            type={showConfirmation ? "text" : "password"}
            dir="ltr"
            autoComplete="new-password"
            maxLength={128}
            required
            value={confirmation}
            onChange={(event) => setConfirmation(event.target.value)}
            aria-invalid={Boolean(confirmation && password !== confirmation)}
            aria-describedby={
              confirmation && password !== confirmation
                ? "confirm-password-error"
                : undefined
            }
          />
          <button
            className="password-visibility"
            type="button"
            aria-label={
              showConfirmation ? "إخفاء التأكيد" : "إظهار التأكيد"
            }
            aria-pressed={showConfirmation}
            onClick={() => setShowConfirmation((value) => !value)}
          >
            {showConfirmation ? "إخفاء" : "إظهار"}
          </button>
        </div>
        {confirmation && password !== confirmation && (
          <small
            className="password-field-error"
            id="confirm-password-error"
            role="alert"
          >
            كلمتا المرور غير متطابقتين.
          </small>
        )}
      </label>
      {error && (
        <div className="alert" role="alert">
          {error}
        </div>
      )}
      {success && (
        <div className="toast" role="status" aria-live="polite">
          {success}
        </div>
      )}
      <button
        className="primary"
        type="submit"
        disabled={pending || !valid}
        aria-busy={pending}
      >
        {pending ? "جارٍ الحفظ..." : "حفظ كلمة المرور"}
      </button>
    </form>
  );
}
