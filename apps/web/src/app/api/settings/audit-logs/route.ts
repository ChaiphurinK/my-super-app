import { NextResponse } from 'next/server';
import { SupabaseAuditRepository } from '@superapp/db';
import { requireAuthenticatedOwner } from '@/lib/supabase/server';

export async function GET() {
  const auth = await requireAuthenticatedOwner();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  try {
    const repo = new SupabaseAuditRepository(auth.supabase);
    const logs = await repo.listRecent(auth.user.id, 100);
    return NextResponse.json({ logs });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to list audit logs' },
      { status: 500 },
    );
  }
}
