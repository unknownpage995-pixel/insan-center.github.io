import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import ResetPasswordForm from "@/components/auth/reset-password-form";
import {
  isValidRecoveryCookie,
  RECOVERY_COOKIE_NAME,
} from "@/lib/password-recovery";
import { db, configured } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export default async function ResetPasswordPage() {
  if (!configured()) redirect("/forgot-password?error=link");

  const client = await db();
  const {
    data: { user },
  } = await client.auth.getUser();
  if (!user) redirect("/forgot-password?error=link");

  const cookieStore = await cookies();
  if (
    !isValidRecoveryCookie(
      cookieStore.get(RECOVERY_COOKIE_NAME)?.value,
      user.id,
    )
  )
    redirect("/forgot-password?error=link");

  const { data: profile } = await client
    .from("profiles")
    .select("username,role,active")
    .eq("id", user.id)
    .single();
  if (!profile?.active || !["admin", "reception"].includes(profile.role))
    redirect("/login");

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
      <ResetPasswordForm username={profile.username || ""} />
    </main>
  );
}
