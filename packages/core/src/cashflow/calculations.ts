import { formatIsoDateUTC, roundMoney } from '../debt/calculations';
import { findCashflowProviderByBankCode } from './providers';
import type {
  CashflowAccountRecord,
  CashflowBudgetRecord,
  CashflowCategoryRecord,
  CashflowSettingsRecord,
  CashflowTransactionRecord,
} from './schemas';

export interface PayCycleWindow {
  /** YYYY-MM identifier of the pay cycle (anchored on the start month when payday_start_day = 1, or end month when payday_start_day > 1). */
  cycleKey: string;
  label: string;
  startDate: string; // inclusive YYYY-MM-DD
  endDate: string; // inclusive YYYY-MM-DD
  paydayStartDay: number;
}

export interface CategoryBudgetProgress {
  categoryId: string;
  categoryName: string;
  categorySlug: string;
  color: string;
  icon: string;
  spent: number;
  monthlyLimit: number | null;
  remaining: number | null;
  utilizationPercent: number | null;
  isOverBudget: boolean;
}

export interface CashflowTrendPoint {
  cycleKey: string;
  label: string;
  startDate: string;
  endDate: string;
  income: number;
  expenses: number;
  debtRepayments: number;
  netCashFlow: number;
}

export interface CashflowCycleSummary {
  currency: string;
  cycle: PayCycleWindow;
  totalLiquidCash: number;
  totalOutstandingDebt: number;
  netCashPosition: number;
  cycleIncome: number;
  cycleLiquidExpenses: number;
  cycleCreditCardExpenses: number;
  cycleTotalExpenses: number;
  cycleDebtRepayments: number;
  /** Income - Liquid Expenses - Debt Repayments (true liquid cash change excluding internal transfers). */
  netLiquidCashFlow: number;
  /** Income - Total Expenses (accrual-style net savings). */
  netSavings: number;
  savingsRatePercent: number | null;
  monthlySavingsTarget: number;
  savingsTargetProgressPercent: number | null;
  totalBudgetLimit: number;
  totalBudgetedSpent: number;
  pendingReceiptsCount: number;
  categoryBreakdown: CategoryBudgetProgress[];
  trend: CashflowTrendPoint[];
}

export interface ThaiSlipQrInfo {
  rawPayload: string;
  sendingBankCode: string | null;
  sendingBankName: string | null;
  providerRefId: string | null;
  isMiniQr: boolean;
}

function daysInMonthUTC(year: number, monthIndex0: number): number {
  return new Date(Date.UTC(year, monthIndex0 + 1, 0)).getUTCDate();
}

function makeClampedDateUTC(year: number, monthIndex0: number, day: number): Date {
  const maxDay = daysInMonthUTC(year, monthIndex0);
  return new Date(Date.UTC(year, monthIndex0, Math.min(Math.max(1, day), maxDay)));
}

const SHORT_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

function formatShortRangeLabel(start: Date, end: Date, paydayStartDay: number): string {
  if (paydayStartDay === 1) {
    return `${SHORT_MONTHS[start.getUTCMonth()]} ${start.getUTCFullYear()}`;
  }
  const sMon = SHORT_MONTHS[start.getUTCMonth()];
  const eMon = SHORT_MONTHS[end.getUTCMonth()];
  const sDay = start.getUTCDate();
  const eDay = end.getUTCDate();
  const endYear = end.getUTCFullYear();
  return `${sMon} ${sDay} – ${eMon} ${eDay}, ${endYear}`;
}

/**
 * Computes the inclusive [startDate, endDate] pay-cycle window containing `referenceDate`.
 * Example: paydayStartDay = 25, referenceDate = 2026-03-10 -> [2026-02-25, 2026-03-24], cycleKey = '2026-03'.
 * Example: paydayStartDay = 1, referenceDate = 2026-03-10 -> [2026-03-01, 2026-03-31], cycleKey = '2026-03'.
 */
export function computePayCycleWindow(
  referenceDate: Date | string = new Date(),
  paydayStartDay: number = 1,
): PayCycleWindow {
  const safePayday = Math.min(28, Math.max(1, Math.trunc(paydayStartDay)));
  const ref =
    typeof referenceDate === 'string'
      ? new Date(`${referenceDate.slice(0, 10)}T00:00:00Z`)
      : new Date(
          Date.UTC(
            referenceDate.getUTCFullYear(),
            referenceDate.getUTCMonth(),
            referenceDate.getUTCDate(),
          ),
        );

  const year = ref.getUTCFullYear();
  const month0 = ref.getUTCMonth();
  const day = ref.getUTCDate();

  let startYear = year;
  let startMonth0 = month0;

  if (safePayday === 1) {
    const start = makeClampedDateUTC(year, month0, 1);
    const end = makeClampedDateUTC(year, month0, 31);
    const cycleKey = `${year}-${String(month0 + 1).padStart(2, '0')}`;
    return {
      cycleKey,
      label: formatShortRangeLabel(start, end, safePayday),
      startDate: formatIsoDateUTC(start),
      endDate: formatIsoDateUTC(end),
      paydayStartDay: safePayday,
    };
  }

  if (day < safePayday) {
    startMonth0 -= 1;
    if (startMonth0 < 0) {
      startMonth0 = 11;
      startYear -= 1;
    }
  }

  const start = makeClampedDateUTC(startYear, startMonth0, safePayday);
  let nextStartYear = startYear;
  let nextStartMonth0 = startMonth0 + 1;
  if (nextStartMonth0 > 11) {
    nextStartMonth0 = 0;
    nextStartYear += 1;
  }
  const nextStart = makeClampedDateUTC(nextStartYear, nextStartMonth0, safePayday);
  const end = new Date(nextStart.getTime() - 24 * 60 * 60 * 1000);

  const cycleKey = `${end.getUTCFullYear()}-${String(end.getUTCMonth() + 1).padStart(2, '0')}`;

  return {
    cycleKey,
    label: formatShortRangeLabel(start, end, safePayday),
    startDate: formatIsoDateUTC(start),
    endDate: formatIsoDateUTC(end),
    paydayStartDay: safePayday,
  };
}

/**
 * Resolves a specific cycle window from a YYYY-MM cycleKey and paydayStartDay.
 */
export function computePayCycleWindowFromKey(
  cycleKey: string,
  paydayStartDay: number = 1,
): PayCycleWindow {
  const match = cycleKey.match(/^(\d{4})-(\d{2})$/);
  if (!match) {
    return computePayCycleWindow(new Date(), paydayStartDay);
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  if (month < 1 || month > 12) {
    return computePayCycleWindow(new Date(), paydayStartDay);
  }
  // Anchor on the 1st of that month — for paydayStartDay=1 this is the start;
  // for paydayStartDay>1 this falls inside the cycle ending in `year-month`.
  const anchor = new Date(Date.UTC(year, month - 1, 1));
  return computePayCycleWindow(anchor, paydayStartDay);
}

/**
 * Shifts a cycleKey (`YYYY-MM`) by `deltaMonths` (e.g. -1 for previous cycle, +1 for next cycle).
 */
export function shiftCycleKey(cycleKey: string, deltaMonths: number): string {
  const match = cycleKey.match(/^(\d{4})-(\d{2})$/);
  const base = match
    ? new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, 1))
    : new Date();
  const shifted = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth() + deltaMonths, 1));
  return `${shifted.getUTCFullYear()}-${String(shifted.getUTCMonth() + 1).padStart(2, '0')}`;
}

export function computeCashflowBalanceDelta(
  txType: CashflowTransactionRecord['tx_type'],
  amount: number,
  explicitAdjustmentDelta?: number,
): number {
  const positive = Math.abs(amount);
  switch (txType) {
    case 'income':
      return roundMoney(positive);
    case 'expense':
    case 'transfer':
    case 'debt_payment':
      return roundMoney(-positive);
    case 'adjustment':
      return roundMoney(explicitAdjustmentDelta ?? positive);
  }
}

export function computeCashflowCycleSummary(params: {
  cycle: PayCycleWindow;
  accounts: CashflowAccountRecord[];
  categories: CashflowCategoryRecord[];
  budgets: CashflowBudgetRecord[];
  cycleTransactions: CashflowTransactionRecord[];
  trendTransactions?: CashflowTransactionRecord[];
  settings: Pick<
    CashflowSettingsRecord,
    'default_currency' | 'monthly_savings_target' | 'payday_start_day'
  >;
  totalOutstandingDebt: number;
  pendingReceiptsCount: number;
}): CashflowCycleSummary {
  const {
    cycle,
    accounts,
    categories,
    budgets,
    cycleTransactions,
    trendTransactions,
    settings,
    totalOutstandingDebt,
    pendingReceiptsCount,
  } = params;

  const activeAccounts = accounts.filter((a) => !a.is_archived);
  const totalLiquidCash = roundMoney(
    activeAccounts.reduce((sum, a) => sum + Number(a.current_balance), 0),
  );
  const netCashPosition = roundMoney(totalLiquidCash - totalOutstandingDebt);

  let cycleIncome = 0;
  let cycleLiquidExpenses = 0;
  let cycleCreditCardExpenses = 0;
  let cycleDebtRepayments = 0;

  const spentByCategoryId = new Map<string, number>();
  const spentByCategoryName = new Map<string, number>();

  for (const tx of cycleTransactions) {
    const amt = Number(tx.amount);
    if (tx.tx_type === 'income') {
      cycleIncome += amt;
    } else if (tx.tx_type === 'expense') {
      if (tx.linked_debt_id && !tx.account_id) {
        cycleCreditCardExpenses += amt;
      } else {
        cycleLiquidExpenses += amt;
      }
      if (tx.category_id) {
        spentByCategoryId.set(tx.category_id, (spentByCategoryId.get(tx.category_id) ?? 0) + amt);
      } else if (tx.category_name) {
        const key = tx.category_name.toLowerCase();
        spentByCategoryName.set(key, (spentByCategoryName.get(key) ?? 0) + amt);
      }
    } else if (tx.tx_type === 'debt_payment') {
      cycleDebtRepayments += amt;
    }
  }

  cycleIncome = roundMoney(cycleIncome);
  cycleLiquidExpenses = roundMoney(cycleLiquidExpenses);
  cycleCreditCardExpenses = roundMoney(cycleCreditCardExpenses);
  const cycleTotalExpenses = roundMoney(cycleLiquidExpenses + cycleCreditCardExpenses);
  cycleDebtRepayments = roundMoney(cycleDebtRepayments);

  const netLiquidCashFlow = roundMoney(cycleIncome - cycleLiquidExpenses - cycleDebtRepayments);
  const netSavings = roundMoney(cycleIncome - cycleTotalExpenses);
  const savingsRatePercent =
    cycleIncome > 0 ? roundMoney((netSavings / cycleIncome) * 100) : null;

  const monthlySavingsTarget = roundMoney(Number(settings.monthly_savings_target ?? 0));
  const savingsTargetProgressPercent =
    monthlySavingsTarget > 0
      ? roundMoney(Math.max(0, (netSavings / monthlySavingsTarget) * 100))
      : null;

  const budgetByCategoryId = new Map<string, number>();
  for (const b of budgets) {
    budgetByCategoryId.set(b.category_id, Number(b.monthly_limit));
  }

  const categoryBreakdown: CategoryBudgetProgress[] = [];
  let totalBudgetLimit = 0;
  let totalBudgetedSpent = 0;

  for (const cat of categories) {
    if (cat.kind !== 'expense' || cat.is_archived) continue;
    const spent = roundMoney(
      (spentByCategoryId.get(cat.id) ?? 0) +
        (spentByCategoryName.get(cat.name.toLowerCase()) ?? 0),
    );
    const limit = budgetByCategoryId.has(cat.id) ? budgetByCategoryId.get(cat.id)! : null;

    if (limit !== null && limit > 0) {
      totalBudgetLimit += limit;
      totalBudgetedSpent += spent;
    }

    if (spent > 0 || (limit !== null && limit > 0)) {
      const remaining = limit !== null ? roundMoney(limit - spent) : null;
      const utilizationPercent =
        limit !== null && limit > 0 ? roundMoney((spent / limit) * 100) : null;
      categoryBreakdown.push({
        categoryId: cat.id,
        categoryName: cat.name,
        categorySlug: cat.slug,
        color: cat.color,
        icon: cat.icon,
        spent,
        monthlyLimit: limit,
        remaining,
        utilizationPercent,
        isOverBudget: limit !== null && limit > 0 && spent > limit,
      });
    }
  }

  categoryBreakdown.sort((a, b) => b.spent - a.spent);

  // Build 6-cycle trend ending at `cycle.cycleKey`
  const allTrendTx = trendTransactions ?? cycleTransactions;
  const trend: CashflowTrendPoint[] = [];
  for (let offset = -5; offset <= 0; offset += 1) {
    const key = shiftCycleKey(cycle.cycleKey, offset);
    const win = computePayCycleWindowFromKey(key, settings.payday_start_day);
    let inc = 0;
    let exp = 0;
    let debtRep = 0;
    for (const tx of allTrendTx) {
      if (tx.tx_date >= win.startDate && tx.tx_date <= win.endDate) {
        if (tx.tx_type === 'income') inc += Number(tx.amount);
        else if (tx.tx_type === 'expense') exp += Number(tx.amount);
        else if (tx.tx_type === 'debt_payment') debtRep += Number(tx.amount);
      }
    }
    trend.push({
      cycleKey: win.cycleKey,
      label: win.label,
      startDate: win.startDate,
      endDate: win.endDate,
      income: roundMoney(inc),
      expenses: roundMoney(exp),
      debtRepayments: roundMoney(debtRep),
      netCashFlow: roundMoney(inc - exp),
    });
  }

  return {
    currency: settings.default_currency || 'THB',
    cycle,
    totalLiquidCash,
    totalOutstandingDebt: roundMoney(totalOutstandingDebt),
    netCashPosition,
    cycleIncome,
    cycleLiquidExpenses,
    cycleCreditCardExpenses,
    cycleTotalExpenses,
    cycleDebtRepayments,
    netLiquidCashFlow,
    netSavings,
    savingsRatePercent,
    monthlySavingsTarget,
    savingsTargetProgressPercent,
    totalBudgetLimit: roundMoney(totalBudgetLimit),
    totalBudgetedSpent: roundMoney(totalBudgetedSpent),
    pendingReceiptsCount,
    categoryBreakdown,
    trend,
  };
}

function parseEmvTlv(payload: string): Map<string, string> {
  const result = new Map<string, string>();
  let idx = 0;
  while (idx + 4 <= payload.length) {
    const tag = payload.slice(idx, idx + 2);
    const lenStr = payload.slice(idx + 2, idx + 4);
    if (!/^\d{2}$/.test(lenStr)) break;
    const len = Number(lenStr);
    const valStart = idx + 4;
    const valEnd = valStart + len;
    if (valEnd > payload.length) break;
    result.set(tag, payload.slice(valStart, valEnd));
    idx = valEnd;
  }
  return result;
}

/**
 * Parses Thai PromptPay / Interbank e-slip Mini-QR EMVCo TLV payloads.
 * Standard Thai slip verification QR format:
 *   Tag 00: nested TLV containing:
 *     Sub-tag 00: API ID (typically "000001")
 *     Sub-tag 01: Sending Bank 3-digit code (e.g. "004" KBank, "014" SCB, "006" KTB)
 *     Sub-tag 02: Unique Transaction Reference ID
 *   Tag 51: Country Code ("TH")
 *   Tag 91: CRC16 checksum
 */
export function parseThaiSlipQrPayload(rawQr: string): ThaiSlipQrInfo {
  const trimmed = rawQr.trim();
  const topLevel = parseEmvTlv(trimmed);
  const tag00 = topLevel.get('00');

  if (!tag00) {
    return {
      rawPayload: trimmed,
      sendingBankCode: null,
      sendingBankName: null,
      providerRefId: null,
      isMiniQr: false,
    };
  }

  const nested = parseEmvTlv(tag00);
  const sendingBankCode = nested.get('01') ?? null;
  const providerRefId = nested.get('02') ?? null;
  const isMiniQr = Boolean(sendingBankCode && providerRefId);
  const provider = sendingBankCode ? findCashflowProviderByBankCode(sendingBankCode) : undefined;

  return {
    rawPayload: trimmed,
    sendingBankCode,
    sendingBankName: provider?.name ?? null,
    providerRefId,
    isMiniQr,
  };
}
