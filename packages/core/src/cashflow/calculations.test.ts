import { describe, expect, it } from 'vitest';
import {
  computeCashflowCycleSummary,
  computePayCycleWindow,
  computePayCycleWindowFromKey,
  parseThaiSlipQrPayload,
  shiftCycleKey,
} from './calculations';
import type {
  CashflowAccountRecord,
  CashflowBudgetRecord,
  CashflowCategoryRecord,
  CashflowTransactionRecord,
} from './schemas';

describe('Cash Flow Pay-Cycle Calculations', () => {
  it('computes standard calendar month window when payday_start_day is 1', () => {
    const win = computePayCycleWindow('2026-02-14', 1);
    expect(win.cycleKey).toBe('2026-02');
    expect(win.startDate).toBe('2026-02-01');
    expect(win.endDate).toBe('2026-02-28');
  });

  it('computes custom payday window across month and year boundaries', () => {
    const midCycle = computePayCycleWindow('2026-03-10', 25);
    expect(midCycle.cycleKey).toBe('2026-03');
    expect(midCycle.startDate).toBe('2026-02-25');
    expect(midCycle.endDate).toBe('2026-03-24');

    const decStart = computePayCycleWindow('2026-12-27', 25);
    expect(decStart.cycleKey).toBe('2027-01');
    expect(decStart.startDate).toBe('2026-12-25');
    expect(decStart.endDate).toBe('2027-01-24');
  });

  it('resolves pay cycle window cleanly from a YYYY-MM cycle key and shifts keys', () => {
    const win = computePayCycleWindowFromKey('2026-03', 25);
    expect(win.startDate).toBe('2026-02-25');
    expect(win.endDate).toBe('2026-03-24');
    expect(shiftCycleKey('2026-01', -1)).toBe('2025-12');
    expect(shiftCycleKey('2026-12', 1)).toBe('2027-01');
  });
});

describe('Cash Flow Cycle Summary & Double-Counting Guardrails', () => {
  const accounts: CashflowAccountRecord[] = [
    {
      id: 'acc-1',
      user_id: 'u1',
      name: 'KBank Main',
      provider: 'Kasikornbank (K PLUS)',
      account_type: 'bank',
      currency: 'THB',
      current_balance: 85000,
      last_four: '1234',
      color_token: 'emerald',
      is_default: true,
      is_archived: false,
      notes: null,
      created_at: '2026-01-01T00:00:00Z',
      updated_at: '2026-01-01T00:00:00Z',
    },
    {
      id: 'acc-2',
      user_id: 'u1',
      name: 'TrueMoney',
      provider: 'TrueMoney Wallet',
      account_type: 'e_wallet',
      currency: 'THB',
      current_balance: 5000,
      last_four: null,
      color_token: 'amber',
      is_default: false,
      is_archived: false,
      notes: null,
      created_at: '2026-01-01T00:00:00Z',
      updated_at: '2026-01-01T00:00:00Z',
    },
  ];

  const categories: CashflowCategoryRecord[] = [
    {
      id: 'cat-food',
      user_id: 'u1',
      slug: 'food-dining',
      name: 'Food & Dining',
      kind: 'expense',
      icon: 'utensils',
      color: '#D97706',
      is_system: true,
      is_archived: false,
      created_at: '2026-01-01T00:00:00Z',
      updated_at: '2026-01-01T00:00:00Z',
    },
    {
      id: 'cat-salary',
      user_id: 'u1',
      slug: 'salary',
      name: 'Salary',
      kind: 'income',
      icon: 'briefcase',
      color: '#0F6B46',
      is_system: true,
      is_archived: false,
      created_at: '2026-01-01T00:00:00Z',
      updated_at: '2026-01-01T00:00:00Z',
    },
  ];

  const budgets: CashflowBudgetRecord[] = [
    {
      id: 'b-1',
      user_id: 'u1',
      category_id: 'cat-food',
      monthly_limit: 5000,
      created_at: '2026-01-01T00:00:00Z',
      updated_at: '2026-01-01T00:00:00Z',
    },
  ];

  const transactions: CashflowTransactionRecord[] = [
    {
      id: 't1',
      user_id: 'u1',
      tx_type: 'income',
      account_id: 'acc-1',
      to_account_id: null,
      linked_debt_id: null,
      linked_debt_tx_id: null,
      receipt_id: null,
      category_id: 'cat-salary',
      category_name: 'Salary',
      amount: 60000,
      balance_delta: 60000,
      tx_date: '2026-03-01',
      merchant_or_note: 'Monthly Salary',
      source_actor: 'user',
      created_at: '2026-03-01T00:00:00Z',
    },
    {
      id: 't2',
      user_id: 'u1',
      tx_type: 'expense',
      account_id: 'acc-1',
      to_account_id: null,
      linked_debt_id: null,
      linked_debt_tx_id: null,
      receipt_id: null,
      category_id: 'cat-food',
      category_name: 'Food & Dining',
      amount: 4000,
      balance_delta: -4000,
      tx_date: '2026-03-05',
      merchant_or_note: 'Lunch',
      source_actor: 'user',
      created_at: '2026-03-05T00:00:00Z',
    },
    {
      id: 't3',
      user_id: 'u1',
      tx_type: 'expense',
      account_id: null,
      to_account_id: null,
      linked_debt_id: 'debt-card-1',
      linked_debt_tx_id: 'debt-tx-1',
      receipt_id: null,
      category_id: 'cat-food',
      category_name: 'Food & Dining',
      amount: 2000,
      balance_delta: -2000,
      tx_date: '2026-03-08',
      merchant_or_note: 'Dinner on Card',
      source_actor: 'user',
      created_at: '2026-03-08T00:00:00Z',
    },
    {
      id: 't4',
      user_id: 'u1',
      tx_type: 'transfer',
      account_id: 'acc-1',
      to_account_id: 'acc-2',
      linked_debt_id: null,
      linked_debt_tx_id: null,
      receipt_id: null,
      category_id: null,
      category_name: null,
      amount: 5000,
      balance_delta: -5000,
      tx_date: '2026-03-09',
      merchant_or_note: 'Top up TrueMoney',
      source_actor: 'user',
      created_at: '2026-03-09T00:00:00Z',
    },
    {
      id: 't5',
      user_id: 'u1',
      tx_type: 'debt_payment',
      account_id: 'acc-1',
      to_account_id: null,
      linked_debt_id: 'debt-card-1',
      linked_debt_tx_id: 'debt-tx-2',
      receipt_id: null,
      category_id: null,
      category_name: 'Debt Payment',
      amount: 10000,
      balance_delta: -10000,
      tx_date: '2026-03-15',
      merchant_or_note: 'Pay KTC Card',
      source_actor: 'user',
      created_at: '2026-03-15T00:00:00Z',
    },
  ];

  it('separates liquid spend, card spend, transfers, and debt repayments cleanly', () => {
    const cycle = computePayCycleWindow('2026-03-10', 1);
    const summary = computeCashflowCycleSummary({
      cycle,
      accounts,
      categories,
      budgets,
      cycleTransactions: transactions,
      settings: {
        default_currency: 'THB',
        monthly_savings_target: 20000,
        payday_start_day: 1,
      },
      totalOutstandingDebt: 30000,
      pendingReceiptsCount: 2,
    });

    expect(summary.totalLiquidCash).toBe(90000);
    expect(summary.netCashPosition).toBe(60000);
    expect(summary.cycleIncome).toBe(60000);
    expect(summary.cycleLiquidExpenses).toBe(4000);
    expect(summary.cycleCreditCardExpenses).toBe(2000);
    expect(summary.cycleTotalExpenses).toBe(6000); // transfers & debt_payment excluded!
    expect(summary.cycleDebtRepayments).toBe(10000);
    expect(summary.netLiquidCashFlow).toBe(46000); // 60000 - 4000 - 10000
    expect(summary.netSavings).toBe(54000); // 60000 - 6000
    expect(summary.savingsRatePercent).toBe(90);
    expect(summary.pendingReceiptsCount).toBe(2);

    const food = summary.categoryBreakdown.find((c) => c.categoryId === 'cat-food');
    expect(food?.spent).toBe(6000);
    expect(food?.isOverBudget).toBe(true);
    expect(food?.utilizationPercent).toBe(120);
  });
});

describe('Thai PromptPay E-Slip Mini-QR TLV Parser', () => {
  it('extracts sending bank code and transaction reference ID from valid Thai Mini-QR', () => {
    // Nested tag 00: 0006000001 + 0103004 (KBank) + 022001406512345678901234 (len 45)
    const nested = '00060000010103004022001406512345678901234';
    const payload = `00${String(nested.length).padStart(2, '0')}${nested}5102TH9104ABCD`;
    const parsed = parseThaiSlipQrPayload(payload);

    expect(parsed.isMiniQr).toBe(true);
    expect(parsed.sendingBankCode).toBe('004');
    expect(parsed.sendingBankName).toContain('Kasikornbank');
    expect(parsed.providerRefId).toBe('01406512345678901234');
  });

  it('returns isMiniQr=false gracefully for non-slip QR strings', () => {
    const parsed = parseThaiSlipQrPayload('https://example.com/menu');
    expect(parsed.isMiniQr).toBe(false);
    expect(parsed.providerRefId).toBeNull();
  });
});
