import { NextResponse, type NextRequest } from 'next/server';
import { SupabaseDebtRepository } from '@superapp/db';
import { requireAuthenticatedOwner } from '@/lib/supabase/server';

export async function GET(request: NextRequest) {
  const auth = await requireAuthenticatedOwner();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  try {
    const { searchParams } = new URL(request.url);
    const days = Math.min(365, Math.max(1, Number(searchParams.get('days') ?? 30) || 30));
    const repo = new SupabaseDebtRepository(auth.supabase);
    const obligations = await repo.getUpcomingObligations(auth.user.id, days);
    return NextResponse.json({ obligations });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to fetch upcoming obligations' },
      { status: 500 },
    );
  }
}
