import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { createServiceRoleClient, SupabaseAuthTokenRepository } from '@superapp/db';
import { requireAuthenticatedOwner } from '@/lib/supabase/server';

const approveSchema = z.object({
  client_id: z.string().min(1),
  redirect_uri: z.string().url(),
  code_challenge: z.string().min(20),
  code_challenge_method: z.literal('S256').default('S256'),
  state: z.string().optional(),
  scope: z.string().default('mcp:read mcp:write'),
  decision: z.enum(['approve', 'deny']),
});

export async function POST(request: NextRequest) {
  const auth = await requireAuthenticatedOwner();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const body = await request.json();
    const parsed = approveSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid OAuth authorization request' },
        { status: 400 },
      );
    }

    const { client_id, redirect_uri, code_challenge, code_challenge_method, state, scope, decision } =
      parsed.data;

    const repo = new SupabaseAuthTokenRepository(createServiceRoleClient());
    const client = await repo.getOAuthClient(client_id);
    if (!client || !client.redirect_uris.includes(redirect_uri)) {
      return NextResponse.json(
        { error: 'Unregistered OAuth client or redirect_uri' },
        { status: 400 },
      );
    }

    const redirectUrl = new URL(redirect_uri);
    if (decision === 'deny') {
      redirectUrl.searchParams.set('error', 'access_denied');
      if (state) redirectUrl.searchParams.set('state', state);
      return NextResponse.json({ redirectUrl: redirectUrl.toString() });
    }

    const scopes = scope
      .split(/\s+/)
      .filter((s) => s === 'mcp:read' || s === 'mcp:write');
    const finalScopes = scopes.length > 0 ? scopes : ['mcp:read', 'mcp:write'];

    const code = await repo.createAuthorizationCode({
      clientId: client_id,
      userId: auth.user.id,
      redirectUri: redirect_uri,
      codeChallenge: code_challenge,
      codeChallengeMethod: code_challenge_method,
      scopes: finalScopes,
    });

    redirectUrl.searchParams.set('code', code);
    if (state) redirectUrl.searchParams.set('state', state);

    return NextResponse.json({ redirectUrl: redirectUrl.toString() });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Authorization failed' },
      { status: 500 },
    );
  }
}
