import { db, configured } from '@/lib/supabase';
import { NextRequest, NextResponse } from 'next/server';
import { requireMutationProtection } from '@/lib/request-protection';
import { publicOrigin } from '@/lib/origin';
import { csrfCookieName } from '@/lib/csrf';

export async function POST(req: NextRequest) {
  const blocked = requireMutationProtection(req);
  if (blocked) return blocked;
  if (!configured()) return NextResponse.json({ error: 'يجب ربط قاعدة البيانات أولاً.' }, { status: 503 });
  try {
    const client = await db();
    const { error } = await client.auth.signOut();
    if (error) return NextResponse.json({ error: 'تعذّر تسجيل الخروج. أعد المحاولة.' }, { status: 503 });
    // Redirect to the same validated public origin, not an internal proxy URL.
    const response = NextResponse.redirect(new URL('/login', publicOrigin(req)!), 303);
    response.cookies.set(csrfCookieName(), '', {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      path: '/',
      maxAge: 0,
    });
    return response;
  } catch {
    return NextResponse.json({ error: 'تعذّر تسجيل الخروج. أعد المحاولة.' }, { status: 503 });
  }
}
