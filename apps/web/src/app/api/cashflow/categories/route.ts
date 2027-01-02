import { NextResponse, type NextRequest } from 'next/server';
import { createCashflowCategorySchema } from '@superapp/core';
import { SupabaseCashflowRepository } from '@superapp/db';
import { requireAuthenticatedOwner } from '@/lib/supabase/server';

export async function GET(request: NextRequest) {
  const auth = await requireAuthenticatedOwner();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  try {
    const includeArchived = new URL(request.url).searchParams.get('include_archived') === '1';
    const repo = new SupabaseCashflowRepository(auth.supabase);
    const categories = await repo.listCategories(auth.user.id, includeArchived);
    return NextResponse.json({ categories });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to list categories' },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireAuthenticatedOwner();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  try {
    const body = await request.json();
    const parsed = createCashflowCategorySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ') },
        { status: 400 },
      );
    }

    const repo = new SupabaseCashflowRepository(auth.supabase);
    const category = await repo.createCategory(auth.user.id, parsed.data);
    return NextResponse.json({ category }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to create category' },
      { status: 500 },
    );
  }
}
