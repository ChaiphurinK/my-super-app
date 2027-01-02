import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js';
import { NextResponse, type NextRequest } from 'next/server';
import {
  createServiceRoleClient,
  SupabaseAuditRepository,
  SupabaseAuthTokenRepository,
  SupabaseCashflowRepository,
  SupabaseDebtRepository,
} from '@superapp/db';
import { createSuperAppMcpServer } from '@superapp/mcp';
import { resolveAppUrl } from '@/lib/app-url';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function unauthorizedMcpResponse(request: NextRequest, message: string) {
  const appUrl = resolveAppUrl(request);
  return NextResponse.json(
    {
      jsonrpc: '2.0',
      error: { code: -32001, message },
      id: null,
    },
    {
      status: 401,
      headers: {
        'WWW-Authenticate': `Bearer realm="Owen's HQ MCP", resource_metadata="${appUrl}/.well-known/oauth-protected-resource"`,
        'Access-Control-Allow-Origin': '*',
      },
    },
  );
}

async function handleMcpRequest(request: NextRequest): Promise<Response> {
  const authHeader = request.headers.get('authorization') ?? '';
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  const rawToken = match?.[1]?.trim();

  if (!rawToken) {
    return unauthorizedMcpResponse(
      request,
      'Missing Authorization Bearer token (OAuth access token or Personal Access Token).',
    );
  }

  let serviceClient;
  try {
    serviceClient = createServiceRoleClient();
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Server configuration error' },
      { status: 503 },
    );
  }

  const tokenRepo = new SupabaseAuthTokenRepository(serviceClient);
  const verified = await tokenRepo.verifyBearerToken(rawToken);
  if (!verified) {
    return unauthorizedMcpResponse(request, 'Invalid, expired, or revoked Bearer token.');
  }

  const mcpServer = createSuperAppMcpServer({
    userId: verified.userId,
    authMethod: verified.authMethod,
    clientLabel: verified.clientLabel,
    scopes: verified.scopes,
    debtRepo: new SupabaseDebtRepository(serviceClient),
    cashflowRepo: new SupabaseCashflowRepository(serviceClient),
    auditRepo: new SupabaseAuditRepository(serviceClient),
  });

  // Stateless Streamable HTTP transport — ideal for serverless Vercel deployments
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });

  await mcpServer.connect(transport);
  try {
    const response = await transport.handleRequest(request);
    return response;
  } finally {
    await transport.close().catch(() => {});
    await mcpServer.close().catch(() => {});
  }
}

export async function POST(request: NextRequest) {
  return handleMcpRequest(request);
}

/**
 * Per the MCP Streamable HTTP specification, a stateless server that does not
 * offer standalone server-initiated SSE streams MUST return 405 Method Not Allowed
 * on authenticated GET requests so clients do not retry an empty SSE stream.
 */
export async function GET(request: NextRequest) {
  const authHeader = request.headers.get('authorization') ?? '';
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  const rawToken = match?.[1]?.trim();

  if (!rawToken) {
    return unauthorizedMcpResponse(
      request,
      'Missing Authorization Bearer token (OAuth access token or Personal Access Token).',
    );
  }

  return NextResponse.json(
    {
      jsonrpc: '2.0',
      error: {
        code: -32000,
        message: 'Standalone GET SSE stream is not offered by this stateless MCP server; use POST.',
      },
      id: null,
    },
    {
      status: 405,
      headers: {
        Allow: 'POST, DELETE, OPTIONS',
        'Access-Control-Allow-Origin': '*',
      },
    },
  );
}

export async function DELETE() {
  return new NextResponse(null, {
    status: 204,
    headers: {
      'Access-Control-Allow-Origin': '*',
    },
  });
}

export async function OPTIONS() {
  return new NextResponse(null, {
    status: 204,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Authorization, Content-Type, Accept, Mcp-Session-Id',
    },
  });
}
