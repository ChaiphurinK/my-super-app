import { redirect } from 'next/navigation';
import { SupabaseAuthTokenRepository } from '@superapp/db';
import { requireAuthenticatedOwner } from '@/lib/supabase/server';
import { AppShell } from '@/components/shell/app-shell';

export default async function AuthenticatedAppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const auth = await requireAuthenticatedOwner();
  if (!auth.ok) {
    redirect('/login');
  }

  let mcpConnectedCount = 0;
  try {
    const tokenRepo = new SupabaseAuthTokenRepository(auth.supabase);
    const [pats, oauths] = await Promise.all([
      tokenRepo.listPersonalAccessTokens(auth.user.id),
      tokenRepo.listOAuthConnections(auth.user.id),
    ]);
    mcpConnectedCount =
      pats.filter((t) => !t.revoked_at).length + oauths.filter((o) => !o.revoked_at).length;
  } catch {
    mcpConnectedCount = 0;
  }

  return (
    <AppShell userEmail={auth.user.email ?? 'Owner'} mcpConnectedCount={mcpConnectedCount}>
      {children}
    </AppShell>
  );
}
