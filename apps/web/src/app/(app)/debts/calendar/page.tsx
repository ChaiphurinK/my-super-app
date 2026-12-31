import { SupabaseDebtRepository } from '@superapp/db';
import { requireAuthenticatedOwner } from '@/lib/supabase/server';
import { DebtCalendarView } from '@/components/debts/debt-calendar-view';

export const dynamic = 'force-dynamic';

export default async function DebtCalendarPage() {
  const auth = await requireAuthenticatedOwner();
  if (!auth.ok) return null;

  const repo = new SupabaseDebtRepository(auth.supabase);
  const [debts, obligations] = await Promise.all([
    repo.listDebts(auth.user.id),
    repo.getUpcomingObligations(auth.user.id, 30),
  ]);

  return <DebtCalendarView debts={debts} obligations={obligations} />;
}
