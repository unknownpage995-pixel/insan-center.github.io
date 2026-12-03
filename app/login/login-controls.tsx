"use client";

import { useState } from "react";
import { useFormStatus } from "react-dom";

export function PasswordInput() {
  const [visible, setVisible] = useState(false);
  return (
    <div className="password-input">
      <input
        dir="ltr"
        type={visible ? "text" : "password"}
        name="password"
        required
        autoComplete="current-password"
        minLength={8}
      />
      <button
        className="password-visibility"
        type="button"
        aria-label={visible ? "إخفاء كلمة المرور" : "إظهار كلمة المرور"}
        aria-pressed={visible}
        onClick={() => setVisible((value) => !value)}
      >
        {visible ? "إخفاء" : "إظهار"}
      </button>
    </div>
  );
}

export function LoginSubmit() {
  const { pending } = useFormStatus();
  return (
    <button className="primary" type="submit" disabled={pending} aria-busy={pending}>
      {pending ? "جارٍ التحقق..." : "تسجيل الدخول"}
    </button>
  );
}
