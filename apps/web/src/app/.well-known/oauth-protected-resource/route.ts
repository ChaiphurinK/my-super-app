import { NextResponse, type NextRequest } from 'next/server';
import { resolveAppUrl } from '@/lib/app-url';

export const dynamic = 'force-dynamic';

/**
 * RFC 9728 OAuth 2.0 Protected Resource Metadata
 * Allows Gemini App and standard MCP clients to discover OAuth endpoints for /api/mcp.
 */
export async function GET(request: NextRequest) {
  const appUrl = resolveAppUrl(request);
  return NextResponse.json(
    {
      resource: `${appUrl}/api/mcp`,
      authorization_servers: [appUrl],
      scopes_supported: ['mcp:read', 'mcp:write'],
      bearer_methods_supported: ['header'],
    },
    {
      headers: {
        'Cache-Control': 'no-store',
        'Access-Control-Allow-Origin': '*',
      },
    },
  );
}
