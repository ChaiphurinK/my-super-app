import { NextResponse, type NextRequest } from 'next/server';
import { SupabaseAuthTokenRepository } from '@superapp/db';
import { requireAuthenticatedOwner } from '@/lib/supabase/server';

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAuthenticatedOwner();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  try {
    const { id } = await context.params;
    const repo = new SupabaseAuthTokenRepository(auth.supabase);
    await repo.revokeOAuthConnection(auth.user.id, id);
    return NextResponse.json({ revoked: true, id });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to revoke OAuth connection' },
      { status: 500 },
    );
  }
}
