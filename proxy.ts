import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { securityHeaders } from "./lib/security-headers";
import { requireMutationProtection } from "./lib/request-protection";
import { consumeLimit, rateResponse } from "./lib/rate-limit";
import { timeoutFetch } from "./lib/timeout-fetch/index";

export async function proxy(req: NextRequest) {
  const nonce = btoa(crypto.randomUUID());
  const security = securityHeaders(nonce, process.env.NODE_ENV === "production");
  const headers = new Headers(req.headers);
  headers.set("x-nonce", nonce);
  headers.set("Content-Security-Policy", security["Content-Security-Policy"]);
  const finish = (r: Response) => {
    for (const [k, v] of Object.entries(security)) r.headers.set(k, v);
    return r;
  };
  const path = req.nextUrl.pathname;
  if (
    req.method === "POST" &&
    (path.startsWith("/api/") || path === "/auth/logout" || path === "/auth/login")
  ) {
    const blocked = requireMutationProtection(req);
    if (blocked) return finish(blocked);
  }
  let res = NextResponse.next({ request: { headers } });
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)
    return finish(res);
  const client = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      global: { fetch: timeoutFetch },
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
  if (path === "/auth/login" && req.method === "POST") {
    const ip =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      req.headers.get("x-real-ip") ||
      (process.env.NODE_ENV !== "production" ? "127.0.0.1" : null);
    if (!ip) return finish(rateResponse(503));
    const digest = await crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(ip),
    );
    const key =
      "iplogin:" +
      Array.from(new Uint8Array(digest), (byte) =>
        byte.toString(16).padStart(2, "0"),
      ).join("");
    const limit = await consumeLimit(client, key, 5);
    if (!limit.ok) return finish(rateResponse(limit.status));
  }

  const {
    data: { user },
  } = await client.auth.getUser();
  if (path.startsWith("/api/") && user) {
    const limit = await consumeLimit(client, "api:" + user.id, 60);
    if (!limit.ok) return finish(rateResponse(limit.status));
  }
  if (["/settings", "/reports", "/expenses"].includes(path)) {
    if (!user) return finish(NextResponse.redirect(new URL("/login", req.url)));
    const { data: profile } = await client
      .from("profiles")
      .select("role,active")
      .eq("id", user.id)
      .single();
    if (!profile?.active || profile.role !== "admin")
      return finish(
        path === "/settings"
          ? NextResponse.redirect(new URL("/", req.url))
          : new NextResponse("غير مسموح", { status: 403 }),
      );
  }
  return finish(res);
}
export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|brand/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};