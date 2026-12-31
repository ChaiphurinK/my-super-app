import { computePortfolioSummaryFromDebts, SupabaseDebtRepository } from '@superapp/db';
import { requireAuthenticatedOwner } from '@/lib/supabase/server';
import { DebtWorkspace } from '@/components/debts/debt-workspace';

export const dynamic = 'force-dynamic';

export default async function DebtsPage() {
  const auth = await requireAuthenticatedOwner();
  if (!auth.ok) return null;

  const repo = new SupabaseDebtRepository(auth.supabase);
  const debts = await repo.listDebts(auth.user.id);
  const summary = computePortfolioSummaryFromDebts(debts);
  const firstDebt = debts[0];
  const initialActivity = firstDebt
    ? await repo.getDebtActivity(auth.user.id, firstDebt.id)
    : undefined;

  return (
    <DebtWorkspace
      initialDebts={debts}
      initialSummary={summary}
      initialSelectedId={firstDebt?.id ?? null}
      initialActivity={initialActivity}
    />
  );
}
