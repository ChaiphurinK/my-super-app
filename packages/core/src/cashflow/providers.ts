import type { AccountColorToken, CashflowAccountType } from './schemas';

export interface ThaiCashflowProvider {
  id: string;
  name: string;
  shortLabel: string;
  bankCode?: string;
  accountType: CashflowAccountType;
  accentColor: string;
  suggestedColorToken: AccountColorToken;
  suggestedGalleryFolders: readonly string[];
}

/**
 * Curated Thai banks, digital banks, e-wallets, and cash presets shared across Web & Mobile.
 * `bankCode` maps to Bank of Thailand 3-digit codes embedded inside PromptPay e-slip QR payloads.
 */
export const THAI_CASHFLOW_PROVIDERS: readonly ThaiCashflowProvider[] = [
  {
    id: 'kbank',
    name: 'Kasikornbank (K PLUS)',
    shortLabel: 'KBANK',
    bankCode: '004',
    accountType: 'bank',
    accentColor: '#138F2D',
    suggestedColorToken: 'emerald',
    suggestedGalleryFolders: ['K PLUS', 'KPLUS'],
  },
  {
    id: 'scb',
    name: 'SCB (SCB EASY)',
    shortLabel: 'SCB',
    bankCode: '014',
    accountType: 'bank',
    accentColor: '#4E2A84',
    suggestedColorToken: 'plum',
    suggestedGalleryFolders: ['SCB EASY', 'SCBEASY'],
  },
  {
    id: 'ktb',
    name: 'Krungthai (Krungthai NEXT)',
    shortLabel: 'KTB',
    bankCode: '006',
    accountType: 'bank',
    accentColor: '#00A5E3',
    suggestedColorToken: 'cobalt',
    suggestedGalleryFolders: ['Krungthai NEXT', 'KTB'],
  },
  {
    id: 'bbl',
    name: 'Bangkok Bank (Bualuang)',
    shortLabel: 'BBL',
    bankCode: '002',
    accountType: 'bank',
    accentColor: '#1E4598',
    suggestedColorToken: 'cobalt',
    suggestedGalleryFolders: ['Bangkok Bank', 'Bualuang'],
  },
  {
    id: 'bay',
    name: 'Krungsri (KMA)',
    shortLabel: 'BAY',
    bankCode: '025',
    accountType: 'bank',
    accentColor: '#C99700',
    suggestedColorToken: 'gold',
    suggestedGalleryFolders: ['KMA', 'Krungsri'],
  },
  {
    id: 'ttb',
    name: 'ttb (ttb touch)',
    shortLabel: 'TTB',
    bankCode: '011',
    accountType: 'bank',
    accentColor: '#0050F0',
    suggestedColorToken: 'cobalt',
    suggestedGalleryFolders: ['ttb touch', 'ttb'],
  },
  {
    id: 'uob',
    name: 'UOB TMRW',
    shortLabel: 'UOB',
    bankCode: '024',
    accountType: 'bank',
    accentColor: '#00377B',
    suggestedColorToken: 'slate_navy',
    suggestedGalleryFolders: ['UOB TMRW', 'UOB'],
  },
  {
    id: 'gsb',
    name: 'GSB (MyMo)',
    shortLabel: 'GSB',
    bankCode: '030',
    accountType: 'savings',
    accentColor: '#EB198D',
    suggestedColorToken: 'rose',
    suggestedGalleryFolders: ['MyMo', 'GSB'],
  },
  {
    id: 'make-by-kbank',
    name: 'MAKE by KBank',
    shortLabel: 'MAKE',
    bankCode: '004',
    accountType: 'savings',
    accentColor: '#00A859',
    suggestedColorToken: 'teal',
    suggestedGalleryFolders: ['MAKE by KBank', 'MAKE'],
  },
  {
    id: 'dime',
    name: 'Dime! (KKP)',
    shortLabel: 'DIME',
    bankCode: '069',
    accountType: 'savings',
    accentColor: '#00B87C',
    suggestedColorToken: 'emerald',
    suggestedGalleryFolders: ['Dime'],
  },
  {
    id: 'truemoney',
    name: 'TrueMoney Wallet',
    shortLabel: 'TMN',
    accountType: 'e_wallet',
    accentColor: '#F26522',
    suggestedColorToken: 'amber',
    suggestedGalleryFolders: ['TrueMoney', 'TrueMoney Wallet'],
  },
  {
    id: 'line-bk',
    name: 'LINE BK',
    shortLabel: 'LBK',
    bankCode: '004',
    accountType: 'e_wallet',
    accentColor: '#06C755',
    suggestedColorToken: 'emerald',
    suggestedGalleryFolders: ['LINE BK'],
  },
  {
    id: 'shopeepay',
    name: 'ShopeePay',
    shortLabel: 'SPAY',
    accountType: 'e_wallet',
    accentColor: '#EE4D2D',
    suggestedColorToken: 'crimson',
    suggestedGalleryFolders: ['ShopeePay'],
  },
  {
    id: 'cash',
    name: 'Cash on Hand',
    shortLabel: 'CASH',
    accountType: 'cash',
    accentColor: '#00324B',
    suggestedColorToken: 'slate_navy',
    suggestedGalleryFolders: [],
  },
] as const;

export const DEFAULT_SLIP_GALLERY_FOLDER_HINTS: readonly string[] = [
  'K PLUS',
  'SCB EASY',
  'Krungthai NEXT',
  'MAKE by KBank',
  'ttb touch',
  'KMA',
  'MyMo',
  'TrueMoney',
  'Bangkok Bank',
  'UOB TMRW',
  'Screenshots',
] as const;

export function findCashflowProviderByBankCode(bankCode: string): ThaiCashflowProvider | undefined {
  const clean = bankCode.trim();
  if (!clean) return undefined;
  return THAI_CASHFLOW_PROVIDERS.find((p) => p.bankCode === clean);
}

export function findCashflowProviderByName(name: string): ThaiCashflowProvider | undefined {
  const normalized = name.trim().toLowerCase();
  if (!normalized) return undefined;
  return THAI_CASHFLOW_PROVIDERS.find(
    (p) =>
      p.id === normalized ||
      p.shortLabel.toLowerCase() === normalized ||
      p.name.toLowerCase() === normalized ||
      p.name.toLowerCase().includes(normalized),
  );
}
