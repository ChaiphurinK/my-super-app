import Link from 'next/link';
import { ArrowRight, Calendar, CreditCard, Sparkles, TrendingDown } from 'lucide-react';
import { formatCurrency, formatPercent, SUPERAPP_MODULES } from '@superapp/core';
import { SupabaseDebtRepository } from '@superapp/db';
import { requireAuthenticatedOwner } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

export default async function HomeDashboardPage() {
  const auth = await requireAuthenticatedOwner();
  if (!auth.ok) return null;

  const debtRepo = new SupabaseDebtRepository(auth.supabase);
  const [summary, upcoming] = await Promise.all([
    debtRepo.getPortfolioSummary(auth.user.id).catch(() => null),
    debtRepo.getUpcomingObligations(auth.user.id, 14).catch(() => []),
  ]);

  const dueEvents = upcoming.filter((u) => u.eventType === 'payment_due').slice(0, 4);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-bold tracking-tight text-[var(--text-primary)]">
            Personal Overview
          </h1>
          <p className="text-sm text-[var(--text-muted)] mt-0.5">
            Your modular everyday Super App connected to Gemini via MCP
          </p>
        </div>
        <Link
          href="/debts"
          className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-medium text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] transition-colors self-start"
        >
          Open Debt Tracker
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>

      {/* Module 1 Widget: Debt Tracker Snapshot */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6">
          <div className="flex items-center justify-between mb-5">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--accent-soft)] text-[var(--accent-soft-fg)]">
                <CreditCard className="h-4 w-4" />
              </div>
              <div>
                <h2 className="font-heading text-base font-bold text-[var(--text-primary)]">
                  Debt Tracker
                </h2>
                <p className="text-xs text-[var(--text-muted)]">
                  {summary?.activeAccountsCount ?? 0} active accounts
                </p>
              </div>
            </div>
            <Link
              href="/debts"
              className="text-xs font-medium text-[var(--accent)] hover:underline"
            >
              Manage workspace →
            </Link>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="rounded-lg bg-[var(--bg-surface-subtle)] p-3.5">
              <div className="text-xs text-[var(--text-muted)]">Total Debt</div>
              <div className="mt-1 font-heading text-lg font-bold tabular-nums text-[var(--text-primary)]">
                {formatCurrency(summary?.totalOutstandingDebt ?? 0, summary?.currency ?? 'THB')}
              </div>
            </div>
            <div className="rounded-lg bg-[var(--bg-surface-subtle)] p-3.5">
              <div className="text-xs text-[var(--text-muted)]">Monthly Minimum</div>
              <div className="mt-1 font-heading text-lg font-bold tabular-nums text-[var(--text-primary)]">
                {formatCurrency(summary?.totalMonthlyMinimum ?? 0, summary?.currency ?? 'THB')}
              </div>
            </div>
            <div className="rounded-lg bg-[var(--bg-surface-subtle)] p-3.5">
              <div className="text-xs text-[var(--text-muted)]">Utilization</div>
              <div className="mt-1 font-heading text-lg font-bold tabular-nums text-[var(--text-primary)]">
                {summary?.overallCreditUtilizationPercent !== null &&
                summary?.overallCreditUtilizationPercent !== undefined
                  ? formatPercent(summary.overallCreditUtilizationPercent, 0)
                  : '—'}
              </div>
            </div>
            <div className="rounded-lg bg-[var(--bg-surface-subtle)] p-3.5">
              <div className="text-xs text-[var(--text-muted)]">Due in 7d</div>
              <div className="mt-1 font-heading text-lg font-bold tabular-nums text-[var(--text-primary)]">
                {formatCurrency(summary?.dueWithin7DaysAmount ?? 0, summary?.currency ?? 'THB')}
              </div>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap gap-2">
            <Link
              href="/debts/calendar"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-strong)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-surface-subtle)] transition-colors"
            >
              <Calendar className="h-3.5 w-3.5" />
              Due-Date Calendar
            </Link>
            <Link
              href="/debts/planner"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-strong)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-surface-subtle)] transition-colors"
            >
              <TrendingDown className="h-3.5 w-3.5" />
              Payoff Simulator
            </Link>
          </div>
        </div>

        {/* Upcoming Payment Dues Card */}
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-heading text-base font-bold text-[var(--text-primary)]">
              Upcoming Dues
            </h2>
            <span className="text-xs text-[var(--text-muted)]">Next 14 days</span>
          </div>

          {dueEvents.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)] py-6 text-center">
              No payment due dates in the next 14 days.
            </p>
          ) : (
            <div className="space-y-3">
              {dueEvents.map((ev) => (
                <Link
                  key={`${ev.debtId}-${ev.date}`}
                  href={`/debts/${ev.debtId}`}
                  className="flex items-center justify-between rounded-lg border border-[var(--border-subtle)] px-3 py-2.5 hover:bg-[var(--bg-surface-subtle)] transition-colors"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[var(--text-primary)] truncate">
                      {ev.debtName}
                    </div>
                    <div className="text-xs text-[var(--text-muted)] font-mono-code">
                      {ev.date} ·{' '}
                      {ev.daysFromToday < 0
                        ? `${Math.abs(ev.daysFromToday)}d overdue`
                        : ev.daysFromToday === 0
                          ? 'Due today'
                          : `in ${ev.daysFromToday}d`}
                    </div>
                  </div>
                  <div className="text-sm font-semibold tabular-nums text-[var(--text-primary)] ml-2">
                    {formatCurrency(ev.estimatedAmount, ev.currency)}
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Gemini MCP & Future Modules Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Link
          href="/settings"
          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 hover:border-[var(--border-strong)] transition-colors"
        >
          <div className="flex items-center gap-2 text-[var(--accent)] mb-2">
            <Sparkles className="h-4 w-4" />
            <span className="text-xs font-semibold uppercase tracking-wide">Gemini MCP</span>
          </div>
          <h3 className="font-heading text-base font-bold text-[var(--text-primary)]">
            Connect Gemini App
          </h3>
          <p className="mt-1 text-xs text-[var(--text-muted)] leading-relaxed">
            Link your remote Streamable HTTP MCP endpoint via OAuth 2.1 or PAT so Gemini can check
            balances and log payments for you.
          </p>
        </Link>

        {SUPERAPP_MODULES.filter((m) => m.status === 'coming_soon').map((mod) => (
          <div
            key={mod.id}
            className="rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface-subtle)]/50 p-5"
          >
            <div className="text-[11px] font-medium text-[var(--text-muted)] uppercase tracking-wide mb-2">
              Coming Soon
            </div>
            <h3 className="font-heading text-base font-bold text-[var(--text-primary)]">
              {mod.name}
            </h3>
            <p className="mt-1 text-xs text-[var(--text-muted)] leading-relaxed">
              {mod.description}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
