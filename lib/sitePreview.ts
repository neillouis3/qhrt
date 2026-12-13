import { createHmac, timingSafeEqual } from 'crypto';

/**
 * Lets the Site content editor show unsaved wording inside its own preview frame.
 * The owner's save request sets a signed cookie; the public pages only honour it when the
 * page is loaded inside a frame, so visiting the site normally always shows what is live.
 */

export const PREVIEW_COOKIE = 'qhrt_site_preview';
export const PREVIEW_MAX_AGE_S = 60 * 60;

export const previewKey = (adminId: string) => `site_content_preview:${adminId}`;

function secret(): string {
  return (
    process.env.BILLING_SIGNING_SECRET?.trim() ||
    process.env.SUPABASE_SECRET_KEY?.trim() ||
    process.env.GEO_ACCESS_CODE?.trim() ||
    ''
  );
}

function sign(payload: string): string {
  return createHmac('sha256', secret()).update(`site-preview:${payload}`).digest('hex');
}

/** A cookie value that proves this admin started a preview, good for an hour. */
export function createPreviewToken(adminId: string): string | null {
  if (!secret()) return null;
  const expires = Math.floor(Date.now() / 1000) + PREVIEW_MAX_AGE_S;
  const payload = `${adminId}.${expires}`;
  return `${payload}.${sign(payload)}`;
}

/** The admin id inside a valid, unexpired token, or null. */
export function readPreviewToken(token: string | undefined): string | null {
  if (!token || !secret()) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [adminId, expires, signature] = parts as [string, string, string];
  if (!adminId || !/^\d+$/.test(expires) || Number(expires) < Date.now() / 1000) return null;
  const expected = Buffer.from(sign(`${adminId}.${expires}`), 'hex');
  const given = Buffer.from(signature, 'hex');
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  return adminId;
}
