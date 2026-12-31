import type { TransactionType } from './schemas';

export interface ActivityCategory {
  id: string;
  name: string;
  group: 'spending' | 'banking';
  dotColor: string;
}

/**
 * Curated everyday & banking activity categories shared across Web & Mobile.
 * Extend this array anytime to add more built-in categories.
 */
export const DEBT_TRANSACTION_CATEGORIES: readonly ActivityCategory[] = [
  // Everyday Spending
  { id: 'dining', name: 'Dining & Coffee', group: 'spending', dotColor: '#D97706' },
  { id: 'groceries', name: 'Groceries', group: 'spending', dotColor: '#0F6B46' },
  { id: 'transport', name: 'Transport & Transit', group: 'spending', dotColor: '#0284C7' },
  { id: 'shopping', name: 'Shopping', group: 'spending', dotColor: '#7C3AED' },
  { id: 'bills', name: 'Bills & Utilities', group: 'spending', dotColor: '#2563EB' },
  { id: 'subscriptions', name: 'Subscriptions', group: 'spending', dotColor: '#4F46E5' },
  { id: 'health', name: 'Health & Pharmacy', group: 'spending', dotColor: '#0D9488' },
  { id: 'travel', name: 'Travel & Hotel', group: 'spending', dotColor: '#0369A1' },
  { id: 'entertainment', name: 'Entertainment', group: 'spending', dotColor: '#DB2777' },
  { id: 'fuel', name: 'Fuel & EV Charging', group: 'spending', dotColor: '#EA580C' },
  { id: 'education', name: 'Education', group: 'spending', dotColor: '#4338CA' },

  // Banking & Account Activity
  { id: 'cash-withdrawal', name: 'Cash Withdrawal', group: 'banking', dotColor: '#00324B' },
  { id: 'interest', name: 'Interest', group: 'banking', dotColor: '#BA1A1A' },
  { id: 'fee', name: 'Annual / Late Fee', group: 'banking', dotColor: '#B45309' },
  { id: 'refund', name: 'Refund / Cashback', group: 'banking', dotColor: '#0F6B46' },
  { id: 'adjustment', name: 'Balance Adjustment', group: 'banking', dotColor: '#64748B' },
  { id: 'other', name: 'Other', group: 'banking', dotColor: '#72787E' },
] as const;

export function getSuggestedCategoryForTxType(txType: TransactionType): string | undefined {
  switch (txType) {
    case 'cash_advance':
      return 'Cash Withdrawal';
    case 'interest':
      return 'Interest';
    case 'fee':
      return 'Annual / Late Fee';
    case 'refund':
      return 'Refund / Cashback';
    case 'adjustment':
      return 'Balance Adjustment';
    default:
      return undefined;
  }
}

export function findActivityCategory(name: string): ActivityCategory | undefined {
  const normalized = name.trim().toLowerCase();
  if (!normalized) return undefined;
  return DEBT_TRANSACTION_CATEGORIES.find(
    (c) => c.name.toLowerCase() === normalized || c.id === normalized,
  );
}
