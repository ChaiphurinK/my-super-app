import { SupabaseDebtRepository } from '@superapp/db';
import { requireAuthenticatedOwner } from '@/lib/supabase/server';
import { DebtWorkspace } from '@/components/debts/debt-workspace';

export const dynamic = 'force-dynamic';

export default async function DebtsPage() {
  const auth = await requireAuthenticatedOwner();
  if (!auth.ok) return null;

  const repo = new SupabaseDebtRepository(auth.supabase);
  const [debts, summary] = await Promise.all([
    repo.listDebts(auth.user.id),
    repo.getPortfolioSummary(auth.user.id),
  ]);

  return <DebtWorkspace initialDebts={debts} initialSummary={summary} />;
}
