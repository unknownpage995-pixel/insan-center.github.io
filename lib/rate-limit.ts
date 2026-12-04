import type { SupabaseClient } from '@supabase/supabase-js';
/** Shared DB counters; errors fail closed. Ingress MUST overwrite x-forwarded-for. */

export async function consumeLimit(
  client: SupabaseClient,
  key: string,
  limit: number,
) {
  try {
    const { data, error } = await client.rpc('consume_request_limit', {
      p_key: key,
      p_limit: limit,
    });
    if (error) {
      return { ok: false, status: 503 } as const;
    }
    return { ok: data === true, status: data === true ? 200 : 429 } as const;
  } catch {
    return { ok: false, status: 503 } as const;
  }
}

export function rateResponse(status: number) {
  return new Response(
    JSON.stringify({
      error:
        status === 429
          ? 'طلبات كثيرة. انتظر دقيقة ثم حاول مجددًا.'
          : 'تعذّر التحقق من حد الطلبات.',
    }),
    {
      status,
      headers: { 'Content-Type': 'application/json', 'Retry-After': '60' },
    },
  );
}