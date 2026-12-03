"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { csrfFetch } from "@/lib/client-request";
import { newPasswordSchema, usernameSchema } from "@/lib/account";

type PasswordFieldProps = {
  label: string;
  value: string;
  autoComplete: string;
  onChange: (value: string) => void;
};

function PasswordField({
  label,
  value,
  autoComplete,
  onChange,
}: PasswordFieldProps) {
  const [visible, setVisible] = useState(false);
  return (
    <label className="account-field">
      {label}
      <div className="account-password-input">
        <input
          dir="ltr"
          type={visible ? "text" : "password"}
          value={value}
          autoComplete={autoComplete}
          onChange={(event) => onChange(event.target.value)}
          required
        />
        <button
          type="button"
          className="account-password-toggle"
          aria-label={visible ? "إخفاء كلمة المرور" : "إظهار كلمة المرور"}
          aria-pressed={visible}
          onClick={() => setVisible((current) => !current)}
        >
          {visible ? "إخفاء" : "إظهار"}
        </button>
      </div>
    </label>
  );
}

async function submitJson(path: string, value: Record<string, string>) {
  const response = await csrfFetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(value),
  });
  const result: unknown = await response.json();
  if (!response.ok) {
    const message =
      typeof result === "object" &&
      result !== null &&
      "error" in result &&
      typeof result.error === "string"
        ? result.error
        : "تعذّر إتمام الطلب. حاول مجددًا.";
    throw new Error(message);
  }
  return result;
}

export default function AccountSettings({
  username: initialUsername,
  passwordOnly = false,
}: {
  username: string;
  passwordOnly?: boolean;
}) {
  const [username, setUsername] = useState(initialUsername);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [usernamePassword, setUsernamePassword] = useState("");
  const [availability, setAvailability] = useState<
    "idle" | "checking" | "available" | "unavailable" | "error"
  >("idle");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [messageKind, setMessageKind] = useState<"error" | "success">("error");

  const requirements = useMemo(
    () => ({
      length: newPassword.length >= 10,
      letter: /\p{L}/u.test(newPassword),
      number: /\p{N}/u.test(newPassword),
      notUsername:
        !!newPassword &&
        newPassword.toLocaleLowerCase() !== initialUsername.toLocaleLowerCase(),
    }),
    [initialUsername, newPassword],
  );
  const strength = Object.values(requirements).filter(Boolean).length;
  const validPassword = newPasswordSchema.safeParse(newPassword).success;
  const confirmationValid =
    confirmPassword.length > 0 && confirmPassword === newPassword;
  const cleanUsername = username.trim().toLowerCase();
  const validUsername = usernameSchema.safeParse(cleanUsername).success;
  const passwordDirty =
    currentPassword !== "" || newPassword !== "" || confirmPassword !== "";
  const usernameDirty =
    cleanUsername !== initialUsername || usernamePassword !== "";

  useEffect(() => {
    if (!passwordDirty && !usernameDirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [passwordDirty, usernameDirty]);

  useEffect(() => {
    if (!validUsername || cleanUsername === initialUsername) {
      setAvailability("idle");
      return;
    }

    let active = true;
    setAvailability("checking");
    const timer = window.setTimeout(() => {
      void submitJson("/api/account/username-availability", {
        username: cleanUsername,
      })
        .then((result) => {
          if (!active) return;
          setAvailability(
            (result as { available?: boolean }).available
              ? "available"
              : "unavailable",
          );
        })
        .catch(() => {
          if (active) setAvailability("error");
        });
    }, 350);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [cleanUsername, initialUsername, validUsername]);

  useEffect(() => {
    if (!message) return;
    const timer = window.setTimeout(() => setMessage(""), 3500);
    return () => window.clearTimeout(timer);
  }, [message]);

  async function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setMessage("");
    try {
      await submitJson("/api/account/password", {
        currentPassword,
        newPassword,
        confirmPassword,
      });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setMessageKind("success");
      setMessage("تم تحديث كلمة المرور بنجاح");
      if (passwordOnly) window.location.assign("/");
    } catch (error) {
      setMessageKind("error");
      setMessage(
        error instanceof Error ? error.message : "تعذّر تحديث كلمة المرور.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function changeUsername(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !validUsername || availability !== "available") return;
    setBusy(true);
    setMessage("");
    try {
      const result = (await submitJson("/api/account/username", {
        username: cleanUsername,
        currentPassword: usernamePassword,
      })) as { username: string };
      setUsername(result.username);
      setUsernamePassword("");
      setAvailability("idle");
      setMessageKind("success");
      setMessage("تم تحديث اسم المستخدم.");
    } catch (error) {
      setMessageKind("error");
      setMessage(
        error instanceof Error ? error.message : "تعذّر تحديث اسم المستخدم.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="account-settings">
      <section className="panel account-panel">
        <h2>تغيير كلمة المرور</h2>
        <p>استخدم كلمة مرور لا تقل عن 10 خانات وتضم حرفًا ورقمًا.</p>
        <form onSubmit={changePassword} aria-busy={busy}>
          <PasswordField
            label="كلمة المرور الحالية"
            value={currentPassword}
            autoComplete="current-password"
            onChange={setCurrentPassword}
          />
          <PasswordField
            label="كلمة المرور الجديدة"
            value={newPassword}
            autoComplete="new-password"
            onChange={setNewPassword}
          />
          <div className="password-strength" aria-live="polite">
            <div
              className="password-strength-meter"
              aria-label={`قوة كلمة المرور: ${strength} من 4`}
            >
              <span style={{ width: `${(strength / 4) * 100}%` }} />
            </div>
            <strong>
              {strength <= 1
                ? "ضعيفة"
                : strength < 4
                  ? "متوسطة"
                  : "مستوفية للشروط"}
            </strong>
          </div>
          <ul className="password-requirements">
            <li className={requirements.length ? "valid" : ""}>
              10 خانات على الأقل
            </li>
            <li className={requirements.letter ? "valid" : ""}>
              حرف واحد على الأقل
            </li>
            <li className={requirements.number ? "valid" : ""}>
              رقم واحد على الأقل
            </li>
            <li className={requirements.notUsername ? "valid" : ""}>
              لا تطابق اسم المستخدم
            </li>
          </ul>
          <PasswordField
            label="تأكيد كلمة المرور الجديدة"
            value={confirmPassword}
            autoComplete="new-password"
            onChange={setConfirmPassword}
          />
          {confirmPassword && !confirmationValid && (
            <small className="field-error" role="alert">
              كلمتا المرور غير متطابقتين.
            </small>
          )}
          <button
            className="primary"
            disabled={
              busy ||
              !currentPassword ||
              !validPassword ||
              !requirements.notUsername ||
              !confirmationValid
            }
            aria-busy={busy}
          >
            {busy ? "جارٍ التحديث..." : "تحديث كلمة المرور"}
          </button>
        </form>
      </section>
      {!passwordOnly && (
        <section className="panel account-panel account-information-panel">
          <h2>معلومات الحساب</h2>
          <p>هذه البيانات للعرض فقط.</p>
          <dl className="account-information" aria-label="معلومات الحساب">
            <div>
              <dt>اسم المستخدم</dt>
              <dd dir="ltr">{username || "غير محدد"}</dd>
            </div>
          </dl>
        </section>
      )}
      {!passwordOnly && (
        <section className="panel account-panel">
          <h2>تغيير اسم المستخدم</h2>
          <p>يُستخدم هذا الاسم لتسجيل الدخول، ولا يُعرض البريد الداخلي.</p>
          <form onSubmit={changeUsername} aria-busy={busy}>
            <label className="account-field">
              اسم المستخدم الجديد
              <input
                dir="ltr"
                value={username}
                autoComplete="username"
                minLength={3}
                maxLength={30}
                pattern="[a-z][a-z0-9.]{2,29}"
                onChange={(event) =>
                  setUsername(event.target.value.toLowerCase())
                }
                required
                aria-describedby="username-help username-availability"
              />
              <small id="username-help">
                3 إلى 30 خانة؛ يبدأ بحرف إنجليزي صغير ويقبل الحروف والأرقام
                والنقطة.
              </small>
              <small id="username-availability" role="status" aria-live="polite">
                {cleanUsername === initialUsername
                  ? "هذا اسم المستخدم الحالي."
                  : availability === "checking"
                    ? "جارٍ التحقق من التوفر…"
                    : availability === "available"
                      ? "اسم المستخدم متاح."
                      : availability === "unavailable"
                        ? "اسم المستخدم غير متاح."
                        : availability === "error"
                          ? "تعذّر التحقق. أعد المحاولة."
                          : ""}
              </small>
            </label>
            <PasswordField
              label="كلمة المرور الحالية للتأكيد"
              value={usernamePassword}
              autoComplete="current-password"
              onChange={setUsernamePassword}
            />
            <button
              className="primary"
              disabled={
                busy ||
                !validUsername ||
                cleanUsername === initialUsername ||
                availability !== "available" ||
                !usernamePassword
              }
              aria-busy={busy}
            >
              {busy ? "جارٍ الحفظ..." : "تحديث اسم المستخدم"}
            </button>
          </form>
        </section>
      )}

      {message && (
        <p
          className={messageKind === "error" ? "alert" : "toast"}
          role={messageKind === "error" ? "alert" : "status"}
        >
          {message}
        </p>
      )}
    </div>
  );
}
