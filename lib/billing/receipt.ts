import { missingRelation } from '@/lib/apiError';
import { displayBillingReference, purchaseStatus, type PurchaseStatus } from '@/lib/billing/access';
import { getOffer } from '@/lib/billing/catalog';
import { getEffectiveOffer } from '@/lib/billing/offers';
import { supabaseServer } from '@/lib/supabaseClient';
import { fullNameFromUser } from '@/lib/userName';

export type Receipt = {
  offerKey: string;
  number: string;
  title: string;
  kind: 'module' | 'bundle';
  summary: string;
  amountCents: number;
  issuedAt: string;
  status: PurchaseStatus;
  holderName: string;
  holderEmail: string;
  expiresAt: string | null;
};

export function formatReceiptAmount(cents: number): string {
  return (cents / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD' });
}

export function formatReceiptDate(value: string | null): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
}

export async function loadReceipt(userId: string, offerKey: string): Promise<Receipt | null> {
  const offer = (await getEffectiveOffer(offerKey)) ?? getOffer(offerKey);
  if (!offer || offer.kind === 'included') return null;

  let { data, error } = await supabaseServer
    .from('billing_entitlements')
    .select(
      'id, offer_key, source, granted_at, expires_at, helcim_transaction_id, stripe_checkout_session_id'
    )
    .eq('user_id', userId)
    .eq('offer_key', offerKey)
    .maybeSingle();
  if (error && !missingRelation(error)) {
    const retry = await supabaseServer
      .from('billing_entitlements')
      .select('id, offer_key, source, granted_at, expires_at')
      .eq('user_id', userId)
      .eq('offer_key', offerKey)
      .maybeSingle();
    data = retry.data as typeof data;
    error = retry.error;
  }
  if (error || !data) return null;

  const { data: userData } = await supabaseServer.auth.admin.getUserById(userId);
  const user = userData?.user;
  const row = data as Record<string, unknown>;
  const source = typeof row.source === 'string' ? row.source : null;
  const expiresAt = typeof row.expires_at === 'string' ? row.expires_at : null;
  const status = purchaseStatus(source, expiresAt);
  const free = source === 'grant' || source === 'demo';

  return {
    offerKey,
    number:
      displayBillingReference({
        id: typeof row.id === 'string' ? row.id : null,
        helcimTransactionId:
          typeof row.helcim_transaction_id === 'string' ? row.helcim_transaction_id : null,
        stripeCheckoutSessionId:
          typeof row.stripe_checkout_session_id === 'string'
            ? row.stripe_checkout_session_id
            : null,
      }) ?? offerKey.toUpperCase(),
    title: offer.title,
    kind: offer.kind === 'bundle' ? 'bundle' : 'module',
    summary: offer.summary,
    amountCents: free ? 0 : offer.priceCents,
    issuedAt: typeof row.granted_at === 'string' ? row.granted_at : new Date().toISOString(),
    status,
    holderName: fullNameFromUser(
      user ? { email: user.email, user_metadata: user.user_metadata } : null,
      ''
    ),
    holderEmail: user?.email ?? '',
    expiresAt,
  };
}

const STATUS_LABEL: Record<PurchaseStatus, string> = {
  paid: 'Paid',
  granted: 'Included at no charge',
  expired: 'Expired',
  open: 'Pending',
};

/** PDF text uses the built-in Helvetica fonts, so keep to Latin-1 and escape the PDF string syntax. */
function pdfText(value: string): string {
  const latin = value
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/\u00b7/g, '\u00b7')
    .replace(/[^\x20-\xff]/g, '?');
  return latin.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}

/** Rough Helvetica width so right-aligned figures line up. */
function textWidth(value: string, size: number, bold = false): number {
  let units = 0;
  for (const char of value) {
    if ("il.,:;|!'".includes(char)) units += 0.28;
    else if ('fjtrI '.includes(char)) units += 0.33;
    else if ('mwMW'.includes(char)) units += 0.85;
    else if (char >= 'A' && char <= 'Z') units += 0.68;
    else if (char >= '0' && char <= '9') units += 0.556;
    else units += 0.53;
  }
  return units * size * (bold ? 1.05 : 1);
}

export function receiptPdf(receipt: Receipt): Uint8Array {
  const ops: string[] = [];
  const text = (
    value: string,
    x: number,
    y: number,
    size: number,
    options: { bold?: boolean; gray?: number; right?: boolean } = {}
  ) => {
    const gray = options.gray ?? 0.11;
    const drawX = options.right ? x - textWidth(value, size, options.bold) : x;
    ops.push(
      `BT ${gray} ${gray} ${gray} rg /${options.bold ? 'F2' : 'F1'} ${size} Tf ${drawX.toFixed(2)} ${y.toFixed(2)} Td (${pdfText(value)}) Tj ET`
    );
  };
  const rule = (y: number, x1 = 56, x2 = 539, gray = 0.86) => {
    ops.push(`${gray} ${gray} ${gray} RG 0.8 w ${x1} ${y} m ${x2} ${y} l S`);
  };

  ops.push('0.122 0.435 0.361 rg 56 770 6 6 re f');
  text('Living with Deliberate Intention', 68, 770, 11, { bold: true, gray: 0.11 });
  text('Receipt', 539, 766, 22, { bold: true, right: true });
  text(`No. ${receipt.number}`, 539, 748, 10, { gray: 0.45, right: true });

  text('Billed to', 56, 700, 9, { gray: 0.45 });
  text(receipt.holderName || receipt.holderEmail, 56, 684, 11, { bold: true });
  if (receipt.holderName && receipt.holderEmail)
    text(receipt.holderEmail, 56, 669, 10, { gray: 0.35 });

  text('Date', 360, 700, 9, { gray: 0.45 });
  text(formatReceiptDate(receipt.issuedAt), 360, 684, 11);
  text('Status', 460, 700, 9, { gray: 0.45 });
  text(
    receipt.status === 'paid'
      ? 'Paid'
      : receipt.status === 'granted'
        ? 'Granted'
        : STATUS_LABEL[receipt.status],
    460,
    684,
    11
  );

  rule(630, 56, 539, 0.2);
  text('Description', 56, 612, 9, { gray: 0.45 });
  text('Amount', 539, 612, 9, { gray: 0.45, right: true });
  rule(602);

  text(receipt.title, 56, 580, 12, { bold: true });
  text(formatReceiptAmount(receipt.amountCents), 539, 580, 12, { right: true });
  text(receipt.kind === 'bundle' ? 'Bundle of modules' : 'Module', 56, 564, 10, {
    gray: 0.45,
  });
  const summary =
    receipt.summary.length > 92 ? `${receipt.summary.slice(0, 89)}...` : receipt.summary;
  if (summary) text(summary, 56, 549, 10, { gray: 0.45 });
  if (receipt.expiresAt)
    text(`Access until ${formatReceiptDate(receipt.expiresAt)}`, 56, 534, 10, { gray: 0.45 });
  rule(516);

  text('Subtotal', 380, 494, 10, { gray: 0.45 });
  text(formatReceiptAmount(receipt.amountCents), 539, 494, 10, { right: true });
  text('Tax', 380, 476, 10, { gray: 0.45 });
  text(formatReceiptAmount(0), 539, 476, 10, { right: true });
  rule(464, 380);
  text('Total (USD)', 380, 444, 11, { bold: true });
  text(formatReceiptAmount(receipt.amountCents), 539, 444, 11, { bold: true, right: true });
  text(STATUS_LABEL[receipt.status], 539, 428, 9, { gray: 0.45, right: true });

  rule(110);
  text('Thank you for learning with Living with Deliberate Intention.', 56, 90, 10);
  text(
    'Living with Deliberate Intention is a self-paced, self-directed educational program.',
    56,
    76,
    8.5,
    {
      gray: 0.45,
    }
  );
  text(
    'It is exclusively educational and is not intended to provide medical, psychological, therapeutic or other healthcare services.',
    56,
    65,
    8.5,
    {
      gray: 0.45,
    }
  );
  text(
    'Keep this receipt for your records. Download it again any time from Settings > Billing.',
    56,
    54,
    8.5,
    {
      gray: 0.45,
    }
  );

  const stream = ops.join('\n');
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>',
    `<< /Length ${Buffer.byteLength(stream, 'latin1')} >>\nstream\n${stream}\nendstream`,
    `<< /Title (${pdfText(`Living with Deliberate Intention receipt ${receipt.number}`)}) /Producer (Living with Deliberate Intention) >>`,
  ];

  let pdf = '%PDF-1.4\n%\xe2\xe3\xcf\xd3\n';
  const offsets: number[] = [];
  objects.forEach((body, index) => {
    offsets.push(Buffer.byteLength(pdf, 'latin1'));
    pdf += `${index + 1} 0 obj\n${body}\nendobj\n`;
  });
  const xref = Buffer.byteLength(pdf, 'latin1');
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  pdf += offsets.map((offset) => `${String(offset).padStart(10, '0')} 00000 n \n`).join('');
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R /Info ${objects.length} 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return new Uint8Array(Buffer.from(pdf, 'latin1'));
}
