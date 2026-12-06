export type AnnouncementTone = 'info' | 'success' | 'warning';
export type Audience = 'all' | 'free' | 'paid';

export const ANNOUNCEMENT_ICONS = [
  'megaphone',
  'sparkles',
  'book',
  'gift',
  'calendar',
  'bell',
  'heart',
  'leaf',
  'moon',
  'star',
  'award',
  'info',
  'alert',
] as const;
export type AnnouncementIcon = (typeof ANNOUNCEMENT_ICONS)[number];

export function parseAnnouncementIcon(value: unknown): AnnouncementIcon {
  return ANNOUNCEMENT_ICONS.includes(value as AnnouncementIcon) ? (value as AnnouncementIcon) : 'megaphone';
}

export type Announcement = {
  id: string;
  title: string;
  body: string;
  ctaLabel: string | null;
  ctaHref: string | null;
  tone: AnnouncementTone;
  icon: AnnouncementIcon;
  audience: Audience;
  startsAt: string | null;
  endsAt: string | null;
  active: boolean;
  dismissible: boolean;
  createdAt: string;
  updatedAt: string;
};

export type AnnouncementStatus = 'live' | 'scheduled' | 'ended' | 'off';

/** Shown on Home when the announcements table has not been created yet. */
export const FALLBACK_ANNOUNCEMENT: Announcement = {
  id: 'emotional-resiliency-launch',
  title: 'New module: Emotional Resiliency Education',
  body: 'Six short chapters on bouncing back from hard days.',
  ctaLabel: 'Take a look',
  ctaHref: '/modules/emotional-resiliency',
  tone: 'info',
  icon: 'megaphone',
  audience: 'all',
  startsAt: null,
  endsAt: null,
  active: true,
  dismissible: true,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

/** `*` so reads keep working before supabase/043_announcement_icon.sql adds `icon`. */
export const ANNOUNCEMENT_COLUMNS = '*';

function str(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value : null;
}

export function announcementFromRow(row: Record<string, unknown>): Announcement {
  const tone = row.tone === 'success' || row.tone === 'warning' ? row.tone : 'info';
  const audience = row.audience === 'free' || row.audience === 'paid' ? row.audience : 'all';
  return {
    id: String(row.id),
    title: String(row.title ?? ''),
    body: String(row.body ?? ''),
    ctaLabel: str(row.cta_label),
    ctaHref: str(row.cta_href),
    tone,
    icon: parseAnnouncementIcon(row.icon),
    audience,
    startsAt: str(row.starts_at),
    endsAt: str(row.ends_at),
    active: row.active !== false,
    dismissible: row.dismissible !== false,
    createdAt: String(row.created_at ?? ''),
    updatedAt: String(row.updated_at ?? row.created_at ?? ''),
  };
}

export function announcementStatus(item: Announcement, now = Date.now()): AnnouncementStatus {
  if (!item.active) return 'off';
  if (item.startsAt && Date.parse(item.startsAt) > now) return 'scheduled';
  if (item.endsAt && Date.parse(item.endsAt) <= now) return 'ended';
  return 'live';
}

/** Internal paths or https links only. */
export function safeCtaHref(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const href = value.trim();
  if (!href) return null;
  if (href.startsWith('/') && !href.startsWith('//')) return href.slice(0, 300);
  if (/^https:\/\/[^\s]+$/i.test(href)) return href.slice(0, 300);
  return null;
}
