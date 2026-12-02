import { NextResponse, type NextRequest } from 'next/server';
import { csrfCookieName, csrfSecret, CSRF_MAX_AGE_SECONDS, isValidCsrfToken, issueCsrfToken } from '@/lib/csrf';
import { isSameOrigin } from '@/lib/origin';

export const dynamic = 'force-dynamic';

/** Read-only bootstrap; never authenticates or authorizes a database operation. */
export async function GET(req: NextRequest) {
  if (req.headers.get('sec-fetch-site') === 'cross-site' ||
      (req.headers.has('origin') && !isSameOrigin(req))) {
    return NextResponse.json({ error: 'مصدر الطلب غير مسموح.' }, { status: 403 });
  }
  try {
    const secret = csrfSecret();
    const current = req.cookies.get(csrfCookieName())?.value;
    const token = current && isValidCsrfToken(current, secret) ? current : issueCsrfToken(secret);
    const response = NextResponse.json({ token }, {
      headers: { 'Cache-Control': 'private, no-store, max-age=0', 'Vary': 'Cookie, Origin, Sec-Fetch-Site' },
    });
    response.cookies.set(csrfCookieName(), token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      path: '/',
      maxAge: CSRF_MAX_AGE_SECONDS,
    });
    return response;
  } catch {
    return NextResponse.json({ error: 'إعداد حماية الطلبات غير مكتمل. تواصل مع مسؤول النظام.' }, { status: 503 });
  }
}
