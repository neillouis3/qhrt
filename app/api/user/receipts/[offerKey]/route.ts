import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { requireUser } from '@/lib/adminAuth';
import { apiError } from '@/lib/apiError';
import { loadReceipt, receiptPdf } from '@/lib/billing/receipt';

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ offerKey: string }> }
) {
  const userResult = await requireUser(request);
  if (userResult instanceof NextResponse) return userResult;
  if (!userResult) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const { offerKey } = await context.params;
    const receipt = await loadReceipt(userResult.user.id, offerKey);
    if (!receipt) return NextResponse.json({ error: 'Receipt not found.' }, { status: 404 });

    const pdf = receiptPdf(receipt);
    const disposition =
      request.nextUrl.searchParams.get('download') === '0' ? 'inline' : 'attachment';
    return new NextResponse(Buffer.from(pdf), {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `${disposition}; filename="QHRT-receipt-${receipt.number}.pdf"`,
        'Cache-Control': 'private, no-store',
      },
    });
  } catch (err) {
    return apiError(err, '[api/user/receipts] GET');
  }
}
