"use client";
import { useState } from "react";
import { useFormStatus } from "react-dom";
import { Eye, EyeOff } from "lucide-react";

export function PasswordInput({ name }: { name: string }) {
  const [show, setShow] = useState(false);
  return (
    <div className="password-field" style={{ position: "relative", width: "100%" }}>
      <input
        dir="ltr"
        type={show ? "text" : "password"}
        name={name}
        required
        autoComplete="current-password"
        style={{ width: "100%", paddingLeft: "45px" }}
      />
      <button
        type="button"
        onClick={() => setShow(!show)}
        aria-label={show ? "إخفاء كلمة المرور" : "إظهار كلمة المرور"}
        style={{ position: "absolute", left: "10px", top: "50%", transform: "translateY(-50%)", background: "none", border: "none", cursor: "pointer", color: "#64748b" }}
      >
        {show ? <EyeOff size={18} /> : <Eye size={18} />}
      </button>
    </div>
  );
}

export function LoginSubmit() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className="primary" disabled={pending}>
      {pending ? "جارٍ تسجيل الدخول..." : "تسجيل الدخول"}
    </button>
  );
}