import { NextResponse, type NextRequest } from 'next/server';
import { upsertCashflowBudgetSchema } from '@superapp/core';
import { SupabaseCashflowRepository } from '@superapp/db';
import { requireAuthenticatedOwner } from '@/lib/supabase/server';

export async function GET() {
  const auth = await requireAuthenticatedOwner();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  try {
    const repo = new SupabaseCashflowRepository(auth.supabase);
    const budgets = await repo.listBudgets(auth.user.id);
    return NextResponse.json({ budgets });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to list budgets' },
      { status: 500 },
    );
  }
}

export async function PUT(request: NextRequest) {
  const auth = await requireAuthenticatedOwner();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  try {
    const body = await request.json();
    const parsed = upsertCashflowBudgetSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ') },
        { status: 400 },
      );
    }

    const repo = new SupabaseCashflowRepository(auth.supabase);
    const budget = await repo.upsertBudget(auth.user.id, parsed.data);
    return NextResponse.json({ budget });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to save budget' },
      { status: 500 },
    );
  }
}

export async function DELETE(request: NextRequest) {
  const auth = await requireAuthenticatedOwner();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  try {
    const categoryId = new URL(request.url).searchParams.get('category_id');
    if (!categoryId) {
      return NextResponse.json({ error: 'category_id query parameter is required' }, { status: 400 });
    }
    const repo = new SupabaseCashflowRepository(auth.supabase);
    const result = await repo.deleteBudget(auth.user.id, categoryId);
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to delete budget' },
      { status: 500 },
    );
  }
}
