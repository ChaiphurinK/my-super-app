import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { SupabaseAuthTokenRepository } from '@superapp/db';
import { requireAuthenticatedOwner } from '@/lib/supabase/server';

const createTokenSchema = z.object({
  name: z.string().trim().min(1, 'Token name is required').max(80),
  scopes: z.array(z.enum(['mcp:read', 'mcp:write'])).min(1).default(['mcp:read', 'mcp:write']),
});

export async function GET() {
  const auth = await requireAuthenticatedOwner();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  try {
    const repo = new SupabaseAuthTokenRepository(auth.supabase);
    const tokens = await repo.listPersonalAccessTokens(auth.user.id);
    return NextResponse.json({ tokens });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to list tokens' },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireAuthenticatedOwner();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  try {
    const body = await request.json();
    const parsed = createTokenSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues.map((i) => i.message).join('; ') },
        { status: 400 },
      );
    }

    const repo = new SupabaseAuthTokenRepository(auth.supabase);
    const created = await repo.createPersonalAccessToken(
      auth.user.id,
      parsed.data.name,
      parsed.data.scopes,
    );
    return NextResponse.json(created, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to create token' },
      { status: 500 },
    );
  }
}
