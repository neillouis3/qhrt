import type { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';
import { missingRelation } from '@/lib/apiError';
import { emailReceipt } from '@/lib/email/triggers';
import { sharedCookieDomain } from '@/lib/hosts';
import { supabaseServer } from '@/lib/supabaseClient';
import {
  BILLING_OFFERS,
  INCLUDED_MODULE_SLUGS,
  PROGRAM_OFFER_KEY,
  getOffer,
  moduleAccessFromKeys,
  offersForModule,
  packagesPath,
  publicOfferView,
  type BillingOffer,
} from '@/lib/billing/catalog';

export const ENTITLEMENT_COOKIE = 'qhrt_entitlements';

const encoder = new TextEncoder();

type CookieReader = {
  get(name: string): { value: string } | undefined;
};

function billingSecret(): string {
  return (
    process.env.BILLING_SIGNING_SECRET?.trim() ||
    process.env.SUPABASE_SECRET_KEY?.trim() ||
    process.env.GEO_ACCESS_CODE?.trim() ||
    ''
  );
}

function bytesToHex(bytes: ArrayBuffer | Uint8Array): string {
  const view = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let out = '';
  for (const b of view) out += b.toString(16).padStart(2, '0');
  return out;
}

async function hmacHex(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, encoder.encode(message));
  return bytesToHex(sig);
}

function parseOfferKeys(raw: string): string[] {
  return raw
    .split(',')
    .map((part) => part.trim())
    .filter((key) => BILLING_OFFERS.some((offer) => offer.key === key));
}

async function keysFromCookie(userId: string, cookies: CookieReader | undefined): Promise<string[]> {
  const secret = billingSecret();
  const token = cookies?.get(ENTITLEMENT_COOKIE)?.value;
  if (!secret || !token) return [];
  const parts = token.split('.');
  if (parts.length !== 3) return [];
  const [cookieUser, rawKeys, sig] = parts;
  if (cookieUser !== userId || !sig) return [];
  const expected = await hmacHex(secret, `${cookieUser}.${rawKeys}`);
  if (expected !== sig) return [];
  return parseOfferKeys(rawKeys ?? '');
}

export async function entitlementCookieValue(userId: string, keys: Iterable<string>): Promise<string | null> {
  const secret = billingSecret();
  if (!secret) return null;
  const unique = [...new Set(keys)].filter((key) => BILLING_OFFERS.some((offer) => offer.key === key)).sort();
  const rawKeys = unique.join(',');
  const sig = await hmacHex(secret, `${userId}.${rawKeys}`);
  return `${userId}.${rawKeys}.${sig}`;
}

export function applyEntitlementCookie(response: NextResponse, value: string | null, secure: boolean) {
  if (!value) return;
  const domain = sharedCookieDomain();
  response.cookies.set(ENTITLEMENT_COOKIE, value, {
    ...(domain ? { domain } : {}),
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24 * 400,
    secure,
  });
}

async function keysFromDatabase(userId: string): Promise<string[]> {
  const { data, error } = await supabaseServer
    .from('billing_entitlements')
    .select('offer_key, expires_at')
    .eq('user_id', userId);

  if (error) {
    if (!missingRelation(error)) {
      console.error('[billing] entitlements lookup failed:', error.message, error.code);
    }
    return [];
  }

  const now = Date.now();
  const keys: string[] = [];
  for (const row of data ?? []) {
    if (typeof row.offer_key !== 'string') continue;
    if (row.expires_at && Date.parse(row.expires_at) <= now) continue;
    keys.push(row.offer_key);
  }
  return keys;
}

export async function userAppRole(userId: string): Promise<string> {
  const { data } = await supabaseServer.from('user_roles').select('role').eq('user_id', userId);
  const roles = (data ?? []).map((row) => row.role);
  if (roles.includes('admin')) return 'admin';
  return roles[0] ?? 'user';
}

async function grantedProgramKeys(userId: string): Promise<string[]> {
  const { data, error } = await supabaseServer.auth.admin.getUserById(userId);
  if (error || !data.user) return [];
  const value = data.user.user_metadata?.program_access;
  return value === true || value === 'grant' ? [PROGRAM_OFFER_KEY] : [];
}

export async function entitledOfferKeys(
  userId: string,
  cookies?: CookieReader
): Promise<Set<string>> {
  const [dbKeys, cookieKeys, programKeys] = await Promise.all([
    keysFromDatabase(userId),
    keysFromCookie(userId, cookies),
    grantedProgramKeys(userId),
  ]);
  return new Set(['included', ...dbKeys, ...cookieKeys, ...programKeys]);
}

export async function canOpenModule(
  userId: string,
  moduleSlug: string,
  cookies?: CookieReader
): Promise<{ open: boolean; keys: Set<string>; role: string }> {
  const [role, keys] = await Promise.all([userAppRole(userId), entitledOfferKeys(userId, cookies)]);
  if (role === 'admin') return { open: true, keys, role };
  return { open: moduleAccessFromKeys(moduleSlug, keys) === 'open', keys, role };
}

export type GrantSource = 'stripe' | 'helcim' | 'demo' | 'grant';
export type PurchaseStatus = 'paid' | 'granted' | 'expired' | 'open';

export function purchaseStatus(source: string | null | undefined, expiresAt: string | null | undefined): PurchaseStatus {
  if (expiresAt && Date.parse(expiresAt) <= Date.now()) return 'expired';
  if (source === 'grant' || source === 'demo') return 'granted';
  if (source === 'stripe' || source === 'helcim') return 'paid';
  return 'open';
}

/** Display id for a payment row: Helcim/Stripe id when we have one, otherwise a short the program reference. */
export function displayBillingReference(input: {
  id?: string | null;
  helcimTransactionId?: string | null;
  stripeCheckoutSessionId?: string | null;
}): string | null {
  const helcim = input.helcimTransactionId?.trim();
  if (helcim) {
    const digits = helcim.replace(/\D/g, '');
    if (digits) return `INV${digits.slice(-9).padStart(9, '0')}`;
    return helcim.toUpperCase().startsWith('INV') ? helcim : `INV${helcim.slice(-9)}`;
  }
  const stripe = input.stripeCheckoutSessionId?.trim();
  if (stripe) {
    const tail = stripe.replace(/[^a-zA-Z0-9]/g, '').slice(-9).toUpperCase();
    return tail ? `INV${tail}` : null;
  }
  const compact = input.id?.replace(/-/g, '') ?? '';
  if (compact.length >= 8) {
    const n = Number.parseInt(compact.slice(0, 8), 16);
    if (Number.isFinite(n)) return `INV${String(n % 1_000_000_000).padStart(9, '0')}`;
  }
  return null;
}

export async function grantOffer(input: {
  userId: string;
  offerKey: string;
  source: GrantSource;
  cookies?: CookieReader;
  stripeCheckoutSessionId?: string | null;
  stripeSubscriptionId?: string | null;
  helcimTransactionId?: string | null;
}): Promise<Set<string>> {
  const offer = getOffer(input.offerKey);
  if (!offer || offer.kind === 'included') {
    return entitledOfferKeys(input.userId, input.cookies);
  }

  const row: Record<string, unknown> = {
    user_id: input.userId,
    offer_key: input.offerKey,
    source: input.source,
    stripe_checkout_session_id: input.stripeCheckoutSessionId ?? null,
    stripe_subscription_id: input.stripeSubscriptionId ?? null,
    granted_at: new Date().toISOString(),
  };
  if (input.helcimTransactionId) row.helcim_transaction_id = input.helcimTransactionId;

  let { error } = await supabaseServer.from('billing_entitlements').upsert(row, { onConflict: 'user_id,offer_key' });
  if (error && row.helcim_transaction_id) {
    delete row.helcim_transaction_id;
    const retry = await supabaseServer.from('billing_entitlements').upsert(row, { onConflict: 'user_id,offer_key' });
    error = retry.error;
  }

  if (error && !missingRelation(error)) {
    console.error('[billing] grant failed:', error.message, error.code);
  }
  if (!error && input.source !== 'grant') {
    emailReceipt({
      userId: input.userId,
      offerKey: input.offerKey,
      reference: input.stripeCheckoutSessionId ?? input.helcimTransactionId ?? null,
    });
  }

  const keys = await entitledOfferKeys(input.userId, input.cookies);
  keys.add(input.offerKey);
  keys.add('included');
  return keys;
}

export async function rememberStripeCustomer(userId: string, stripeCustomerId: string) {
  const { error } = await supabaseServer.from('billing_customers').upsert(
    {
      user_id: userId,
      stripe_customer_id: stripeCustomerId,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id' }
  );
  if (error && !missingRelation(error)) {
    console.error('[billing] customer upsert failed:', error.message, error.code);
  }
}

export async function rememberHelcimCustomer(userId: string, helcimCustomerCode: string) {
  const { error } = await supabaseServer.from('billing_customers').upsert(
    {
      user_id: userId,
      helcim_customer_code: helcimCustomerCode,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id' }
  );
  if (error && !missingRelation(error)) {
    console.error('[billing] Helcim customer upsert failed:', error.message, error.code);
  }
}

export async function stripeCustomerIdForUser(userId: string): Promise<string | null> {
  const { data, error } = await supabaseServer
    .from('billing_customers')
    .select('stripe_customer_id')
    .eq('user_id', userId)
    .maybeSingle();
  if (error) {
    if (!missingRelation(error)) {
      console.error('[billing] customer lookup failed:', error.message, error.code);
    }
    return null;
  }
  return typeof data?.stripe_customer_id === 'string' ? data.stripe_customer_id : null;
}

export async function rememberBillingEvent(id: string, type: string): Promise<boolean> {
  const { error } = await supabaseServer.from('billing_events').insert({ id, type });
  if (!error) return true;
  if (error.code === '23505') return false;
  if (missingRelation(error)) return true;
  console.error('[billing] event insert failed:', error.message, error.code);
  return true;
}

export function lockedModulePayload(moduleSlug: string, module?: { title: string; description: string | null }) {
  const offers = offersForModule(moduleSlug).map(publicOfferView);
  return {
    error: 'This lesson is not open on your account yet.',
    code: 'MODULE_LOCKED' as const,
    module: {
      slug: moduleSlug,
      title: module?.title ?? moduleSlug,
      description: module?.description ?? null,
    },
    offers,
    packagesPath: packagesPath(moduleSlug),
  };
}

export function lockedModuleResponse(
  moduleSlug: string,
  module?: { title: string; description: string | null }
): NextResponse {
  return NextResponse.json(lockedModulePayload(moduleSlug, module), { status: 403 });
}

export function cookiesFromRequest(request: NextRequest): CookieReader {
  return request.cookies;
}

export function includedSlug(moduleSlug: string): boolean {
  return (INCLUDED_MODULE_SLUGS as readonly string[]).includes(moduleSlug);
}

export function highlightOffers(moduleSlug: string | null): BillingOffer[] {
  if (!moduleSlug) return BILLING_OFFERS;
  return offersForModule(moduleSlug);
}
