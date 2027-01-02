import { NextResponse, type NextRequest } from 'next/server';
import { updateCashflowSettingsSchema } from '@superapp/core';
import { SupabaseCashflowRepository } from '@superapp/db';
import { requireAuthenticatedOwner } from '@/lib/supabase/server';

export async function GET() {
  const auth = await requireAuthenticatedOwner();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  try {
    const repo = new SupabaseCashflowRepository(auth.supabase);
    const settings = await repo.getSettings(auth.user.id);
    return NextResponse.json({ settings });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to fetch cashflow settings' },
      { status: 500 },
    );
  }
}

export async function PATCH(request: NextRequest) {
  const auth = await requireAuthenticatedOwner();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  try {
    const body = await request.json();
    const parsed = updateCashflowSettingsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ') },
        { status: 400 },
      );
    }

    const repo = new SupabaseCashflowRepository(auth.supabase);
    const settings = await repo.updateSettings(auth.user.id, parsed.data);
    return NextResponse.json({ settings });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to update cashflow settings' },
      { status: 500 },
    );
  }
}
