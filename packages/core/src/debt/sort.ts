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

export function sortDebts<T extends SortableDebtItem>(
  debts: readonly T[],
  sortBy: DebtSortKey,
  direction: SortDirection = 'asc',
): T[] {
  if (sortBy === 'default') {
    return direction === 'asc' ? [...debts] : [...debts].reverse();
  }

  const mult = direction === 'asc' ? 1 : -1;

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
        // Paid / inactive cards always sink below active unpaid due items when sorting by Due In
        const aRank = a.cycleStatus === 'paid' || a.cycleStatus === 'inactive' ? 1 : 0;
        const bRank = b.cycleStatus === 'paid' || b.cycleStatus === 'inactive' ? 1 : 0;
        if (aRank !== bRank) return aRank - bRank;

        const aDays = a.cycleDates.daysUntilDue;
        const bDays = b.cycleDates.daysUntilDue;
        if (aDays === null && bDays === null) return 0;
        if (aDays === null) return 1;
        if (bDays === null) return -1;
        const diff = aDays - bDays;
        if (diff !== 0) return diff * mult;
        return b.estimatedMinimumPayment - a.estimatedMinimumPayment;
      }
    }
  });
}
