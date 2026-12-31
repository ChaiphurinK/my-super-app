const CURRENCY_SYMBOLS: Record<string, string> = {
  THB: '฿',
  USD: '$',
  EUR: '€',
  GBP: '£',
  JPY: '¥',
  SGD: 'S$',
};

export function formatCurrency(
  amount: number,
  currency: string = 'THB',
  options: { decimals?: number; showSign?: boolean } = {},
): string {
  const { decimals = 2, showSign = false } = options;
  const code = currency.toUpperCase();
  const symbol = CURRENCY_SYMBOLS[code] ?? `${code} `;
  const isNegative = amount < 0;
  const abs = Math.abs(amount);
  const formatted = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(abs);

  const prefix = isNegative ? '-' : showSign && amount > 0 ? '+' : '';
  return `${prefix}${symbol}${formatted}`;
}

export function formatPercent(value: number, decimals: number = 1): string {
  return `${value.toFixed(decimals).replace(/\.0$/, '')}%`;
}

export function formatDayOrdinal(day: number | null | undefined): string {
  if (!day) return '—';
  const mod100 = day % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${day}th`;
  switch (day % 10) {
    case 1:
      return `${day}st`;
    case 2:
      return `${day}nd`;
    case 3:
      return `${day}rd`;
    default:
      return `${day}th`;
  }
}

export function formatDebtTypeLabel(debtType: string): string {
  switch (debtType) {
    case 'credit_card':
      return 'Credit Card';
    case 'cash_card':
      return 'Cash Card';
    case 'installment':
      return 'Installment';
    case 'personal':
      return 'Personal';
    default:
      return debtType;
  }
}
