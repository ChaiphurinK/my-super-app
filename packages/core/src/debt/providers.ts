import type { CardStyle, DebtType } from './schemas';

export interface ThaiCardProvider {
  id: string;
  name: string;
  shortLabel: string;
  category: 'bank' | 'non_bank';
  supports: Array<'credit_card' | 'cash_card'>;
  accentColor: string;
  suggestedCardStyle: CardStyle;
}

/**
 * Curated list of major Thai banks and non-bank credit/cash card issuers.
 * Extend this array anytime to add more built-in providers across Web & Mobile.
 */
export const THAI_CARD_PROVIDERS: readonly ThaiCardProvider[] = [
  // Major Thai Commercial Banks
  {
    id: 'kbank',
    name: 'Kasikornbank (KBank)',
    shortLabel: 'KBANK',
    category: 'bank',
    supports: ['credit_card', 'cash_card'],
    accentColor: '#138F2D',
    suggestedCardStyle: 'emerald',
  },
  {
    id: 'cardx-scb',
    name: 'CardX / SCB',
    shortLabel: 'SCB',
    category: 'bank',
    supports: ['credit_card', 'cash_card'],
    accentColor: '#4E2A84',
    suggestedCardStyle: 'plum',
  },
  {
    id: 'bbl',
    name: 'Bangkok Bank (BBL)',
    shortLabel: 'BBL',
    category: 'bank',
    supports: ['credit_card', 'cash_card'],
    accentColor: '#1E4598',
    suggestedCardStyle: 'cobalt',
  },
  {
    id: 'ktc',
    name: 'KTC (Krungthai Card)',
    shortLabel: 'KTC',
    category: 'bank',
    supports: ['credit_card', 'cash_card'],
    accentColor: '#C8102E',
    suggestedCardStyle: 'crimson',
  },
  {
    id: 'krungsri',
    name: 'Krungsri (BAY)',
    shortLabel: 'BAY',
    category: 'bank',
    supports: ['credit_card', 'cash_card'],
    accentColor: '#C99700',
    suggestedCardStyle: 'gold',
  },
  {
    id: 'krungsri-first-choice',
    name: 'Krungsri First Choice',
    shortLabel: 'KFC',
    category: 'non_bank',
    supports: ['credit_card', 'cash_card'],
    accentColor: '#005BAC',
    suggestedCardStyle: 'cobalt',
  },
  {
    id: 'ttb',
    name: 'ttb (TMBThanachart)',
    shortLabel: 'TTB',
    category: 'bank',
    supports: ['credit_card', 'cash_card'],
    accentColor: '#0050F0',
    suggestedCardStyle: 'cobalt',
  },
  {
    id: 'uob',
    name: 'UOB Thailand',
    shortLabel: 'UOB',
    category: 'bank',
    supports: ['credit_card', 'cash_card'],
    accentColor: '#00377B',
    suggestedCardStyle: 'slate_navy',
  },
  {
    id: 'gsb',
    name: 'GSB (Government Savings Bank)',
    shortLabel: 'GSB',
    category: 'bank',
    supports: ['credit_card', 'cash_card'],
    accentColor: '#EB198D',
    suggestedCardStyle: 'rose',
  },
  {
    id: 'cimb',
    name: 'CIMB Thai',
    shortLabel: 'CIMB',
    category: 'bank',
    supports: ['credit_card', 'cash_card'],
    accentColor: '#790008',
    suggestedCardStyle: 'crimson',
  },
  {
    id: 'icbc',
    name: 'ICBC (Thai)',
    shortLabel: 'ICBC',
    category: 'bank',
    supports: ['credit_card'],
    accentColor: '#B81D24',
    suggestedCardStyle: 'crimson',
  },
  {
    id: 'tisco',
    name: 'TISCO Bank',
    shortLabel: 'TISCO',
    category: 'bank',
    supports: ['cash_card'],
    accentColor: '#0066B3',
    suggestedCardStyle: 'slate_navy',
  },

  // Major Thai Cash Card & Non-Bank Card Issuers
  {
    id: 'umay-plus',
    name: 'Umay+ (EASY BUY)',
    shortLabel: 'UMAY+',
    category: 'non_bank',
    supports: ['cash_card'],
    accentColor: '#004A99',
    suggestedCardStyle: 'slate_navy',
  },
  {
    id: 'aeon',
    name: 'AEON Thana Sinsap',
    shortLabel: 'AEON',
    category: 'non_bank',
    supports: ['credit_card', 'cash_card'],
    accentColor: '#A61C7A',
    suggestedCardStyle: 'plum',
  },
  {
    id: 'promise',
    name: 'Promise (Thailand)',
    shortLabel: 'PRM',
    category: 'non_bank',
    supports: ['cash_card'],
    accentColor: '#008A45',
    suggestedCardStyle: 'emerald',
  },
  {
    id: 'a-money',
    name: 'A money',
    shortLabel: 'AMNY',
    category: 'non_bank',
    supports: ['cash_card'],
    accentColor: '#D95D24',
    suggestedCardStyle: 'amber',
  },
  {
    id: 'line-bk',
    name: 'LINE BK',
    shortLabel: 'LBK',
    category: 'non_bank',
    supports: ['cash_card'],
    accentColor: '#06C755',
    suggestedCardStyle: 'emerald',
  },
  {
    id: 'kashjoy',
    name: 'Kashjoy',
    shortLabel: 'KJOY',
    category: 'non_bank',
    supports: ['cash_card'],
    accentColor: '#E07A16',
    suggestedCardStyle: 'amber',
  },
  {
    id: 'central-the-1',
    name: 'Central The 1 Credit Card',
    shortLabel: 'THE1',
    category: 'non_bank',
    supports: ['credit_card'],
    accentColor: '#B5121B',
    suggestedCardStyle: 'crimson',
  },
  {
    id: 'lotuss',
    name: "Lotus's Money Plus",
    shortLabel: 'LOTUS',
    category: 'non_bank',
    supports: ['credit_card', 'cash_card'],
    accentColor: '#00A79D',
    suggestedCardStyle: 'teal',
  },
] as const;

export function getProvidersForDebtType(debtType: DebtType): ThaiCardProvider[] {
  if (debtType !== 'credit_card' && debtType !== 'cash_card') {
    return [];
  }
  return THAI_CARD_PROVIDERS.filter((p) => p.supports.includes(debtType));
}

export function findProviderByName(sourceName: string): ThaiCardProvider | undefined {
  const normalized = sourceName.trim().toLowerCase();
  if (!normalized) return undefined;
  return THAI_CARD_PROVIDERS.find(
    (p) =>
      p.name.toLowerCase() === normalized ||
      p.shortLabel.toLowerCase() === normalized ||
      p.id === normalized,
  );
}
