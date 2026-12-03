import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { accountContext, isAccountContext, validatedBody } from "@/lib/account-api";
import { usernameSchema } from "@/lib/account";
import { requireMutationProtection } from "@/lib/request-protection";

const schema = z.object({ username: usernameSchema }).strict();

export async function POST(req: NextRequest) {
  const blocked = requireMutationProtection(req);
  if (blocked) return blocked;

  const account = await accountContext();
  if (!isAccountContext(account)) return account;
  if (account.profile.must_change_password)
    return NextResponse.json(
      { error: "غيّر كلمة المرور أولاً." },
      { status: 403 },
    );

  const parsed = await validatedBody(req, schema);
  if ("response" in parsed) return parsed.response;

  const { data, error } = await account.client.rpc("is_username_available", {
    p_username: parsed.data.username,
  });
  if (error)
    return NextResponse.json(
      { error: "تعذّر التحقق من توفر اسم المستخدم." },
      { status: 503 },
    );

  return NextResponse.json({ available: data === true });
}
