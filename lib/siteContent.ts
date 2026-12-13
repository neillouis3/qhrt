import { cache } from 'react';
import { cookies, headers } from 'next/headers';
import { supabaseServer } from '@/lib/supabaseClient';
import { PREVIEW_COOKIE, previewKey, readPreviewToken } from '@/lib/sitePreview';
import { buildContent, sanitizeOverrides, type ContentOverrides, type SiteContent } from '@/lib/siteContentSchema';

export * from '@/lib/siteContentSchema';

export const SITE_CONTENT_KEY = 'site_content';

async function readOverrides(key: string): Promise<ContentOverrides | null> {
  try {
    const { data, error } = await supabaseServer.from('app_settings').select('value').eq('key', key).maybeSingle();
    if (!error && data?.value) return sanitizeOverrides(data.value);
  } catch {
    // Fall through to the defaults.
  }
  return null;
}

/** The admin whose unsaved draft this request should show, only inside the editor's preview frame. */
async function previewAdminId(): Promise<string | null> {
  try {
    const [headerList, cookieList] = await Promise.all([headers(), cookies()]);
    if (headerList.get('sec-fetch-dest') !== 'iframe') return null;
    return readPreviewToken(cookieList.get(PREVIEW_COOKIE)?.value);
  } catch {
    return null;
  }
}

/**
 * Saved edits, read once per request (the page, its metadata and the footer share one read).
 * Nothing is kept between requests, so a save shows on the next page load.
 */
export const getSiteOverrides = cache(async (): Promise<ContentOverrides> => {
  const adminId = await previewAdminId();
  if (adminId) {
    const draft = await readOverrides(previewKey(adminId));
    if (draft) return draft;
  }
  return (await readOverrides(SITE_CONTENT_KEY)) ?? {};
});

/** The public copy: saved edits on top of the defaults. Missing table or errors give the defaults. */
export async function getSiteContent(): Promise<SiteContent> {
  return buildContent(await getSiteOverrides());
}
