import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { createServiceRoleClient, SupabaseAuthTokenRepository } from '@superapp/db';

const registerClientSchema = z.object({
  client_name: z.string().trim().min(1).max(120).default('MCP Client'),
  redirect_uris: z.array(z.string().url()).min(1, 'At least one valid redirect_uri is required'),
  token_endpoint_auth_method: z.string().default('none'),
});

/**
 * RFC 7591 Dynamic Client Registration for MCP OAuth 2.1 clients (e.g. Gemini App).
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = registerClientSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: 'invalid_client_metadata',
          error_description: parsed.error.issues.map((i) => i.message).join('; '),
        },
        { status: 400 },
      );
    }

    const repo = new SupabaseAuthTokenRepository(createServiceRoleClient());
    const client = await repo.registerOAuthClient({
      clientName: parsed.data.client_name,
      redirectUris: parsed.data.redirect_uris,
      tokenEndpointAuthMethod: parsed.data.token_endpoint_auth_method,
    });

    return NextResponse.json(
      {
        client_id: client.client_id,
        client_name: client.client_name,
        redirect_uris: client.redirect_uris,
        token_endpoint_auth_method: client.token_endpoint_auth_method,
        grant_types: ['authorization_code', 'refresh_token'],
        response_types: ['code'],
      },
      { status: 201 },
    );
  } catch (err) {
    return NextResponse.json(
      {
        error: 'server_error',
        error_description: err instanceof Error ? err.message : 'Failed to register client',
      },
      { status: 500 },
    );
  }
}
