import { NextResponse, type NextRequest } from 'next/server';
import { SupabaseCashflowRepository } from '@superapp/db';
import { requireAuthenticatedOwner } from '@/lib/supabase/server';

export async function GET(request: NextRequest) {
  const auth = await requireAuthenticatedOwner();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  try {
    const sp = new URL(request.url).searchParams;
    const cycleKey = sp.get('cycle') ?? undefined;
    const referenceDate = sp.get('date') ?? undefined;

    const repo = new SupabaseCashflowRepository(auth.supabase);
    const summary = await repo.getCycleSummary(auth.user.id, { cycleKey, referenceDate });
    return NextResponse.json({ summary });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to compute cashflow summary' },
      { status: 500 },
    );
  }
}
