import Link from 'next/link';
import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  Calendar,
  ChevronRight,
  CreditCard,
  Moon,
  PieChart,
  Receipt,
  Sparkles,
  TrendingDown,
  Wallet,
} from 'lucide-react';
import { formatCurrency, formatPercent, SUPERAPP_MODULES } from '@superapp/core';
import { SupabaseCashflowRepository, SupabaseDebtRepository } from '@superapp/db';
import { requireAuthenticatedOwner } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

function getServerTimeCue() {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 12) return { greeting: 'Good morning', note: 'Morning light · Everything in view' };
  if (hour >= 12 && hour < 17) return { greeting: 'Good afternoon', note: 'Afternoon calm · Steady rhythm' };
  if (hour >= 17 && hour < 22) return { greeting: 'Good evening', note: 'Evening twilight · Quiet clarity' };
  return { greeting: 'Late night', note: 'Midnight sanctuary · Unhurried view' };
}

export default async function HomeDashboardPage() {
  const auth = await requireAuthenticatedOwner();
  if (!auth.ok) return null;

  const debtRepo = new SupabaseDebtRepository(auth.supabase);
  const cashflowRepo = new SupabaseCashflowRepository(auth.supabase);

  const [debtSummary, upcoming, cashflowSummary] = await Promise.all([
    debtRepo.getPortfolioSummary(auth.user.id).catch(() => null),
    debtRepo.getUpcomingObligations(auth.user.id, 14).catch(() => []),
    cashflowRepo.getCycleSummary(auth.user.id).catch(() => null),
  ]);

  const dueEvents = upcoming.filter((u) => u.eventType === 'payment_due').slice(0, 4);
  const currency = cashflowSummary?.currency ?? debtSummary?.currency ?? 'THB';
  const liquidCash = cashflowSummary?.totalLiquidCash ?? 0;
  const totalDebt = debtSummary?.totalOutstandingDebt ?? 0;
  const netCashPosition = liquidCash - totalDebt;
  const totalPool = Math.max(1, liquidCash + totalDebt);
  const cashRatio = Math.min(100, Math.max(0, (liquidCash / totalPool) * 100));
  const timeCue = getServerTimeCue();

  return (
    <div className="space-y-7">
      {/* Atmospheric Sanctuary Header */}
      <div className="animate-fade-up flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--accent)] mb-1">
            {timeCue.greeting}
          </div>
          <h1 className="font-heading text-3xl font-semibold tracking-tight text-[var(--text-primary)]">
            Owen&apos;s HQ
          </h1>
          <p className="text-sm text-[var(--text-muted)] mt-1">
            {cashflowSummary?.cycle.label ?? timeCue.note}
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5 self-start">
          <Link
            href="/cashflow"
            className="atmosphere-btn-primary inline-flex items-center gap-2 rounded-2xl px-5 py-2.5 text-sm font-semibold"
          >
            Open Cashflow
            <ArrowRight className="h-4 w-4" />
          </Link>
          <Link
            href="/cashflow/receipts"
            className="pressable atmosphere-glass inline-flex items-center gap-2 rounded-2xl px-4 py-2.5 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)]"
          >
            <Receipt className="h-4 w-4 text-[var(--accent)]" />
            Receipts
          </Link>
        </div>
      </div>

      {/* Signature Frosted Glass Hero: Net Financial Position + Horizon Bar */}
      <div className="atmosphere-glass animate-fade-up stagger-1 rounded-3xl p-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--text-muted)]">
            Net Financial Position
          </span>
          <span className="rounded-full bg-[var(--accent-soft)] px-3 py-1 text-[11px] font-semibold text-[var(--accent-soft-fg)]">
            {cashflowSummary?.cycle.label ?? 'Active Cycle'}
          </span>
        </div>

        <div className="mt-3 flex flex-col lg:flex-row lg:items-end lg:justify-between gap-6">
          <div>
            <div
              className={`text-4xl sm:text-[42px] font-bold tracking-tight tabular-nums leading-none ${
                netCashPosition >= 0 ? 'text-[var(--text-primary)]' : 'text-[var(--danger)]'
              }`}
            >
              {formatCurrency(netCashPosition, currency)}
            </div>
            <p className="mt-2 text-xs text-[var(--text-muted)]">
              Total liquid accounts minus total outstanding debt
            </p>
          </div>

          <div className="flex-1 max-w-md space-y-2.5">
            <div className="h-2 w-full rounded-full bg-[var(--bg-surface-subtle)] overflow-hidden">
              <div
                className="h-full rounded-full bg-[var(--success)] transition-all duration-700"
                style={{ width: `${cashRatio}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-2 text-[var(--text-secondary)]">
                <span className="h-2 w-2 rounded-full bg-[var(--success)]" />
                Liquid{' '}
                <strong className="font-semibold tabular-nums text-[var(--text-primary)]">
                  {formatCurrency(liquidCash, currency)}
                </strong>
              </span>
              <span className="inline-flex items-center gap-2 text-[var(--text-secondary)]">
                <span className="h-2 w-2 rounded-full bg-[var(--hold)]" />
                Debt{' '}
                <strong className="font-semibold tabular-nums text-[var(--text-primary)]">
                  {formatCurrency(totalDebt, currency)}
                </strong>
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Pending Receipts Callout */}
      {(cashflowSummary?.pendingReceiptsCount ?? 0) > 0 && (
        <Link
          href="/cashflow/receipts"
          className="pressable animate-fade-up stagger-1 flex items-center justify-between gap-4 rounded-3xl border border-[var(--warning)]/35 bg-[var(--warning-soft)] px-6 py-4"
        >
          <div className="flex items-center gap-3.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[var(--bg-surface)] text-[var(--warning)]">
              <Receipt className="h-5 w-5" />
            </div>
            <div>
              <div className="text-sm font-semibold text-[var(--warning-soft-fg)]">
                {cashflowSummary?.pendingReceiptsCount} receipt
                {cashflowSummary?.pendingReceiptsCount === 1 ? '' : 's'} awaiting review
              </div>
              <div className="text-xs text-[var(--warning-soft-fg)] opacity-80">
                Inspect parsed slips and post into Cashflow with one click
              </div>
            </div>
          </div>
          <ChevronRight className="h-5 w-5 text-[var(--warning-soft-fg)] shrink-0" />
        </Link>
      )}

      {/* Super-App Modular Spaces Strip */}
      <div className="animate-fade-up stagger-2 space-y-3">
        <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--text-muted)] px-1">
          Spaces in Your Sanctuary
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <Link
            href="/cashflow"
            className="pressable atmosphere-glass rounded-3xl p-5 flex flex-col gap-3"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[var(--success-soft)] text-[var(--success)]">
              <Wallet className="h-5 w-5" />
            </div>
            <div>
              <div className="font-heading text-base font-semibold text-[var(--text-primary)]">
                Cashflow
              </div>
              <div className="text-xs font-semibold tabular-nums text-[var(--text-secondary)] mt-0.5">
                {formatCurrency(liquidCash, currency)}
              </div>
            </div>
          </Link>

          <Link
            href="/debts"
            className="pressable atmosphere-glass rounded-3xl p-5 flex flex-col gap-3"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[var(--hold-soft)] text-[var(--hold)]">
              <CreditCard className="h-5 w-5" />
            </div>
            <div>
              <div className="font-heading text-base font-semibold text-[var(--text-primary)]">
                Debt Tracker
              </div>
              <div className="text-xs font-semibold tabular-nums text-[var(--text-secondary)] mt-0.5">
                {debtSummary?.activeAccountsCount ?? 0} active accounts
              </div>
            </div>
          </Link>

          <Link
            href="/cashflow/receipts"
            className="pressable atmosphere-glass rounded-3xl p-5 flex flex-col gap-3"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent)]">
              <Receipt className="h-5 w-5" />
            </div>
            <div>
              <div className="font-heading text-base font-semibold text-[var(--text-primary)]">
                Receipt Inbox
              </div>
              <div className="text-xs text-[var(--text-secondary)] mt-0.5">
                {(cashflowSummary?.pendingReceiptsCount ?? 0) > 0
                  ? `${cashflowSummary?.pendingReceiptsCount} pending review`
                  : 'All clear'}
              </div>
            </div>
          </Link>

          <div className="rounded-3xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface-subtle)] p-5 flex flex-col gap-3 opacity-75">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[var(--bg-surface)] text-[var(--text-muted)]">
              <Moon className="h-5 w-5" />
            </div>
            <div>
              <div className="font-heading text-base font-semibold text-[var(--text-secondary)]">
                Focus &amp; Rhythm
              </div>
              <div className="text-xs text-[var(--text-muted)] mt-0.5">Coming soon</div>
            </div>
          </div>
        </div>
      </div>

      {/* Cashflow Snapshot + Upcoming Horizon */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 animate-fade-up stagger-3">
        <div className="lg:col-span-2 atmosphere-glass rounded-3xl p-6 flex flex-col justify-between gap-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-heading text-lg font-semibold text-[var(--text-primary)]">
                This Cycle · {cashflowSummary?.cycle.label ?? 'Current'}
              </h2>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                {cashflowSummary
                  ? `${cashflowSummary.cycle.startDate} to ${cashflowSummary.cycle.endDate}`
                  : 'Track accounts, budgets, and automated receipts'}
              </p>
            </div>
            <Link
              href="/cashflow"
              className="text-xs font-semibold text-[var(--accent)] hover:underline"
            >
              Manage workspace →
            </Link>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-4">
              <div className="inline-flex items-center gap-1 text-xs text-[var(--text-muted)]">
                <ArrowDownLeft className="h-3.5 w-3.5 text-[var(--success)]" />
                Income
              </div>
              <div className="mt-1.5 text-lg font-bold tabular-nums text-[var(--success)]">
                {formatCurrency(cashflowSummary?.cycleIncome ?? 0, currency)}
              </div>
            </div>
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-4">
              <div className="inline-flex items-center gap-1 text-xs text-[var(--text-muted)]">
                <ArrowUpRight className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
                Spending
              </div>
              <div className="mt-1.5 text-lg font-bold tabular-nums text-[var(--text-primary)]">
                {formatCurrency(cashflowSummary?.cycleTotalExpenses ?? 0, currency)}
              </div>
            </div>
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-4">
              <div className="text-xs text-[var(--text-muted)]">Debt Repaid</div>
              <div className="mt-1.5 text-lg font-bold tabular-nums text-[var(--hold)]">
                {formatCurrency(cashflowSummary?.cycleDebtRepayments ?? 0, currency)}
              </div>
            </div>
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-4">
              <div className="text-xs text-[var(--text-muted)]">Savings Rate</div>
              <div className="mt-1.5 text-lg font-bold tabular-nums text-[var(--text-primary)]">
                {cashflowSummary?.savingsRatePercent !== null &&
                cashflowSummary?.savingsRatePercent !== undefined
                  ? formatPercent(cashflowSummary.savingsRatePercent, 0)
                  : '0%'}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <Link
              href="/cashflow/budgets"
              className="pressable inline-flex items-center gap-1.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-surface-muted)]"
            >
              <PieChart className="h-3.5 w-3.5 text-[var(--accent)]" />
              Budgets &amp; Trends
            </Link>
            <Link
              href="/debts/calendar"
              className="pressable inline-flex items-center gap-1.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-surface-muted)]"
            >
              <Calendar className="h-3.5 w-3.5 text-[var(--accent)]" />
              Due Calendar
            </Link>
            <Link
              href="/debts/planner"
              className="pressable inline-flex items-center gap-1.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-surface-muted)]"
            >
              <TrendingDown className="h-3.5 w-3.5 text-[var(--accent)]" />
              Payoff Planner
            </Link>
          </div>
        </div>

        {/* Upcoming Horizon Card */}
        <div className="atmosphere-glass rounded-3xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-heading text-lg font-semibold text-[var(--text-primary)]">
              Upcoming Horizon
            </h2>
            <span className="text-xs text-[var(--text-muted)]">14 days</span>
          </div>

          {dueEvents.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 text-center">
              <p className="text-xs text-[var(--text-muted)]">
                Quiet horizon. No payment due dates in the next 14 days.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {dueEvents.map((ev) => (
                <Link
                  key={`${ev.debtId}-${ev.date}`}
                  href={`/debts/${ev.debtId}`}
                  className="pressable flex items-center justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-3.5 py-3 hover:bg-[var(--bg-surface-muted)]"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[var(--text-primary)] truncate">
                      {ev.debtName}
                    </div>
                    <div className="text-xs text-[var(--text-muted)] font-mono-code mt-0.5">
                      {ev.date} ·{' '}
                      {ev.daysFromToday < 0
                        ? `${Math.abs(ev.daysFromToday)}d overdue`
                        : ev.daysFromToday === 0
                          ? 'Due today'
                          : `in ${ev.daysFromToday}d`}
                    </div>
                  </div>
                  <div className="text-sm font-bold tabular-nums text-[var(--text-primary)] ml-3">
                    {formatCurrency(ev.estimatedAmount, ev.currency)}
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Gemini MCP & Future Life OS Modules */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 animate-fade-up stagger-4">
        <Link
          href="/settings"
          className="pressable atmosphere-glass rounded-3xl p-5"
        >
          <div className="flex items-center gap-2 text-[var(--accent)] mb-2">
            <Sparkles className="h-4 w-4" />
            <span className="text-[11px] font-semibold uppercase tracking-[0.12em]">Gemini MCP</span>
          </div>
          <h3 className="font-heading text-base font-semibold text-[var(--text-primary)]">
            Connect Gemini App
          </h3>
          <p className="mt-1 text-xs text-[var(--text-muted)] leading-relaxed">
            27 remote MCP tools across Debt Tracker and Cashflow via OAuth 2.1 or PAT.
          </p>
        </Link>

        {SUPERAPP_MODULES.filter((m) => m.status === 'coming_soon').map((mod) => (
          <div
            key={mod.id}
            className="rounded-3xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface-subtle)] p-5 opacity-80"
          >
            <div className="text-[10px] font-semibold text-[var(--text-muted)] uppercase tracking-[0.14em] mb-2">
              Coming Soon
            </div>
            <h3 className="font-heading text-base font-semibold text-[var(--text-primary)]">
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
