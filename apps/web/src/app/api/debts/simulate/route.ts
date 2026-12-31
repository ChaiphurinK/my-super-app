import { NextResponse, type NextRequest } from 'next/server';
import { comparePayoffStrategies, payoffSimulationSchema, simulatePayoff } from '@superapp/core';
import { SupabaseDebtRepository } from '@superapp/db';
import { requireAuthenticatedOwner } from '@/lib/supabase/server';

export async function POST(request: NextRequest) {
  const auth = await requireAuthenticatedOwner();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  try {
    const body = await request.json();
    const parsed = payoffSimulationSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues.map((i) => i.message).join('; ') },
        { status: 400 },
      );
    }

    const repo = new SupabaseDebtRepository(auth.supabase);
    const active = await repo.listDebts(auth.user.id, { status: 'active' });
    const filtered = parsed.data.include_debt_ids?.length
      ? active.filter((d) => parsed.data.include_debt_ids!.includes(d.id))
      : active;

    if (parsed.data.strategy) {
      const simulation = simulatePayoff(filtered, parsed.data.monthly_budget, parsed.data.strategy);
      return NextResponse.json({ simulation });
    }
    const comparison = comparePayoffStrategies(filtered, parsed.data.monthly_budget);
    return NextResponse.json({ comparison });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Simulation failed' },
      { status: 500 },
    );
  }
}
