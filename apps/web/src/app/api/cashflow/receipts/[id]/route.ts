import { NextResponse, type NextRequest } from 'next/server';
import { parsedReceiptSchema } from '@superapp/core';
import { SupabaseCashflowRepository } from '@superapp/db';
import { requireAuthenticatedOwner } from '@/lib/supabase/server';

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAuthenticatedOwner();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  try {
    const { id } = await context.params;
    const repo = new SupabaseCashflowRepository(auth.supabase);
    const receipt = await repo.getReceipt(auth.user.id, id);
    if (!receipt) return NextResponse.json({ error: 'Receipt not found' }, { status: 404 });

    const { data: signed } = await auth.supabase.storage
      .from('receipts')
      .createSignedUrl(receipt.image_path, 60 * 30);

    return NextResponse.json({
      receipt: { ...receipt, signed_image_url: signed?.signedUrl ?? null },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to fetch receipt' },
      { status: 500 },
    );
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAuthenticatedOwner();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  try {
    const { id } = await context.params;
    const body = (await request.json()) as {
      action?: 'discard';
      parsed_payload?: unknown;
    };
    const repo = new SupabaseCashflowRepository(auth.supabase);

    if (body.action === 'discard') {
      const receipt = await repo.discardReceipt(auth.user.id, id);
      return NextResponse.json({ receipt });
    }

    const parsed = parsedReceiptSchema.safeParse(body.parsed_payload);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ') },
        { status: 400 },
      );
    }

    const receipt = await repo.updateReceiptDraft(auth.user.id, id, parsed.data);
    return NextResponse.json({ receipt });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to update receipt' },
      { status: 400 },
    );
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAuthenticatedOwner();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  try {
    const { id } = await context.params;
    const repo = new SupabaseCashflowRepository(auth.supabase);
    const result = await repo.deleteReceipt(auth.user.id, id);
    if (result.imagePath) {
      await auth.supabase.storage.from('receipts').remove([result.imagePath]).catch(() => {});
    }
    return NextResponse.json({ deletedId: result.deletedId });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to delete receipt' },
      { status: 500 },
    );
  }
}
