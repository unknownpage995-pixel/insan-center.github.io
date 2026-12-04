import { NextRequest, NextResponse } from 'next/server';
import { createHash } from 'node:crypto';
import { db, configured } from '@/lib/supabase';
import { requireMutationProtection } from '@/lib/request-protection';
import { consumeLimit } from '@/lib/rate-limit';
import { timeoutFetch } from '@/lib/timeout-fetch/index';

export const dynamic = 'force-dynamic';

const USERNAME = /^[a-z][a-z0-9.]{2,29}$/;
const fail = (status: number, error: string, code: string) =>
    NextResponse.json({ error, code }, { status });
const invalid = () =>
    fail(401, 'اسم المستخدم أو كلمة المرور غير صحيحة.', 'INVALID_CREDENTIALS');

export async function POST(req: NextRequest) {
    const blocked = requireMutationProtection(req);
    if (blocked) return blocked;
    if (!configured()) return fail(503, 'لم يتم إعداد الاتصال بقاعدة البيانات.', 'NOT_CONFIGURED');

    let body: { username?: unknown; password?: unknown };
    try {
        body = await req.json();
    } catch {
        return fail(400, 'طلب غير صالح.', 'BAD_REQUEST');
    }
    const username = String(body.username ?? '').trim().toLowerCase();
    const password = String(body.password ?? '');
    if (!USERNAME.test(username) || password.length < 1 || password.length > 200) return invalid();

    const client = await db(timeoutFetch);

    const key = 'login:' + createHash('sha256').update('user:' + username).digest('hex');
    const limit = await consumeLimit(client, key, 5);
    if (!limit.ok) {
        return limit.status === 429
            ? fail(429, 'محاولات كثيرة. انتظر 15 دقيقة ثم حاول مجدداً.', 'RATE_LIMITED')
            : fail(503, 'تعذّر التحقق من حد المحاولات.', 'LIMIT_UNAVAILABLE');
    }

    const { error } = await client.auth.signInWithPassword({
        email: `${username}@idrak.internal`,
        password,
    });
    if (error) {
        console.error('[login] failed:', error.name, error.status, error.code);
        const badCredentials = error.status === 400 || error.code === 'invalid_credentials';
        return badCredentials
            ? invalid()
            : fail(503, 'تعذّر الاتصال بخدمة الدخول. حاول لاحقاً.', 'AUTH_UNAVAILABLE');
    }
    return NextResponse.json({ ok: true });
}