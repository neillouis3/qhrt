import { createHash, createHmac, timingSafeEqual } from 'crypto';
import type { NextResponse } from 'next/server';
import { BILLING_OFFERS } from '@/lib/billing/catalog';

export const HELCIM_CHECKOUT_COOKIE = 'qhrt_helcim_checkout';
export const HELCIM_PAY_SCRIPT = 'https://secure.helcim.app/helcim-pay/services/start.js';
export const HELCIM_INITIALIZE_URL = 'https://api.helcim.com/v2/helcim-pay/initialize';
export const HELCIM_CARD_TRANSACTION_URL = 'https://api.helcim.com/v2/card-transactions';

const encoder = new TextEncoder();

export type HelcimCheckoutSession = {
  checkoutToken: string;
  secretToken: string;
  userId: string;
  offerKey: string;
  amountCents: number;
  currency: string;
  invoiceNumber: string;
  exp: number;
  promoCode?: string;
  discountCents?: number;
};

export function helcimApiToken(): string {
  return process.env.HELCIM_API_TOKEN?.trim() ?? '';
}

export function helcimWebhookVerifier(): string {
  return process.env.HELCIM_WEBHOOK_VERIFIER?.trim() ?? '';
}

export function helcimPayEnabled(): boolean {
  return Boolean(helcimApiToken());
}

export function helcimCurrency(): 'USD' | 'CAD' {
  const raw = process.env.HELCIM_CURRENCY?.trim().toUpperCase();
  return raw === 'CAD' ? 'CAD' : 'USD';
}

export function offerAmountDollars(priceCents: number): number {
  return Math.round(priceCents) / 100;
}

export function helcimInvoiceNumber(userId: string, offerKey: string): string {
  return `${userId.replace(/-/g, '')}${offerKey}`;
}

export function parseHelcimInvoiceNumber(
  invoiceNumber: string
): { userId: string; offerKey: string } | null {
  const raw = invoiceNumber.trim();
  const offers = [...BILLING_OFFERS]
    .filter((offer) => offer.kind !== 'included')
    .sort((a, b) => b.key.length - a.key.length);
  for (const offer of offers) {
    if (!raw.endsWith(offer.key)) continue;
    const hex = raw.slice(0, -offer.key.length);
    if (!/^[0-9a-f]{32}$/i.test(hex)) continue;
    const userId = `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
    return { userId, offerKey: offer.key };
  }
  return null;
}

export async function initializeHelcimPay(input: {
  amountCents: number;
  currency: 'USD' | 'CAD';
  invoiceNumber: string;
}): Promise<{ checkoutToken: string; secretToken: string }> {
  const token = helcimApiToken();
  if (!token) throw new Error('Helcim is not configured.');

  const body: Record<string, unknown> = {
    paymentType: 'purchase',
    amount: offerAmountDollars(input.amountCents),
    currency: input.currency,
    language: 'en',
    confirmationScreen: true,
    paymentMethod: 'cc',
    invoiceNumber: input.invoiceNumber,
  };

  const response = await fetch(HELCIM_INITIALIZE_URL, {
    method: 'POST',
    headers: {
      accept: 'application/json',
      'content-type': 'application/json',
      'api-token': token,
    },
    body: JSON.stringify(body),
  });

  const data = (await response.json().catch(() => ({}))) as {
    checkoutToken?: string;
    secretToken?: string;
    errors?: string[];
  };

  if (!response.ok || !data.checkoutToken || !data.secretToken) {
    const detail = Array.isArray(data.errors) ? data.errors.join(' ') : '';
    throw new Error(detail || 'Helcim could not start checkout.');
  }

  return { checkoutToken: data.checkoutToken, secretToken: data.secretToken };
}

export function hashHelcimPayload(dataJson: string, secretToken: string): string {
  return createHash('sha256').update(`${dataJson}${secretToken}`).digest('hex');
}

export function helcimHashMatches(dataJson: string, secretToken: string, expectedHash: string): boolean {
  const expected = expectedHash.trim().toLowerCase();
  const candidates = new Set([dataJson]);
  try {
    candidates.add(JSON.stringify(JSON.parse(dataJson)));
  } catch {
    // Keep the original payload string.
  }
  for (const candidate of candidates) {
    const actual = hashHelcimPayload(candidate, secretToken).toLowerCase();
    if (expected.length !== actual.length) continue;
    try {
      if (timingSafeEqual(Buffer.from(expected), Buffer.from(actual))) return true;
    } catch {
      // Try the next serialization.
    }
  }
  return false;
}

/** Prefer the original JSON string Helcim hashed. Fall back to a compact stringify. */
export function dataJsonForHelcimHash(rawData: unknown): string {
  if (typeof rawData === 'string') {
    try {
      return JSON.stringify(JSON.parse(rawData));
    } catch {
      return rawData;
    }
  }
  return JSON.stringify(rawData);
}

export function parseHelcimEventMessage(eventMessage: unknown): {
  hash: string;
  data: Record<string, unknown>;
  dataJson: string;
} | null {
  let parsed: unknown = eventMessage;
  if (typeof eventMessage === 'string') {
    try {
      parsed = JSON.parse(eventMessage);
    } catch {
      return null;
    }
  }
  if (!parsed || typeof parsed !== 'object') return null;
  const root = parsed as Record<string, unknown>;
  const envelope = root.data && typeof root.data === 'object' ? (root.data as Record<string, unknown>) : root;
  const hash = typeof envelope.hash === 'string' ? envelope.hash : typeof root.hash === 'string' ? root.hash : '';
  const data = envelope.data && typeof envelope.data === 'object' ? envelope.data : envelope;
  if (!hash || !data || typeof data !== 'object' || Array.isArray(data)) return null;
  const record = data as Record<string, unknown>;
  const dataJson =
    typeof eventMessage === 'string' && eventMessage.includes('"transactionId"')
      ? extractInnerDataJson(eventMessage) ?? JSON.stringify(record)
      : JSON.stringify(record);
  return { hash, data: record, dataJson };
}

function extractInnerDataJson(raw: string): string | null {
  try {
    const parsed = JSON.parse(raw) as { data?: { data?: unknown } | unknown };
    const inner =
      parsed && typeof parsed === 'object' && parsed.data && typeof parsed.data === 'object' && 'data' in parsed.data
        ? (parsed.data as { data: unknown }).data
        : parsed && typeof parsed === 'object' && 'data' in parsed
          ? parsed.data
          : parsed;
    return JSON.stringify(inner);
  } catch {
    return null;
  }
}

export function helcimPaymentApproved(data: Record<string, unknown>): boolean {
  const status = typeof data.status === 'string' ? data.status.toUpperCase() : '';
  return status === 'APPROVED' || status === 'APPROVAL';
}

export function helcimAmountMatches(data: Record<string, unknown>, amountCents: number): boolean {
  const raw = data.amount;
  const dollars = typeof raw === 'number' ? raw : typeof raw === 'string' ? Number(raw) : NaN;
  if (!Number.isFinite(dollars)) return false;
  return Math.round(dollars * 100) === amountCents;
}

export async function fetchHelcimCardTransaction(transactionId: string): Promise<Record<string, unknown> | null> {
  const token = helcimApiToken();
  if (!token || !transactionId) return null;
  const response = await fetch(`${HELCIM_CARD_TRANSACTION_URL}/${encodeURIComponent(transactionId)}`, {
    headers: {
      accept: 'application/json',
      'api-token': token,
    },
  });
  if (!response.ok) return null;
  const data = (await response.json().catch(() => null)) as Record<string, unknown> | null;
  return data && typeof data === 'object' ? data : null;
}

export function verifyHelcimWebhookSignature(rawBody: string, headers: Headers): boolean {
  const verifier = helcimWebhookVerifier();
  const signatureHeader = headers.get('webhook-signature') ?? '';
  const webhookId = headers.get('webhook-id') ?? '';
  const timestamp = headers.get('webhook-timestamp') ?? '';
  if (!verifier || !signatureHeader || !webhookId || !timestamp) return false;

  const signedContent = `${webhookId}.${timestamp}.${rawBody}`;
  let key: Buffer;
  try {
    key = Buffer.from(verifier, 'base64');
  } catch {
    return false;
  }
  const digest = createHmac('sha256', key).update(signedContent).digest('base64');
  const candidates = signatureHeader
    .split(' ')
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => (part.includes(',') ? part.slice(part.indexOf(',') + 1) : part));

  return candidates.some((candidate) => {
    const a = Buffer.from(candidate);
    const b = Buffer.from(digest);
    if (a.length !== b.length) return false;
    return timingSafeEqual(a, b);
  });
}

function billingCookieSecret(): string {
  return (
    process.env.BILLING_SIGNING_SECRET?.trim() ||
    process.env.HELCIM_API_TOKEN?.trim() ||
    process.env.SUPABASE_SECRET_KEY?.trim() ||
    ''
  );
}

async function hmacHex(message: string): Promise<string> {
  const secret = billingCookieSecret();
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, encoder.encode(message));
  return Buffer.from(sig).toString('hex');
}

export async function encodeHelcimCheckoutCookie(session: HelcimCheckoutSession): Promise<string | null> {
  if (!billingCookieSecret()) return null;
  const payload = Buffer.from(JSON.stringify(session), 'utf8').toString('base64url');
  const sig = await hmacHex(payload);
  return `${payload}.${sig}`;
}

export async function decodeHelcimCheckoutCookie(value: string | undefined): Promise<HelcimCheckoutSession | null> {
  if (!value || !billingCookieSecret()) return null;
  const dot = value.lastIndexOf('.');
  if (dot < 1) return null;
  const payload = value.slice(0, dot);
  const sig = value.slice(dot + 1);
  const expected = await hmacHex(payload);
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const session = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as HelcimCheckoutSession;
    if (!session.checkoutToken || !session.secretToken || !session.userId || !session.offerKey) return null;
    if (session.exp < Date.now()) return null;
    return session;
  } catch {
    return null;
  }
}

export function applyHelcimCheckoutCookie(response: NextResponse, value: string | null, secure: boolean) {
  if (!value) return;
  response.cookies.set(HELCIM_CHECKOUT_COOKIE, value, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60,
    secure,
  });
}

export function clearHelcimCheckoutCookie(response: NextResponse, secure: boolean) {
  response.cookies.set(HELCIM_CHECKOUT_COOKIE, '', {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
    secure,
  });
}
