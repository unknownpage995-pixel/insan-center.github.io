import { redirect } from "next/navigation";
import { db, configured } from "@/lib/supabase";
export default async function Login({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const p = await searchParams;
  async function login(form: FormData) {
    "use server";
    if (!configured()) redirect("/login?error=config");
    const c = await db();
    const { error } = await c.auth.signInWithPassword({
      email: String(form.get("email")),
      password: String(form.get("password")),
    });
    if (error) redirect("/login?error=invalid");
    redirect("/");
  }
  return (
    <main className="login">
      <div className="login-brand">
        <img
          className="login-official-logo"
          src="/brand/idrak-logo.webp"
          alt="مركز إدراك للتعليم والتمكين — من الإدراك تبدأ الرحلة"
          width={300}
          height={300}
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
      <form action={login} className="login-form">
        <span className="eyebrow">IDRAK CENTER</span>
        <h2>أهلاً بعودتك</h2>
        <p>سجّل دخولك لمتابعة يومك في المركز.</p>
        {p.error && (
          <div className="alert">
            {p.error === "config"
              ? "لم يتم إعداد الاتصال بقاعدة البيانات. راجع دليل الإعداد."
              : "تعذّر تسجيل الدخول. تحقق من البريد وكلمة المرور."}
          </div>
        )}
        <label>
          البريد الإلكتروني
          <input
            dir="ltr"
            type="email"
            name="email"
            required
            autoComplete="username"
          />
        </label>
        <label>
          كلمة المرور
          <input
            dir="ltr"
            type="password"
            name="password"
            required
            autoComplete="current-password"
            minLength={8}
          />
        </label>
        <button className="primary">تسجيل الدخول ←</button>
        <small>
          نظام داخلي مغلق: مديرة واحدة وموظفة استقبال واحدة فقط. لا يوجد تسجيل
          عام أو بوابات أخرى.
        </small>
      </form>
    </main>
  );
}
