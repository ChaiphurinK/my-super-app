import { NextResponse, type NextRequest } from 'next/server';
import { closeStatementSchema } from '@superapp/core';
import { SupabaseDebtRepository } from '@superapp/db';
import { requireAuthenticatedOwner } from '@/lib/supabase/server';

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAuthenticatedOwner();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  try {
    const { id } = await context.params;
    const repo = new SupabaseDebtRepository(auth.supabase);
    const statements = await repo.listStatements(auth.user.id, id);
    return NextResponse.json({ statements });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to fetch statements' },
      { status: 500 },
    );
  }
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAuthenticatedOwner();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = closeStatementSchema.safeParse({ ...body, debt_id: id });
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ') },
        { status: 400 },
      );
    }

    const repo = new SupabaseDebtRepository(auth.supabase);
    const statement = await repo.closeStatement(auth.user.id, parsed.data);
    return NextResponse.json({ statement }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to close statement' },
      { status: 500 },
    );
  }
}
