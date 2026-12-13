import {
  BookOpen02Icon,
  ChartIncreaseIcon,
  CheckmarkCircle02Icon,
  Clock01Icon,
  Globe02Icon,
  ShieldCheckIcon,
} from '@hugeicons/core-free-icons';

/** Icons for the "Why this program" points. Fixed in code; the admin edits wording only. */
export const FEATURE_ICONS = {
  book: BookOpen02Icon,
  growth: ChartIncreaseIcon,
  shield: ShieldCheckIcon,
  clock: Clock01Icon,
  globe: Globe02Icon,
  check: CheckmarkCircle02Icon,
} as const;

export function featureIcon(name: string) {
  return FEATURE_ICONS[name as keyof typeof FEATURE_ICONS] ?? BookOpen02Icon;
}
