import { NextResponse, type NextRequest } from 'next/server';
import { createServiceRoleClient, SupabaseAuthTokenRepository } from '@superapp/db';

async function parseTokenRequestBody(request: NextRequest): Promise<Record<string, string>> {
  const contentType = request.headers.get('content-type') ?? '';
  if (contentType.includes('application/x-www-form-urlencoded')) {
    const form = await request.formData();
    const out: Record<string, string> = {};
    for (const [k, v] of form.entries()) {
      out[k] = String(v);
    }
    return out;
  }
  const json = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(json)) {
    if (v !== undefined && v !== null) out[k] = String(v);
  }
  return out;
}

/**
 * OAuth 2.1 Token Endpoint (supports authorization_code with PKCE S256 & refresh_token)
 */
export async function POST(request: NextRequest) {
  try {
    const body = await parseTokenRequestBody(request);
    const grantType = body.grant_type;
    const clientId = body.client_id;

    if (!grantType || !clientId) {
      return NextResponse.json(
        { error: 'invalid_request', error_description: 'grant_type and client_id are required' },
        { status: 400 },
      );
    }

    const repo = new SupabaseAuthTokenRepository(createServiceRoleClient());

    if (grantType === 'authorization_code') {
      if (!body.code || !body.redirect_uri || !body.code_verifier) {
        return NextResponse.json(
          {
            error: 'invalid_request',
            error_description: 'code, redirect_uri, and code_verifier are required',
          },
          { status: 400 },
        );
      }

      const tokens = await repo.exchangeAuthorizationCode({
        code: body.code,
        clientId,
        redirectUri: body.redirect_uri,
        codeVerifier: body.code_verifier,
      });

      return NextResponse.json(
        {
          access_token: tokens.accessToken,
          refresh_token: tokens.refreshToken,
          token_type: 'Bearer',
          expires_in: tokens.expiresIn,
          scope: tokens.scope,
        },
        { headers: { 'Cache-Control': 'no-store' } },
      );
    }

    if (grantType === 'refresh_token') {
      if (!body.refresh_token) {
        return NextResponse.json(
          { error: 'invalid_request', error_description: 'refresh_token is required' },
          { status: 400 },
        );
      }

      const tokens = await repo.refreshAccessToken({
        refreshToken: body.refresh_token,
        clientId,
      });

      return NextResponse.json(
        {
          access_token: tokens.accessToken,
          refresh_token: tokens.refreshToken,
          token_type: 'Bearer',
          expires_in: tokens.expiresIn,
          scope: tokens.scope,
        },
        { headers: { 'Cache-Control': 'no-store' } },
      );
    }

    return NextResponse.json(
      { error: 'unsupported_grant_type' },
      { status: 400 },
    );
  } catch (err) {
    return NextResponse.json(
      {
        error: 'invalid_grant',
        error_description: err instanceof Error ? err.message : 'Token exchange failed',
      },
      { status: 400 },
    );
  }
}
