import { NextResponse } from 'next/server';
import { SupabaseAuthTokenRepository } from '@superapp/db';
import { requireAuthenticatedOwner } from '@/lib/supabase/server';

export async function GET() {
  const auth = await requireAuthenticatedOwner();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  try {
    const repo = new SupabaseAuthTokenRepository(auth.supabase);
    const connections = await repo.listOAuthConnections(auth.user.id);
    return NextResponse.json({ connections });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to list OAuth connections' },
      { status: 500 },
    );
  }
}
