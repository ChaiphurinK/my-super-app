import type { DbClient } from '../client';
import { generateSecureToken, sha256Hex, verifyPkceS256 } from '../crypto';

export interface ApiTokenSummary {
  id: string;
  name: string;
  token_prefix: string;
  scopes: string[];
  last_used_at: string | null;
  expires_at: string | null;
  revoked_at: string | null;
  created_at: string;
}

export interface VerifiedMcpAuth {
  userId: string;
  authMethod: 'oauth' | 'pat';
  clientLabel: string;
  scopes: string[];
}

export interface OAuthClientRecord {
  client_id: string;
  client_name: string;
  redirect_uris: string[];
  token_endpoint_auth_method: string;
  created_at: string;
}

export interface OAuthConnectionSummary {
  id: string;
  client_id: string;
  client_name: string;
  scopes: string[];
  last_used_at: string | null;
  created_at: string;
  access_expires_at: string;
  revoked_at: string | null;
}

export class SupabaseAuthTokenRepository {
  constructor(private readonly client: DbClient) {}

  // --------------------------------------------------------------------------
  // Personal Access Tokens (PATs)
  // --------------------------------------------------------------------------
  async createPersonalAccessToken(
    userId: string,
    name: string,
    scopes: string[] = ['mcp:read', 'mcp:write'],
    expiresAt: string | null = null,
  ): Promise<{ token: string; summary: ApiTokenSummary }> {
    const rawToken = generateSecureToken('sup_pat_', 32);
    const tokenHash = sha256Hex(rawToken);
    const tokenPrefix = rawToken.slice(0, 14);

    const { data, error } = await this.client
      .from('api_tokens')
      .insert({
        user_id: userId,
        name: name.trim(),
        token_prefix: tokenPrefix,
        token_hash: tokenHash,
        scopes,
        expires_at: expiresAt,
      })
      .select('id, name, token_prefix, scopes, last_used_at, expires_at, revoked_at, created_at')
      .single();

    if (error) throw new Error(`Failed to create PAT: ${error.message}`);

    return {
      token: rawToken,
      summary: data as ApiTokenSummary,
    };
  }

  async listPersonalAccessTokens(userId: string): Promise<ApiTokenSummary[]> {
    const { data, error } = await this.client
      .from('api_tokens')
      .select('id, name, token_prefix, scopes, last_used_at, expires_at, revoked_at, created_at')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    if (error) throw new Error(`Failed to list PATs: ${error.message}`);
    return (data ?? []) as ApiTokenSummary[];
  }

  async revokePersonalAccessToken(userId: string, tokenId: string): Promise<void> {
    const { error } = await this.client
      .from('api_tokens')
      .update({ revoked_at: new Date().toISOString() })
      .eq('id', tokenId)
      .eq('user_id', userId);

    if (error) throw new Error(`Failed to revoke PAT: ${error.message}`);
  }

  // --------------------------------------------------------------------------
  // OAuth 2.1 Dynamic Client Registration + PKCE + Tokens
  // --------------------------------------------------------------------------
  async registerOAuthClient(input: {
    clientName: string;
    redirectUris: string[];
    tokenEndpointAuthMethod?: string;
  }): Promise<OAuthClientRecord> {
    const clientId = generateSecureToken('sup_cid_', 18);
    const { data, error } = await this.client
      .from('oauth_clients')
      .insert({
        client_id: clientId,
        client_name: input.clientName.trim() || 'MCP Client',
        redirect_uris: input.redirectUris,
        token_endpoint_auth_method: input.tokenEndpointAuthMethod ?? 'none',
      })
      .select('client_id, client_name, redirect_uris, token_endpoint_auth_method, created_at')
      .single();

    if (error) throw new Error(`Failed to register OAuth client: ${error.message}`);
    return data as OAuthClientRecord;
  }

  async getOAuthClient(clientId: string): Promise<OAuthClientRecord | null> {
    const { data, error } = await this.client
      .from('oauth_clients')
      .select('client_id, client_name, redirect_uris, token_endpoint_auth_method, created_at')
      .eq('client_id', clientId)
      .maybeSingle();

    if (error) throw new Error(`Failed to look up OAuth client: ${error.message}`);
    return (data as OAuthClientRecord | null) ?? null;
  }

  async createAuthorizationCode(input: {
    clientId: string;
    userId: string;
    redirectUri: string;
    codeChallenge: string;
    codeChallengeMethod: string;
    scopes: string[];
  }): Promise<string> {
    const rawCode = generateSecureToken('sup_code_', 24);
    const codeHash = sha256Hex(rawCode);
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000).toISOString(); // 5 min

    const { error } = await this.client.from('oauth_codes').insert({
      code_hash: codeHash,
      client_id: input.clientId,
      user_id: input.userId,
      redirect_uri: input.redirectUri,
      code_challenge: input.codeChallenge,
      code_challenge_method: input.codeChallengeMethod || 'S256',
      scopes: input.scopes,
      expires_at: expiresAt,
    });

    if (error) throw new Error(`Failed to create OAuth code: ${error.message}`);
    return rawCode;
  }

  async exchangeAuthorizationCode(input: {
    code: string;
    clientId: string;
    redirectUri: string;
    codeVerifier: string;
  }): Promise<{
    accessToken: string;
    refreshToken: string;
    expiresIn: number;
    scope: string;
  }> {
    const codeHash = sha256Hex(input.code);
    const { data: codeRow, error } = await this.client
      .from('oauth_codes')
      .select('*')
      .eq('code_hash', codeHash)
      .maybeSingle();

    if (error || !codeRow) {
      throw new Error('Invalid authorization code');
    }

    if (codeRow.used_at) {
      throw new Error('Authorization code has already been used');
    }
    if (new Date(codeRow.expires_at).getTime() < Date.now()) {
      throw new Error('Authorization code has expired');
    }
    if (codeRow.client_id !== input.clientId || codeRow.redirect_uri !== input.redirectUri) {
      throw new Error('Client or redirect_uri mismatch');
    }
    if (!verifyPkceS256(input.codeVerifier, String(codeRow.code_challenge))) {
      throw new Error('Invalid PKCE code_verifier');
    }

    // Mark code consumed
    await this.client
      .from('oauth_codes')
      .update({ used_at: new Date().toISOString() })
      .eq('code_hash', codeHash);

    const accessToken = generateSecureToken('sup_oat_', 32);
    const refreshToken = generateSecureToken('sup_ort_', 32);
    const accessTtlSec = 3600; // 1 hour
    const refreshTtlSec = 30 * 24 * 3600; // 30 days

    const { error: insertErr } = await this.client.from('oauth_tokens').insert({
      client_id: codeRow.client_id,
      user_id: codeRow.user_id,
      access_token_hash: sha256Hex(accessToken),
      refresh_token_hash: sha256Hex(refreshToken),
      scopes: codeRow.scopes,
      access_expires_at: new Date(Date.now() + accessTtlSec * 1000).toISOString(),
      refresh_expires_at: new Date(Date.now() + refreshTtlSec * 1000).toISOString(),
    });

    if (insertErr) throw new Error(`Failed to mint OAuth tokens: ${insertErr.message}`);

    return {
      accessToken,
      refreshToken,
      expiresIn: accessTtlSec,
      scope: (codeRow.scopes as string[]).join(' '),
    };
  }

  async refreshAccessToken(input: {
    refreshToken: string;
    clientId: string;
  }): Promise<{
    accessToken: string;
    refreshToken: string;
    expiresIn: number;
    scope: string;
  }> {
    const refreshHash = sha256Hex(input.refreshToken);
    const { data: tokenRow, error } = await this.client
      .from('oauth_tokens')
      .select('*')
      .eq('refresh_token_hash', refreshHash)
      .maybeSingle();

    if (error || !tokenRow) {
      throw new Error('Invalid refresh token');
    }
    if (tokenRow.revoked_at) {
      throw new Error('Refresh token was revoked');
    }
    if (tokenRow.client_id !== input.clientId) {
      throw new Error('Client mismatch');
    }
    if (new Date(tokenRow.refresh_expires_at).getTime() < Date.now()) {
      throw new Error('Refresh token expired');
    }

    const newAccessToken = generateSecureToken('sup_oat_', 32);
    const newRefreshToken = generateSecureToken('sup_ort_', 32);
    const accessTtlSec = 3600;
    const refreshTtlSec = 30 * 24 * 3600;

    const { error: updateErr } = await this.client
      .from('oauth_tokens')
      .update({
        access_token_hash: sha256Hex(newAccessToken),
        refresh_token_hash: sha256Hex(newRefreshToken),
        access_expires_at: new Date(Date.now() + accessTtlSec * 1000).toISOString(),
        refresh_expires_at: new Date(Date.now() + refreshTtlSec * 1000).toISOString(),
        last_used_at: new Date().toISOString(),
      })
      .eq('id', tokenRow.id);

    if (updateErr) throw new Error(`Failed to rotate OAuth token: ${updateErr.message}`);

    return {
      accessToken: newAccessToken,
      refreshToken: newRefreshToken,
      expiresIn: accessTtlSec,
      scope: (tokenRow.scopes as string[]).join(' '),
    };
  }

  async listOAuthConnections(userId: string): Promise<OAuthConnectionSummary[]> {
    const { data, error } = await this.client
      .from('oauth_tokens')
      .select(
        'id, client_id, scopes, last_used_at, created_at, access_expires_at, revoked_at, oauth_clients(client_name)',
      )
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    if (error) throw new Error(`Failed to list OAuth connections: ${error.message}`);

    return (data ?? []).map((row) => {
      const r = row as Record<string, unknown>;
      const joined = r.oauth_clients as { client_name?: string } | null;
      return {
        id: String(r.id),
        client_id: String(r.client_id),
        client_name: joined?.client_name ?? 'Connected MCP App',
        scopes: (r.scopes as string[]) ?? [],
        last_used_at: r.last_used_at ? String(r.last_used_at) : null,
        created_at: String(r.created_at),
        access_expires_at: String(r.access_expires_at),
        revoked_at: r.revoked_at ? String(r.revoked_at) : null,
      };
    });
  }

  async revokeOAuthConnection(userId: string, tokenId: string): Promise<void> {
    const { error } = await this.client
      .from('oauth_tokens')
      .update({ revoked_at: new Date().toISOString() })
      .eq('id', tokenId)
      .eq('user_id', userId);

    if (error) throw new Error(`Failed to revoke OAuth connection: ${error.message}`);
  }

  // --------------------------------------------------------------------------
  // Unified Bearer Token Verification for /api/mcp (OAuth Access Token OR PAT)
  // --------------------------------------------------------------------------
  async verifyBearerToken(rawToken: string): Promise<VerifiedMcpAuth | null> {
    const token = rawToken.trim();
    if (!token) return null;
    const hash = sha256Hex(token);

    if (token.startsWith('sup_pat_')) {
      const { data, error } = await this.client
        .from('api_tokens')
        .select('id, user_id, name, scopes, expires_at, revoked_at')
        .eq('token_hash', hash)
        .maybeSingle();

      if (error || !data || data.revoked_at) return null;
      if (data.expires_at && new Date(data.expires_at).getTime() < Date.now()) return null;

      await this.client
        .from('api_tokens')
        .update({ last_used_at: new Date().toISOString() })
        .eq('id', data.id);

      return {
        userId: String(data.user_id),
        authMethod: 'pat',
        clientLabel: String(data.name),
        scopes: (data.scopes as string[]) ?? ['mcp:read', 'mcp:write'],
      };
    }

    if (token.startsWith('sup_oat_')) {
      const { data, error } = await this.client
        .from('oauth_tokens')
        .select('id, user_id, scopes, access_expires_at, revoked_at, oauth_clients(client_name)')
        .eq('access_token_hash', hash)
        .maybeSingle();

      if (error || !data || data.revoked_at) return null;
      if (new Date(data.access_expires_at).getTime() < Date.now()) return null;

      await this.client
        .from('oauth_tokens')
        .update({ last_used_at: new Date().toISOString() })
        .eq('id', data.id);

      const joined = data.oauth_clients as { client_name?: string } | null;
      return {
        userId: String(data.user_id),
        authMethod: 'oauth',
        clientLabel: joined?.client_name ?? 'Gemini MCP Client',
        scopes: (data.scopes as string[]) ?? ['mcp:read', 'mcp:write'],
      };
    }

    return null;
  }
}
