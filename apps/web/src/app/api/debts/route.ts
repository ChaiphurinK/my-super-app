import { NextResponse, type NextRequest } from 'next/server';
import { createDebtSchema, debtStatusSchema, debtTypeSchema } from '@superapp/core';
import { computePortfolioSummaryFromDebts, SupabaseDebtRepository } from '@superapp/db';
import { requireAuthenticatedOwner } from '@/lib/supabase/server';

export async function GET(request: NextRequest) {
  const auth = await requireAuthenticatedOwner();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  try {
    const { searchParams } = new URL(request.url);
    const rawType = searchParams.get('debt_type');
    const rawStatus = searchParams.get('status');
    const source = searchParams.get('source') ?? undefined;
    const includeSummary = searchParams.get('include_summary') === '1';

    const debtType = rawType ? debtTypeSchema.parse(rawType) : undefined;
    const status = rawStatus ? debtStatusSchema.parse(rawStatus) : undefined;

    const repo = new SupabaseDebtRepository(auth.supabase);
    const debts = await repo.listDebts(auth.user.id, { debtType, status, source });
    if (includeSummary) {
      return NextResponse.json({
        debts,
        summary: computePortfolioSummaryFromDebts(debts),
      });
    }
    return NextResponse.json({ debts });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to list debts' },
      { status: 400 },
    );
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireAuthenticatedOwner();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  try {
    const body = await request.json();
    const parsed = createDebtSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ') },
        { status: 400 },
      );
    }

    const repo = new SupabaseDebtRepository(auth.supabase);
    const debt = await repo.createDebt(auth.user.id, parsed.data);
    return NextResponse.json({ debt }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to create debt' },
      { status: 500 },
    );
  }
}
