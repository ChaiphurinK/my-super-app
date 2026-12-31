'use client';

import { useState } from 'react';
import { X } from 'lucide-react';
import {
  CARD_NETWORKS,
  CARD_STYLES,
  DEBT_TYPES,
  formatCurrency,
  formatDebtTypeLabel,
  getSuggestedCategoryForTxType,
  type CardNetwork,
  type CardStyle,
  type DebtRecord,
  type DebtType,
  type MinPaymentType,
  type TransactionType,
} from '@superapp/core';
import type { DebtWithMetrics } from '@superapp/db';
import { CARD_FINISH_PRESETS, DebtCardArtwork } from './debt-card-artwork';
import { CategoryPicker } from './category-picker';
import { ProviderPicker } from './provider-picker';

function ModalFrame({
  title,
  subtitle,
  onClose,
  children,
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="animate-backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]">
      <div className="animate-modal-in w-full max-w-[540px] max-h-[90vh] overflow-y-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-3 mb-5">
          <div>
            <h2 className="font-heading text-lg font-bold text-[var(--text-primary)]">{title}</h2>
            {subtitle && <p className="text-xs text-[var(--text-muted)] mt-0.5">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-surface-subtle)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

const inputCls =
  'w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none';
const labelCls = 'block text-xs font-medium text-[var(--text-secondary)] mb-1';

/* ============================================================================
   1. Create / Edit Debt Account Modal (with live Card Artwork Preview)
   ============================================================================ */
export function DebtAccountModal({
  mode,
  initialDebt,
  parentCards,
  existingSources = [],
  onClose,
  onSaved,
}: {
  mode: 'create' | 'edit';
  initialDebt?: DebtRecord;
  parentCards: DebtRecord[];
  existingSources?: string[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const [name, setName] = useState(initialDebt?.name ?? '');
  const [source, setSource] = useState(initialDebt?.source ?? '');
  const [styleTouched, setStyleTouched] = useState(mode === 'edit');
  const [debtType, setDebtType] = useState<DebtType>(initialDebt?.debt_type ?? 'credit_card');
  const [currency, setCurrency] = useState(initialDebt?.currency ?? 'THB');
  const [parentDebtId, setParentDebtId] = useState<string>(initialDebt?.parent_debt_id ?? '');
  const [currentBalance, setCurrentBalance] = useState(
    String(initialDebt?.current_balance ?? 0),
  );
  const [creditLimit, setCreditLimit] = useState(
    initialDebt?.credit_limit !== null && initialDebt?.credit_limit !== undefined
      ? String(initialDebt.credit_limit)
      : '',
  );
  const [originalAmount, setOriginalAmount] = useState(
    initialDebt?.original_amount !== null && initialDebt?.original_amount !== undefined
      ? String(initialDebt.original_amount)
      : '',
  );
  const [apr, setApr] = useState(String(initialDebt?.apr ?? (debtType === 'cash_card' ? 25 : 16)));
  const [minPaymentType, setMinPaymentType] = useState<MinPaymentType>(
    initialDebt?.min_payment_type ?? 'percent_or_fixed',
  );
  const [minPaymentValue, setMinPaymentValue] = useState(
    String(initialDebt?.min_payment_value ?? 5),
  );
  const [minPaymentFloor, setMinPaymentFloor] = useState(
    String(initialDebt?.min_payment_floor ?? 500),
  );
  const [statementDay, setStatementDay] = useState(
    initialDebt?.statement_day ? String(initialDebt.statement_day) : '',
  );
  const [paymentDueDay, setPaymentDueDay] = useState(
    initialDebt?.payment_due_day ? String(initialDebt.payment_due_day) : '',
  );
  const [nextDueDate, setNextDueDate] = useState(initialDebt?.next_due_date ?? '');
  const [totalInstallments, setTotalInstallments] = useState(
    initialDebt?.total_installments ? String(initialDebt.total_installments) : '',
  );
  const [paidInstallments, setPaidInstallments] = useState(
    initialDebt?.paid_installments !== null && initialDebt?.paid_installments !== undefined
      ? String(initialDebt.paid_installments)
      : '0',
  );
  const [monthlyInstallment, setMonthlyInstallment] = useState(
    initialDebt?.monthly_installment ? String(initialDebt.monthly_installment) : '',
  );
  const [lastFour, setLastFour] = useState(initialDebt?.last_four ?? '');
  const [cardStyle, setCardStyle] = useState<CardStyle>(initialDebt?.card_style ?? 'slate_navy');
  const [cardNetwork, setCardNetwork] = useState<CardNetwork>(
    initialDebt?.card_network ?? 'none',
  );
  const [notes, setNotes] = useState(initialDebt?.notes ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isCard = debtType === 'credit_card' || debtType === 'cash_card';
  const isInstallment = debtType === 'installment';

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!source.trim()) {
      setError(
        isCard
          ? 'Please select a bank or card issuer (or add a custom provider).'
          : 'Please enter a source / issuer.',
      );
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const payload = {
        name: name.trim(),
        source: source.trim(),
        debt_type: debtType,
        currency: currency.trim().toUpperCase() || 'THB',
        parent_debt_id: isInstallment && parentDebtId ? parentDebtId : null,
        current_balance: Number(currentBalance) || 0,
        credit_limit: isCard && creditLimit !== '' ? Number(creditLimit) : null,
        original_amount:
          !isCard && originalAmount !== '' ? Number(originalAmount) : null,
        apr: Number(apr) || 0,
        min_payment_type: isInstallment ? 'fixed' : minPaymentType,
        min_payment_value: isInstallment
          ? Number(monthlyInstallment) || 0
          : Number(minPaymentValue) || 0,
        min_payment_floor: isInstallment ? 0 : Number(minPaymentFloor) || 0,
        statement_day: statementDay ? Number(statementDay) : null,
        payment_due_day: paymentDueDay ? Number(paymentDueDay) : null,
        next_due_date: nextDueDate.trim() ? nextDueDate.trim() : null,
        total_installments:
          isInstallment && totalInstallments ? Number(totalInstallments) : null,
        paid_installments:
          isInstallment && paidInstallments !== '' ? Number(paidInstallments) : null,
        monthly_installment:
          isInstallment && monthlyInstallment ? Number(monthlyInstallment) : null,
        last_four: lastFour.trim() ? lastFour.trim() : null,
        card_style: cardStyle,
        card_network: isCard ? cardNetwork : 'none',
        notes: notes.trim() || null,
      };

      const url = mode === 'edit' && initialDebt ? `/api/debts/${initialDebt.id}` : '/api/debts';
      const method = mode === 'edit' ? 'PATCH' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not save account');
        setSaving(false);
        return;
      }
      onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Network error');
      setSaving(false);
    }
  }

  return (
    <ModalFrame
      title={mode === 'create' ? 'Add Debt Account' : `Edit ${initialDebt?.name}`}
      subtitle="Track credit cards, cash cards, installments, or personal debts like a banking app"
      onClose={onClose}
    >
      {error && (
        <div className="mb-4 rounded-lg bg-[var(--danger-soft)] px-3 py-2 text-xs text-[var(--danger-soft-fg)]">
          {error}
        </div>
      )}

      {/* Live Card Illustration Preview */}
      <div className="mb-5 flex flex-col sm:flex-row items-center gap-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-4">
        <DebtCardArtwork
          name={name || 'KBank Platinum'}
          source={source || 'Kasikornbank'}
          debtType={debtType}
          cardStyle={cardStyle}
          lastFour={lastFour || null}
          cardNetwork={isCard ? cardNetwork : 'none'}
          compact
        />
        <div className="flex-1 w-full space-y-2.5">
          <div>
            <div className="text-[11px] font-medium text-[var(--text-muted)] mb-1.5">
              Card finish ·{' '}
              <span className="text-[var(--text-secondary)]">
                {CARD_FINISH_PRESETS[cardStyle].label}
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              {CARD_STYLES.map((style) => {
                const preset = CARD_FINISH_PRESETS[style];
                return (
                  <button
                    key={style}
                    type="button"
                    title={preset.label}
                    aria-label={preset.label}
                    onClick={() => {
                      setCardStyle(style);
                      setStyleTouched(true);
                    }}
                    style={{ backgroundColor: preset.swatchBg }}
                    className={`h-6 w-6 rounded-full border transition-all cursor-pointer ${
                      cardStyle === style
                        ? 'border-[var(--accent)] scale-110 ring-2 ring-[var(--accent)]/40 ring-offset-2 ring-offset-[var(--bg-surface-subtle)]'
                        : 'border-black/20 dark:border-white/30 hover:scale-105'
                    }`}
                  />
                );
              })}
            </div>
          </div>
          {isCard && (
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] text-[var(--text-muted)] mb-1">
                  Last 4 digits
                </label>
                <input
                  type="text"
                  maxLength={4}
                  value={lastFour}
                  onChange={(e) => setLastFour(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  placeholder="4821"
                  className={`${inputCls} py-1.5 text-xs font-mono-code`}
                />
              </div>
              <div>
                <label className="block text-[11px] text-[var(--text-muted)] mb-1">Network</label>
                <select
                  value={cardNetwork}
                  onChange={(e) => setCardNetwork(e.target.value as CardNetwork)}
                  className={`${inputCls} py-1.5 text-xs`}
                >
                  {CARD_NETWORKS.map((net) => (
                    <option key={net} value={net}>
                      {net === 'none' ? 'None' : net.toUpperCase()}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className={labelCls}>Debt Type</label>
            <select
              value={debtType}
              disabled={mode === 'edit'}
              onChange={(e) => {
                const nextType = e.target.value as DebtType;
                setDebtType(nextType);
                if (mode === 'create') {
                  setApr(nextType === 'cash_card' ? '25' : nextType === 'credit_card' ? '16' : '0');
                }
              }}
              className={inputCls}
            >
              {DEBT_TYPES.map((t) => (
                <option key={t} value={t}>
                  {formatDebtTypeLabel(t)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls}>
              {isCard ? 'Bank / Card Issuer *' : 'Source / Lender / Person *'}
            </label>
            {isCard ? (
              <ProviderPicker
                debtType={debtType}
                value={source}
                customProviders={existingSources}
                onChange={(providerName, suggestedStyle) => {
                  setSource(providerName);
                  if (suggestedStyle && !styleTouched) {
                    setCardStyle(suggestedStyle);
                  }
                }}
              />
            ) : (
              <input
                required
                value={source}
                onChange={(e) => setSource(e.target.value)}
                placeholder={
                  isInstallment ? 'e.g. SPayLater, Apple Store, Bank' : 'e.g. Family, Friend'
                }
                className={inputCls}
              />
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="sm:col-span-1">
            <label className={labelCls}>Account Name *</label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={
                debtType === 'cash_card'
                  ? 'e.g. Umay+ Cash Card'
                  : debtType === 'credit_card'
                    ? 'e.g. KBank Platinum'
                    : 'e.g. MacBook 0% Plan'
              }
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Current Balance</label>
            <input
              type="number"
              step="0.01"
              min="0"
              value={currentBalance}
              onChange={(e) => setCurrentBalance(e.target.value)}
              className={`${inputCls} tabular-nums`}
            />
          </div>
          <div>
            <label className={labelCls}>Currency</label>
            <input
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              placeholder="THB"
              className={`${inputCls} uppercase`}
            />
          </div>
        </div>

        {isCard && (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div>
              <label className={labelCls}>Credit Limit</label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={creditLimit}
                onChange={(e) => setCreditLimit(e.target.value)}
                placeholder="120000"
                className={`${inputCls} tabular-nums`}
              />
            </div>
            <div>
              <label className={labelCls}>APR (% / year)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={apr}
                onChange={(e) => setApr(e.target.value)}
                placeholder="16"
                className={`${inputCls} tabular-nums`}
              />
            </div>
            <div>
              <label className={labelCls}>Min Payment Rule</label>
              <select
                value={minPaymentType}
                onChange={(e) => setMinPaymentType(e.target.value as MinPaymentType)}
                className={inputCls}
              >
                <option value="percent_or_fixed">% + Floor</option>
                <option value="fixed">Fixed Amount</option>
              </select>
            </div>
          </div>
        )}

        {!isInstallment && (
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>
                {minPaymentType === 'fixed' ? 'Fixed Minimum (฿)' : 'Min Payment (%)'}
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={minPaymentValue}
                onChange={(e) => setMinPaymentValue(e.target.value)}
                className={`${inputCls} tabular-nums`}
              />
            </div>
            {minPaymentType === 'percent_or_fixed' && (
              <div>
                <label className={labelCls}>Minimum Floor (฿)</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={minPaymentFloor}
                  onChange={(e) => setMinPaymentFloor(e.target.value)}
                  className={`${inputCls} tabular-nums`}
                />
              </div>
            )}
          </div>
        )}

        {isInstallment && (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div>
                <label className={labelCls}>Original Amount</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={originalAmount}
                  onChange={(e) => setOriginalAmount(e.target.value)}
                  className={`${inputCls} tabular-nums`}
                />
              </div>
              <div>
                <label className={labelCls}>Monthly Installment</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={monthlyInstallment}
                  onChange={(e) => setMonthlyInstallment(e.target.value)}
                  className={`${inputCls} tabular-nums`}
                />
              </div>
              <div>
                <label className={labelCls}>APR (%)</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={apr}
                  onChange={(e) => setApr(e.target.value)}
                  className={`${inputCls} tabular-nums`}
                />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className={labelCls}>Total Months</label>
                <input
                  type="number"
                  min="1"
                  value={totalInstallments}
                  onChange={(e) => setTotalInstallments(e.target.value)}
                  placeholder="10"
                  className={`${inputCls} tabular-nums`}
                />
              </div>
              <div>
                <label className={labelCls}>Paid Months</label>
                <input
                  type="number"
                  min="0"
                  value={paidInstallments}
                  onChange={(e) => setPaidInstallments(e.target.value)}
                  className={`${inputCls} tabular-nums`}
                />
              </div>
              <div>
                <label className={labelCls}>Linked Card</label>
                <select
                  value={parentDebtId}
                  onChange={(e) => setParentDebtId(e.target.value)}
                  className={inputCls}
                >
                  <option value="">Standalone</option>
                  {parentCards.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className={labelCls}>Statement Day (1–31)</label>
            <input
              type="number"
              min="1"
              max="31"
              value={statementDay}
              onChange={(e) => setStatementDay(e.target.value)}
              placeholder="15"
              className={`${inputCls} tabular-nums`}
            />
          </div>
          <div>
            <label className={labelCls}>Payment Due Day (1–31)</label>
            <input
              type="number"
              min="1"
              max="31"
              value={paymentDueDay}
              onChange={(e) => setPaymentDueDay(e.target.value)}
              placeholder="5"
              className={`${inputCls} tabular-nums`}
            />
          </div>
          <div>
            <label className={labelCls}>Next Due Date (Override)</label>
            <input
              type="date"
              value={nextDueDate}
              onChange={(e) => setNextDueDate(e.target.value)}
              className={inputCls}
            />
          </div>
        </div>

        <div>
          <label className={labelCls}>Notes</label>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Optional terms, autopay reminders, or account notes"
            className={inputCls}
          />
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-[var(--border-strong)] px-4 py-2 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-surface-subtle)] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-medium text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] disabled:opacity-50 cursor-pointer"
          >
            {saving ? 'Saving…' : mode === 'create' ? 'Create Account' : 'Save Changes'}
          </button>
        </div>
      </form>
    </ModalFrame>
  );
}

/* ============================================================================
   2. Record Payment Modal
   ============================================================================ */
export function RecordPaymentModal({
  debt,
  onClose,
  onSaved,
}: {
  debt: DebtWithMetrics;
  onClose: () => void;
  onSaved: () => void;
}) {
  const openStatement =
    debt.latestStatement && debt.latestStatement.status !== 'paid' ? debt.latestStatement : null;

  const [amount, setAmount] = useState(
    String(debt.estimatedMinimumPayment || debt.current_balance || ''),
  );
  const [txDate, setTxDate] = useState(new Date().toISOString().slice(0, 10));
  const [note, setNote] = useState('Payment recorded');
  const [applyToStatement, setApplyToStatement] = useState(Boolean(openStatement));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(`/api/debts/${debt.id}/transactions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tx_type: 'payment',
          amount: Number(amount),
          tx_date: txDate,
          statement_id: applyToStatement && openStatement ? openStatement.id : null,
          merchant_or_note: note.trim() || 'Payment recorded',
          category: 'payment',
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Failed to record payment');
        setSaving(false);
        return;
      }
      onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Network error');
      setSaving(false);
    }
  }

  return (
    <ModalFrame
      title={`Record Payment — ${debt.name}`}
      subtitle={`Current balance: ${formatCurrency(debt.current_balance, debt.currency)}`}
      onClose={onClose}
    >
      {error && (
        <div className="mb-4 rounded-lg bg-[var(--danger-soft)] px-3 py-2 text-xs text-[var(--danger-soft-fg)]">
          {error}
        </div>
      )}

      {/* Quick Preset Fill Chips */}
      <div className="flex flex-wrap gap-2 mb-4">
        {debt.estimatedMinimumPayment > 0 && (
          <button
            type="button"
            onClick={() => setAmount(String(debt.estimatedMinimumPayment))}
            className="rounded-full border border-[var(--border-strong)] px-3 py-1 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-surface-subtle)] cursor-pointer tabular-nums"
          >
            Minimum: {formatCurrency(debt.estimatedMinimumPayment, debt.currency)}
          </button>
        )}
        {openStatement && (
          <button
            type="button"
            onClick={() =>
              setAmount(
                String(Math.max(0, openStatement.statement_balance - openStatement.amount_paid)),
              )
            }
            className="rounded-full border border-[var(--border-strong)] px-3 py-1 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-surface-subtle)] cursor-pointer tabular-nums"
          >
            Statement Remaining:{' '}
            {formatCurrency(
              Math.max(0, openStatement.statement_balance - openStatement.amount_paid),
              debt.currency,
            )}
          </button>
        )}
        {debt.current_balance > 0 && (
          <button
            type="button"
            onClick={() => setAmount(String(debt.current_balance))}
            className="rounded-full border border-[var(--border-strong)] px-3 py-1 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-surface-subtle)] cursor-pointer tabular-nums"
          >
            Full Balance: {formatCurrency(debt.current_balance, debt.currency)}
          </button>
        )}
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelCls}>Amount ({debt.currency}) *</label>
            <input
              type="number"
              required
              step="0.01"
              min="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className={`${inputCls} tabular-nums`}
            />
          </div>
          <div>
            <label className={labelCls}>Payment Date *</label>
            <input
              type="date"
              required
              value={txDate}
              onChange={(e) => setTxDate(e.target.value)}
              className={inputCls}
            />
          </div>
        </div>

        <div>
          <label className={labelCls}>Note / Channel</label>
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="e.g. Payment via K PLUS"
            className={inputCls}
          />
        </div>

        {openStatement && (
          <label className="flex items-center gap-2 text-xs text-[var(--text-secondary)] cursor-pointer">
            <input
              type="checkbox"
              checked={applyToStatement}
              onChange={(e) => setApplyToStatement(e.target.checked)}
              className="rounded"
            />
            Apply payment to open statement (due {openStatement.due_date})
          </label>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-[var(--border-strong)] px-4 py-2 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-surface-subtle)] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-medium text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] disabled:opacity-50 cursor-pointer"
          >
            {saving ? 'Recording…' : 'Record Payment'}
          </button>
        </div>
      </form>
    </ModalFrame>
  );
}

/* ============================================================================
   3. Log Activity / Charge Modal
   ============================================================================ */
export function LogActivityModal({
  debt,
  existingCategories = [],
  onClose,
  onSaved,
}: {
  debt: DebtWithMetrics;
  existingCategories?: string[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const [txType, setTxType] = useState<TransactionType>('charge');
  const [adjustmentDirection, setAdjustmentDirection] = useState<'increase' | 'decrease'>(
    'increase',
  );
  const [amount, setAmount] = useState('');
  const [txDate, setTxDate] = useState(new Date().toISOString().slice(0, 10));
  const [note, setNote] = useState('');
  const [category, setCategory] = useState('');
  const [categoryTouched, setCategoryTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(`/api/debts/${debt.id}/transactions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tx_type: txType,
          amount: Number(amount),
          adjustment_direction: txType === 'adjustment' ? adjustmentDirection : undefined,
          tx_date: txDate,
          merchant_or_note: note.trim() || null,
          category: category.trim() || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Failed to log activity');
        setSaving(false);
        return;
      }
      onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Network error');
      setSaving(false);
    }
  }

  return (
    <ModalFrame
      title={`Log Activity — ${debt.name}`}
      subtitle="Record charges, cash advances, interest, fees, refunds, or balance adjustments"
      onClose={onClose}
    >
      {error && (
        <div className="mb-4 rounded-lg bg-[var(--danger-soft)] px-3 py-2 text-xs text-[var(--danger-soft-fg)]">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelCls}>Activity Type</label>
            <select
              value={txType}
              onChange={(e) => {
                const next = e.target.value as TransactionType;
                setTxType(next);
                if (!categoryTouched) {
                  const suggested = getSuggestedCategoryForTxType(next);
                  setCategory(suggested ?? '');
                }
              }}
              className={inputCls}
            >
              <option value="charge">Charge / Spending (+)</option>
              <option value="cash_advance">Cash Advance (+)</option>
              <option value="interest">Interest Posted (+)</option>
              <option value="fee">Fee / Annual Fee (+)</option>
              <option value="refund">Refund / Credit (-)</option>
              <option value="adjustment">Balance Adjustment (±)</option>
            </select>
          </div>
          <div>
            <label className={labelCls}>Amount ({debt.currency}) *</label>
            <input
              type="number"
              required
              step="0.01"
              min="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="1500.00"
              className={`${inputCls} tabular-nums`}
            />
          </div>
        </div>

        {txType === 'adjustment' && (
          <div>
            <label className={labelCls}>Adjustment Direction</label>
            <select
              value={adjustmentDirection}
              onChange={(e) =>
                setAdjustmentDirection(e.target.value as 'increase' | 'decrease')
              }
              className={inputCls}
            >
              <option value="increase">Increase balance (+)</option>
              <option value="decrease">Decrease balance (-)</option>
            </select>
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelCls}>Date *</label>
            <input
              type="date"
              required
              value={txDate}
              onChange={(e) => setTxDate(e.target.value)}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Category</label>
            <CategoryPicker
              value={category}
              customCategories={existingCategories}
              onChange={(val) => {
                setCategory(val);
                setCategoryTouched(true);
              }}
            />
          </div>
        </div>

        <div>
          <label className={labelCls}>Merchant / Description</label>
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="e.g. Gourmet Market Siam Paragon"
            className={inputCls}
          />
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-[var(--border-strong)] px-4 py-2 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-surface-subtle)] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-medium text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] disabled:opacity-50 cursor-pointer"
          >
            {saving ? 'Saving…' : 'Log Activity'}
          </button>
        </div>
      </form>
    </ModalFrame>
  );
}

/* ============================================================================
   4. Close Monthly Statement Modal
   ============================================================================ */
export function CloseStatementModal({
  debt,
  onClose,
  onSaved,
}: {
  debt: DebtWithMetrics;
  onClose: () => void;
  onSaved: () => void;
}) {
  const todayIso = new Date().toISOString().slice(0, 10);
  const [statementDate, setStatementDate] = useState(
    debt.cycleDates.nextStatementDate ?? todayIso,
  );
  const [dueDate, setDueDate] = useState(debt.cycleDates.nextDueDate ?? todayIso);
  const [statementBalance, setStatementBalance] = useState(String(debt.current_balance));
  const [minimumDue, setMinimumDue] = useState(String(debt.estimatedMinimumPayment));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(`/api/debts/${debt.id}/statements`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          statement_date: statementDate,
          due_date: dueDate,
          statement_balance: Number(statementBalance),
          minimum_due: minimumDue !== '' ? Number(minimumDue) : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Failed to close statement');
        setSaving(false);
        return;
      }
      onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Network error');
      setSaving(false);
    }
  }

  return (
    <ModalFrame
      title={`Close Statement — ${debt.name}`}
      subtitle="Snapshot this billing cycle's statement balance and payment due date"
      onClose={onClose}
    >
      {error && (
        <div className="mb-4 rounded-lg bg-[var(--danger-soft)] px-3 py-2 text-xs text-[var(--danger-soft-fg)]">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelCls}>Statement Date *</label>
            <input
              type="date"
              required
              value={statementDate}
              onChange={(e) => setStatementDate(e.target.value)}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Payment Due Date *</label>
            <input
              type="date"
              required
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className={inputCls}
            />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelCls}>Statement Balance ({debt.currency}) *</label>
            <input
              type="number"
              required
              step="0.01"
              min="0"
              value={statementBalance}
              onChange={(e) => setStatementBalance(e.target.value)}
              className={`${inputCls} tabular-nums`}
            />
          </div>
          <div>
            <label className={labelCls}>Minimum Due ({debt.currency})</label>
            <input
              type="number"
              step="0.01"
              min="0"
              value={minimumDue}
              onChange={(e) => setMinimumDue(e.target.value)}
              className={`${inputCls} tabular-nums`}
            />
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-[var(--border-strong)] px-4 py-2 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-surface-subtle)] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-medium text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] disabled:opacity-50 cursor-pointer"
          >
            {saving ? 'Saving…' : 'Close Statement'}
          </button>
        </div>
      </form>
    </ModalFrame>
  );
}

/* ============================================================================
   5. Convert Balance to Installment Plan Modal
   ============================================================================ */
export function ConvertToInstallmentModal({
  debt,
  onClose,
  onSaved,
}: {
  debt: DebtWithMetrics;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [planName, setPlanName] = useState('');
  const [amount, setAmount] = useState(String(debt.current_balance || ''));
  const [totalInstallments, setTotalInstallments] = useState('10');
  const [apr, setApr] = useState('0');
  const [linkToParent, setLinkToParent] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const numAmt = Number(amount) || 0;
  const numMonths = Math.max(1, Number(totalInstallments) || 1);
  const numApr = Number(apr) || 0;
  const estMonthly =
    numAmt > 0
      ? numApr > 0
        ? (numAmt * (1 + (numApr / 100) * (numMonths / 12))) / numMonths
        : numAmt / numMonths
      : 0;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(`/api/debts/${debt.id}/convert-installment`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          plan_name: planName.trim(),
          amount: Number(amount),
          total_installments: Number(totalInstallments),
          apr: Number(apr) || 0,
          link_to_parent_card: linkToParent,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Failed to convert to installment');
        setSaving(false);
        return;
      }
      onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Network error');
      setSaving(false);
    }
  }

  return (
    <ModalFrame
      title={`Convert to Installment — ${debt.name}`}
      subtitle="Move part of your card balance into a fixed monthly installment plan"
      onClose={onClose}
    >
      {error && (
        <div className="mb-4 rounded-lg bg-[var(--danger-soft)] px-3 py-2 text-xs text-[var(--danger-soft-fg)]">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className={labelCls}>Installment Plan Name *</label>
          <input
            required
            value={planName}
            onChange={(e) => setPlanName(e.target.value)}
            placeholder="e.g. MacBook Pro 0% Plan"
            className={inputCls}
          />
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className={labelCls}>Principal ({debt.currency}) *</label>
            <input
              type="number"
              required
              step="0.01"
              min="1"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className={`${inputCls} tabular-nums`}
            />
          </div>
          <div>
            <label className={labelCls}>Months *</label>
            <input
              type="number"
              required
              min="2"
              max="120"
              value={totalInstallments}
              onChange={(e) => setTotalInstallments(e.target.value)}
              className={`${inputCls} tabular-nums`}
            />
          </div>
          <div>
            <label className={labelCls}>APR (%)</label>
            <input
              type="number"
              step="0.01"
              min="0"
              value={apr}
              onChange={(e) => setApr(e.target.value)}
              className={`${inputCls} tabular-nums`}
            />
          </div>
        </div>

        <div className="rounded-lg bg-[var(--bg-surface-subtle)] px-3.5 py-2.5 flex items-center justify-between text-xs">
          <span className="text-[var(--text-muted)]">Estimated monthly installment</span>
          <span className="font-heading font-bold text-sm tabular-nums text-[var(--text-primary)]">
            {formatCurrency(estMonthly, debt.currency)} / mo
          </span>
        </div>

        <label className="flex items-start gap-2 text-xs text-[var(--text-secondary)] cursor-pointer">
          <input
            type="checkbox"
            checked={linkToParent}
            onChange={(e) => setLinkToParent(e.target.checked)}
            className="mt-0.5 rounded"
          />
          <span>
            Link to <strong>{debt.name}</strong> credit limit (reserves available credit until paid
            off, matching your bank)
          </span>
        </label>

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-[var(--border-strong)] px-4 py-2 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-surface-subtle)] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-medium text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] disabled:opacity-50 cursor-pointer"
          >
            {saving ? 'Converting…' : 'Create Installment Plan'}
          </button>
        </div>
      </form>
    </ModalFrame>
  );
}
