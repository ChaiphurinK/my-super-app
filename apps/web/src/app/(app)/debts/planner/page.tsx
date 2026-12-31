import { SupabaseDebtRepository } from '@superapp/db';
import { requireAuthenticatedOwner } from '@/lib/supabase/server';
import { PayoffPlannerView } from '@/components/debts/payoff-planner-view';

export const dynamic = 'force-dynamic';

export default async function PayoffPlannerPage() {
  const auth = await requireAuthenticatedOwner();
  if (!auth.ok) return null;

  const repo = new SupabaseDebtRepository(auth.supabase);
  const debts = await repo.listDebts(auth.user.id);

  return <PayoffPlannerView debts={debts} />;
}
