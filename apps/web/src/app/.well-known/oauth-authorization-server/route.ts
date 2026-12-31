import { NextResponse, type NextRequest } from 'next/server';
import { resolveAppUrl } from '@/lib/app-url';

export const dynamic = 'force-dynamic';

/**
 * RFC 8414 OAuth 2.0 Authorization Server Metadata
 */
export async function GET(request: NextRequest) {
  const appUrl = resolveAppUrl(request);
  return NextResponse.json(
    {
      issuer: appUrl,
      authorization_endpoint: `${appUrl}/oauth/authorize`,
      token_endpoint: `${appUrl}/api/oauth/token`,
      registration_endpoint: `${appUrl}/api/oauth/register`,
      response_types_supported: ['code'],
      grant_types_supported: ['authorization_code', 'refresh_token'],
      token_endpoint_auth_methods_supported: ['none', 'client_secret_post'],
      code_challenge_methods_supported: ['S256'],
      scopes_supported: ['mcp:read', 'mcp:write'],
    },
    {
      headers: {
        'Cache-Control': 'no-store',
        'Access-Control-Allow-Origin': '*',
      },
    },
  );
}
