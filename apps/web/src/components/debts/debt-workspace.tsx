'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDownWideNarrow,
  ArrowUpNarrowWide,
  Calendar,
  Plus,
  TrendingDown,
} from 'lucide-react';
import {
  DEBT_SORT_OPTIONS,
  formatCurrency,
  formatDayOrdinal,
  formatDebtTypeLabel,
  formatPercent,
  sortDebts,
  type DebtSortKey,
  type DebtStatementRecord,
  type DebtTransactionRecord,
  type DebtType,
  type SortDirection,
} from '@superapp/core';
import type { DebtPortfolioSummary, DebtWithMetrics } from '@superapp/db';
import { AccountDetailPanel } from './account-detail-panel';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { CycleBadge } from './cycle-badge';
import { DebtMiniSwatch } from './debt-card-artwork';
import {
  CloseStatementModal,
  ConvertToInstallmentModal,
  DebtAccountModal,
  LogActivityModal,
  RecordPaymentModal,
} from './debt-modals';

interface DebtWorkspaceProps {
  initialDebts: DebtWithMetrics[];
  initialSummary: DebtPortfolioSummary;
  initialSelectedId?: string | null;
  initialActivity?: {
    transactions: DebtTransactionRecord[];
    statements: DebtStatementRecord[];
  };
}

const FILTER_TABS: Array<{ key: 'all' | DebtType; label: string }> = [
  { key: 'all', label: 'All' },
  { key: 'credit_card', label: 'Credit Cards' },
  { key: 'cash_card', label: 'Cash Cards' },
  { key: 'installment', label: 'Installments' },
  { key: 'personal', label: 'Personal' },
];

export function DebtWorkspace({
  initialDebts,
  initialSummary,
  initialSelectedId,
  initialActivity,
}: DebtWorkspaceProps) {
  const defaultId = initialSelectedId ?? initialDebts[0]?.id ?? null;
  const [debts, setDebts] = useState<DebtWithMetrics[]>(initialDebts);
  const [summary, setSummary] = useState<DebtPortfolioSummary>(initialSummary);
  const [filter, setFilter] = useState<'all' | DebtType>('all');
  const [sortBy, setSortBy] = useState<DebtSortKey>('default');
  const [sortDir, setSortDir] = useState<SortDirection>('asc');
  const [selectedId, setSelectedId] = useState<string | null>(defaultId);
  const [transactions, setTransactions] = useState<DebtTransactionRecord[]>(
    initialActivity?.transactions ?? [],
  );
  const [statements, setStatements] = useState<DebtStatementRecord[]>(
    initialActivity?.statements ?? [],
  );
  const [loadingDetail, setLoadingDetail] = useState(false);

  // Stale-while-revalidate client cache so switching between accounts is instant (0ms)
  const activityCacheRef = useRef<
    Map<string, { transactions: DebtTransactionRecord[]; statements: DebtStatementRecord[] }>
  >(
    defaultId && initialActivity
      ? new Map([[defaultId, initialActivity]])
      : new Map(),
  );
  const skippedInitialFetchRef = useRef(Boolean(defaultId && initialActivity));

  const [modal, setModal] = useState<
    null | 'create' | 'edit' | 'payment' | 'activity' | 'statement' | 'convert'
  >(null);
  const [confirmState, setConfirmState] = useState<
    | null
    | { kind: 'delete_debt'; debtId: string; debtName: string }
    | { kind: 'delete_tx'; debtId: string; txId: string }
  >(null);
  const [confirmLoading, setConfirmLoading] = useState(false);
  const [markingCyclePaid, setMarkingCyclePaid] = useState(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem('owens-hq.debt-sort');
      if (saved) {
        const parsed = JSON.parse(saved) as { sortBy?: DebtSortKey; sortDir?: SortDirection };
        if (parsed.sortBy && DEBT_SORT_OPTIONS.some((o) => o.key === parsed.sortBy)) {
          setSortBy(parsed.sortBy);
        }
        if (parsed.sortDir === 'asc' || parsed.sortDir === 'desc') {
          setSortDir(parsed.sortDir);
        }
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  function handleSortChange(nextKey: DebtSortKey) {
    const opt = DEBT_SORT_OPTIONS.find((o) => o.key === nextKey);
    const nextDir: SortDirection = opt?.defaultDirection ?? 'asc';
    setSortBy(nextKey);
    setSortDir(nextDir);
    try {
      window.localStorage.setItem(
        'owens-hq.debt-sort',
        JSON.stringify({ sortBy: nextKey, sortDir: nextDir }),
      );
    } catch {
      // Ignore storage errors
    }
  }

  function handleToggleSortDir() {
    const nextDir: SortDirection = sortDir === 'asc' ? 'desc' : 'asc';
    setSortDir(nextDir);
    try {
      window.localStorage.setItem(
        'owens-hq.debt-sort',
        JSON.stringify({ sortBy, sortDir: nextDir }),
      );
    } catch {
      // Ignore storage errors
    }
  }

  const visibleDebts = useMemo(() => {
    const filtered = filter === 'all' ? debts : debts.filter((d) => d.debt_type === filter);
    return sortDebts(filtered, sortBy, sortDir);
  }, [debts, filter, sortBy, sortDir]);

  const selectedDebt =
    visibleDebts.find((d) => d.id === selectedId) ?? visibleDebts[0] ?? null;

  const refreshPortfolio = useCallback(async () => {
    const res = await fetch('/api/debts?include_summary=1');
    if (res.ok) {
      const data = await res.json();
      setDebts(data.debts ?? []);
      if (data.summary) setSummary(data.summary);
    }
  }, []);

  const refreshSelectedDetail = useCallback(async (debtId: string, showSpinner: boolean = true) => {
    if (showSpinner) setLoadingDetail(true);
    try {
      const res = await fetch(`/api/debts/${debtId}?activity_only=1`);
      if (res.ok) {
        const data = await res.json();
        const next = {
          transactions: (data.transactions ?? []) as DebtTransactionRecord[],
          statements: (data.statements ?? []) as DebtStatementRecord[],
        };
        activityCacheRef.current.set(debtId, next);
        setTransactions(next.transactions);
        setStatements(next.statements);
      }
    } finally {
      if (showSpinner) setLoadingDetail(false);
    }
  }, []);

  useEffect(() => {
    if (!selectedDebt) {
      setTransactions([]);
      setStatements([]);
      return;
    }

    if (skippedInitialFetchRef.current && selectedDebt.id === defaultId) {
      skippedInitialFetchRef.current = false;
      return;
    }

    const cached = activityCacheRef.current.get(selectedDebt.id);
    if (cached) {
      setTransactions(cached.transactions);
      setStatements(cached.statements);
      // Silently revalidate in the background without flashing a loading spinner
      void refreshSelectedDetail(selectedDebt.id, false);
    } else {
      void refreshSelectedDetail(selectedDebt.id, true);
    }
  }, [selectedDebt?.id, defaultId, refreshSelectedDetail]);

  async function handleSaved() {
    if (selectedDebt) {
      await Promise.all([
        refreshPortfolio(),
        refreshSelectedDetail(selectedDebt.id, false),
      ]);
    } else {
      await refreshPortfolio();
    }
  }

  async function handleMarkCyclePaid() {
    if (!selectedDebt) return;
    setMarkingCyclePaid(true);
    try {
      const res = await fetch(`/api/debts/${selectedDebt.id}/mark-cycle-paid`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      if (res.ok) {
        await handleSaved();
      }
    } finally {
      setMarkingCyclePaid(false);
    }
  }

  function requestDeleteDebt() {
    if (!selectedDebt) return;
    setConfirmState({
      kind: 'delete_debt',
      debtId: selectedDebt.id,
      debtName: selectedDebt.name,
    });
  }

  function requestDeleteTransaction(txId: string) {
    if (!selectedDebt) return;
    setConfirmState({
      kind: 'delete_tx',
      debtId: selectedDebt.id,
      txId,
    });
  }

  async function handleConfirmAction() {
    if (!confirmState) return;
    setConfirmLoading(true);
    try {
      if (confirmState.kind === 'delete_debt') {
        const res = await fetch(`/api/debts/${confirmState.debtId}`, { method: 'DELETE' });
        if (res.ok) {
          setSelectedId(null);
          await refreshPortfolio();
        }
      } else {
        const res = await fetch(
          `/api/debts/${confirmState.debtId}/transactions/${confirmState.txId}`,
          { method: 'DELETE' },
        );
        if (res.ok) {
          await handleSaved();
        }
      }
      setConfirmState(null);
    } finally {
      setConfirmLoading(false);
    }
  }

  const parentCards = debts.filter(
    (d) => (d.debt_type === 'credit_card' || d.debt_type === 'cash_card') && d.status === 'active',
  );

  return (
    <div className="space-y-5">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-bold tracking-tight text-[var(--text-primary)]">
            Debt Tracker
          </h1>
          <p className="text-xs sm:text-sm text-[var(--text-muted)] mt-0.5">
            Account workspace &amp; chronological ledger ({summary.currency})
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/debts/calendar"
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-xs sm:text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-surface-subtle)] transition-colors"
          >
            <Calendar className="h-4 w-4 text-[var(--text-muted)]" />
            Calendar
          </Link>
          <Link
            href="/debts/planner"
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-xs sm:text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-surface-subtle)] transition-colors"
          >
            <TrendingDown className="h-4 w-4 text-[var(--text-muted)]" />
            Payoff Planner
          </Link>
          <button
            type="button"
            onClick={() => setModal('create')}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3.5 py-2 text-xs sm:text-sm font-medium text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] transition-colors cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Add Account
          </button>
        </div>
      </div>

      {/* 4-Card KPI Strip (Stitch Option B) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="animate-fade-up stagger-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3.5 transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--border-strong)] hover:shadow-xs">
          <div className="text-xs text-[var(--text-muted)]">Total Outstanding Debt</div>
          <div className="mt-1 font-heading text-xl sm:text-2xl font-bold tabular-nums text-[var(--text-primary)]">
            {formatCurrency(summary.totalOutstandingDebt, summary.currency)}
          </div>
        </div>

        <div className="animate-fade-up stagger-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3.5 transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--border-strong)] hover:shadow-xs">
          <div className="text-xs text-[var(--text-muted)]">Monthly Minimum Due</div>
          <div className="mt-1 font-heading text-xl sm:text-2xl font-bold tabular-nums text-[var(--text-primary)]">
            {formatCurrency(summary.totalMonthlyMinimum, summary.currency)}
          </div>
        </div>

        <div className="animate-fade-up stagger-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3.5 transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--border-strong)] hover:shadow-xs">
          <div className="text-xs text-[var(--text-muted)]">Credit Utilization</div>
          <div className="mt-1 font-heading text-xl sm:text-2xl font-bold tabular-nums text-[var(--text-primary)]">
            {summary.overallCreditUtilizationPercent !== null
              ? formatPercent(summary.overallCreditUtilizationPercent, 0)
              : '—'}
          </div>
        </div>

        <div className="animate-fade-up stagger-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3.5 transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--border-strong)] hover:shadow-xs">
          <div className="text-xs text-[var(--text-muted)]">Due Within 7 Days</div>
          <div className="mt-1 font-heading text-xl sm:text-2xl font-bold tabular-nums text-[var(--text-primary)]">
            {formatCurrency(summary.dueWithin7DaysAmount, summary.currency)}
          </div>
        </div>
      </div>

      {/* Category Filter Pills + Sort Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1 self-start">
          {FILTER_TABS.map((tab) => {
            const isActive = filter === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setFilter(tab.key)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-[var(--bg-surface-subtle)] text-[var(--text-primary)] border border-[var(--border-strong)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] border border-transparent'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="inline-flex items-center gap-1.5 self-start sm:self-auto">
          <label
            htmlFor="debt-sort-select"
            className="text-xs font-medium text-[var(--text-muted)] mr-0.5"
          >
            Sort by
          </label>
          <select
            id="debt-sort-select"
            value={sortBy}
            onChange={(e) => handleSortChange(e.target.value as DebtSortKey)}
            className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--border-strong)] focus:border-[var(--accent)] focus:outline-none cursor-pointer"
          >
            {DEBT_SORT_OPTIONS.map((opt) => (
              <option key={opt.key} value={opt.key}>
                {opt.label}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={handleToggleSortDir}
            title={sortDir === 'asc' ? 'Ascending (click to reverse)' : 'Descending (click to reverse)'}
            aria-label={sortDir === 'asc' ? 'Sort ascending' : 'Sort descending'}
            className="pressable flex h-[30px] w-[30px] items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            {sortDir === 'asc' ? (
              <ArrowUpNarrowWide className="h-3.5 w-3.5" />
            ) : (
              <ArrowDownWideNarrow className="h-3.5 w-3.5" />
            )}
          </button>
        </div>
      </div>

      {/* Option B Split Workspace: Left Selectable List + Right Live Account Detail */}
      {visibleDebts.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)] py-14 px-6 text-center">
          <h3 className="font-heading text-base font-bold text-[var(--text-primary)]">
            No debt accounts tracked yet
          </h3>
          <p className="mt-1 text-xs sm:text-sm text-[var(--text-muted)] max-w-md mx-auto">
            Add your first credit card, cash card, installment plan, or personal debt — or ask
            Gemini via MCP to add it for you.
          </p>
          <button
            type="button"
            onClick={() => setModal('create')}
            className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-medium text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Add First Account
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left Selectable Account List */}
          <div className="lg:col-span-4 space-y-3">
            {visibleDebts.map((debt) => {
              const isSelected = selectedDebt?.id === debt.id;
              const isCard = debt.debt_type === 'credit_card' || debt.debt_type === 'cash_card';
              const isZeroBalance = debt.current_balance <= 0;

              return (
                <button
                  key={debt.id}
                  type="button"
                  onClick={() => setSelectedId(debt.id)}
                  className={`group pressable w-full text-left rounded-xl border p-4 cursor-pointer ${
                    isZeroBalance
                      ? isSelected
                        ? 'border-[var(--border-strong)] bg-[var(--bg-surface-subtle)]/70 opacity-85 ring-1 ring-[var(--border-strong)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)]/40 opacity-50 grayscale-[45%] hover:opacity-75 hover:border-[var(--border-strong)]'
                      : isSelected
                        ? 'border-[var(--accent)] bg-[var(--bg-surface)] ring-1 ring-[var(--accent)]/25 shadow-xs'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)] hover:-translate-y-0.5 hover:shadow-2xs'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3 min-w-0">
                      <DebtMiniSwatch debtType={debt.debt_type} cardStyle={debt.card_style} />
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-[var(--text-primary)] truncate">
                          {debt.name}
                        </div>
                        <div className="text-[11px] text-[var(--text-muted)] truncate">
                          {formatDebtTypeLabel(debt.debt_type)}
                          {debt.payment_due_day
                            ? ` · Due ${formatDayOrdinal(debt.payment_due_day)}`
                            : debt.apr > 0
                              ? ` · ${debt.apr}% APR`
                              : ''}
                        </div>
                      </div>
                    </div>
                    {!isZeroBalance && (
                      <CycleBadge
                        status={debt.cycleStatus}
                        daysUntilDue={debt.cycleDates.daysUntilDue}
                      />
                    )}
                  </div>

                  <div className="mt-3.5 flex items-baseline justify-between gap-2 tabular-nums">
                    <div className="font-heading text-lg font-bold text-[var(--text-primary)]">
                      {formatCurrency(debt.current_balance, debt.currency)}
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)]">
                      {isCard && debt.creditAvailability.availableCredit !== null
                        ? `Avail ${formatCurrency(debt.creditAvailability.availableCredit, debt.currency, { decimals: 0 })}`
                        : debt.debt_type === 'installment' && debt.total_installments
                          ? `${debt.paid_installments ?? 0} / ${debt.total_installments} paid`
                          : debt.estimatedMinimumPayment > 0
                            ? `Min ${formatCurrency(debt.estimatedMinimumPayment, debt.currency, { decimals: 0 })}`
                            : `${debt.apr}% APR`}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right Live Account Detail Panel */}
          <div className="lg:col-span-8">
            {selectedDebt && (
              <div key={selectedDebt.id} className="animate-panel-in">
                <AccountDetailPanel
                  debt={selectedDebt}
                  transactions={transactions}
                  statements={statements}
                  loadingDetail={loadingDetail}
                  onRecordPayment={() => setModal('payment')}
                  onLogActivity={() => setModal('activity')}
                  onCloseStatement={() => setModal('statement')}
                  onConvertInstallment={() => setModal('convert')}
                  onMarkCyclePaid={handleMarkCyclePaid}
                  markingCyclePaid={markingCyclePaid}
                  onEdit={() => setModal('edit')}
                  onDeleteDebt={requestDeleteDebt}
                  onDeleteTransaction={requestDeleteTransaction}
                  onSelectLinkedDebt={(linkedId) => {
                    setFilter('all');
                    setSelectedId(linkedId);
                  }}
                />
              </div>
            )}
          </div>
        </div>
      )}

      {/* Banking Modals */}
      {modal === 'create' && (
        <DebtAccountModal
          mode="create"
          parentCards={parentCards}
          existingSources={debts.map((d) => d.source)}
          onClose={() => setModal(null)}
          onSaved={handleSaved}
        />
      )}
      {modal === 'edit' && selectedDebt && (
        <DebtAccountModal
          mode="edit"
          initialDebt={selectedDebt}
          parentCards={parentCards.filter((c) => c.id !== selectedDebt.id)}
          existingSources={debts.map((d) => d.source)}
          onClose={() => setModal(null)}
          onSaved={handleSaved}
        />
      )}
      {modal === 'payment' && selectedDebt && (
        <RecordPaymentModal
          debt={selectedDebt}
          onClose={() => setModal(null)}
          onSaved={handleSaved}
        />
      )}
      {modal === 'activity' && selectedDebt && (
        <LogActivityModal
          debt={selectedDebt}
          existingCategories={transactions
            .map((t) => t.category)
            .filter((c): c is string => Boolean(c))}
          onClose={() => setModal(null)}
          onSaved={handleSaved}
        />
      )}
      {modal === 'statement' && selectedDebt && (
        <CloseStatementModal
          debt={selectedDebt}
          onClose={() => setModal(null)}
          onSaved={handleSaved}
        />
      )}
      {modal === 'convert' && selectedDebt && (
        <ConvertToInstallmentModal
          debt={selectedDebt}
          onClose={() => setModal(null)}
          onSaved={handleSaved}
        />
      )}

      <ConfirmDialog
        open={confirmState !== null}
        title={
          confirmState?.kind === 'delete_debt'
            ? `Delete "${confirmState.debtName}"?`
            : 'Delete Transaction?'
        }
        description={
          confirmState?.kind === 'delete_debt'
            ? 'This will permanently remove this account along with all its ledger history and monthly statements. This action cannot be undone.'
            : 'This will remove the transaction from the ledger and automatically recalculate your account balance and statement progress.'
        }
        confirmLabel={
          confirmState?.kind === 'delete_debt' ? 'Delete Account' : 'Delete Transaction'
        }
        tone="danger"
        loading={confirmLoading}
        onConfirm={handleConfirmAction}
        onCancel={() => setConfirmState(null)}
      />
    </div>
  );
}
