import { NextResponse, type NextRequest } from 'next/server';
import { SupabaseDebtRepository } from '@superapp/db';
import { requireAuthenticatedOwner } from '@/lib/supabase/server';

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string; txId: string }> },
) {
  const auth = await requireAuthenticatedOwner();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  try {
    const { txId } = await context.params;
    const repo = new SupabaseDebtRepository(auth.supabase);
    const result = await repo.deleteTransaction(auth.user.id, txId);
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to delete transaction' },
      { status: 500 },
    );
  }
}
