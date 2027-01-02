'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { ArrowLeft, CheckCircle2 } from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { comparePayoffStrategies, formatCurrency } from '@superapp/core';
import type { DebtWithMetrics } from '@superapp/db';

interface PayoffPlannerViewProps {
  debts: DebtWithMetrics[];
}

export function PayoffPlannerView({ debts }: PayoffPlannerViewProps) {
  const activeDebts = useMemo(
    () => debts.filter((d) => d.status === 'active' && d.current_balance > 0),
    [debts],
  );
  const currency = activeDebts[0]?.currency ?? 'THB';
  const minRequired = useMemo(
    () => activeDebts.reduce((s, d) => s + d.estimatedMinimumPayment, 0),
    [activeDebts],
  );

  const [monthlyBudget, setMonthlyBudget] = useState<number>(() =>
    Math.max(5000, Math.ceil((minRequired * 1.35) / 500) * 500),
  );

  const comparison = useMemo(
    () => comparePayoffStrategies(activeDebts, Math.max(100, monthlyBudget)),
    [activeDebts, monthlyBudget],
  );

  const chartData = useMemo(() => {
    const maxLen = Math.max(
      comparison.avalanche.timeline.length,
      comparison.snowball.timeline.length,
    );
    const points: Array<{
      month: string;
      avalanche: number;
      snowball: number;
    }> = [];
    for (let i = 0; i < maxLen; i++) {
      const av = comparison.avalanche.timeline[i];
      const sn = comparison.snowball.timeline[i];
      points.push({
        month: av?.date.slice(0, 7) ?? sn?.date.slice(0, 7) ?? `M${i + 1}`,
        avalanche: av ? av.totalRemaining : 0,
        snowball: sn ? sn.totalRemaining : 0,
      });
    }
    return points;
  }, [comparison]);

  return (
    <div className="space-y-5">
      <div className="animate-fade-up">
        <Link
          href="/debts"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] mb-1.5 transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Debt Tracker
        </Link>
        <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--accent)] mb-1">
          Strategy
        </div>
        <h1 className="font-heading text-3xl font-semibold tracking-tight text-[var(--text-primary)]">
          Payoff Planner
        </h1>
        <p className="text-xs sm:text-sm text-[var(--text-muted)] mt-1">
          Compare Avalanche (highest APR first) vs. Snowball (smallest balance first)
        </p>
      </div>

      {activeDebts.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)] py-12 text-center text-sm text-[var(--text-muted)]">
          Add at least one active debt account with a balance to simulate payoff timelines.
        </div>
      ) : (
        <>
          {/* Monthly Budget Control */}
          <div className="atmosphere-glass animate-fade-up rounded-3xl p-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="text-xs font-medium text-[var(--text-muted)]">
                  Monthly Debt Payoff Budget ({currency})
                </div>
                <div className="mt-0.5 text-xs text-[var(--text-muted)] tabular-nums">
                  Required minimums: {formatCurrency(minRequired, currency)} / month
                </div>
              </div>
              <div className="flex items-center gap-3">
                <input
                  type="range"
                  min={Math.max(1000, Math.floor(minRequired))}
                  max={Math.max(50000, Math.ceil(minRequired * 4))}
                  step={500}
                  value={monthlyBudget}
                  onChange={(e) => setMonthlyBudget(Number(e.target.value))}
                  className="w-40 sm:w-56 accent-[var(--accent)]"
                />
                <input
                  type="number"
                  min={100}
                  step={500}
                  value={monthlyBudget}
                  onChange={(e) => setMonthlyBudget(Math.max(100, Number(e.target.value) || 0))}
                  className="w-32 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-sm font-semibold tabular-nums text-[var(--text-primary)]"
                />
              </div>
            </div>
            {!comparison.avalanche.budgetSufficient && (
              <div className="mt-3 rounded-lg bg-[var(--warning-soft)] px-3 py-2 text-xs text-[var(--warning-soft-fg)]">
                Your budget is below the combined minimum payments (
                {formatCurrency(minRequired, currency)}). Increase the budget to clear balances
                without falling behind.
              </div>
            )}
          </div>

          {/* Side-by-side Strategy Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {([comparison.avalanche, comparison.snowball] as const).map((sim) => {
              const isRec = comparison.recommended === sim.strategy;
              return (
                <div
                  key={sim.strategy}
                  className={`atmosphere-glass animate-fade-up stagger-1 rounded-3xl p-6 ${
                    isRec ? 'ring-1 ring-[var(--accent)]/40' : ''
                  }`}
                >
                  <div className="flex items-center justify-between mb-3">
                    <div>
                      <h2 className="font-heading text-lg font-semibold capitalize text-[var(--text-primary)]">
                        {sim.strategy} Method
                      </h2>
                      <p className="text-xs text-[var(--text-muted)]">
                        {sim.strategy === 'avalanche'
                          ? 'Highest APR first, minimizing total interest'
                          : 'Smallest balance first for early momentum'}
                      </p>
                    </div>
                    {isRec && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[var(--success-soft)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--success-soft-fg)]">
                        <CheckCircle2 className="h-3 w-3" />
                        Lowest Cost
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-3 gap-3 mt-4 tabular-nums">
                    <div>
                      <div className="text-[11px] text-[var(--text-muted)]">Debt-Free</div>
                      <div className="mt-0.5 font-heading font-bold text-sm text-[var(--text-primary)]">
                        {sim.debtFreeDate ? sim.debtFreeDate.slice(0, 7) : '30+ yrs'}
                      </div>
                      <div className="text-[11px] text-[var(--text-muted)]">
                        {sim.monthsToPayoff} mos
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-[var(--text-muted)]">Total Interest</div>
                      <div className="mt-0.5 font-heading font-bold text-sm text-[var(--text-primary)]">
                        {formatCurrency(sim.totalInterestPaid, currency, { decimals: 0 })}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-[var(--text-muted)]">Saved vs. Min</div>
                      <div className="mt-0.5 font-heading font-bold text-sm text-[var(--success)]">
                        {formatCurrency(sim.interestSavedVsMinimum, currency, { decimals: 0 })}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Projection Chart */}
          <div className="atmosphere-glass animate-fade-up stagger-2 rounded-3xl p-6">
            <h3 className="font-heading text-base font-semibold text-[var(--text-primary)] mb-4">
              Projected Remaining Balance Over Time
            </h3>
            <div className="h-[280px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" vertical={false} />
                  <XAxis
                    dataKey="month"
                    tick={{ fontSize: 11, fill: 'var(--text-muted)' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: 'var(--text-muted)' }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => `${Math.round(Number(v) / 1000)}k`}
                  />
                  <Tooltip
                    formatter={(value: unknown) =>
                      formatCurrency(Number(value ?? 0), currency, { decimals: 0 })
                    }
                    contentStyle={{
                      backgroundColor: 'var(--bg-surface-elevated)',
                      borderColor: 'var(--border-subtle)',
                      borderRadius: '16px',
                      fontSize: '12px',
                      color: 'var(--text-primary)',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="avalanche"
                    name="Avalanche"
                    stroke="var(--accent)"
                    fill="var(--accent-soft)"
                    fillOpacity={0.35}
                    strokeWidth={2}
                  />
                  <Area
                    type="monotone"
                    dataKey="snowball"
                    name="Snowball"
                    stroke="var(--hold)"
                    fill="var(--hold-soft)"
                    fillOpacity={0.2}
                    strokeWidth={2}
                    strokeDasharray="4 4"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
