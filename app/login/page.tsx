import { redirect } from "next/navigation";
import { db, configured } from "@/lib/supabase";
import { consumeLimit } from "@/lib/rate-limit";
import { LoginSubmit, PasswordInput } from "./login-controls";

const usernamePattern = /^[a-z][a-z0-9.]{2,29}$/;

async function login(form: FormData) {
  "use server";
  if (!configured()) redirect("/login?error=config");

  const username = String(form.get("username") || "")
    .trim()
    .toLowerCase();
  const password = String(form.get("password") || "");
  if (!usernamePattern.test(username)) redirect("/login?error=invalid");

  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(username),
  );
  const key =
    "login:" +
    Array.from(new Uint8Array(digest), (byte) =>
      byte.toString(16).padStart(2, "0"),
    ).join("");

  const client = await db();
  const limit = await consumeLimit(client, key, 5);
  if (limit.status === 429) redirect("/login?error=locked");
  if (!limit.ok) redirect("/login?error=config");

  const lookupSecret = process.env.AUTH_EMAIL_LOOKUP_SECRET;
  if (!lookupSecret || Buffer.byteLength(lookupSecret) < 32)
    redirect("/login?error=config");
  const { data: email, error: lookupError } = await client.rpc(
    "lookup_auth_email_for_username",
    { p_username: username, p_secret: lookupSecret },
  );
  if (lookupError) redirect("/login?error=config");
  if (typeof email !== "string") redirect("/login?error=invalid");

  const { error } = await client.auth.signInWithPassword({
    email,
    password,
  });
  if (error) redirect("/login?error=invalid");
  redirect("/");
}

export default async function Login({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const p = await searchParams;
  return (
    <main className="login login-premium">
      <style>{`
        .login-premium{display:flex;flex-direction:column;min-height:100vh;min-height:100svh;padding:0 0 14px}
        .login-layout{display:flex;flex:1;min-height:0}
        .login-premium .login-brand{background:linear-gradient(145deg,#eaf5fc 0%,#dceefa 100%);padding:36px}
        .login-layout .login-brand,.login-layout .login-form{flex:1 1 50%;min-width:0}
        .login-premium .login-official-logo{width:min(360px,70%);height:auto;max-height:360px;margin-bottom:24px}
        .login-premium .login-brand h1{font-size:clamp(24px,3vw,38px);font-weight:700;color:#1a7dbb;line-height:1.8}
        .login-premium .login-form{width:auto;max-width:none;align-items:center;justify-content:center;gap:22px}
        .login-premium .login-form label,.login-premium .login-form .alert,.login-premium .login-form .primary{width:min(100%,420px)}
        .login-premium .login-form label{display:flex;flex-direction:column;gap:8px;color:#263747;font-weight:600}
        .login-premium .login-form input{min-height:48px;border-radius:10px}
        .login-premium .login-form .primary{min-height:48px;border-radius:10px;font-size:15px}
        .login-premium .login-footer{position:static;margin-top:auto;padding:16px 12px 0;text-align:center;color:#84919e;font-size:12px}
        @media(max-width:767px){
          .login-premium{min-height:100vh;min-height:100svh;padding:18px 20px 14px}
          .login-layout{flex-direction:column}
          .login-premium .login-brand{flex:none;background:transparent;padding:8px 0}
          .login-premium .login-brand:after{display:none}
          .login-premium .login-official-logo{width:128px;height:128px;margin-bottom:6px}
          .login-premium .login-brand h1{font-size:21px;margin:0}
          .login-premium .login-form{flex:1 1 auto;width:100%;max-width:480px;align-self:center;padding:20px 12px;gap:18px}
          .login-premium .login-footer{padding-top:12px}
        }
      `}</style>
      <div className="login-layout">
        <section className="login-brand" aria-label="مركز إدراك">
          <img
            className="login-official-logo"
            src="/brand/idrak-logo.webp"
            alt="شعار مركز إدراك"
            width={300}
            height={300}
          />
          <h1>من الإدراك تبدأ الرحلة</h1>
        </section>
        <form action={login} className="login-form" aria-label="تسجيل الدخول">
          {p.error === "invalid" && (
            <div className="alert" role="alert">
              اسم المستخدم أو كلمة المرور غير صحيحة
            </div>
          )}
          {p.error === "locked" && (
            <div className="alert" role="alert">
              تجاوزت محاولات هذا الاسم الحد المسموح. تتجدد المحاولات بعد انتهاء
              نافذة الـ15 دقيقة.
            </div>
          )}
          {p.error === "config" && (
            <div className="alert" role="alert">
              تعذّر التحقق من إعدادات الدخول. تواصل مع مسؤولة النظام.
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
              minLength={3}
              maxLength={30}
            />
          </label>
          <label>
            كلمة المرور
            <PasswordInput />
          </label>
          <LoginSubmit />
        </form>
      </div>
      <footer className="login-footer">
        جميع الحقوق محفوظة © مركز إدراك 2026
      </footer>
    </main>
  );
}
