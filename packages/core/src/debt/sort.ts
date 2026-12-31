import type { DebtRecord } from './schemas';
import type { CreditAvailability, CycleDates, CycleStatus } from './calculations';

export type DebtSortKey =
  | 'default'
  | 'due_in'
  | 'provider'
  | 'name'
  | 'balance'
  | 'utilization'
  | 'min_payment';

export type SortDirection = 'asc' | 'desc';

export interface SortableDebtItem
  extends Pick<DebtRecord, 'id' | 'name' | 'source' | 'current_balance' | 'created_at'> {
  creditAvailability: Pick<CreditAvailability, 'utilizationPercent'>;
  estimatedMinimumPayment: number;
  cycleDates: Pick<CycleDates, 'daysUntilDue'>;
  cycleStatus: CycleStatus;
}

export const DEBT_SORT_OPTIONS: ReadonlyArray<{
  key: DebtSortKey;
  label: string;
  defaultDirection: SortDirection;
}> = [
  { key: 'default', label: 'Default', defaultDirection: 'asc' },
  { key: 'due_in', label: 'Due In', defaultDirection: 'asc' },
  { key: 'provider', label: 'Provider / Bank', defaultDirection: 'asc' },
  { key: 'name', label: 'Card Name', defaultDirection: 'asc' },
  { key: 'balance', label: 'Balance', defaultDirection: 'desc' },
  { key: 'min_payment', label: 'Monthly Min', defaultDirection: 'desc' },
  { key: 'utilization', label: 'Utilization %', defaultDirection: 'desc' },
];

function compareByDueDate(
  a: Pick<SortableDebtItem, 'cycleDates' | 'name'>,
  b: Pick<SortableDebtItem, 'cycleDates' | 'name'>,
  mult: number = 1,
): number {
  const aDays = a.cycleDates.daysUntilDue;
  const bDays = b.cycleDates.daysUntilDue;
  if (aDays === null && bDays === null) {
    return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
  }
  if (aDays === null) return 1;
  if (bDays === null) return -1;
  const diff = aDays - bDays;
  if (diff !== 0) return diff * mult;
  return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
}

export function sortDebts<T extends SortableDebtItem>(
  debts: readonly T[],
  sortBy: DebtSortKey,
  direction: SortDirection = 'asc',
): T[] {
  const mult = direction === 'asc' ? 1 : -1;

  if (sortBy === 'default') {
    const base = direction === 'asc' ? [...debts] : [...debts].reverse();
    const withBalance = base.filter((d) => d.current_balance > 0);
    const zeroBalance = base
      .filter((d) => d.current_balance <= 0)
      .sort((a, b) => compareByDueDate(a, b, 1));
    return [...withBalance, ...zeroBalance];
  }

  return [...debts].sort((a, b) => {
    switch (sortBy) {
      case 'provider': {
        const cmp = a.source.localeCompare(b.source, undefined, { sensitivity: 'base' });
        if (cmp !== 0) return cmp * mult;
        return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
      }

      case 'name': {
        return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }) * mult;
      }

      case 'balance': {
        const diff = a.current_balance - b.current_balance;
        if (diff !== 0) return diff * mult;
        return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
      }

      case 'min_payment': {
        const diff = a.estimatedMinimumPayment - b.estimatedMinimumPayment;
        if (diff !== 0) return diff * mult;
        return b.current_balance - a.current_balance;
      }

      case 'utilization': {
        const aVal = a.creditAvailability.utilizationPercent;
        const bVal = b.creditAvailability.utilizationPercent;
        if (aVal === null && bVal === null) return 0;
        if (aVal === null) return 1; // Always keep non-limit accounts at bottom
        if (bVal === null) return -1;
        const diff = aVal - bVal;
        if (diff !== 0) return diff * mult;
        return b.current_balance - a.current_balance;
      }

      case 'due_in': {
        // Tier 0: Active unpaid cards with balance > 0
        // Tier 1: Paid-for-cycle cards with balance > 0
        // Tier 2: Zero-balance (0 THB) or inactive cards — always at bottom, sorted by due date
        const rankOf = (item: SortableDebtItem) => {
          if (item.current_balance <= 0 || item.cycleStatus === 'inactive') return 2;
          if (item.cycleStatus === 'paid') return 1;
          return 0;
        };
        const aRank = rankOf(a);
        const bRank = rankOf(b);
        if (aRank !== bRank) return aRank - bRank;

        // Zero-balance tier always sorts ascending by due date
        const tierMult = aRank === 2 ? 1 : mult;
        const dueCmp = compareByDueDate(a, b, tierMult);
        if (dueCmp !== 0) return dueCmp;
        return b.estimatedMinimumPayment - a.estimatedMinimumPayment;
      }
    }
  });
}
