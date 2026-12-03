import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db, configured } from "@/lib/supabase";
import { consumeLimit } from "@/lib/rate-limit";
import { publicOrigin } from "@/lib/origin";
import { requireMutationProtection } from "@/lib/request-protection";
import { validatedBody } from "@/lib/account-api";

const schema = z
  .object({ email: z.string().trim().email().max(254) })
  .strict();

export async function POST(req: NextRequest) {
  const blocked = requireMutationProtection(req);
  if (blocked) return blocked;
  if (!configured())
    return NextResponse.json(
      { error: "خدمة الاستعادة غير متاحة حاليًا." },
      { status: 503 },
    );

  const parsed = await validatedBody(req, schema);
  if ("response" in parsed) return parsed.response;

  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip");
  if (!ip)
    return NextResponse.json(
      { error: "تعذّر التحقق من الطلب." },
      { status: 503 },
    );

  const client = await db();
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
  if (!limit.ok)
    return NextResponse.json(
      { error: "طلبات كثيرة. انتظري قليلًا ثم حاولي مجددًا." },
      {
        status: limit.status,
        headers: { "Retry-After": "60", "Cache-Control": "no-store" },
      },
    );

  const origin = publicOrigin(req);
  if (!origin)
    return NextResponse.json(
      { error: "تعذّر التحقق من عنوان الخدمة." },
      { status: 503 },
    );

  const redirectTo = new URL("/auth/recovery/callback", origin).toString();
  const { error } = await client.auth.resetPasswordForEmail(
    parsed.data.email,
    { redirectTo },
  );

  if (error && error.code !== "user_not_found")
    return NextResponse.json(
      { error: "تعذّر إرسال الرابط الآن. حاولي مجددًا لاحقًا." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );

  return NextResponse.json(
    { success: true },
    { headers: { "Cache-Control": "no-store" } },
  );
}
