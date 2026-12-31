import { NextResponse, type NextRequest } from 'next/server';
import { convertToInstallmentSchema } from '@superapp/core';
import { SupabaseDebtRepository } from '@superapp/db';
import { requireAuthenticatedOwner } from '@/lib/supabase/server';

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAuthenticatedOwner();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = convertToInstallmentSchema.safeParse({ ...body, source_debt_id: id });
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ') },
        { status: 400 },
      );
    }

    const repo = new SupabaseDebtRepository(auth.supabase);
    const result = await repo.convertToInstallment(auth.user.id, parsed.data, 'user');
    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to convert to installment' },
      { status: 500 },
    );
  }
}
