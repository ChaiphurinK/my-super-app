import { NextResponse } from 'next/server';
import { SupabaseDebtRepository } from '@superapp/db';
import { requireAuthenticatedOwner } from '@/lib/supabase/server';

export async function GET() {
  const auth = await requireAuthenticatedOwner();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  try {
    const repo = new SupabaseDebtRepository(auth.supabase);
    const summary = await repo.getPortfolioSummary(auth.user.id);
    return NextResponse.json({ summary });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to compute summary' },
      { status: 500 },
    );
  }
}
