'use client';

import { useState } from 'react';
import {
  ArrowRightLeft,
  CheckCircle2,
  FileText,
  Pencil,
  PlusCircle,
  Trash2,
  Wallet,
} from 'lucide-react';
import {
  estimateDailyInterest,
  formatCurrency,
  formatDayOrdinal,
  formatDebtTypeLabel,
  type DebtStatementRecord,
  type DebtTransactionRecord,
} from '@superapp/core';
import type { DebtWithMetrics } from '@superapp/db';
import { CycleBadge } from './cycle-badge';
import { DebtCardArtwork } from './debt-card-artwork';

interface AccountDetailPanelProps {
  debt: DebtWithMetrics;
  transactions: DebtTransactionRecord[];
  statements: DebtStatementRecord[];
  loadingDetail: boolean;
  onRecordPayment: () => void;
  onLogActivity: () => void;
  onCloseStatement: () => void;
  onConvertInstallment: () => void;
  onMarkCyclePaid: () => void;
  markingCyclePaid?: boolean;
  onEdit: () => void;
  onDeleteDebt: () => void;
  onDeleteTransaction: (txId: string) => void;
  onSelectLinkedDebt?: (debtId: string) => void;
}

const TX_TYPE_LABELS: Record<string, string> = {
  charge: 'Charge',
  cash_advance: 'Cash Advance',
  interest: 'Interest',
  fee: 'Fee',
  payment: 'Payment',
  refund: 'Refund',
  adjustment: 'Adjustment',
  installment_conversion: 'Installment Split',
};

export function AccountDetailPanel({
  debt,
  transactions,
  statements,
  loadingDetail,
  onRecordPayment,
  onLogActivity,
  onCloseStatement,
  onConvertInstallment,
  onMarkCyclePaid,
  markingCyclePaid = false,
  onEdit,
  onDeleteDebt,
  onDeleteTransaction,
  onSelectLinkedDebt,
}: AccountDetailPanelProps) {
  const [activeTab, setActiveTab] = useState<'ledger' | 'statements' | 'installments'>('ledger');
  const isCard = debt.debt_type === 'credit_card' || debt.debt_type === 'cash_card';
  const avail = debt.creditAvailability;

  const limit = avail.creditLimit ?? 0;
  const revolvingPct = limit > 0 ? Math.min(100, (avail.revolvingBalance / limit) * 100) : 0;
  const holdPct =
    limit > 0 ? Math.min(100 - revolvingPct, (avail.linkedInstallmentHold / limit) * 100) : 0;

  const monthlyInterestEst =
    debt.apr > 0 ? estimateDailyInterest(debt.current_balance, debt.apr, 30) : 0;

  return (
    <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-6">
      {/* Header: Card Illustration + Identity + Statement Balance */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-5 pb-5 border-b border-[var(--border-subtle)]">
        <div className="flex flex-col sm:flex-row sm:items-center gap-4 min-w-0">
          <DebtCardArtwork
            name={debt.name}
            source={debt.source}
            debtType={debt.debt_type}
            cardStyle={debt.card_style}
            lastFour={debt.last_four}
            cardNetwork={debt.card_network}
          />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-heading text-xl font-bold text-[var(--text-primary)] truncate">
                {debt.name}
              </h2>
              {debt.current_balance > 0 && (
                <CycleBadge status={debt.cycleStatus} daysUntilDue={debt.cycleDates.daysUntilDue} />
              )}
            </div>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              {formatDebtTypeLabel(debt.debt_type)}
              {debt.statement_day ? ` · Statement day ${formatDayOrdinal(debt.statement_day)}` : ''}
              {debt.payment_due_day ? ` · Due day ${formatDayOrdinal(debt.payment_due_day)}` : ''}
              {debt.last_four ? ` · Ending ${debt.last_four}` : ''}
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-[var(--text-secondary)] tabular-nums">
              <span>APR {debt.apr}%</span>
              {debt.estimatedMinimumPayment > 0 && (
                <span>
                  Est. Min {formatCurrency(debt.estimatedMinimumPayment, debt.currency)}
                </span>
              )}
              {monthlyInterestEst > 0 && (
                <span className="text-[var(--text-muted)]">
                  ~{formatCurrency(monthlyInterestEst, debt.currency)} / 30d interest
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex sm:flex-row xl:flex-col items-baseline xl:items-end justify-between gap-1 shrink-0">
          <div className="text-xs text-[var(--text-muted)]">
            {isCard ? 'Current Balance' : 'Remaining Balance'}
          </div>
          <div className="font-heading text-2xl font-bold tabular-nums text-[var(--text-primary)]">
            {formatCurrency(debt.current_balance, debt.currency)}
          </div>
          <div className="flex items-center gap-1.5 mt-1">
            <button
              type="button"
              onClick={onEdit}
              title="Edit account"
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs text-[var(--text-muted)] hover:bg-[var(--bg-surface-subtle)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <Pencil className="h-3.5 w-3.5" />
              Edit
            </button>
            <button
              type="button"
              onClick={onDeleteDebt}
              title="Delete account"
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs text-[var(--text-muted)] hover:bg-[var(--danger-soft)] hover:text-[var(--danger-soft-fg)] cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Credit Limit vs Available Credit (with Linked Installment Hold) */}
      {isCard && avail.creditLimit !== null && (
        <div className="mt-5 rounded-xl bg-[var(--bg-surface-subtle)] p-4">
          <div className="flex items-center justify-between text-xs mb-2.5">
            <span className="font-medium text-[var(--text-primary)]">
              Credit Limit vs Available Credit
            </span>
            <span className="font-mono-code text-[var(--text-muted)] tabular-nums">
              Total Limit {formatCurrency(avail.creditLimit, debt.currency)}
            </span>
          </div>

          {/* Segmented Bar: Revolving + Linked Hold + Available */}
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--border-subtle)] flex">
            <div
              style={{ width: `${revolvingPct}%` }}
              className="h-full bg-[var(--accent)] transition-all duration-500 ease-out"
              title={`Revolving Balance: ${formatCurrency(avail.revolvingBalance, debt.currency)}`}
            />
            {avail.linkedInstallmentHold > 0 && (
              <div
                style={{ width: `${holdPct}%` }}
                className="h-full bg-[var(--hold)] transition-all duration-500 ease-out"
                title={`Linked Installment Hold: ${formatCurrency(avail.linkedInstallmentHold, debt.currency)}`}
              />
            )}
          </div>

          <div className="mt-3 grid grid-cols-3 gap-3 text-xs tabular-nums">
            <div>
              <div className="text-[var(--text-muted)]">Revolving Balance</div>
              <div className="mt-0.5 font-semibold text-sm text-[var(--text-primary)]">
                {formatCurrency(avail.revolvingBalance, debt.currency)}
              </div>
            </div>
            <div>
              <div className="text-[var(--text-muted)]">Linked Installment Hold</div>
              <div className="mt-0.5 font-semibold text-sm text-[var(--hold)]">
                {formatCurrency(avail.linkedInstallmentHold, debt.currency)}
              </div>
            </div>
            <div>
              <div className="text-[var(--text-muted)]">Available Credit</div>
              <div className="mt-0.5 font-semibold text-sm text-[var(--success)]">
                {formatCurrency(avail.availableCredit ?? 0, debt.currency)}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Installment Progress Banner */}
      {debt.debt_type === 'installment' && debt.total_installments && (
        <div className="mt-5 rounded-xl bg-[var(--bg-surface-subtle)] p-4">
          <div className="flex items-center justify-between text-xs mb-2">
            <span className="font-medium text-[var(--text-primary)]">Installment Progress</span>
            <span className="font-mono-code text-[var(--text-muted)] tabular-nums">
              {debt.paid_installments ?? 0} / {debt.total_installments} paid
            </span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--border-subtle)]">
            <div
              style={{
                width: `${Math.min(
                  100,
                  ((debt.paid_installments ?? 0) / debt.total_installments) * 100,
                )}%`,
              }}
              className="h-full bg-[var(--success)] transition-all duration-500 ease-out"
            />
          </div>
          <div className="mt-2.5 flex justify-between text-xs text-[var(--text-secondary)] tabular-nums">
            <span>
              Monthly: {formatCurrency(debt.monthly_installment ?? 0, debt.currency)}
            </span>
            {debt.original_amount && (
              <span>Original: {formatCurrency(debt.original_amount, debt.currency)}</span>
            )}
          </div>
        </div>
      )}

      {/* Banking Action Bar */}
      <div className="mt-5 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={onRecordPayment}
          className="pressable inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3.5 py-2 text-xs sm:text-sm font-medium text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] hover:shadow-xs cursor-pointer"
        >
          <Wallet className="h-3.5 w-3.5" />
          Record Payment
        </button>
        {debt.status === 'active' && debt.current_balance > 0 && debt.cycleStatus !== 'paid' && (
          <button
            type="button"
            disabled={markingCyclePaid}
            onClick={onMarkCyclePaid}
            title="Mark this billing cycle paid without changing your current balance (advances next due date to next month)"
            className="pressable inline-flex items-center gap-1.5 rounded-lg border border-[var(--success)]/40 bg-[var(--success-soft)] px-3.5 py-2 text-xs sm:text-sm font-medium text-[var(--success-soft-fg)] hover:opacity-90 disabled:opacity-50 cursor-pointer"
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            {markingCyclePaid ? 'Marking Paid…' : 'Mark Cycle Paid'}
          </button>
        )}
        <button
          type="button"
          onClick={onLogActivity}
          className="pressable inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs sm:text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-surface-subtle)] cursor-pointer"
        >
          <PlusCircle className="h-3.5 w-3.5" />
          Log Charge
        </button>
        {isCard && (
          <>
            <button
              type="button"
              onClick={onCloseStatement}
              className="pressable inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs sm:text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-surface-subtle)] cursor-pointer"
            >
              <FileText className="h-3.5 w-3.5" />
              Close Statement
            </button>
            <button
              type="button"
              onClick={onConvertInstallment}
              className="pressable inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs sm:text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-surface-subtle)] cursor-pointer"
            >
              <ArrowRightLeft className="h-3.5 w-3.5" />
              Convert to Installment
            </button>
          </>
        )}
      </div>

      {/* Sub-Tabs: Transactions Ledger | Statements | Linked Installments */}
      <div className="mt-6">
        <div className="flex items-center gap-5 border-b border-[var(--border-subtle)] text-xs sm:text-sm">
          <button
            type="button"
            onClick={() => setActiveTab('ledger')}
            className={`pb-2.5 font-medium transition-colors border-b-2 -mb-px cursor-pointer ${
              activeTab === 'ledger'
                ? 'border-[var(--accent)] text-[var(--text-primary)]'
                : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            Transactions Ledger ({transactions.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('statements')}
            className={`pb-2.5 font-medium transition-colors border-b-2 -mb-px cursor-pointer ${
              activeTab === 'statements'
                ? 'border-[var(--accent)] text-[var(--text-primary)]'
                : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            Monthly Statements ({statements.length})
          </button>
          {isCard && (
            <button
              type="button"
              onClick={() => setActiveTab('installments')}
              className={`pb-2.5 font-medium transition-colors border-b-2 -mb-px cursor-pointer ${
                activeTab === 'installments'
                  ? 'border-[var(--accent)] text-[var(--text-primary)]'
                  : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              Linked Installments ({debt.linkedInstallments.length})
            </button>
          )}
        </div>

        {/* Ledger Tab */}
        {activeTab === 'ledger' && (
          <div className="animate-panel-in mt-4 overflow-x-auto rounded-lg border border-[var(--border-subtle)]">
            {loadingDetail ? (
              <div className="py-10 text-center text-xs text-[var(--text-muted)]">
                Loading ledger…
              </div>
            ) : transactions.length === 0 ? (
              <div className="py-10 text-center text-xs text-[var(--text-muted)]">
                No ledger activity yet. Record a payment or log a charge to start tracking.
              </div>
            ) : (
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="bg-[var(--bg-surface-subtle)] text-[11px] font-medium text-[var(--text-muted)]">
                  <tr>
                    <th className="px-4 py-2.5">Date</th>
                    <th className="px-4 py-2.5">Activity</th>
                    <th className="px-4 py-2.5">Type</th>
                    <th className="px-4 py-2.5 text-right">Amount</th>
                    <th className="px-3 py-2.5 w-8" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {transactions.map((tx) => {
                    const isReduction = tx.balance_delta < 0;
                    return (
                      <tr
                        key={tx.id}
                        className="hover:bg-[var(--bg-surface-subtle)]/50 transition-colors"
                      >
                        <td className="px-4 py-3 font-mono-code text-xs text-[var(--text-muted)] whitespace-nowrap">
                          {tx.tx_date}
                        </td>
                        <td className="px-4 py-3 text-[var(--text-primary)]">
                          <div className="font-medium">
                            {tx.merchant_or_note || TX_TYPE_LABELS[tx.tx_type] || tx.tx_type}
                          </div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                            {tx.category && (
                              <span className="inline-block rounded-full bg-[var(--bg-surface-subtle)] px-2 py-0.5 text-[10px] font-medium text-[var(--text-secondary)]">
                                {tx.category}
                              </span>
                            )}
                            {tx.source_actor !== 'user' && (
                              <span className="inline-block text-[10px] font-mono-code text-[var(--accent)]">
                                via Gemini MCP
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-xs whitespace-nowrap">
                          <span
                            className={
                              isReduction
                                ? 'text-[var(--success)] font-medium'
                                : 'text-[var(--text-secondary)]'
                            }
                          >
                            {TX_TYPE_LABELS[tx.tx_type] ?? tx.tx_type}
                          </span>
                        </td>
                        <td
                          className={`px-4 py-3 text-right font-medium tabular-nums whitespace-nowrap ${
                            isReduction ? 'text-[var(--success)]' : 'text-[var(--text-primary)]'
                          }`}
                        >
                          {formatCurrency(tx.balance_delta, debt.currency, { showSign: true })}
                        </td>
                        <td className="px-3 py-3 text-right">
                          <button
                            type="button"
                            title="Delete transaction"
                            onClick={() => onDeleteTransaction(tx.id)}
                            className="p-1 text-[var(--text-muted)] hover:text-[var(--danger)] cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        )}

        {/* Statements Tab */}
        {activeTab === 'statements' && (
          <div className="animate-panel-in mt-4 overflow-x-auto rounded-lg border border-[var(--border-subtle)]">
            {statements.length === 0 ? (
              <div className="py-10 text-center text-xs text-[var(--text-muted)]">
                No monthly statements recorded yet. Use “Close Statement” to snapshot a cycle.
              </div>
            ) : (
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="bg-[var(--bg-surface-subtle)] text-[11px] font-medium text-[var(--text-muted)]">
                  <tr>
                    <th className="px-4 py-2.5">Statement Date</th>
                    <th className="px-4 py-2.5">Due Date</th>
                    <th className="px-4 py-2.5 text-right">Balance</th>
                    <th className="px-4 py-2.5 text-right">Paid</th>
                    <th className="px-4 py-2.5 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {statements.map((st) => (
                    <tr key={st.id}>
                      <td className="px-4 py-3 font-mono-code text-xs text-[var(--text-primary)]">
                        {st.statement_date}
                      </td>
                      <td className="px-4 py-3 font-mono-code text-xs text-[var(--text-muted)]">
                        {st.due_date}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-[var(--text-primary)]">
                        {formatCurrency(st.statement_balance, debt.currency)}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-[var(--success)]">
                        {formatCurrency(st.amount_paid, debt.currency)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <span className="inline-flex rounded-full bg-[var(--bg-surface-subtle)] px-2.5 py-0.5 text-[11px] font-medium capitalize text-[var(--text-secondary)]">
                          {st.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}

        {/* Linked Installments Tab */}
        {activeTab === 'installments' && (
          <div className="animate-panel-in mt-4 space-y-2.5">
            {debt.linkedInstallments.length === 0 ? (
              <div className="rounded-lg border border-[var(--border-subtle)] py-10 text-center text-xs text-[var(--text-muted)]">
                No installment plans linked to this card. Use “Convert to Installment” to split a
                balance.
              </div>
            ) : (
              debt.linkedInstallments.map((inst) => (
                <div
                  key={inst.id}
                  onClick={() => onSelectLinkedDebt?.(inst.id)}
                  className="flex items-center justify-between rounded-lg border border-[var(--border-subtle)] px-4 py-3 hover:bg-[var(--bg-surface-subtle)] transition-colors cursor-pointer"
                >
                  <div>
                    <div className="text-sm font-medium text-[var(--text-primary)]">
                      {inst.name}
                    </div>
                    <div className="text-xs text-[var(--text-muted)] tabular-nums">
                      {inst.paid_installments ?? 0} / {inst.total_installments ?? '?'} paid ·{' '}
                      {formatCurrency(inst.monthly_installment ?? 0, inst.currency)} / mo
                    </div>
                  </div>
                  <div className="text-right tabular-nums">
                    <div className="text-sm font-semibold text-[var(--text-primary)]">
                      {formatCurrency(inst.current_balance, inst.currency)}
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)]">remaining hold</div>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}
