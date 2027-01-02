'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Edit3,
  PieChart,
  Plus,
  Receipt,
  Search,
  Trash2,
  Wallet,
} from 'lucide-react';
import {
  formatCashflowAccountTypeLabel,
  formatCashflowTxTypeLabel,
  formatCurrency,
  formatPercent,
  shiftCycleKey,
  type CashflowAccountRecord,
  type CashflowCategoryRecord,
  type CashflowCycleSummary,
  type CashflowTransactionRecord,
  type CashflowTxType,
  type DebtRecord,
} from '@superapp/core';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { ACCOUNT_COLOR_STYLES } from './account-card-styles';
import { CashflowAccountModal, RecordCashflowTransactionModal } from './cashflow-modals';

export function CashflowWorkspace() {
  const [cycleKey, setCycleKey] = useState<string | undefined>(undefined);
  const [summary, setSummary] = useState<CashflowCycleSummary | null>(null);
  const [accounts, setAccounts] = useState<CashflowAccountRecord[]>([]);
  const [categories, setCategories] = useState<CashflowCategoryRecord[]>([]);
  const [debts, setDebts] = useState<DebtRecord[]>([]);
  const [transactions, setTransactions] = useState<CashflowTransactionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<CashflowTxType | 'all'>('all');
  const [accountFilter, setAccountFilter] = useState<string>('all');

  // Modals
  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [editingAccount, setEditingAccount] = useState<CashflowAccountRecord | null>(null);
  const [txModalOpen, setTxModalOpen] = useState(false);
  const [txModalInitialType, setTxModalInitialType] = useState<CashflowTxType>('expense');
  const [deletingTx, setDeletingTx] = useState<CashflowTransactionRecord | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const loadWorkspace = useCallback(async (targetCycle?: string) => {
    setLoading(true);
    setError(null);
    try {
      const sumQs = targetCycle ? `?cycle=${encodeURIComponent(targetCycle)}` : '';
      const [sumRes, accRes, catRes, debtRes] = await Promise.all([
        fetch(`/api/cashflow/summary${sumQs}`),
        fetch('/api/cashflow/accounts'),
        fetch('/api/cashflow/categories'),
        fetch('/api/debts?status=active'),
      ]);
      const [sumJson, accJson, catJson, debtJson] = (await Promise.all([
        sumRes.json(),
        accRes.json(),
        catRes.json(),
        debtRes.json(),
      ])) as [
        { summary?: CashflowCycleSummary; error?: string },
        { accounts?: CashflowAccountRecord[] },
        { categories?: CashflowCategoryRecord[] },
        { debts?: DebtRecord[] },
      ];

      if (!sumRes.ok || !sumJson.summary) {
        throw new Error(sumJson.error || 'Failed to load cashflow summary');
      }

      const loadedSummary = sumJson.summary;
      setSummary(loadedSummary);
      if (!targetCycle) {
        setCycleKey(loadedSummary.cycle.cycleKey);
      }
      setAccounts(accJson.accounts ?? []);
      setCategories(catJson.categories ?? []);
      setDebts(debtJson.debts ?? []);

      const txRes = await fetch(
        `/api/cashflow/transactions?start_date=${loadedSummary.cycle.startDate}&end_date=${loadedSummary.cycle.endDate}&limit=300`,
      );
      const txJson = (await txRes.json()) as {
        transactions?: CashflowTransactionRecord[];
        error?: string;
      };
      if (!txRes.ok) throw new Error(txJson.error || 'Failed to load transactions');
      setTransactions(txJson.transactions ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load Cashflow workspace');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadWorkspace(cycleKey);
  }, [cycleKey, loadWorkspace]);

  const accountNameById = useMemo(
    () => new Map(accounts.map((a) => [a.id, a.name])),
    [accounts],
  );
  const debtNameById = useMemo(() => new Map(debts.map((d) => [d.id, d.name])), [debts]);

  const filteredTransactions = useMemo(() => {
    return transactions.filter((tx) => {
      if (typeFilter !== 'all' && tx.tx_type !== typeFilter) return false;
      if (
        accountFilter !== 'all' &&
        tx.account_id !== accountFilter &&
        tx.to_account_id !== accountFilter
      ) {
        return false;
      }
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        const hitMerchant = tx.merchant_or_note?.toLowerCase().includes(q) ?? false;
        const hitCat = tx.category_name?.toLowerCase().includes(q) ?? false;
        if (!hitMerchant && !hitCat) return false;
      }
      return true;
    });
  }, [transactions, typeFilter, accountFilter, search]);

  async function handleConfirmDeleteTx() {
    if (!deletingTx) return;
    setDeleteBusy(true);
    try {
      const res = await fetch(`/api/cashflow/transactions/${deletingTx.id}`, {
        method: 'DELETE',
      });
      if (!res.ok) {
        const json = (await res.json()) as { error?: string };
        throw new Error(json.error || 'Failed to delete transaction');
      }
      setDeletingTx(null);
      await loadWorkspace(cycleKey);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete transaction');
    } finally {
      setDeleteBusy(false);
    }
  }

  const currency = summary?.currency ?? 'THB';

  return (
    <div className="space-y-6">
      {/* Header & Cycle Switcher */}
      <div className="animate-fade-up flex flex-col md:flex-row md:items-end md:justify-between gap-4">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--accent)] mb-1">
            Finance Space
          </div>
          <h1 className="font-heading text-3xl font-semibold tracking-tight text-[var(--text-primary)]">
            Cashflow
          </h1>
          <p className="text-xs sm:text-sm text-[var(--text-muted)] mt-1">
            Track Thai bank accounts, everyday spending, internal transfers, and Debt Tracker sync
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {summary && (
            <div className="atmosphere-glass inline-flex items-center gap-1 rounded-full px-2 py-1">
              <button
                type="button"
                aria-label="Previous cycle"
                onClick={() => setCycleKey(shiftCycleKey(summary.cycle.cycleKey, -1))}
                className="rounded-full p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-surface-subtle)] cursor-pointer transition-colors"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="px-2.5 text-xs font-semibold text-[var(--text-primary)]">
                {summary.cycle.label}
              </span>
              <button
                type="button"
                aria-label="Next cycle"
                onClick={() => setCycleKey(shiftCycleKey(summary.cycle.cycleKey, 1))}
                className="rounded-full p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-surface-subtle)] cursor-pointer transition-colors"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          )}

          <Link
            href="/cashflow/budgets"
            className="pressable atmosphere-glass inline-flex items-center gap-1.5 rounded-2xl px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)]"
          >
            <PieChart className="h-3.5 w-3.5 text-[var(--accent)]" />
            Budgets
          </Link>

          <Link
            href="/cashflow/receipts"
            className="pressable atmosphere-glass inline-flex items-center gap-1.5 rounded-2xl px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)]"
          >
            <Receipt className="h-3.5 w-3.5 text-[var(--accent)]" />
            Inbox
            {(summary?.pendingReceiptsCount ?? 0) > 0 && (
              <span className="rounded-full bg-[var(--warning)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--accent-fg)]">
                {summary?.pendingReceiptsCount}
              </span>
            )}
          </Link>

          <button
            type="button"
            onClick={() => {
              setTxModalInitialType('expense');
              setTxModalOpen(true);
            }}
            className="atmosphere-btn-primary inline-flex items-center gap-1.5 rounded-2xl px-4 py-2 text-xs font-semibold cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Record
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-2xl border border-[var(--danger)]/30 bg-[var(--danger-soft)] px-4 py-3 text-xs text-[var(--danger-soft-fg)]">
          {error}
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="atmosphere-glass animate-fade-up rounded-3xl p-5">
          <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--text-muted)]">
            Liquid Cash
          </div>
          <div className="mt-2 text-2xl font-bold tabular-nums text-[var(--text-primary)]">
            {formatCurrency(summary?.totalLiquidCash ?? 0, currency)}
          </div>
          <div className="mt-1.5 text-[11px] text-[var(--text-muted)] tabular-nums">
            Net vs. Debt: {formatCurrency(summary?.netCashPosition ?? 0, currency)}
          </div>
        </div>

        <div className="atmosphere-glass animate-fade-up stagger-1 rounded-3xl p-5">
          <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--text-muted)]">
            Cycle Income
          </div>
          <div className="mt-2 text-2xl font-bold tabular-nums text-[var(--success)]">
            {formatCurrency(summary?.cycleIncome ?? 0, currency)}
          </div>
          <div className="mt-1.5 text-[11px] text-[var(--text-muted)]">
            {summary?.cycle.startDate} → {summary?.cycle.endDate}
          </div>
        </div>

        <div className="atmosphere-glass animate-fade-up stagger-2 rounded-3xl p-5">
          <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--text-muted)]">
            Everyday Spending
          </div>
          <div className="mt-2 text-2xl font-bold tabular-nums text-[var(--text-primary)]">
            {formatCurrency(summary?.cycleTotalExpenses ?? 0, currency)}
          </div>
          <div className="mt-1.5 text-[11px] text-[var(--text-muted)]">
            Card spend: {formatCurrency(summary?.cycleCreditCardExpenses ?? 0, currency)} · Debt
            paid: {formatCurrency(summary?.cycleDebtRepayments ?? 0, currency)}
          </div>
        </div>

        <div className="atmosphere-glass animate-fade-up stagger-3 rounded-3xl p-5">
          <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--text-muted)]">
            Net Savings
          </div>
          <div
            className={`mt-2 text-2xl font-bold tabular-nums ${
              (summary?.netSavings ?? 0) >= 0 ? 'text-[var(--success)]' : 'text-[var(--danger)]'
            }`}
          >
            {formatCurrency(summary?.netSavings ?? 0, currency)}
          </div>
          <div className="mt-1.5 text-[11px] text-[var(--text-muted)]">
            Savings rate:{' '}
            {summary?.savingsRatePercent !== null && summary?.savingsRatePercent !== undefined
              ? formatPercent(summary.savingsRatePercent, 0)
              : '0%'}
          </div>
        </div>
      </div>

      {/* Accounts & Wallets Rail */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-heading text-base font-bold text-[var(--text-primary)]">
            Accounts &amp; Wallets ({accounts.length})
          </h2>
          <div className="flex items-center gap-2">
            {accounts.length >= 2 && (
              <button
                type="button"
                onClick={() => {
                  setTxModalInitialType('transfer');
                  setTxModalOpen(true);
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-strong)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-surface-subtle)] cursor-pointer"
              >
                <ArrowLeftRight className="h-3.5 w-3.5" />
                Transfer
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setEditingAccount(null);
                setAccountModalOpen(true);
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-strong)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-surface-subtle)] cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Account
            </button>
          </div>
        </div>

        {accounts.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)] p-8 text-center space-y-2">
            <Wallet className="h-7 w-7 mx-auto text-[var(--text-muted)] opacity-60" />
            <div className="text-sm font-semibold text-[var(--text-primary)]">
              Add your first bank account or e-wallet
            </div>
            <p className="text-xs text-[var(--text-muted)]">
              Start with K PLUS, SCB EASY, TrueMoney, or Cash on Hand to track live balances and
              auto-match bank e-slips.
            </p>
            <button
              type="button"
              onClick={() => {
                setEditingAccount(null);
                setAccountModalOpen(true);
              }}
              className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-fg)] cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              Create Account
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {accounts.map((acc) => {
              const style =
                ACCOUNT_COLOR_STYLES[acc.color_token] ?? ACCOUNT_COLOR_STYLES.slate_navy;
              return (
                <div
                  key={acc.id}
                  className={`pressable rounded-3xl p-5 text-white shadow-md relative overflow-hidden ${style.bgClass}`}
                >
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-white/[0.08]"
                  />
                  <div className="relative flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-white/75">
                        {formatCashflowAccountTypeLabel(acc.account_type)}
                        {acc.is_default ? ' · Default' : ''}
                      </div>
                      <div className="mt-1 font-heading text-base font-semibold truncate">
                        {acc.name}
                      </div>
                      <div className="text-[11px] text-white/75 truncate">
                        {acc.provider}
                        {acc.last_four ? ` •••• ${acc.last_four}` : ''}
                      </div>
                    </div>
                    <button
                      type="button"
                      aria-label={`Edit ${acc.name}`}
                      onClick={() => {
                        setEditingAccount(acc);
                        setAccountModalOpen(true);
                      }}
                      className="rounded-xl bg-white/15 p-1.5 hover:bg-white/25 transition-colors cursor-pointer"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="relative mt-5 text-xl font-bold tabular-nums">
                    {formatCurrency(acc.current_balance, acc.currency)}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Transaction Ledger */}
      <div className="atmosphere-glass rounded-3xl overflow-hidden">
        <div className="p-4 border-b border-[var(--border-subtle)] flex flex-col lg:flex-row lg:items-center gap-3 justify-between">
          <div className="flex flex-wrap items-center gap-1.5">
            {(['all', 'expense', 'income', 'transfer', 'debt_payment'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTypeFilter(t)}
                className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  typeFilter === t
                    ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                    : 'bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {t === 'all' ? 'All' : formatCashflowTxTypeLabel(t)}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="h-3.5 w-3.5 text-[var(--text-muted)] absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search merchant or category..."
                className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] pl-8 pr-3 py-1.5 text-xs text-[var(--text-primary)] w-52"
              />
            </div>

            <select
              value={accountFilter}
              onChange={(e) => setAccountFilter(e.target.value)}
              className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
            >
              <option value="all">All Accounts</option>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {loading ? (
          <div className="p-8 text-center text-xs text-[var(--text-muted)]">
            Loading cycle ledger...
          </div>
        ) : filteredTransactions.length === 0 ? (
          <div className="p-10 text-center text-xs text-[var(--text-muted)]">
            No transactions match this cycle &amp; filter yet.
          </div>
        ) : (
          <div className="divide-y divide-[var(--border-subtle)]">
            {filteredTransactions.map((tx) => {
              const isIncome = tx.tx_type === 'income';
              const isTransfer = tx.tx_type === 'transfer';
              const isDebtPayment = tx.tx_type === 'debt_payment';
              const isCardSpend = tx.tx_type === 'expense' && !tx.account_id && Boolean(tx.linked_debt_id);

              const sourceLabel = tx.account_id
                ? accountNameById.get(tx.account_id) ?? 'Account'
                : tx.linked_debt_id
                  ? debtNameById.get(tx.linked_debt_id) ?? 'Credit Card'
                  : 'Unassigned';

              const destLabel =
                isTransfer && tx.to_account_id
                  ? ` → ${accountNameById.get(tx.to_account_id) ?? 'Account'}`
                  : isDebtPayment && tx.linked_debt_id
                    ? ` → ${debtNameById.get(tx.linked_debt_id) ?? 'Debt'}`
                    : '';

              return (
                <div
                  key={tx.id}
                  className="px-4 py-3 flex items-center justify-between gap-3 hover:bg-[var(--bg-surface-subtle)]/60 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                        isIncome
                          ? 'bg-[var(--success-soft)] text-[var(--success-soft-fg)]'
                          : isTransfer
                            ? 'bg-[var(--info-soft)] text-[var(--info-soft-fg)]'
                            : isDebtPayment || isCardSpend
                              ? 'bg-[var(--hold-soft)] text-[var(--hold-soft-fg)]'
                              : 'bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)]'
                      }`}
                    >
                      {isIncome ? (
                        <ArrowDownLeft className="h-4 w-4" />
                      ) : isTransfer ? (
                        <ArrowLeftRight className="h-4 w-4" />
                      ) : isDebtPayment || isCardSpend ? (
                        <CreditCard className="h-4 w-4" />
                      ) : (
                        <ArrowUpRight className="h-4 w-4" />
                      )}
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-semibold text-[var(--text-primary)] truncate">
                          {tx.merchant_or_note || tx.category_name || formatCashflowTxTypeLabel(tx.tx_type)}
                        </span>
                        {tx.category_name && (
                          <span className="rounded-full bg-[var(--bg-surface-subtle)] px-2 py-0.5 text-[10px] font-medium text-[var(--text-secondary)]">
                            {tx.category_name}
                          </span>
                        )}
                        {tx.linked_debt_tx_id && (
                          <span className="rounded-full bg-[var(--hold-soft)] px-2 py-0.5 text-[10px] font-medium text-[var(--hold-soft-fg)]">
                            Synced with Debt
                          </span>
                        )}
                        {tx.receipt_id && (
                          <span className="rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-medium text-[var(--accent-soft-fg)]">
                            Receipt
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-[var(--text-muted)] font-mono-code truncate">
                        {tx.tx_date} · {sourceLabel}
                        {destLabel}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <div
                      className={`text-sm font-bold tabular-nums ${
                        isIncome
                          ? 'text-[var(--success)]'
                          : isTransfer
                            ? 'text-[var(--text-secondary)]'
                            : 'text-[var(--text-primary)]'
                      }`}
                    >
                      {isIncome ? '+' : isTransfer ? '' : '-'}
                      {formatCurrency(tx.amount, currency)}
                    </div>
                    <button
                      type="button"
                      aria-label="Delete transaction"
                      onClick={() => setDeletingTx(tx)}
                      className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--danger-soft)] hover:text-[var(--danger-soft-fg)] transition-colors cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Modals */}
      {accountModalOpen && (
        <CashflowAccountModal
          open={accountModalOpen}
          editing={editingAccount}
          onClose={() => setAccountModalOpen(false)}
          onSaved={() => void loadWorkspace(cycleKey)}
        />
      )}

      {txModalOpen && (
        <RecordCashflowTransactionModal
          open={txModalOpen}
          initialType={txModalInitialType}
          accounts={accounts}
          categories={categories}
          debts={debts}
          onClose={() => setTxModalOpen(false)}
          onSaved={() => void loadWorkspace(cycleKey)}
        />
      )}

      <ConfirmDialog
        open={Boolean(deletingTx)}
        title="Delete Transaction?"
        description={
          deletingTx?.linked_debt_tx_id
            ? 'This will delete the transaction, revert your liquid account balance, AND automatically roll back the synced Debt Tracker entry.'
            : 'This will delete the transaction and atomically recalculate your account balance.'
        }
        confirmLabel="Delete & Recalculate"
        loading={deleteBusy}
        onConfirm={handleConfirmDeleteTx}
        onCancel={() => setDeletingTx(null)}
      />
    </div>
  );
}
