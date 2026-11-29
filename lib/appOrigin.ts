import type { NextRequest } from 'next/server';

function firstHeader(request: NextRequest, name: string): string | null {
  const raw = request.headers.get(name);
  if (!raw) return null;
  return raw.split(',')[0]?.trim() || null;
}

function requestProtocol(request: NextRequest): string {
  const forwarded = firstHeader(request, 'x-forwarded-proto');
  if (forwarded) return forwarded;
  try {
    return new URL(request.url).protocol.replace(':', '') || 'http';
  } catch {
    return request.nextUrl.protocol.replace(':', '') || 'http';
  }
}

function requestHost(request: NextRequest): string | null {
  return firstHeader(request, 'x-forwarded-host') ?? firstHeader(request, 'host');
}

function isUnspecifiedHost(host: string): boolean {
  const hostname = host.replace(/^\[/, '').replace(/\]:\d+$/, '').replace(/\]$/, '').replace(/:\d+$/, '');
  return hostname === '0.0.0.0' || hostname === '::' || hostname === '[::]';
}

function asOrigin(value: string): string | null {
  try {
    const url = value.includes('://') ? new URL(value) : new URL(`http://${value}`);
    if (isUnspecifiedHost(url.host)) return null;
    return url.origin;
  } catch {
    return null;
  }
}

/** Origin of the host the browser actually used. */
export function requestHostOrigin(request: NextRequest): string | null {
  const host = requestHost(request);
  if (!host || isUnspecifiedHost(host)) return null;
  return asOrigin(`${requestProtocol(request)}://${host}`);
}

/** Origins this app may accept as its own (CSRF + redirects). */
export function allowedAppOrigins(request: NextRequest): Set<string> {
  const origins = new Set<string>();
  const add = (value: string | null | undefined) => {
    if (!value) return;
    const origin = asOrigin(value);
    if (origin) origins.add(origin);
  };

  add(requestHostOrigin(request));
  add(request.url);
  add(request.nextUrl.origin);
  add(process.env.NEXT_PUBLIC_APP_ORIGIN);
  add(process.env.NEXT_PUBLIC_SITE_ORIGIN);

  return origins;
}

/** Public site origin for Auth and Stripe redirect URLs. */
export function appOrigin(request: NextRequest): string {
  const fromHost = requestHostOrigin(request);
  if (fromHost) return fromHost;

  const configured = process.env.NEXT_PUBLIC_APP_ORIGIN?.trim();
  if (configured) return configured.replace(/\/$/, '');

  return request.nextUrl.origin.replace(/\/$/, '');
}
