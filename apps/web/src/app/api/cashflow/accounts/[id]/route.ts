import { NextResponse, type NextRequest } from 'next/server';
import { updateCashflowAccountSchema } from '@superapp/core';
import { SupabaseCashflowRepository } from '@superapp/db';
import { requireAuthenticatedOwner } from '@/lib/supabase/server';

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAuthenticatedOwner();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = updateCashflowAccountSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ') },
        { status: 400 },
      );
    }

    const repo = new SupabaseCashflowRepository(auth.supabase);
    const account = await repo.updateAccount(auth.user.id, id, parsed.data);
    return NextResponse.json({ account });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to update cashflow account' },
      { status: 500 },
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
    const result = await repo.deleteAccount(auth.user.id, id);
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to delete cashflow account' },
      { status: 500 },
    );
  }
}
