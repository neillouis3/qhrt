export type SupportStatus = 'open' | 'replied' | 'closed';
export type SupportAuthor = 'member' | 'admin';

export type SupportEntry = {
  id: string;
  author: SupportAuthor;
  body: string;
  createdAt: string;
};

export type SupportThread = {
  id: string;
  userId: string | null;
  name: string | null;
  email: string | null;
  contextPath: string | null;
  status: SupportStatus;
  createdAt: string;
  lastActivityAt: string;
  lastAuthor: SupportAuthor;
  preview: string;
  /** The member has an admin reply they have not opened. */
  unreadForMember: boolean;
  /** The member wrote last and an admin has not opened it since. */
  needsReply: boolean;
  /** First member message the team has not answered yet. Null when the team spoke last or it is closed. */
  waitingSince: string | null;
  /** Admin who owns the conversation. Null when unassigned or before 046. */
  assignedTo: string | null;
  /** Opening note followed by every reply, oldest first. */
  entries: SupportEntry[];
};

export function threadTitle(thread: Pick<SupportThread, 'entries' | 'preview'>): string {
  const first = thread.entries[0]?.body ?? thread.preview;
  const line = first.split('\n')[0]?.trim() ?? '';
  return line.length > 70 ? `${line.slice(0, 67)}…` : line || 'Conversation';
}

export type SavedReply = { id: string; title: string; body: string; useCount: number };

export type SupportTeammate = { id: string; name: string };

/** "12m", "3h", "2d". */
export function formatWaiting(since: string, now = Date.now()): string {
  const minutes = Math.max(0, Math.floor((now - Date.parse(since)) / 60_000));
  if (minutes < 60) return `${Math.max(1, minutes)}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h`;
  return `${Math.floor(hours / 24)}d`;
}

export function formatChatTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const today = new Date();
  if (date.toDateString() === today.toDateString()) {
    return date.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  }
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}
