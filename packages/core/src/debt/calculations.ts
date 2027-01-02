import type {
  DebtRecord,
  DebtStatementRecord,
  PayoffStrategy,
  TransactionType,
} from './schemas';

export type CycleStatus = 'paid' | 'partial' | 'due_soon' | 'overdue' | 'upcoming' | 'inactive';

export interface CreditAvailability {
  creditLimit: number | null;
  revolvingBalance: number;
  linkedInstallmentHold: number;
  totalUsed: number;
  availableCredit: number | null;
  utilizationPercent: number | null;
}

export interface CycleDates {
  nextStatementDate: string | null;
  nextDueDate: string | null;
  daysUntilDue: number | null;
}

export interface PayoffMonthPoint {
  month: number;
  date: string;
  totalRemaining: number;
  interestPaidThisMonth: number;
  principalPaidThisMonth: number;
}

export interface DebtPayoffDetail {
  debtId: string;
  name: string;
  apr: number;
  startingBalance: number;
  payoffMonth: number;
  payoffDate: string;
  totalInterestPaid: number;
}

export interface PayoffSimulationResult {
  strategy: PayoffStrategy;
  monthlyBudget: number;
  minimumRequired: number;
  budgetSufficient: boolean;
  monthsToPayoff: number;
  debtFreeDate: string | null;
  totalStartingBalance: number;
  totalInterestPaid: number;
  totalPaid: number;
  interestSavedVsMinimum: number;
  perDebt: DebtPayoffDetail[];
  timeline: PayoffMonthPoint[];
}

export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/**
 * Returns the signed balance delta for a ledger transaction.
 * Positive values increase debt balance; negative values reduce debt balance.
 */
export function computeTransactionDelta(
  txType: TransactionType,
  amount: number,
  adjustmentDirection: 'increase' | 'decrease' = 'increase',
): number {
  const abs = roundMoney(Math.abs(amount));
  switch (txType) {
    case 'charge':
    case 'cash_advance':
    case 'interest':
    case 'fee':
      return abs;
    case 'payment':
    case 'refund':
    case 'installment_conversion':
      return -abs;
    case 'adjustment':
      return adjustmentDirection === 'decrease' ? -abs : abs;
  }
}

/**
 * Computes the expected minimum payment for a debt account.
 */
export function computeMinimumPayment(
  debt: Pick<
    DebtRecord,
    | 'debt_type'
    | 'status'
    | 'current_balance'
    | 'min_payment_type'
    | 'min_payment_value'
    | 'min_payment_floor'
    | 'monthly_installment'
  >,
  statementBalance?: number | null,
): number {
  if (debt.status !== 'active') return 0;
  const baseBalance = roundMoney(Math.max(0, statementBalance ?? debt.current_balance));
  if (baseBalance <= 0) return 0;

  if (debt.debt_type === 'installment' && debt.monthly_installment && debt.monthly_installment > 0) {
    return roundMoney(Math.min(baseBalance, debt.monthly_installment));
  }

  let computed = 0;
  if (debt.min_payment_type === 'fixed') {
    computed = debt.min_payment_value;
  } else {
    const pctAmount = (baseBalance * debt.min_payment_value) / 100;
    computed = Math.max(pctAmount, debt.min_payment_floor);
  }

  return roundMoney(Math.min(baseBalance, Math.max(0, computed)));
}

/**
 * Computes revolving usage, linked installment hold, available credit, and utilization %.
 */
export function computeAvailableCredit(
  debt: Pick<DebtRecord, 'current_balance' | 'credit_limit'>,
  linkedInstallments: Array<Pick<DebtRecord, 'current_balance' | 'status'>> = [],
): CreditAvailability {
  const revolvingBalance = roundMoney(Math.max(0, debt.current_balance));
  const linkedInstallmentHold = roundMoney(
    linkedInstallments
      .filter((inst) => inst.status === 'active')
      .reduce((sum, inst) => sum + Math.max(0, inst.current_balance), 0),
  );
  const totalUsed = roundMoney(revolvingBalance + linkedInstallmentHold);

  if (debt.credit_limit === null || debt.credit_limit <= 0) {
    return {
      creditLimit: debt.credit_limit,
      revolvingBalance,
      linkedInstallmentHold,
      totalUsed,
      availableCredit: null,
      utilizationPercent: null,
    };
  }

  const creditLimit = roundMoney(debt.credit_limit);
  const availableCredit = roundMoney(Math.max(0, creditLimit - totalUsed));
  const utilizationPercent = Math.round((totalUsed / creditLimit) * 1000) / 10;

  return {
    creditLimit,
    revolvingBalance,
    linkedInstallmentHold,
    totalUsed,
    availableCredit,
    utilizationPercent,
  };
}

function clampDayInMonth(year: number, monthIndex0: number, day: number): Date {
  const lastDayOfMonth = new Date(Date.UTC(year, monthIndex0 + 1, 0)).getUTCDate();
  const clamped = Math.min(Math.max(1, day), lastDayOfMonth);
  return new Date(Date.UTC(year, monthIndex0, clamped));
}

export function formatIsoDateUTC(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseIsoDateUTC(iso: string): Date {
  const parts = iso.split('-').map((p) => Number(p));
  const y = parts[0] ?? 2026;
  const m = parts[1] ?? 1;
  const d = parts[2] ?? 1;
  return new Date(Date.UTC(y, m - 1, d));
}

export function diffDaysUTC(fromIso: string, toIso: string): number {
  const fromMs = parseIsoDateUTC(fromIso).getTime();
  const toMs = parseIsoDateUTC(toIso).getTime();
  return Math.round((toMs - fromMs) / 86_400_000);
}

/**
 * Advances an ISO date (YYYY-MM-DD) by one calendar month, respecting an optional preferred day-of-month
 * (clamped safely to the target month's last day, e.g., day 31 -> Feb 28).
 */
export function advanceDateByOneMonthUTC(isoDate: string, preferredDay?: number | null): string {
  const d = parseIsoDateUTC(isoDate);
  const targetDay = preferredDay ?? d.getUTCDate();
  return formatIsoDateUTC(clampDayInMonth(d.getUTCFullYear(), d.getUTCMonth() + 1, targetDay));
}

/**
 * Computes the next upcoming statement closing date and payment due date relative to referenceDate.
 */
export function computeNextCycleDates(
  statementDay: number | null,
  paymentDueDay: number | null,
  referenceDate: Date = new Date(),
  explicitNextDueDate?: string | null,
): CycleDates {
  const refIso = formatIsoDateUTC(referenceDate);
  const year = referenceDate.getUTCFullYear();
  const month = referenceDate.getUTCMonth();

  let nextStatementDate: string | null = null;
  if (statementDay !== null) {
    let candidate = clampDayInMonth(year, month, statementDay);
    if (formatIsoDateUTC(candidate) < refIso) {
      candidate = clampDayInMonth(year, month + 1, statementDay);
    }
    nextStatementDate = formatIsoDateUTC(candidate);
  }

  let nextDueDate: string | null = explicitNextDueDate ?? null;
  if (!nextDueDate && paymentDueDay !== null) {
    let candidate = clampDayInMonth(year, month, paymentDueDay);
    if (formatIsoDateUTC(candidate) < refIso) {
      candidate = clampDayInMonth(year, month + 1, paymentDueDay);
    }
    nextDueDate = formatIsoDateUTC(candidate);
  }

  const daysUntilDue = nextDueDate ? diffDaysUTC(refIso, nextDueDate) : null;

  return {
    nextStatementDate,
    nextDueDate,
    daysUntilDue,
  };
}

/**
 * Determines the current billing cycle status badge for a debt account.
 */
export function computeCycleStatus(
  debt: Pick<DebtRecord, 'status' | 'current_balance' | 'statement_day' | 'payment_due_day' | 'next_due_date'>,
  latestStatement: Pick<
    DebtStatementRecord,
    'due_date' | 'statement_balance' | 'minimum_due' | 'amount_paid' | 'status'
  > | null = null,
  today: Date = new Date(),
): CycleStatus {
  if (debt.status !== 'active') return 'inactive';
  if (debt.current_balance <= 0) return 'paid';

  const todayIso = formatIsoDateUTC(today);

  if (latestStatement) {
    const isStatementPaid =
      latestStatement.status === 'paid' ||
      (latestStatement.statement_balance > 0 &&
        latestStatement.amount_paid >= latestStatement.statement_balance);

    if (isStatementPaid) {
      // Show "Paid" through the paid statement's due date; once past it, resume tracking the next cycle.
      if (todayIso <= latestStatement.due_date) {
        return 'paid';
      }
    } else {
      const days = diffDaysUTC(todayIso, latestStatement.due_date);
      if (days < 0) return 'overdue';
      if (
        latestStatement.amount_paid > 0 &&
        latestStatement.amount_paid < latestStatement.statement_balance
      ) {
        return days <= 7 ? 'due_soon' : 'partial';
      }
      if (days <= 7) return 'due_soon';
      return 'upcoming';
    }
  }

  const { daysUntilDue } = computeNextCycleDates(
    debt.statement_day,
    debt.payment_due_day,
    today,
    debt.next_due_date,
  );
  if (daysUntilDue === null) return 'upcoming';
  if (daysUntilDue < 0) return 'overdue';
  if (daysUntilDue <= 7) return 'due_soon';
  return 'upcoming';
}

/**
 * Estimates accrued daily simple interest (commonly used for cash cards / revolving lines in Thailand).
 */
export function estimateDailyInterest(balance: number, apr: number, days: number): number {
  if (balance <= 0 || apr <= 0 || days <= 0) return 0;
  return roundMoney(balance * (apr / 100) * (days / 365));
}

function runSingleSimulation(
  debts: Array<
    Pick<
      DebtRecord,
      | 'id'
      | 'name'
      | 'debt_type'
      | 'status'
      | 'current_balance'
      | 'apr'
      | 'min_payment_type'
      | 'min_payment_value'
      | 'min_payment_floor'
      | 'monthly_installment'
    >
  >,
  monthlyBudget: number,
  strategy: PayoffStrategy,
  startDate: Date,
): Omit<PayoffSimulationResult, 'interestSavedVsMinimum'> {
  const active = debts
    .filter((d) => d.status === 'active' && d.current_balance > 0)
    .map((d) => ({
      ...d,
      remaining: roundMoney(d.current_balance),
      interestPaid: 0,
      payoffMonth: 0,
      payoffDate: '',
    }));

  const totalStartingBalance = roundMoney(active.reduce((s, d) => s + d.remaining, 0));
  const minimumRequired = roundMoney(
    active.reduce((s, d) => s + computeMinimumPayment(d, d.remaining), 0),
  );

  if (active.length === 0) {
    return {
      strategy,
      monthlyBudget: roundMoney(monthlyBudget),
      minimumRequired: 0,
      budgetSufficient: true,
      monthsToPayoff: 0,
      debtFreeDate: formatIsoDateUTC(startDate),
      totalStartingBalance: 0,
      totalInterestPaid: 0,
      totalPaid: 0,
      perDebt: [],
      timeline: [],
    };
  }

  const effectiveBudget = roundMoney(monthlyBudget);
  const budgetSufficient = effectiveBudget >= minimumRequired;

  const timeline: PayoffMonthPoint[] = [];
  let totalInterestPaid = 0;
  let totalPaid = 0;
  let month = 0;
  const MAX_MONTHS = 360;

  while (active.some((d) => d.remaining > 0.005) && month < MAX_MONTHS) {
    month += 1;
    const monthDate = clampDayInMonth(
      startDate.getUTCFullYear(),
      startDate.getUTCMonth() + month,
      startDate.getUTCDate(),
    );
    const monthIso = formatIsoDateUTC(monthDate);

    // 1. Accrue monthly interest
    let interestThisMonth = 0;
    for (const d of active) {
      if (d.remaining <= 0) continue;
      const monthlyInterest = roundMoney(d.remaining * (d.apr / 100 / 12));
      d.remaining = roundMoney(d.remaining + monthlyInterest);
      d.interestPaid = roundMoney(d.interestPaid + monthlyInterest);
      interestThisMonth = roundMoney(interestThisMonth + monthlyInterest);
    }
    totalInterestPaid = roundMoney(totalInterestPaid + interestThisMonth);

    // 2. Pay minimums first (proportional if budget < total minimums)
    let budgetLeft = effectiveBudget;
    let paidThisMonth = 0;

    const mins = active.map((d) =>
      d.remaining > 0 ? Math.min(d.remaining, computeMinimumPayment(d, d.remaining)) : 0,
    );
    const sumMins = mins.reduce((a, b) => a + b, 0);

    for (let i = 0; i < active.length; i++) {
      const d = active[i]!;
      const minDue = mins[i] ?? 0;
      if (d.remaining <= 0 || minDue <= 0 || budgetLeft <= 0) continue;
      const pay =
        sumMins <= budgetLeft
          ? minDue
          : roundMoney(Math.min(d.remaining, (minDue / sumMins) * effectiveBudget));
      const actualPay = roundMoney(Math.min(d.remaining, pay, budgetLeft));
      d.remaining = roundMoney(Math.max(0, d.remaining - actualPay));
      budgetLeft = roundMoney(Math.max(0, budgetLeft - actualPay));
      paidThisMonth = roundMoney(paidThisMonth + actualPay);
      if (d.remaining <= 0.005) {
        d.remaining = 0;
        if (d.payoffMonth === 0) {
          d.payoffMonth = month;
          d.payoffDate = monthIso;
        }
      }
    }

    // 3. Apply remaining budget according to strategy
    if (budgetLeft > 0.005) {
      const sorted = active
        .filter((d) => d.remaining > 0)
        .sort((a, b) => {
          if (strategy === 'avalanche') {
            if (b.apr !== a.apr) return b.apr - a.apr;
            return a.remaining - b.remaining;
          }
          if (a.remaining !== b.remaining) return a.remaining - b.remaining;
          return b.apr - a.apr;
        });

      for (const d of sorted) {
        if (budgetLeft <= 0.005) break;
        const extraPay = roundMoney(Math.min(d.remaining, budgetLeft));
        d.remaining = roundMoney(Math.max(0, d.remaining - extraPay));
        budgetLeft = roundMoney(Math.max(0, budgetLeft - extraPay));
        paidThisMonth = roundMoney(paidThisMonth + extraPay);
        if (d.remaining <= 0.005) {
          d.remaining = 0;
          if (d.payoffMonth === 0) {
            d.payoffMonth = month;
            d.payoffDate = monthIso;
          }
        }
      }
    }

    totalPaid = roundMoney(totalPaid + paidThisMonth);
    const totalRemaining = roundMoney(active.reduce((s, d) => s + d.remaining, 0));

    timeline.push({
      month,
      date: monthIso,
      totalRemaining,
      interestPaidThisMonth: interestThisMonth,
      principalPaidThisMonth: roundMoney(Math.max(0, paidThisMonth - interestThisMonth)),
    });
  }

  const lastPoint = timeline[timeline.length - 1];
  const allPaid = active.every((d) => d.remaining <= 0.005);

  return {
    strategy,
    monthlyBudget: effectiveBudget,
    minimumRequired,
    budgetSufficient,
    monthsToPayoff: month,
    debtFreeDate: allPaid && lastPoint ? lastPoint.date : null,
    totalStartingBalance,
    totalInterestPaid,
    totalPaid,
    perDebt: active.map((d) => ({
      debtId: d.id,
      name: d.name,
      apr: d.apr,
      startingBalance: roundMoney(d.current_balance),
      payoffMonth: d.payoffMonth || month,
      payoffDate: d.payoffDate || (lastPoint?.date ?? ''),
      totalInterestPaid: d.interestPaid,
    })),
    timeline,
  };
}

/**
 * Simulates a single payoff strategy and computes interest saved compared to minimum-only payments.
 */
export function simulatePayoff(
  debts: Array<
    Pick<
      DebtRecord,
      | 'id'
      | 'name'
      | 'debt_type'
      | 'status'
      | 'current_balance'
      | 'apr'
      | 'min_payment_type'
      | 'min_payment_value'
      | 'min_payment_floor'
      | 'monthly_installment'
    >
  >,
  monthlyBudget: number,
  strategy: PayoffStrategy,
  startDate: Date = new Date(),
): PayoffSimulationResult {
  const result = runSingleSimulation(debts, monthlyBudget, strategy, startDate);
  const minBaseline =
    result.minimumRequired > 0
      ? runSingleSimulation(debts, result.minimumRequired, strategy, startDate)
      : null;

  const interestSavedVsMinimum = minBaseline
    ? roundMoney(Math.max(0, minBaseline.totalInterestPaid - result.totalInterestPaid))
    : 0;

  return {
    ...result,
    interestSavedVsMinimum,
  };
}

export interface PayoffComparisonResult {
  avalanche: PayoffSimulationResult;
  snowball: PayoffSimulationResult;
  recommended: PayoffStrategy;
  avalancheInterestSavingsOverSnowball: number;
}

export function comparePayoffStrategies(
  debts: Array<
    Pick<
      DebtRecord,
      | 'id'
      | 'name'
      | 'debt_type'
      | 'status'
      | 'current_balance'
      | 'apr'
      | 'min_payment_type'
      | 'min_payment_value'
      | 'min_payment_floor'
      | 'monthly_installment'
    >
  >,
  monthlyBudget: number,
  startDate: Date = new Date(),
): PayoffComparisonResult {
  const avalanche = simulatePayoff(debts, monthlyBudget, 'avalanche', startDate);
  const snowball = simulatePayoff(debts, monthlyBudget, 'snowball', startDate);
  const diff = roundMoney(snowball.totalInterestPaid - avalanche.totalInterestPaid);

  return {
    avalanche,
    snowball,
    recommended: diff >= 0 ? 'avalanche' : 'snowball',
    avalancheInterestSavingsOverSnowball: Math.max(0, diff),
  };
}
