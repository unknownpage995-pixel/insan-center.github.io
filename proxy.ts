import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { securityHeaders } from "./lib/security-headers";
import { requireMutationProtection } from "./lib/request-protection";
import { consumeLimit, rateResponse } from "./lib/rate-limit";

// Next.js 16 calls middleware "proxy"; do not add a conflicting middleware.ts.
export async function proxy(req: NextRequest) {
  const nonce = btoa(crypto.randomUUID());
  const security = securityHeaders(
    nonce,
    process.env.NODE_ENV === "production",
  );
  const headers = new Headers(req.headers);
  headers.set("x-nonce", nonce);
  headers.set("Content-Security-Policy", security["Content-Security-Policy"]);
  const finish = (r: Response) => {
    for (const [k, v] of Object.entries(security)) r.headers.set(k, v);
    return r;
  };
  const pathname = req.nextUrl.pathname;
  const isApiRequest = pathname.startsWith("/api/");
  const isPublicPage = [
    "/login",
    "/forgot-password",
    "/reset-password",
    "/auth/recovery/callback",
  ].includes(pathname);
  const isPublicRequest =
    isPublicPage ||
    (pathname === "/api/csrf" && req.method === "GET") ||
    (pathname === "/api/auth/forgot-password" && req.method === "POST") ||
    (pathname === "/api/auth/recovery-password" && req.method === "POST") ||
    pathname === "/auth/logout" ||
    pathname.startsWith("/_next/") ||
    pathname === "/favicon.ico" ||
    pathname === "/sw.js" ||
    pathname === "/site.webmanifest" ||
    pathname.startsWith("/brand/") ||
    pathname.startsWith("/fonts/");
  const redirectToLogin = () =>
    finish(NextResponse.redirect(new URL("/login", req.url), 302));
  if (
    req.method === "POST" &&
    (req.nextUrl.pathname.startsWith("/api/") ||
      req.nextUrl.pathname === "/auth/logout")
  ) {
    const blocked = requireMutationProtection(req);
    if (blocked) return finish(blocked);
  }
  let res = NextResponse.next({ request: { headers } });
  if (
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  ) {
    if (!isPublicRequest && !isApiRequest) return redirectToLogin();
    if (!isPublicRequest)
      return finish(
        NextResponse.json(
          { error: "خدمة المصادقة غير متاحة." },
          { status: 503 },
        ),
      );
    return finish(res);
  }
  const client = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      cookieOptions: {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
      },
      cookies: {
        getAll: () => req.cookies.getAll(),
        setAll(values) {
          values.forEach(({ name, value }) => {
            req.cookies.set(name, value);
          });
          headers.set("cookie", req.cookies.toString());
          res = NextResponse.next({ request: { headers } });
          values.forEach(({ name, value, options }) =>
            res.cookies.set(name, value, options),
          );
        },
      },
    },
  );
  if (req.nextUrl.pathname === "/login" && req.method === "POST") {
    const ip =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      req.headers.get("x-real-ip");
    if (!ip) return finish(rateResponse(503));
    const digest = await crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(ip),
    );
    const key =
      "iplogin:" +
      Array.from(new Uint8Array(digest), (b) =>
        b.toString(16).padStart(2, "0"),
      ).join("");
    const limit = await consumeLimit(client, key, 5);
    if (!limit.ok) return finish(rateResponse(limit.status));
  }
  const {
    data: { user },
  } = await client.auth.getUser();
  if (!user && !isPublicRequest) {
    if (isApiRequest || !["GET", "HEAD"].includes(req.method))
      return finish(
        NextResponse.json({ error: "يلزم تسجيل الدخول." }, { status: 401 }),
      );
    return redirectToLogin();
  }
  let profile: { role: string; active: boolean; must_change_password: boolean } | null = null;
  if (user) {
    const { data } = await client
      .from("profiles")
      .select("role,active,must_change_password")
      .eq("id", user.id)
      .single();
    profile = data;
  }
  const passwordChangeAllowed =
    (pathname === "/account/password" && req.method === "GET") ||
    (pathname === "/api/account/password" && req.method === "POST") ||
    (pathname === "/auth/recovery/callback" && req.method === "GET") ||
    (pathname === "/reset-password" && req.method === "GET") ||
    (pathname === "/api/auth/recovery-password" && req.method === "POST") ||
    (pathname === "/api/csrf" && req.method === "GET") ||
    pathname === "/auth/logout" ||
    pathname.startsWith("/_next/") ||
    pathname === "/favicon.ico" ||
    pathname.startsWith("/brand/") ||
    pathname.startsWith("/fonts/");
  if (user && profile?.must_change_password && !passwordChangeAllowed) {
    if (pathname.startsWith("/api/"))
      return finish(
        NextResponse.json(
          { error: "يلزم تغيير كلمة المرور قبل استخدام النظام." },
          { status: 403 },
        ),
      );
    return finish(
      NextResponse.redirect(new URL("/account/password", req.url)),
    );
  }
  if (req.nextUrl.pathname.startsWith("/api/") && user) {
    const limit = await consumeLimit(client, "api:" + user.id, 60);
    if (!limit.ok) return finish(rateResponse(limit.status));
  }
  if (["/settings", "/reports", "/expenses"].includes(req.nextUrl.pathname)) {
    if (!user) return finish(NextResponse.redirect(new URL("/login", req.url)));
    if (!profile?.active || profile.role !== "admin")
      return finish(
        req.nextUrl.pathname === "/settings"
          ? NextResponse.redirect(new URL("/", req.url))
          : new NextResponse("غير مسموح", { status: 403 }),
      );
  }
  return finish(res);
}
export const config = { matcher: ["/:path*"] };
