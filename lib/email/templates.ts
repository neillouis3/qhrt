export type EmailContent = {
  subject: string;
  html: string;
  text: string;
  attachments?: Array<{ filename: string; content: string }>;
};

const BRAND = '#1f6f5c';
const INK = '#1b2430';
const MUTED = '#6b7280';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function paragraphs(text: string): string {
  return text
    .split(/\n{2,}/)
    .map((block) => `<p style="margin:0 0 16px;">${escapeHtml(block).replace(/\n/g, '<br>')}</p>`)
    .join('');
}

function layout(input: {
  preheader: string;
  heading: string;
  body: string;
  action?: { label: string; href: string };
  footnote?: string;
  settingsHref: string;
}): string {
  const action = input.action
    ? `<p style="margin:24px 0 8px;"><a href="${escapeHtml(input.action.href)}" style="display:inline-block;background:${BRAND};color:#ffffff;text-decoration:none;padding:12px 22px;border-radius:999px;font-weight:600;font-size:14px;">${escapeHtml(input.action.label)}</a></p>`
    : '';
  const footnote = input.footnote
    ? `<p style="margin:24px 0 0;color:${MUTED};font-size:13px;line-height:20px;">${escapeHtml(input.footnote)}</p>`
    : '';
  return `<!doctype html>
<html>
  <body style="margin:0;padding:0;background:#f4f5f3;">
    <span style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(input.preheader)}</span>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f5f3;padding:32px 12px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:16px;padding:36px 32px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:${INK};font-size:15px;line-height:24px;">
            <tr><td style="font-size:12px;letter-spacing:0.28em;color:${MUTED};padding-bottom:20px;">Living with Deliberate Intention</td></tr>
            <tr><td style="font-size:22px;line-height:30px;font-weight:600;padding-bottom:16px;">${escapeHtml(input.heading)}</td></tr>
            <tr><td>${input.body}${action}${footnote}</td></tr>
          </table>
          <p style="max-width:560px;margin:16px auto 0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:${MUTED};font-size:12px;line-height:18px;">
            Living with Deliberate Intention is a self-paced, self-directed educational program. It is exclusively educational and is not intended to provide medical, psychological, therapeutic or other healthcare services.<br>
            <a href="${escapeHtml(input.settingsHref)}" style="color:${MUTED};">Choose which emails you get</a>
          </p>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

function textVersion(lines: Array<string | null | undefined>, settingsHref: string): string {
  return [
    ...lines.filter((line): line is string => line !== null && line !== undefined),
    '',
    `Choose which emails you get: ${settingsHref}`,
  ].join('\n');
}

type Base = { name: string; appUrl: string };

function settingsHref(appUrl: string) {
  return `${appUrl}/settings?tab=notifications`;
}

export function welcomeEmail({ name, appUrl }: Base): EmailContent {
  const greeting = name ? `Welcome, ${name}.` : 'Welcome to Living with Deliberate Intention.';
  const intro =
    'Living with Deliberate Intention walks you through short chapters, guided reflections, and small practices you can try in your own day. Go at your own pace. Nothing here is graded.';
  const steps =
    'A good first step is the Foundation module. It takes about ten minutes and sets up everything that comes after.';
  return {
    subject: 'Welcome to Living with Deliberate Intention',
    html: layout({
      preheader: 'Your first step is a short Foundation chapter.',
      heading: greeting,
      body: paragraphs(`${intro}\n\n${steps}`),
      action: { label: 'Start the Foundation', href: `${appUrl}/home` },
      footnote: 'Questions? Reply from the Help button in the app and a real person will answer.',
      settingsHref: settingsHref(appUrl),
    }),
    text: textVersion(
      [greeting, '', intro, '', steps, '', `Start here: ${appUrl}/home`],
      settingsHref(appUrl)
    ),
  };
}

export function receiptEmail(
  input: Base & {
    title: string;
    amount: string;
    date: string;
    receiptNumber: string;
    pdfBase64?: string | null;
  }
): EmailContent {
  const { name, appUrl } = input;
  const lead = name ? `Thanks, ${name}. ` : 'Thanks. ';
  const body = `${lead}${input.title} is now open on your account.`;
  const rows = (
    [
      ['Package', input.title],
      ['Amount', input.amount],
      ['Date', input.date],
      ['Receipt', input.receiptNumber],
    ] as const
  )
    .map(
      ([label, value]) =>
        `<tr><td style="padding:8px 0;color:${MUTED};">${escapeHtml(label)}</td><td style="padding:8px 0;text-align:right;">${escapeHtml(value)}</td></tr>`
    )
    .join('');
  return {
    subject: `Your Living with Deliberate Intention receipt for ${input.title}`,
    html: layout({
      preheader: `${input.title} · ${input.amount}`,
      heading: 'Receipt',
      body: `${paragraphs(body)}<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid #e5e7eb;border-bottom:1px solid #e5e7eb;font-size:14px;">${rows}</table>`,
      action: { label: 'Open your modules', href: `${appUrl}/lessons` },
      footnote: input.pdfBase64
        ? 'A PDF copy is attached. You can download it again any time from Settings, Billing.'
        : 'You can download a PDF copy any time from Settings, Billing.',
      settingsHref: settingsHref(appUrl),
    }),
    text: textVersion(
      [
        'Living with Deliberate Intention receipt',
        '',
        body,
        '',
        `Package: ${input.title}`,
        `Amount: ${input.amount}`,
        `Date: ${input.date}`,
        `Receipt: ${input.receiptNumber}`,
      ],
      settingsHref(appUrl)
    ),
    attachments: input.pdfBase64
      ? [{ filename: `receipt-${input.receiptNumber}.pdf`, content: input.pdfBase64 }]
      : undefined,
  };
}

export function replyEmail(input: Base & { preview: string; threadId: string }): EmailContent {
  const href = `${input.appUrl}/profile?tab=inbox&thread=${encodeURIComponent(input.threadId)}`;
  const quote = input.preview.length > 600 ? `${input.preview.slice(0, 600)}…` : input.preview;
  return {
    subject: 'The team replied',
    html: layout({
      preheader: quote.slice(0, 120),
      heading: 'The team replied',
      body: `<div style="border-left:3px solid ${BRAND};padding:4px 0 4px 16px;margin:0 0 8px;color:${INK};">${paragraphs(quote)}</div>`,
      action: { label: 'Read and reply', href },
      footnote:
        'Replies to this email are not monitored. Answer from your Inbox so the team sees it.',
      settingsHref: settingsHref(input.appUrl),
    }),
    text: textVersion(
      ['The team replied:', '', quote, '', `Read and reply: ${href}`],
      settingsHref(input.appUrl)
    ),
  };
}

export function certificateEmail(
  input: Base & { moduleTitle: string; href: string }
): EmailContent {
  const lead = input.name ? `Well done, ${input.name}.` : 'Well done.';
  const body = `You finished every chapter in ${input.moduleTitle}. Your certificate is ready to view, print, or save as a PDF.`;
  return {
    subject: `You earned your ${input.moduleTitle} certificate`,
    html: layout({
      preheader: `Your ${input.moduleTitle} certificate is ready.`,
      heading: lead,
      body: paragraphs(body),
      action: { label: 'View your certificate', href: input.href },
      settingsHref: settingsHref(input.appUrl),
    }),
    text: textVersion([lead, '', body, '', `View it: ${input.href}`], settingsHref(input.appUrl)),
  };
}

export function reminderEmail(
  input: Base & { next: { title: string; detail: string; href: string } | null }
): EmailContent {
  const lead = input.name ? `Hi ${input.name},` : 'Hi,';
  const body = input.next
    ? `It has been about a week. Your next step is waiting where you left it: ${input.next.title} (${input.next.detail}). A few quiet minutes is enough.`
    : 'It has been about a week. Your practices and modules are where you left them. A few quiet minutes is enough.';
  const href = input.next?.href ?? `${input.appUrl}/home`;
  return {
    subject: 'Pick up where you left off',
    html: layout({
      preheader: input.next ? `Next up: ${input.next.title}` : 'A few quiet minutes is enough.',
      heading: 'Pick up where you left off',
      body: paragraphs(`${lead}\n\n${body}`),
      action: { label: input.next ? 'Continue' : 'Open Living with Deliberate Intention', href },
      footnote: 'We send this at most once after each quiet stretch.',
      settingsHref: settingsHref(input.appUrl),
    }),
    text: textVersion([lead, '', body, '', href], settingsHref(input.appUrl)),
  };
}
