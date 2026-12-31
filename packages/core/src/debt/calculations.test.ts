import { describe, expect, it } from 'vitest';
import {
  advanceDateByOneMonthUTC,
  comparePayoffStrategies,
  computeAvailableCredit,
  computeCycleStatus,
  computeMinimumPayment,
  computeNextCycleDates,
  computeTransactionDelta,
  estimateDailyInterest,
  simulatePayoff,
} from './calculations';
import { formatCurrency } from '../format/currency';
import { findProviderByName, getProvidersForDebtType } from './providers';
import {
  DEBT_TRANSACTION_CATEGORIES,
  getSuggestedCategoryForTxType,
} from './categories';
import { sortDebts } from './sort';

describe('Debt Tracker Core Calculations', () => {
  it('computes signed transaction deltas accurately', () => {
    expect(computeTransactionDelta('charge', 1500)).toBe(1500);
    expect(computeTransactionDelta('cash_advance', 5000)).toBe(5000);
    expect(computeTransactionDelta('interest', 245.55)).toBe(245.55);
    expect(computeTransactionDelta('fee', 300)).toBe(300);
    expect(computeTransactionDelta('payment', 4000)).toBe(-4000);
    expect(computeTransactionDelta('refund', 250)).toBe(-250);
    expect(computeTransactionDelta('installment_conversion', 12000)).toBe(-12000);
    expect(computeTransactionDelta('adjustment', 100, 'increase')).toBe(100);
    expect(computeTransactionDelta('adjustment', 100, 'decrease')).toBe(-100);
  });

  it('computes minimum payment for percentage+floor, fixed, installment, and balance cap', () => {
    // 5% of 48,200 = 2,410 (> 500 floor)
    expect(
      computeMinimumPayment({
        debt_type: 'credit_card',
        status: 'active',
        current_balance: 48200,
        min_payment_type: 'percent_or_fixed',
        min_payment_value: 5,
        min_payment_floor: 500,
        monthly_installment: null,
      }),
    ).toBe(2410);

    // 5% of 4,000 = 200 (< 500 floor -> 500)
    expect(
      computeMinimumPayment({
        debt_type: 'cash_card',
        status: 'active',
        current_balance: 4000,
        min_payment_type: 'percent_or_fixed',
        min_payment_value: 5,
        min_payment_floor: 500,
        monthly_installment: null,
      }),
    ).toBe(500);

    // Capped at current balance (balance 300 < 500 floor -> 300)
    expect(
      computeMinimumPayment({
        debt_type: 'credit_card',
        status: 'active',
        current_balance: 300,
        min_payment_type: 'percent_or_fixed',
        min_payment_value: 5,
        min_payment_floor: 500,
        monthly_installment: null,
      }),
    ).toBe(300);

    // Installment uses monthly_installment
    expect(
      computeMinimumPayment({
        debt_type: 'installment',
        status: 'active',
        current_balance: 36000,
        min_payment_type: 'fixed',
        min_payment_value: 6000,
        min_payment_floor: 0,
        monthly_installment: 6000,
      }),
    ).toBe(6000);
  });

  it('accounts for active linked installment holds in available credit', () => {
    const avail = computeAvailableCredit(
      { current_balance: 48200, credit_limit: 120000 },
      [
        { current_balance: 36000, status: 'active' },
        { current_balance: 10000, status: 'paid_off' },
      ],
    );

    expect(avail.revolvingBalance).toBe(48200);
    expect(avail.linkedInstallmentHold).toBe(36000);
    expect(avail.totalUsed).toBe(84200);
    expect(avail.availableCredit).toBe(35800);
    expect(avail.utilizationPercent).toBe(70.2);
  });

  it('clamps month-end days and rolls over past dates', () => {
    const febRef = new Date(Date.UTC(2026, 1, 20)); // 2026-02-20
    const dates = computeNextCycleDates(31, 5, febRef);
    expect(dates.nextStatementDate).toBe('2026-02-28');
    expect(dates.nextDueDate).toBe('2026-03-05');
    expect(dates.daysUntilDue).toBe(13);
  });

  it('computes accurate billing cycle statuses', () => {
    const today = new Date(Date.UTC(2026, 0, 2)); // 2026-01-02
    const baseDebt = {
      status: 'active' as const,
      current_balance: 48200,
      statement_day: 15,
      payment_due_day: 5,
      next_due_date: '2026-01-05',
    };

    expect(computeCycleStatus(baseDebt, null, today)).toBe('due_soon');
    expect(
      computeCycleStatus(
        baseDebt,
        {
          due_date: '2025-12-30',
          statement_balance: 20000,
          minimum_due: 2000,
          amount_paid: 0,
          status: 'unpaid',
        },
        today,
      ),
    ).toBe('overdue');

    expect(
      computeCycleStatus(
        baseDebt,
        {
          due_date: '2026-01-20',
          statement_balance: 20000,
          minimum_due: 2000,
          amount_paid: 20000,
          status: 'paid',
        },
        today,
      ),
    ).toBe('paid');

    // Once today passes the paid statement's due_date, cycle status resumes tracking next_due_date
    const afterPaidCycle = new Date(Date.UTC(2026, 0, 21)); // 2026-01-21
    expect(
      computeCycleStatus(
        { ...baseDebt, next_due_date: '2026-02-20' },
        {
          due_date: '2026-01-20',
          statement_balance: 20000,
          minimum_due: 2000,
          amount_paid: 20000,
          status: 'paid',
        },
        afterPaidCycle,
      ),
    ).toBe('upcoming');

    expect(advanceDateByOneMonthUTC('2026-12-31', 31)).toBe('2027-01-31');
    expect(advanceDateByOneMonthUTC('2027-01-31', 31)).toBe('2027-02-28');
    expect(advanceDateByOneMonthUTC('2027-01-02', 2)).toBe('2027-02-02');
  });

  it('estimates daily interest for cash cards', () => {
    // 32,000 * 25% * (30 / 365) = 657.53
    expect(estimateDailyInterest(32000, 25, 30)).toBe(657.53);
  });

  it('compares Avalanche vs Snowball payoff strategies accurately', () => {
    const debts = [
      {
        id: '1',
        name: 'Small Low-APR Card',
        debt_type: 'credit_card' as const,
        status: 'active' as const,
        current_balance: 15000,
        apr: 12,
        min_payment_type: 'fixed' as const,
        min_payment_value: 1000,
        min_payment_floor: 0,
        monthly_installment: null,
      },
      {
        id: '2',
        name: 'High-APR Cash Card',
        debt_type: 'cash_card' as const,
        status: 'active' as const,
        current_balance: 40000,
        apr: 25,
        min_payment_type: 'fixed' as const,
        min_payment_value: 2000,
        min_payment_floor: 0,
        monthly_installment: null,
      },
    ];

    const startDate = new Date(Date.UTC(2026, 0, 1));
    const comparison = comparePayoffStrategies(debts, 8000, startDate);

    expect(comparison.avalanche.budgetSufficient).toBe(true);
    expect(comparison.avalanche.totalInterestPaid).toBeLessThan(
      comparison.snowball.totalInterestPaid,
    );
    expect(comparison.recommended).toBe('avalanche');
    expect(comparison.avalancheInterestSavingsOverSnowball).toBeGreaterThan(0);
    expect(comparison.avalanche.interestSavedVsMinimum).toBeGreaterThan(0);

    const lowBudget = simulatePayoff(debts, 1500, 'avalanche', startDate);
    expect(lowBudget.budgetSufficient).toBe(false);
  });

  it('formats Thai Baht currency cleanly', () => {
    expect(formatCurrency(184500)).toBe('฿184,500.00');
    expect(formatCurrency(-12000, 'THB', { showSign: true })).toBe('-฿12,000.00');
    expect(formatCurrency(2480, 'THB', { showSign: true })).toBe('+฿2,480.00');
  });

  it('lists Thai credit card and cash card providers cleanly', () => {
    const ccProviders = getProvidersForDebtType('credit_card');
    const cashProviders = getProvidersForDebtType('cash_card');
    expect(ccProviders.some((p) => p.id === 'kbank')).toBe(true);
    expect(ccProviders.some((p) => p.id === 'cardx-scb')).toBe(true);
    expect(cashProviders.some((p) => p.id === 'umay-plus')).toBe(true);
    expect(cashProviders.some((p) => p.id === 'promise')).toBe(true);
    expect(getProvidersForDebtType('personal')).toHaveLength(0);
    expect(findProviderByName('Kasikornbank (KBank)')?.suggestedCardStyle).toBe('emerald');
  });

  it('provides common activity categories and transaction-type suggestions', () => {
    expect(DEBT_TRANSACTION_CATEGORIES.length).toBeGreaterThanOrEqual(15);
    expect(getSuggestedCategoryForTxType('interest')).toBe('Interest');
    expect(getSuggestedCategoryForTxType('cash_advance')).toBe('Cash Withdrawal');
    expect(getSuggestedCategoryForTxType('charge')).toBeUndefined();
  });

  it('sorts accounts by provider, due_in, balance, and utilization accurately', () => {
    const sample = [
      {
        id: '1',
        name: 'So Chill',
        source: 'ttb (TMBThanachart)',
        current_balance: 43783.28,
        created_at: '2026-01-01',
        creditAvailability: { utilizationPercent: 47.1 },
        estimatedMinimumPayment: 3502.66,
        cycleDates: { daysUntilDue: 10 },
        cycleStatus: 'upcoming' as const,
      },
      {
        id: '2',
        name: 'Flex',
        source: 'CardX / SCB',
        current_balance: 35355.48,
        created_at: '2026-01-02',
        creditAvailability: { utilizationPercent: 88.4 },
        estimatedMinimumPayment: 1060.66,
        cycleDates: { daysUntilDue: 2 },
        cycleStatus: 'due_soon' as const,
      },
      {
        id: '3',
        name: 'Shopee',
        source: 'Kasikornbank (KBank)',
        current_balance: 1060,
        created_at: '2026-01-03',
        creditAvailability: { utilizationPercent: 2.7 },
        estimatedMinimumPayment: 84.8,
        cycleDates: { daysUntilDue: 1 },
        cycleStatus: 'paid' as const,
      },
      {
        id: '4',
        name: 'Xpress Cash',
        source: 'Kasikornbank (KBank)',
        current_balance: 0,
        created_at: '2026-01-04',
        creditAvailability: { utilizationPercent: 0 },
        estimatedMinimumPayment: 0,
        cycleDates: { daysUntilDue: 28 },
        cycleStatus: 'paid' as const,
      },
      {
        id: '5',
        name: 'UP 2 ME',
        source: 'CardX / SCB',
        current_balance: 0,
        created_at: '2026-01-05',
        creditAvailability: { utilizationPercent: 0 },
        estimatedMinimumPayment: 0,
        cycleDates: { daysUntilDue: 8 },
        cycleStatus: 'paid' as const,
      },
    ];

    expect(sortDebts(sample, 'provider', 'asc').map((d) => d.id)).toEqual(['2', '5', '3', '4', '1']);
    // Unpaid > Paid-with-balance > Zero-balance sorted by due date (5 due in 8d before 4 due in 28d)
    expect(sortDebts(sample, 'due_in', 'asc').map((d) => d.id)).toEqual(['2', '1', '3', '5', '4']);
    // Default order keeps zero-balance cards at bottom sorted by due date
    expect(sortDebts(sample, 'default', 'asc').map((d) => d.id)).toEqual(['1', '2', '3', '5', '4']);
    expect(sortDebts(sample, 'balance', 'desc').map((d) => d.id)).toEqual(['1', '2', '3', '5', '4']);
    expect(sortDebts(sample, 'utilization', 'desc').map((d) => d.id)).toEqual(['2', '1', '3', '4', '5']);
  });
});
