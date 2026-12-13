import { missingRelation } from '@/lib/apiError';
import { supabaseServer } from '@/lib/supabaseClient';
import { emailPrefsFromUser } from '@/lib/userSettings';
import { firstNameFromUser } from '@/lib/userName';
import type { EmailContent } from '@/lib/email/templates';

export type EmailKind = 'welcome' | 'receipt' | 'reply' | 'certificate' | 'reminder';
export type EmailResult = 'sent' | 'skipped' | 'duplicate' | 'failed';

type Recipient = { id: string; email: string; name: string; metadata: Record<string, unknown> };

export function appUrl(): string {
  const configured =
    process.env.NEXT_PUBLIC_APP_ORIGIN?.trim() || process.env.NEXT_PUBLIC_SITE_ORIGIN?.trim();
  return (configured || 'http://localhost:3000').replace(/\/$/, '');
}

export function emailConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY?.trim());
}

function allowedByPrefs(kind: EmailKind, metadata: Record<string, unknown>): boolean {
  if (kind === 'welcome') return true;
  const prefs = emailPrefsFromUser({ user_metadata: metadata });
  if (kind === 'receipt') return prefs.receipts;
  if (kind === 'reply') return prefs.replies;
  if (kind === 'certificate') return prefs.certificates;
  return prefs.reminders;
}

async function recipientFor(userId: string): Promise<Recipient | null> {
  const { data, error } = await supabaseServer.auth.admin.getUserById(userId);
  const user = data?.user;
  if (error || !user?.email) return null;
  const metadata = (user.user_metadata ?? {}) as Record<string, unknown>;
  return {
    id: user.id,
    email: user.email,
    name: firstNameFromUser({ user_metadata: metadata }, ''),
    metadata,
  };
}

/** Claims the dedupe key. Returns false when the email already went out (or is going out). */
async function claim(input: {
  userId: string;
  kind: EmailKind;
  dedupeKey: string;
  recipient: string;
}): Promise<{ claimed: boolean; logged: boolean }> {
  const { error } = await supabaseServer.from('email_log').insert({
    user_id: input.userId,
    kind: input.kind,
    dedupe_key: input.dedupeKey,
    recipient: input.recipient,
  });
  if (!error) return { claimed: true, logged: true };
  if (error.code === '23505') return { claimed: false, logged: true };
  if (missingRelation(error)) return { claimed: true, logged: false };
  console.error('[email] log insert failed', error.message);
  return { claimed: true, logged: false };
}

async function settle(
  dedupeKey: string,
  status: 'sent' | 'skipped' | 'failed',
  subject: string,
  detail?: string
) {
  await supabaseServer
    .from('email_log')
    .update({
      status,
      subject,
      detail: detail?.slice(0, 500) ?? null,
      sent_at: status === 'sent' ? new Date().toISOString() : null,
    })
    .eq('dedupe_key', dedupeKey);
}

async function deliver(
  to: string,
  content: EmailContent
): Promise<{ ok: true } | { ok: false; detail: string }> {
  const key = process.env.RESEND_API_KEY?.trim();
  if (!key) return { ok: false, detail: 'RESEND_API_KEY is not set' };
  const from = process.env.EMAIL_FROM?.trim() || 'Living with Deliberate Intention <onboarding@resend.dev>';
  const replyTo = process.env.EMAIL_REPLY_TO?.trim();
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from,
        to: [to],
        subject: content.subject,
        html: content.html,
        text: content.text,
        ...(replyTo ? { reply_to: replyTo } : {}),
        ...(content.attachments?.length ? { attachments: content.attachments } : {}),
      }),
    });
    if (res.ok) return { ok: true };
    const body = await res.text().catch(() => '');
    return { ok: false, detail: `Resend ${res.status}: ${body}` };
  } catch (err) {
    return { ok: false, detail: err instanceof Error ? err.message : 'Network error' };
  }
}

/**
 * Sends one member email at most once per `dedupeKey`, respecting the member's
 * email settings. Never throws: email trouble must not break the action that
 * triggered it.
 */
export async function sendMemberEmail(input: {
  userId: string;
  kind: EmailKind;
  dedupeKey: string;
  build: (ctx: {
    name: string;
    email: string;
    appUrl: string;
  }) => EmailContent | Promise<EmailContent>;
}): Promise<EmailResult> {
  try {
    const recipient = await recipientFor(input.userId);
    if (!recipient) return 'skipped';
    if (!allowedByPrefs(input.kind, recipient.metadata)) return 'skipped';

    const { claimed, logged } = await claim({
      userId: recipient.id,
      kind: input.kind,
      dedupeKey: input.dedupeKey,
      recipient: recipient.email,
    });
    if (!claimed) return 'duplicate';

    const content = await input.build({
      name: recipient.name,
      email: recipient.email,
      appUrl: appUrl(),
    });

    if (!emailConfigured()) {
      if (logged)
        await settle(input.dedupeKey, 'skipped', content.subject, 'RESEND_API_KEY is not set');
      console.info(
        `[email] ${input.kind} to ${recipient.email} skipped: RESEND_API_KEY is not set`
      );
      return 'skipped';
    }

    const result = await deliver(recipient.email, content);
    if (logged) {
      await settle(
        input.dedupeKey,
        result.ok ? 'sent' : 'failed',
        content.subject,
        result.ok ? undefined : result.detail
      );
    }
    if (!result.ok) {
      console.error(`[email] ${input.kind} to ${recipient.email} failed: ${result.detail}`);
      return 'failed';
    }
    return 'sent';
  } catch (err) {
    console.error('[email] send failed', err);
    return 'failed';
  }
}

/** True when the email_log table exists, so a repeat-prone email (reminders) can be deduped. */
export async function emailLogAvailable(): Promise<boolean> {
  const { error } = await supabaseServer.from('email_log').select('id').limit(1);
  return !error || !missingRelation(error);
}
