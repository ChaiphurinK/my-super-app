import { SupabaseAuditRepository, SupabaseAuthTokenRepository } from '@superapp/db';
import { resolveAppUrl } from '@/lib/app-url';
import { requireAuthenticatedOwner } from '@/lib/supabase/server';
import { SettingsHub } from '@/components/settings/settings-hub';

export const dynamic = 'force-dynamic';

export default async function SettingsPage() {
  const auth = await requireAuthenticatedOwner();
  if (!auth.ok) return null;

  const tokenRepo = new SupabaseAuthTokenRepository(auth.supabase);
  const auditRepo = new SupabaseAuditRepository(auth.supabase);

  const [tokens, connections, auditLogs] = await Promise.all([
    tokenRepo.listPersonalAccessTokens(auth.user.id).catch(() => []),
    tokenRepo.listOAuthConnections(auth.user.id).catch(() => []),
    auditRepo.listRecent(auth.user.id, 50).catch(() => []),
  ]);

  const mcpEndpointUrl = `${resolveAppUrl()}/api/mcp`;

  return (
    <SettingsHub
      mcpEndpointUrl={mcpEndpointUrl}
      initialTokens={tokens}
      initialConnections={connections}
      initialAuditLogs={auditLogs}
    />
  );
}
