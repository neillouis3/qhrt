import {
  ONBOARDING_PRACTICE_TIMES,
  ONBOARDING_PRONOUNS,
  isId,
  type OnboardingPracticeTime,
  type OnboardingPronoun,
} from '@/lib/onboarding';
import { localeFromUser, type AppLocale } from '@/lib/locale';
import type { NameSource } from '@/lib/userName';

export { localeFromUser, type AppLocale };

export const ASSESSMENT_LAYOUTS = [
  { id: 'step' },
  { id: 'form' },
] as const;

export type AssessmentLayout = (typeof ASSESSMENT_LAYOUTS)[number]['id'];

export function assessmentLayoutFromUser(user: NameSource): AssessmentLayout {
  const value = metaValue(user, 'assessment_layout');
  return value === 'form' ? 'form' : 'step';
}

function metaValue(user: NameSource, key: string): unknown {
  return user?.user_metadata?.[key];
}

export function pronounsFromUser(user: NameSource): OnboardingPronoun | '' {
  const value = metaValue(user, 'pronouns');
  return isId(ONBOARDING_PRONOUNS, value) ? value : '';
}

export function practiceTimeFromUser(user: NameSource): OnboardingPracticeTime | '' {
  const value = metaValue(user, 'practice_time');
  return isId(ONBOARDING_PRACTICE_TIMES, value) ? value : '';
}

export function homeCheckInFromUser(user: NameSource): boolean {
  const value = metaValue(user, 'home_check_in');
  if (value === false || value === 'false') return false;
  return true;
}

function storedFlag(user: NameSource, key: string): boolean {
  const value = metaValue(user, key);
  if (value === false || value === 'false') return false;
  return true;
}

/** Which emails a member gets. Missing values stay on; the welcome email always sends. */
export function emailPrefsFromUser(user: NameSource): {
  receipts: boolean;
  replies: boolean;
  certificates: boolean;
  reminders: boolean;
} {
  return {
    receipts: storedFlag(user, 'email_receipts'),
    replies: storedFlag(user, 'email_replies'),
    certificates: storedFlag(user, 'email_certificates'),
    reminders: storedFlag(user, 'email_reminders'),
  };
}

/** What the member bell is allowed to show besides team messages. Missing values stay on. */
export function notificationPrefsFromUser(user: NameSource): {
  inApp: boolean;
  welcome: boolean;
  activity: boolean;
  nextStep: boolean;
  streak: boolean;
} {
  return {
    inApp: storedFlag(user, 'notify_in_app'),
    welcome: storedFlag(user, 'notify_welcome'),
    activity: storedFlag(user, 'notify_activity'),
    nextStep: storedFlag(user, 'notify_next_step'),
    streak: storedFlag(user, 'notify_streak'),
  };
}
