import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { computePortfolioSummaryFromDebts, SupabaseDebtRepository } from '@superapp/db';
import { requireAuthenticatedOwner } from '@/lib/supabase/server';
import { DebtWorkspace } from '@/components/debts/debt-workspace';

export const dynamic = 'force-dynamic';

export default async function DebtDetailRoutePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const auth = await requireAuthenticatedOwner();
  if (!auth.ok) return null;

  const { id } = await params;
  const repo = new SupabaseDebtRepository(auth.supabase);
  const [debts, initialActivity] = await Promise.all([
    repo.listDebts(auth.user.id),
    repo.getDebtActivity(auth.user.id, id),
  ]);

  if (!debts.some((d) => d.id === id)) {
    notFound();
  }

  const summary = computePortfolioSummaryFromDebts(debts);

  return (
    <div className="space-y-4">
      <Link
        href="/debts"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)]"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        All Debt Accounts
      </Link>
      <DebtWorkspace
        initialDebts={debts}
        initialSummary={summary}
        initialSelectedId={id}
        initialActivity={initialActivity}
      />
    </div>
  );
}
