'use client';

import { useState } from 'react';
import { X } from 'lucide-react';
import {
  ACCOUNT_COLOR_TOKENS,
  CASHFLOW_ACCOUNT_TYPES,
  formatCashflowAccountTypeLabel,
  THAI_CASHFLOW_PROVIDERS,
  type AccountColorToken,
  type CashflowAccountRecord,
  type CashflowAccountType,
  type CashflowCategoryRecord,
  type CashflowTxType,
  type DebtRecord,
} from '@superapp/core';
import { ACCOUNT_COLOR_STYLES } from './account-card-styles';

interface AccountModalProps {
  open: boolean;
  editing: CashflowAccountRecord | null;
  onClose: () => void;
  onSaved: () => void;
}

export function CashflowAccountModal({ open, editing, onClose, onSaved }: AccountModalProps) {
  const [name, setName] = useState(editing?.name ?? '');
  const [provider, setProvider] = useState(editing?.provider ?? 'Kasikornbank (K PLUS)');
  const [accountType, setAccountType] = useState<CashflowAccountType>(
    editing?.account_type ?? 'bank',
  );
  const [balance, setBalance] = useState(editing ? String(editing.current_balance) : '0');
  const [lastFour, setLastFour] = useState(editing?.last_four ?? '');
  const [colorToken, setColorToken] = useState<AccountColorToken>(
    editing?.color_token ?? 'emerald',
  );
  const [isDefault, setIsDefault] = useState(editing?.is_default ?? false);
  const [notes, setNotes] = useState(editing?.notes ?? '');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const payload = {
        name: name.trim(),
        provider: provider.trim(),
        account_type: accountType,
        current_balance: Number(balance) || 0,
        last_four: lastFour.trim() ? lastFour.trim() : null,
        color_token: colorToken,
        is_default: isDefault,
        notes: notes.trim() ? notes.trim() : null,
      };
      const url = editing ? `/api/cashflow/accounts/${editing.id}` : '/api/cashflow/accounts';
      const method = editing ? 'PATCH' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error || 'Failed to save account');
      onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save account');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 animate-backdrop-in">
      <div className="w-full max-w-lg rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-xl animate-modal-in max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-heading text-lg font-bold text-[var(--text-primary)]">
            {editing ? 'Edit Account / Wallet' : 'Add Bank Account or Wallet'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-surface-subtle)] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {error && (
          <div className="mb-4 rounded-lg bg-[var(--danger-soft)] px-3 py-2 text-xs text-[var(--danger-soft-fg)]">
            {error}
          </div>
        )}

        {/* Quick Thai Bank & Wallet Presets */}
        {!editing && (
          <div className="mb-4">
            <div className="text-[11px] font-medium text-[var(--text-muted)] mb-1.5">
              Quick Thai Bank &amp; Wallet Presets
            </div>
            <div className="flex flex-wrap gap-1.5">
              {THAI_CASHFLOW_PROVIDERS.slice(0, 10).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setProvider(p.name);
                    if (!name) setName(p.name);
                    setAccountType(p.accountType);
                    setColorToken(p.suggestedColorToken);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-primary)] hover:border-[var(--accent)] transition-colors cursor-pointer"
                >
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: p.accentColor }}
                  />
                  {p.shortLabel}
                </button>
              ))}
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                Account Name
              </label>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. KBank Main Payroll"
                className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                Bank / Provider
              </label>
              <input
                required
                value={provider}
                onChange={(e) => setProvider(e.target.value)}
                placeholder="e.g. Kasikornbank (K PLUS)"
                className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                Type
              </label>
              <select
                value={accountType}
                onChange={(e) => setAccountType(e.target.value as CashflowAccountType)}
                className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]"
              >
                {CASHFLOW_ACCOUNT_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {formatCashflowAccountTypeLabel(t)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                Current Balance (THB)
              </label>
              <input
                type="number"
                step="0.01"
                value={balance}
                onChange={(e) => setBalance(e.target.value)}
                className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-sm tabular-nums text-[var(--text-primary)]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                Last 4 Digits
              </label>
              <input
                maxLength={4}
                value={lastFour}
                onChange={(e) => setLastFour(e.target.value.replace(/[^0-9]/g, '').slice(0, 4))}
                placeholder="1234"
                className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-sm font-mono-code text-[var(--text-primary)]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
              Card Theme
            </label>
            <div className="flex flex-wrap gap-2">
              {ACCOUNT_COLOR_TOKENS.map((token) => (
                <button
                  key={token}
                  type="button"
                  title={ACCOUNT_COLOR_STYLES[token].label}
                  onClick={() => setColorToken(token)}
                  className={`h-7 w-7 rounded-full border-2 transition-transform cursor-pointer ${
                    colorToken === token
                      ? 'border-[var(--text-primary)] scale-110'
                      : 'border-transparent'
                  }`}
                  style={{ backgroundColor: ACCOUNT_COLOR_STYLES[token].swatch }}
                />
              ))}
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs text-[var(--text-secondary)] cursor-pointer">
            <input
              type="checkbox"
              checked={isDefault}
              onChange={(e) => setIsDefault(e.target.checked)}
              className="rounded border-[var(--border-strong)]"
            />
            Set as default primary spending account
          </label>

          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
              Notes (optional)
            </label>
            <input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Salary & daily PromptPay"
              className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-[var(--border-strong)] px-4 py-2 text-xs font-medium text-[var(--text-primary)] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] disabled:opacity-50 cursor-pointer"
            >
              {submitting ? 'Saving...' : editing ? 'Save Changes' : 'Create Account'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface RecordTransactionModalProps {
  open: boolean;
  initialType?: CashflowTxType;
  accounts: CashflowAccountRecord[];
  categories: CashflowCategoryRecord[];
  debts: DebtRecord[];
  onClose: () => void;
  onSaved: () => void;
}

export function RecordCashflowTransactionModal({
  open,
  initialType = 'expense',
  accounts,
  categories,
  debts,
  onClose,
  onSaved,
}: RecordTransactionModalProps) {
  const defaultAccountId = accounts.find((a) => a.is_default)?.id ?? accounts[0]?.id ?? '';
  const [txType, setTxType] = useState<CashflowTxType>(initialType);
  const [fundingSource, setFundingSource] = useState<'account' | 'card'>('account');
  const [accountId, setAccountId] = useState(defaultAccountId);
  const [toAccountId, setToAccountId] = useState(
    accounts.find((a) => a.id !== defaultAccountId)?.id ?? '',
  );
  const [linkedDebtId, setLinkedDebtId] = useState(debts[0]?.id ?? '');
  const [amount, setAmount] = useState('');
  const [txDate, setTxDate] = useState(new Date().toISOString().slice(0, 10));
  const [categoryId, setCategoryId] = useState('');
  const [merchantOrNote, setMerchantOrNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const creditCards = debts.filter(
    (d) => d.status === 'active' && (d.debt_type === 'credit_card' || d.debt_type === 'cash_card'),
  );
  const activeDebts = debts.filter((d) => d.status === 'active');
  const filteredCategories = categories.filter((c) =>
    txType === 'income' ? c.kind === 'income' : c.kind === 'expense',
  );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const numAmount = Number(amount);
    if (!Number.isFinite(numAmount) || numAmount <= 0) {
      setError('Enter an amount greater than 0');
      return;
    }

    setSubmitting(true);
    try {
      const selectedCat = categories.find((c) => c.id === categoryId);
      const body: Record<string, unknown> = {
        tx_type: txType,
        amount: numAmount,
        tx_date: txDate,
        merchant_or_note: merchantOrNote.trim() || null,
      };

      if (txType === 'expense') {
        if (fundingSource === 'card') {
          body.account_id = null;
          body.linked_debt_id = linkedDebtId || null;
        } else {
          body.account_id = accountId || null;
          body.linked_debt_id = null;
        }
        body.category_id = selectedCat?.id ?? null;
        body.category_name = selectedCat?.name ?? null;
      } else if (txType === 'income') {
        body.account_id = accountId || null;
        body.category_id = selectedCat?.id ?? null;
        body.category_name = selectedCat?.name ?? null;
      } else if (txType === 'transfer') {
        body.account_id = accountId || null;
        body.to_account_id = toAccountId || null;
      } else if (txType === 'debt_payment') {
        body.account_id = accountId || null;
        body.linked_debt_id = linkedDebtId || null;
        body.category_name = 'Debt Payment';
      }

      const res = await fetch('/api/cashflow/transactions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error || 'Failed to record transaction');

      onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to record transaction');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 animate-backdrop-in">
      <div className="w-full max-w-lg rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-xl animate-modal-in max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-heading text-lg font-bold text-[var(--text-primary)]">
            Record Cashflow Activity
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-surface-subtle)] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Transaction Type Tabs */}
        <div className="grid grid-cols-4 gap-1 rounded-xl bg-[var(--bg-surface-subtle)] p-1 mb-4">
          {(['expense', 'income', 'transfer', 'debt_payment'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTxType(t)}
              className={`rounded-lg py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                txType === t
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              {t === 'debt_payment' ? 'Pay Debt' : t.charAt(0).toUpperCase() + t.slice(1)}
            </button>
          ))}
        </div>

        {error && (
          <div className="mb-4 rounded-lg bg-[var(--danger-soft)] px-3 py-2 text-xs text-[var(--danger-soft-fg)]">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                Amount (THB)
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-base font-bold tabular-nums text-[var(--text-primary)]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                Date
              </label>
              <input
                type="date"
                required
                value={txDate}
                onChange={(e) => setTxDate(e.target.value)}
                className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]"
              />
            </div>
          </div>

          {txType === 'expense' && creditCards.length > 0 && (
            <div className="flex items-center gap-2 text-xs">
              <span className="text-[var(--text-muted)]">Paid via:</span>
              <button
                type="button"
                onClick={() => setFundingSource('account')}
                className={`rounded-full px-3 py-1 font-medium cursor-pointer ${
                  fundingSource === 'account'
                    ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                    : 'bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)]'
                }`}
              >
                Bank / Wallet / Cash
              </button>
              <button
                type="button"
                onClick={() => {
                  setFundingSource('card');
                  if (!linkedDebtId && creditCards[0]) setLinkedDebtId(creditCards[0].id);
                }}
                className={`rounded-full px-3 py-1 font-medium cursor-pointer ${
                  fundingSource === 'card'
                    ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                    : 'bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)]'
                }`}
              >
                Credit / Cash Card (Sync Debt)
              </button>
            </div>
          )}

          {(txType !== 'expense' || fundingSource === 'account') && (
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                {txType === 'income'
                  ? 'Deposit To Account'
                  : txType === 'transfer'
                    ? 'From Account'
                    : 'From Bank / Wallet'}
              </label>
              <select
                required
                value={accountId}
                onChange={(e) => setAccountId(e.target.value)}
                className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]"
              >
                <option value="">Select account...</option>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} ({a.provider})
                  </option>
                ))}
              </select>
            </div>
          )}

          {txType === 'transfer' && (
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                To Account
              </label>
              <select
                required
                value={toAccountId}
                onChange={(e) => setToAccountId(e.target.value)}
                className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]"
              >
                <option value="">Select destination account...</option>
                {accounts
                  .filter((a) => a.id !== accountId)
                  .map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} ({a.provider})
                    </option>
                  ))}
              </select>
            </div>
          )}

          {txType === 'expense' && fundingSource === 'card' && (
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                Credit / Cash Card (atomically posts charge to Debt Tracker)
              </label>
              <select
                required
                value={linkedDebtId}
                onChange={(e) => setLinkedDebtId(e.target.value)}
                className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]"
              >
                <option value="">Select card...</option>
                {creditCards.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} ({d.source})
                  </option>
                ))}
              </select>
            </div>
          )}

          {txType === 'debt_payment' && (
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                Target Debt Account (optional — auto-records payment in Debt Tracker)
              </label>
              <select
                value={linkedDebtId}
                onChange={(e) => setLinkedDebtId(e.target.value)}
                className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]"
              >
                <option value="">Unlinked debt payment</option>
                {activeDebts.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} ({d.source})
                  </option>
                ))}
              </select>
            </div>
          )}

          {(txType === 'expense' || txType === 'income') && (
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                Category
              </label>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]"
              >
                <option value="">Uncategorized</option>
                {filteredCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
              Merchant / Note
            </label>
            <input
              value={merchantOrNote}
              onChange={(e) => setMerchantOrNote(e.target.value)}
              placeholder="e.g. Cafe Amazon, GrabFood, Monthly Salary"
              className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-[var(--border-strong)] px-4 py-2 text-xs font-medium text-[var(--text-primary)] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] disabled:opacity-50 cursor-pointer"
            >
              {submitting ? 'Recording...' : 'Record Transaction'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
