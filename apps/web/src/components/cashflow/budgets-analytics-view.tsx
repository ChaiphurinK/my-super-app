'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Plus,
  Save,
  Target,
  Trash2,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  formatCurrency,
  formatPercent,
  shiftCycleKey,
  type CashflowBudgetRecord,
  type CashflowCategoryRecord,
  type CashflowCycleSummary,
  type CashflowSettingsRecord,
} from '@superapp/core';

export function BudgetsAnalyticsView() {
  const [cycleKey, setCycleKey] = useState<string | undefined>(undefined);
  const [summary, setSummary] = useState<CashflowCycleSummary | null>(null);
  const [categories, setCategories] = useState<CashflowCategoryRecord[]>([]);
  const [budgets, setBudgets] = useState<CashflowBudgetRecord[]>([]);
  const [settings, setSettings] = useState<CashflowSettingsRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Settings form
  const [paydayDay, setPaydayDay] = useState('1');
  const [savingsTarget, setSavingsTarget] = useState('0');
  const [savingSettings, setSavingSettings] = useState(false);

  // Inline budget edits
  const [budgetDrafts, setBudgetDrafts] = useState<Record<string, string>>({});
  const [savingBudgetId, setSavingBudgetId] = useState<string | null>(null);

  // New custom category form
  const [newCatName, setNewCatName] = useState('');
  const [newCatKind, setNewCatKind] = useState<'expense' | 'income'>('expense');
  const [newCatColor, setNewCatColor] = useState('#00324B');
  const [creatingCat, setCreatingCat] = useState(false);

  const loadData = useCallback(async (targetCycle?: string) => {
    setLoading(true);
    setError(null);
    try {
      const qs = targetCycle ? `?cycle=${encodeURIComponent(targetCycle)}` : '';
      const [sumRes, catRes, budRes, setRes] = await Promise.all([
        fetch(`/api/cashflow/summary${qs}`),
        fetch('/api/cashflow/categories'),
        fetch('/api/cashflow/budgets'),
        fetch('/api/cashflow/settings'),
      ]);
      const [sumJson, catJson, budJson, setJson] = (await Promise.all([
        sumRes.json(),
        catRes.json(),
        budRes.json(),
        setRes.json(),
      ])) as [
        { summary?: CashflowCycleSummary; error?: string },
        { categories?: CashflowCategoryRecord[]; error?: string },
        { budgets?: CashflowBudgetRecord[]; error?: string },
        { settings?: CashflowSettingsRecord; error?: string },
      ];

      if (!sumRes.ok) throw new Error(sumJson.error || 'Failed to load summary');
      setSummary(sumJson.summary ?? null);
      if (sumJson.summary && !targetCycle) {
        setCycleKey(sumJson.summary.cycle.cycleKey);
      }
      setCategories(catJson.categories ?? []);
      const bList = budJson.budgets ?? [];
      setBudgets(bList);
      const nextDrafts: Record<string, string> = {};
      for (const b of bList) {
        nextDrafts[b.category_id] = String(b.monthly_limit);
      }
      setBudgetDrafts(nextDrafts);
      if (setJson.settings) {
        setSettings(setJson.settings);
        setPaydayDay(String(setJson.settings.payday_start_day));
        setSavingsTarget(String(setJson.settings.monthly_savings_target));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load analytics');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData(cycleKey);
  }, [cycleKey, loadData]);

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const res = await fetch('/api/cashflow/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          payday_start_day: Math.min(28, Math.max(1, Number(paydayDay) || 1)),
          monthly_savings_target: Math.max(0, Number(savingsTarget) || 0),
        }),
      });
      if (!res.ok) throw new Error('Failed to save settings');
      await loadData(undefined);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save settings');
    } finally {
      setSavingSettings(false);
    }
  }

  async function handleSaveBudget(categoryId: string) {
    setSavingBudgetId(categoryId);
    try {
      const limit = Math.max(0, Number(budgetDrafts[categoryId] ?? 0));
      const res = await fetch('/api/cashflow/budgets', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ category_id: categoryId, monthly_limit: limit }),
      });
      if (!res.ok) throw new Error('Failed to update budget');
      await loadData(cycleKey);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update budget');
    } finally {
      setSavingBudgetId(null);
    }
  }

  async function handleCreateCategory(e: React.FormEvent) {
    e.preventDefault();
    if (!newCatName.trim()) return;
    setCreatingCat(true);
    try {
      const res = await fetch('/api/cashflow/categories', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newCatName.trim(),
          kind: newCatKind,
          color: newCatColor,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error || 'Failed to create category');
      setNewCatName('');
      await loadData(cycleKey);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create category');
    } finally {
      setCreatingCat(false);
    }
  }

  async function handleDeleteCategory(id: string) {
    try {
      await fetch(`/api/cashflow/categories/${id}`, { method: 'DELETE' });
      await loadData(cycleKey);
    } catch {
      // ignore
    }
  }

  const currency = summary?.currency ?? 'THB';
  const expenseCategories = categories.filter((c) => c.kind === 'expense');
  const spentMap = new Map(summary?.categoryBreakdown.map((b) => [b.categoryId, b]) ?? []);

  return (
    <div className="space-y-6">
      <div className="animate-fade-up flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <Link
            href="/cashflow"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] mb-1.5 transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Cashflow
          </Link>
          <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--accent)] mb-1">
            Planning
          </div>
          <h1 className="font-heading text-3xl font-semibold tracking-tight text-[var(--text-primary)]">
            Budgets &amp; Trends
          </h1>
        </div>

        {summary && (
          <div className="atmosphere-glass inline-flex items-center gap-1 rounded-full px-2 py-1 self-start">
            <button
              type="button"
              onClick={() => setCycleKey(shiftCycleKey(summary.cycle.cycleKey, -1))}
              className="rounded-full p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-surface-subtle)] cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="px-2.5 text-xs font-semibold text-[var(--text-primary)]">
              {summary.cycle.label}
            </span>
            <button
              type="button"
              onClick={() => setCycleKey(shiftCycleKey(summary.cycle.cycleKey, 1))}
              className="rounded-full p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-surface-subtle)] cursor-pointer"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>

      {error && (
        <div className="rounded-xl border border-[var(--danger)]/30 bg-[var(--danger-soft)] px-4 py-3 text-xs text-[var(--danger-soft-fg)]">
          {error}
        </div>
      )}

      {/* Savings Target & Payday Cycle Settings */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 atmosphere-glass animate-fade-up rounded-3xl p-6">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h2 className="font-heading text-lg font-semibold text-[var(--text-primary)]">
                6-Cycle Cash Flow Trend
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                Income vs. Everyday Spending vs. Debt Repayments
              </p>
            </div>
          </div>

          <div className="h-[270px] w-full">
            {loading || !summary ? (
              <div className="flex h-full items-center justify-center text-xs text-[var(--text-muted)]">
                Loading chart...
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={summary.trend}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" vertical={false} />
                  <XAxis dataKey="cycleKey" tick={{ fontSize: 11, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} />
                  <Tooltip
                    formatter={(value) => formatCurrency(Number(value ?? 0), currency)}
                    contentStyle={{
                      backgroundColor: 'var(--bg-surface-elevated)',
                      borderColor: 'var(--border-subtle)',
                      borderRadius: 16,
                      fontSize: 12,
                      color: 'var(--text-primary)',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar dataKey="income" name="Income" fill="var(--success)" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="expenses" name="Spending" fill="var(--accent)" radius={[6, 6, 0, 0]} />
                  <Bar
                    dataKey="debtRepayments"
                    name="Debt Repayments"
                    fill="var(--hold)"
                    radius={[6, 6, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Payday Cycle & Monthly Savings Target */}
        <div className="atmosphere-glass animate-fade-up stagger-1 rounded-3xl p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Target className="h-4 w-4 text-[var(--accent)]" />
            <h2 className="font-heading text-base font-bold text-[var(--text-primary)]">
              Savings Target &amp; Payday
            </h2>
          </div>

          {summary && summary.monthlySavingsTarget > 0 && (
            <div className="rounded-lg bg-[var(--bg-surface-subtle)] p-3.5 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[var(--text-muted)]">Net Savings This Cycle</span>
                <span className="font-bold tabular-nums text-[var(--text-primary)]">
                  {formatCurrency(summary.netSavings, currency)} /{' '}
                  {formatCurrency(summary.monthlySavingsTarget, currency)}
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-[var(--bg-surface-muted)] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[var(--success)] transition-all"
                  style={{
                    width: `${Math.min(100, Math.max(0, summary.savingsTargetProgressPercent ?? 0))}%`,
                  }}
                />
              </div>
              <div className="text-[11px] text-[var(--text-muted)]">
                {summary.savingsTargetProgressPercent !== null
                  ? `${formatPercent(summary.savingsTargetProgressPercent, 0)} of target reached`
                  : ''}
              </div>
            </div>
          )}

          <form onSubmit={handleSaveSettings} className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                Pay-Cycle Start Day (1–28)
              </label>
              <input
                type="number"
                min={1}
                max={28}
                value={paydayDay}
                onChange={(e) => setPaydayDay(e.target.value)}
                className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-sm tabular-nums text-[var(--text-primary)]"
              />
              <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                Set e.g. 25 if your monthly budget resets on payday.
              </p>
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                Monthly Savings Target ({settings?.default_currency ?? 'THB'})
              </label>
              <input
                type="number"
                min={0}
                step="100"
                value={savingsTarget}
                onChange={(e) => setSavingsTarget(e.target.value)}
                className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-sm tabular-nums text-[var(--text-primary)]"
              />
            </div>
            <button
              type="submit"
              disabled={savingSettings}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-[var(--accent)] px-3 py-2 text-xs font-semibold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] disabled:opacity-50 cursor-pointer"
            >
              <Save className="h-3.5 w-3.5" />
              {savingSettings ? 'Saving...' : 'Save Cycle Settings'}
            </button>
          </form>
        </div>
      </div>

      {/* Category Budgets Progress & Editor */}
      <div className="atmosphere-glass animate-fade-up stagger-2 rounded-3xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="font-heading text-base font-bold text-[var(--text-primary)]">
              Monthly Category Budgets
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Total budgeted: {formatCurrency(summary?.totalBudgetedSpent ?? 0, currency)} /{' '}
              {formatCurrency(summary?.totalBudgetLimit ?? 0, currency)} ({budgets.length} caps set)
            </p>
          </div>
        </div>

        <div className="divide-y divide-[var(--border-subtle)]">
          {expenseCategories.map((cat) => {
            const prog = spentMap.get(cat.id);
            const spent = prog?.spent ?? 0;
            const limit = prog?.monthlyLimit ?? null;
            const pct = limit && limit > 0 ? Math.min(100, (spent / limit) * 100) : 0;
            const isOver = Boolean(prog?.isOverBudget);

            return (
              <div
                key={cat.id}
                className="py-3.5 flex flex-col sm:flex-row sm:items-center gap-3 justify-between"
              >
                <div className="flex-1 min-w-0 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="h-2.5 w-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: cat.color }}
                      />
                      <span className="text-sm font-medium text-[var(--text-primary)] truncate">
                        {cat.name}
                      </span>
                      {!cat.is_system && (
                        <button
                          type="button"
                          onClick={() => handleDeleteCategory(cat.id)}
                          title="Delete custom category"
                          className="text-[var(--text-muted)] hover:text-[var(--danger)] cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                    <div className="text-xs tabular-nums font-medium text-[var(--text-secondary)]">
                      {formatCurrency(spent, currency)}
                      {limit && limit > 0 ? ` / ${formatCurrency(limit, currency)}` : ' spent'}
                    </div>
                  </div>
                  {limit && limit > 0 && (
                    <div className="h-2 w-full rounded-full bg-[var(--bg-surface-muted)] overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          isOver
                            ? 'bg-[var(--danger)]'
                            : pct >= 85
                              ? 'bg-[var(--warning)]'
                              : 'bg-[var(--success)]'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <input
                    type="number"
                    min={0}
                    step="100"
                    placeholder="No limit"
                    value={budgetDrafts[cat.id] ?? ''}
                    onChange={(e) =>
                      setBudgetDrafts((prev) => ({ ...prev, [cat.id]: e.target.value }))
                    }
                    className="w-28 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs tabular-nums text-[var(--text-primary)]"
                  />
                  <button
                    type="button"
                    disabled={savingBudgetId === cat.id}
                    onClick={() => handleSaveBudget(cat.id)}
                    className="rounded-lg border border-[var(--border-strong)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-surface-subtle)] cursor-pointer"
                  >
                    {savingBudgetId === cat.id ? '...' : 'Set'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Add Custom Category */}
      <div className="atmosphere-glass animate-fade-up stagger-3 rounded-3xl p-6">
        <h2 className="font-heading text-base font-bold text-[var(--text-primary)] mb-3">
          Add Custom Category
        </h2>
        <form onSubmit={handleCreateCategory} className="flex flex-wrap items-end gap-3">
          <div className="flex-1 min-w-[180px]">
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
              Name
            </label>
            <input
              required
              value={newCatName}
              onChange={(e) => setNewCatName(e.target.value)}
              placeholder="e.g. Pet Care, Gym, Side Business"
              className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
              Kind
            </label>
            <select
              value={newCatKind}
              onChange={(e) => setNewCatKind(e.target.value as 'expense' | 'income')}
              className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]"
            >
              <option value="expense">Expense</option>
              <option value="income">Income</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
              Color
            </label>
            <input
              type="color"
              value={newCatColor}
              onChange={(e) => setNewCatColor(e.target.value)}
              className="h-9 w-12 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] p-1 cursor-pointer"
            />
          </div>
          <button
            type="submit"
            disabled={creatingCat}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] disabled:opacity-50 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Category
          </button>
        </form>
      </div>
    </div>
  );
}
