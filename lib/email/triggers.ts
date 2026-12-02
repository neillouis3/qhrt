import { after } from 'next/server';
import {
  formatReceiptAmount,
  formatReceiptDate,
  loadReceipt,
  receiptPdf,
} from '@/lib/billing/receipt';
import { certificateHref } from '@/lib/certificateHref';
import { issueCertificateKey } from '@/lib/certificates';
import { sendMemberEmail } from '@/lib/email/send';
import { certificateEmail, receiptEmail, replyEmail, welcomeEmail } from '@/lib/email/templates';

/** Runs after the response is sent; falls back to fire-and-forget outside a request. */
function queue(task: () => Promise<unknown>) {
  try {
    after(task);
  } catch {
    void task();
  }
}

export function emailWelcome(userId: string) {
  queue(() =>
    sendMemberEmail({
      userId,
      kind: 'welcome',
      dedupeKey: `welcome:${userId}`,
      build: ({ name, appUrl }) => welcomeEmail({ name, appUrl }),
    })
  );
}

export function emailReceipt(input: {
  userId: string;
  offerKey: string;
  reference?: string | null;
}) {
  queue(async () => {
    const receipt = await loadReceipt(input.userId, input.offerKey);
    if (!receipt) return;
    const stamp = input.reference?.trim() || receipt.issuedAt.slice(0, 10);
    await sendMemberEmail({
      userId: input.userId,
      kind: 'receipt',
      dedupeKey: `receipt:${input.userId}:${input.offerKey}:${stamp}`,
      build: ({ name, appUrl }) =>
        receiptEmail({
          name,
          appUrl,
          title: receipt.title,
          amount: formatReceiptAmount(receipt.amountCents),
          date: formatReceiptDate(receipt.issuedAt),
          receiptNumber: receipt.number,
          pdfBase64: Buffer.from(receiptPdf(receipt)).toString('base64'),
        }),
    });
  });
}

export function emailReply(input: {
  userId: string;
  threadId: string;
  replyId?: string | null;
  preview: string;
}) {
  queue(() =>
    sendMemberEmail({
      userId: input.userId,
      kind: 'reply',
      dedupeKey: `reply:${input.threadId}:${input.replyId ?? Date.now()}`,
      build: ({ name, appUrl }) =>
        replyEmail({ name, appUrl, preview: input.preview, threadId: input.threadId }),
    })
  );
}

export function emailCertificate(input: {
  userId: string;
  moduleId: string;
  moduleTitle: string;
  moduleSlug: string;
  earnedAt: string;
}) {
  queue(() =>
    sendMemberEmail({
      userId: input.userId,
      kind: 'certificate',
      dedupeKey: `certificate:${input.userId}:${input.moduleId}`,
      build: async ({ name, appUrl }) => {
        let href = `${appUrl}/modules/${input.moduleSlug}/certificate`;
        try {
          const issued = await issueCertificateKey(input.userId, input.moduleId, input.earnedAt);
          if (!('missing' in issued)) href = `${appUrl}${certificateHref(issued.key)}`;
        } catch {}
        return certificateEmail({ name, appUrl, moduleTitle: input.moduleTitle, href });
      },
    })
  );
}
