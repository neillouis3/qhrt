import { toDateKey } from '@/lib/dateKey';
import type { GentlePresence } from '@/lib/gentlePresence';
import type { HomeActivityItem, HomeNext } from '@/lib/home';
import { notificationPrefsFromUser } from '@/lib/userSettings';
import type { NameSource } from '@/lib/userName';

export type MemberNudge = {
  id: string;
  title: string;
  body: string;
  href: string | null;
};

const WELCOME_ID = 'welcome';
const SEEN_KEY_PREFIX = 'qhrt-notifications-seen:';

export function readSeenNudgeIds(userId?: string): string[] {
  if (!userId || typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(`${SEEN_KEY_PREFIX}${userId}`);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

export function writeSeenNudgeIds(userId: string, ids: string[]) {
  try {
    localStorage.setItem(`${SEEN_KEY_PREFIX}${userId}`, JSON.stringify(ids));
  } catch {
    // Ignore quota / private mode.
  }
}

export function buildMemberNudges({
  user,
  next,
  presence,
  activity,
  welcomeText,
}: {
  user: NameSource;
  next?: HomeNext | null;
  presence?: GentlePresence | null;
  activity?: HomeActivityItem[];
  welcomeText: string;
}): MemberNudge[] {
  const prefs = notificationPrefsFromUser(user);
  if (!prefs.inApp) return [];

  const items: MemberNudge[] = [];

  if (prefs.nextStep && next) {
    items.push({
      id: `next:${next.href}`,
      title: `Up next: ${next.title}`,
      body: next.reason ?? next.description,
      href: next.href,
    });
  }

  if (prefs.streak && presence) {
    if (presence.streakDays >= 2) {
      items.push({
        id: `streak:${presence.streakDays}`,
        title: `${presence.streakDays} days in a row`,
        body: 'Keep it going with one chapter or a quick journal note.',
        href: next?.href ?? '/journal',
      });
    } else if (presence.streakDays === 1) {
      items.push({
        id: 'streak:1',
        title: 'Day 1 started',
        body: 'Come back tomorrow to keep your streak going.',
        href: next?.href ?? '/practice',
      });
    } else {
      items.push({
        id: `streak:fresh:${toDateKey(new Date())}`,
        title: 'Start a fresh streak today',
        body: 'Even a 1-minute pause or a single journal line counts.',
        href: '/practice',
      });
    }
  }

  if (prefs.welcome) {
    items.push({
      id: WELCOME_ID,
      title: welcomeText,
      body: '',
      href: null,
    });
  }

  if (prefs.activity) {
    for (const item of activity ?? []) {
      items.push({
        id: item.id,
        title: item.title,
        body: item.detail,
        href: item.href,
      });
    }
  }

  return items;
}
