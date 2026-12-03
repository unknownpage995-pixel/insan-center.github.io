import { NextRequest, NextResponse } from "next/server";
import { db, configured } from "@/lib/supabase";
import { publicOrigin } from "@/lib/origin";
import {
  createRecoveryCookie,
  RECOVERY_COOKIE_MAX_AGE,
  RECOVERY_COOKIE_NAME,
} from "@/lib/password-recovery";

export async function GET(req: NextRequest) {
  const origin = publicOrigin(req);
  if (!origin)
    return new NextResponse("تعذّر التحقق من عنوان الخدمة.", { status: 400 });
  const destination = new URL("/forgot-password?error=link", origin);
  const code = req.nextUrl.searchParams.get("code");
  if (!configured() || !code)
    return NextResponse.redirect(destination);

  const client = await db();
  const { error: exchangeError } =
    await client.auth.exchangeCodeForSession(code);
  if (exchangeError) return NextResponse.redirect(destination);

  const {
    data: { user },
    error: userError,
  } = await client.auth.getUser();
  if (userError || !user) return NextResponse.redirect(destination);

  const { data: profile, error: profileError } = await client
    .from("profiles")
    .select("role,active")
    .eq("id", user.id)
    .single();
  if (
    profileError ||
    !profile?.active ||
    !["admin", "reception"].includes(profile.role)
  )
    return NextResponse.redirect(new URL("/login", origin));

  const response = NextResponse.redirect(new URL("/reset-password", origin));
  response.cookies.set(
    RECOVERY_COOKIE_NAME,
    createRecoveryCookie(user.id),
    {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      path: "/",
      maxAge: RECOVERY_COOKIE_MAX_AGE,
    },
  );
  response.headers.set("Cache-Control", "no-store");
  return response;
}
