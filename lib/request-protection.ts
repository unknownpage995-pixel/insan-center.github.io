import { NextResponse, type NextRequest } from 'next/server';
import { isSameOrigin } from './origin';
import { csrfCookieName, csrfSecret, CSRF_HEADER, verifyCsrfToken } from './csrf';

/** Run before configuration checks, authentication and all mutations. */
export function requireMutationProtection(req: NextRequest): NextResponse | null {
  if (!isSameOrigin(req) || req.headers.get('sec-fetch-site') === 'cross-site') {
    return NextResponse.json({ error: 'مصدر الطلب غير مسموح.', code: 'ORIGIN_REJECTED' }, { status: 403 });
  }
  try {
    const valid = verifyCsrfToken(
      req.cookies.get(csrfCookieName())?.value,
      req.headers.get(CSRF_HEADER),
      csrfSecret(),
    );
    if (!valid) {
      return NextResponse.json({ error: 'تعذّر التحقق من الطلب. أعد المحاولة من صفحة المركز.', code: 'CSRF_INVALID' }, { status: 403 });
    }
  } catch {
    return NextResponse.json({ error: 'إعداد حماية الطلبات غير مكتمل. تواصل مع مسؤول النظام.', code: 'CSRF_UNAVAILABLE' }, { status: 503 });
  }
  return null;
}
