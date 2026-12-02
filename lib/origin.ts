type OriginRequest = Pick<Request, 'headers' | 'url'>;

function parseOrigin(value: string): string | null {
  // An origin is not a URL with credentials, a path, query, fragment, or list.
  if (!/^https?:\/\/[^\s/?#\\]+\/?$/i.test(value)) return null;
  try {
    const url = new URL(value);
    if (url.username || url.password) return null;
    return url.origin;
  } catch {
    return null;
  }
}

/**
 * SITE_URL is authoritative when set. Otherwise use the single proxy-provided
 * public host/protocol pair, or Host and the request protocol for local use.
 * The ingress MUST overwrite forwarded headers, not pass client-supplied ones.
 */
export function publicOrigin(
  req: OriginRequest,
  siteUrl = process.env.NEXT_PUBLIC_SITE_URL,
): string | null {
  if (siteUrl) return parseOrigin(siteUrl);
  const forwardedHost = req.headers.get('x-forwarded-host');
  const forwardedProto = req.headers.get('x-forwarded-proto');
  if (forwardedHost && !forwardedProto) return null;
  const host = forwardedHost ?? req.headers.get('host');
  if (!host || /[\s,/?#\\@]/.test(host)) return null;
  const protocol = forwardedProto ?? new URL(req.url).protocol.slice(0, -1);
  if (protocol !== 'http' && protocol !== 'https') return null;
  return parseOrigin(`${protocol}://${host}`);
}

export function isSameOrigin(
  req: OriginRequest,
  siteUrl = process.env.NEXT_PUBLIC_SITE_URL,
): boolean {
  const header = req.headers.get('origin');
  if (!header) return false;
  const origin = parseOrigin(header);
  const expected = publicOrigin(req, siteUrl);
  return origin !== null && expected !== null && origin === expected;
}
