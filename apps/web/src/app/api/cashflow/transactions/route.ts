import { NextResponse, type NextRequest } from 'next/server';
import {
  cashflowSourceActorSchema,
  cashflowTxTypeSchema,
  recordCashflowTransactionSchema,
} from '@superapp/core';
import { SupabaseCashflowRepository } from '@superapp/db';
import { requireAuthenticatedOwner } from '@/lib/supabase/server';

export async function GET(request: NextRequest) {
  const auth = await requireAuthenticatedOwner();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  try {
    const sp = new URL(request.url).searchParams;
    const rawType = sp.get('tx_type');
    const txType = rawType ? cashflowTxTypeSchema.parse(rawType) : undefined;
    const limitParam = sp.get('limit');
    const limit = limitParam ? Math.min(500, Math.max(1, Number(limitParam))) : undefined;

    const repo = new SupabaseCashflowRepository(auth.supabase);
    const transactions = await repo.listTransactions(auth.user.id, {
      startDate: sp.get('start_date') ?? undefined,
      endDate: sp.get('end_date') ?? undefined,
      txType,
      accountId: sp.get('account_id') ?? undefined,
      categoryId: sp.get('category_id') ?? undefined,
      search: sp.get('search') ?? undefined,
      limit,
    });
    return NextResponse.json({ transactions });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to list cashflow transactions' },
      { status: 400 },
    );
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireAuthenticatedOwner();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  try {
    const body = (await request.json()) as Record<string, unknown>;
    const rawActor = body.source_actor;
    const actor = rawActor ? cashflowSourceActorSchema.parse(rawActor) : 'user';
    const parsed = recordCashflowTransactionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ') },
        { status: 400 },
      );
    }

    const repo = new SupabaseCashflowRepository(auth.supabase);
    const result = await repo.recordTransaction(auth.user.id, parsed.data, actor);
    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to record cashflow transaction' },
      { status: 400 },
    );
  }
}
