import type { CashflowCategoryKind } from './schemas';

export interface DefaultCashflowCategory {
  slug: string;
  name: string;
  kind: CashflowCategoryKind;
  icon: string;
  color: string;
}

/**
 * Default Thai-friendly Cash Flow categories seeded idempotently per user.
 */
export const DEFAULT_CASHFLOW_CATEGORIES: readonly DefaultCashflowCategory[] = [
  // Everyday Expense Categories
  { slug: 'food-dining', name: 'Food & Dining', kind: 'expense', icon: 'utensils', color: '#D97706' },
  { slug: 'coffee-drinks', name: 'Coffee & Drinks', kind: 'expense', icon: 'coffee', color: '#92400E' },
  { slug: 'delivery', name: 'Grab / Food Delivery', kind: 'expense', icon: 'bike', color: '#16A34A' },
  { slug: 'groceries', name: 'Groceries & 7-Eleven', kind: 'expense', icon: 'shopping-basket', color: '#0F6B46' },
  { slug: 'transport', name: 'BTS / MRT & Transport', kind: 'expense', icon: 'train-front', color: '#0284C7' },
  { slug: 'fuel-toll', name: 'Fuel, EV & Toll', kind: 'expense', icon: 'fuel', color: '#EA580C' },
  { slug: 'housing-rent', name: 'Housing & Rent', kind: 'expense', icon: 'home', color: '#00324B' },
  { slug: 'bills-utilities', name: 'Bills & Utilities', kind: 'expense', icon: 'zap', color: '#2563EB' },
  { slug: 'shopping', name: 'Shopping & Online', kind: 'expense', icon: 'shopping-bag', color: '#7C3AED' },
  { slug: 'health', name: 'Health & Pharmacy', kind: 'expense', icon: 'heart-pulse', color: '#0D9488' },
  { slug: 'subscriptions', name: 'Subscriptions', kind: 'expense', icon: 'repeat', color: '#4F46E5' },
  { slug: 'entertainment', name: 'Entertainment', kind: 'expense', icon: 'film', color: '#DB2777' },
  { slug: 'travel', name: 'Travel & Hotel', kind: 'expense', icon: 'plane', color: '#0369A1' },
  { slug: 'family-giving', name: 'Family & Giving', kind: 'expense', icon: 'gift', color: '#E11D48' },
  { slug: 'education', name: 'Education & Books', kind: 'expense', icon: 'book-open', color: '#4338CA' },
  { slug: 'other-expense', name: 'Other Expense', kind: 'expense', icon: 'tag', color: '#64748B' },

  // Income Categories
  { slug: 'salary', name: 'Salary', kind: 'income', icon: 'briefcase', color: '#0F6B46' },
  { slug: 'bonus', name: 'Bonus', kind: 'income', icon: 'sparkles', color: '#0D9488' },
  { slug: 'freelance', name: 'Freelance & Side Income', kind: 'income', icon: 'laptop', color: '#0284C7' },
  { slug: 'investment', name: 'Dividends & Interest', kind: 'income', icon: 'trending-up', color: '#7C3AED' },
  { slug: 'refund-cashback', name: 'Refund & Cashback', kind: 'income', icon: 'rotate-ccw', color: '#2563EB' },
  { slug: 'other-income', name: 'Other Income', kind: 'income', icon: 'wallet', color: '#475569' },
] as const;

export function slugifyCategoryName(name: string): string {
  const slug = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug || `cat-${Date.now()}`;
}
