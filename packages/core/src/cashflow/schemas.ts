import { z } from 'zod';
import { isoDateSchema } from '../debt/schemas';

export const CASHFLOW_ACCOUNT_TYPES = ['bank', 'e_wallet', 'cash', 'savings'] as const;
export const cashflowAccountTypeSchema = z.enum(CASHFLOW_ACCOUNT_TYPES);
export type CashflowAccountType = z.infer<typeof cashflowAccountTypeSchema>;

export const CASHFLOW_TX_TYPES = [
  'income',
  'expense',
  'transfer',
  'debt_payment',
  'adjustment',
] as const;
export const cashflowTxTypeSchema = z.enum(CASHFLOW_TX_TYPES);
export type CashflowTxType = z.infer<typeof cashflowTxTypeSchema>;

export const CASHFLOW_CATEGORY_KINDS = ['expense', 'income'] as const;
export const cashflowCategoryKindSchema = z.enum(CASHFLOW_CATEGORY_KINDS);
export type CashflowCategoryKind = z.infer<typeof cashflowCategoryKindSchema>;

export const CASHFLOW_SOURCE_ACTORS = [
  'user',
  'mobile_auto',
  'mobile_share',
  'mcp_oauth',
  'mcp_pat',
] as const;
export const cashflowSourceActorSchema = z.enum(CASHFLOW_SOURCE_ACTORS);
export type CashflowSourceActor = z.infer<typeof cashflowSourceActorSchema>;

export const RECEIPT_STATUSES = [
  'pending',
  'approved',
  'auto_posted',
  'discarded',
  'failed',
] as const;
export const receiptStatusSchema = z.enum(RECEIPT_STATUSES);
export type ReceiptStatus = z.infer<typeof receiptStatusSchema>;

export const RECEIPT_INGESTION_CHANNELS = [
  'gallery_background',
  'gallery_manual',
  'share_sheet',
  'camera',
  'web_upload',
] as const;
export const receiptIngestionChannelSchema = z.enum(RECEIPT_INGESTION_CHANNELS);
export type ReceiptIngestionChannel = z.infer<typeof receiptIngestionChannelSchema>;

export const ACCOUNT_COLOR_TOKENS = [
  'slate_navy',
  'emerald',
  'plum',
  'cobalt',
  'gold',
  'crimson',
  'teal',
  'amber',
  'rose',
  'obsidian',
] as const;
export const accountColorTokenSchema = z.enum(ACCOUNT_COLOR_TOKENS);
export type AccountColorToken = z.infer<typeof accountColorTokenSchema>;

export interface CashflowSettingsRecord {
  user_id: string;
  payday_start_day: number;
  monthly_savings_target: number;
  default_currency: string;
  auto_post_receipts: boolean;
  auto_post_min_confidence: number;
  created_at: string;
  updated_at: string;
}

export interface CashflowAccountRecord {
  id: string;
  user_id: string;
  name: string;
  provider: string;
  account_type: CashflowAccountType;
  currency: string;
  current_balance: number;
  last_four: string | null;
  color_token: AccountColorToken;
  is_default: boolean;
  is_archived: boolean;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface CashflowCategoryRecord {
  id: string;
  user_id: string;
  slug: string;
  name: string;
  kind: CashflowCategoryKind;
  icon: string;
  color: string;
  is_system: boolean;
  is_archived: boolean;
  created_at: string;
  updated_at: string;
}

export interface CashflowBudgetRecord {
  id: string;
  user_id: string;
  category_id: string;
  monthly_limit: number;
  created_at: string;
  updated_at: string;
}

export interface ParsedReceiptLineItem {
  description: string;
  amount: number;
}

export interface ParsedReceiptPayload {
  is_receipt: boolean;
  confidence: number;
  tx_type: 'expense' | 'income' | 'transfer' | 'debt_payment';
  amount: number | null;
  currency: string;
  tx_date: string | null;
  merchant_or_note: string | null;
  source_bank_hint: string | null;
  destination_bank_hint: string | null;
  matched_account_id: string | null;
  matched_to_account_id: string | null;
  matched_debt_id: string | null;
  suggested_category_slug: string | null;
  suggested_category_name: string | null;
  provider_ref_id: string | null;
  line_items: ParsedReceiptLineItem[];
  raw_summary: string | null;
}

export interface CashflowReceiptRecord {
  id: string;
  user_id: string;
  status: ReceiptStatus;
  ingestion_channel: ReceiptIngestionChannel;
  image_path: string;
  image_sha256: string;
  provider_ref_id: string | null;
  qr_raw_payload: string | null;
  parsed_payload: ParsedReceiptPayload | null;
  confidence: number;
  device_asset_id: string | null;
  error_message: string | null;
  linked_transaction_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface CashflowTransactionRecord {
  id: string;
  user_id: string;
  tx_type: CashflowTxType;
  account_id: string | null;
  to_account_id: string | null;
  linked_debt_id: string | null;
  linked_debt_tx_id: string | null;
  receipt_id: string | null;
  category_id: string | null;
  category_name: string | null;
  amount: number;
  balance_delta: number;
  tx_date: string;
  merchant_or_note: string | null;
  source_actor: CashflowSourceActor;
  created_at: string;
}

export const createCashflowAccountSchema = z.object({
  name: z.string().trim().min(1, 'Account name is required').max(100),
  provider: z.string().trim().min(1, 'Provider is required').max(100),
  account_type: cashflowAccountTypeSchema,
  currency: z.string().trim().min(3).max(6).default('THB'),
  current_balance: z.number().default(0),
  last_four: z
    .string()
    .regex(/^[0-9]{4}$/, 'Must be 4 digits')
    .nullable()
    .optional(),
  color_token: accountColorTokenSchema.default('slate_navy'),
  is_default: z.boolean().default(false),
  notes: z.string().max(1000).nullable().optional(),
});
export type CreateCashflowAccountInput = z.infer<typeof createCashflowAccountSchema>;

export const updateCashflowAccountSchema = createCashflowAccountSchema
  .partial()
  .extend({
    is_archived: z.boolean().optional(),
  })
  .refine((v) => Object.keys(v).length > 0, { message: 'At least one field must be provided' });
export type UpdateCashflowAccountInput = z.infer<typeof updateCashflowAccountSchema>;

export const createCashflowCategorySchema = z.object({
  name: z.string().trim().min(1, 'Category name is required').max(60),
  slug: z
    .string()
    .trim()
    .min(1)
    .max(60)
    .regex(/^[a-z0-9_-]+$/, 'Slug must be lowercase letters, numbers, hyphens, or underscores')
    .optional(),
  kind: cashflowCategoryKindSchema.default('expense'),
  icon: z.string().trim().min(1).max(40).default('tag'),
  color: z
    .string()
    .trim()
    .regex(/^#[0-9a-fA-F]{6}$/, 'Color must be a 6-digit hex code')
    .default('#00324B'),
});
export type CreateCashflowCategoryInput = z.infer<typeof createCashflowCategorySchema>;

export const updateCashflowCategorySchema = createCashflowCategorySchema
  .partial()
  .extend({
    is_archived: z.boolean().optional(),
  })
  .refine((v) => Object.keys(v).length > 0, { message: 'At least one field must be provided' });
export type UpdateCashflowCategoryInput = z.infer<typeof updateCashflowCategorySchema>;

export const upsertCashflowBudgetSchema = z.object({
  category_id: z.string().uuid(),
  monthly_limit: z.number().min(0),
});
export type UpsertCashflowBudgetInput = z.infer<typeof upsertCashflowBudgetSchema>;

export const updateCashflowSettingsSchema = z
  .object({
    payday_start_day: z.number().int().min(1).max(28).optional(),
    monthly_savings_target: z.number().min(0).optional(),
    default_currency: z.string().trim().min(3).max(6).optional(),
    auto_post_receipts: z.boolean().optional(),
    auto_post_min_confidence: z.number().min(0.5).max(1).optional(),
  })
  .refine((v) => Object.keys(v).length > 0, { message: 'At least one setting must be provided' });
export type UpdateCashflowSettingsInput = z.infer<typeof updateCashflowSettingsSchema>;

export const recordCashflowTransactionSchema = z
  .object({
    tx_type: cashflowTxTypeSchema,
    account_id: z.string().uuid().nullable().optional(),
    to_account_id: z.string().uuid().nullable().optional(),
    linked_debt_id: z.string().uuid().nullable().optional(),
    statement_id: z.string().uuid().nullable().optional(),
    receipt_id: z.string().uuid().nullable().optional(),
    category_id: z.string().uuid().nullable().optional(),
    category_name: z.string().trim().max(80).nullable().optional(),
    amount: z.number().positive('Amount must be greater than 0'),
    balance_delta: z.number().optional(),
    tx_date: isoDateSchema.optional(),
    merchant_or_note: z.string().trim().max(300).nullable().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.tx_type === 'transfer') {
      if (!data.account_id) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['account_id'],
          message: 'Source account is required for transfers',
        });
      }
      if (!data.to_account_id) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['to_account_id'],
          message: 'Destination account is required for transfers',
        });
      }
      if (data.account_id && data.to_account_id && data.account_id === data.to_account_id) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['to_account_id'],
          message: 'Destination account must differ from source account',
        });
      }
    } else if (data.tx_type === 'expense') {
      const hasAccount = Boolean(data.account_id);
      const hasDebt = Boolean(data.linked_debt_id);
      if (!hasAccount && !hasDebt) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['account_id'],
          message: 'Expense requires either a liquid account or a linked credit/cash card',
        });
      }
      if (hasAccount && hasDebt) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['linked_debt_id'],
          message: 'Choose either a liquid account or a credit/cash card, not both',
        });
      }
    } else if (data.tx_type === 'debt_payment') {
      if (!data.account_id) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['account_id'],
          message: 'Source bank/wallet account is required for a debt payment',
        });
      }
    } else if (data.tx_type === 'income' || data.tx_type === 'adjustment') {
      if (!data.account_id) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['account_id'],
          message: 'Account is required',
        });
      }
    }
  });
export type RecordCashflowTransactionInput = z.infer<typeof recordCashflowTransactionSchema>;

export const parsedReceiptSchema = z.object({
  is_receipt: z.boolean().default(true),
  confidence: z.number().min(0).max(1).default(0),
  tx_type: z.enum(['expense', 'income', 'transfer', 'debt_payment']).default('expense'),
  amount: z.number().positive().nullable().default(null),
  currency: z.string().trim().min(3).max(6).default('THB'),
  tx_date: isoDateSchema.nullable().default(null),
  merchant_or_note: z.string().trim().max(300).nullable().default(null),
  source_bank_hint: z.string().trim().max(100).nullable().default(null),
  destination_bank_hint: z.string().trim().max(100).nullable().default(null),
  matched_account_id: z.string().uuid().nullable().default(null),
  matched_to_account_id: z.string().uuid().nullable().default(null),
  matched_debt_id: z.string().uuid().nullable().default(null),
  suggested_category_slug: z.string().trim().max(60).nullable().default(null),
  suggested_category_name: z.string().trim().max(80).nullable().default(null),
  provider_ref_id: z.string().trim().max(120).nullable().default(null),
  line_items: z
    .array(
      z.object({
        description: z.string().trim().min(1).max(150),
        amount: z.number(),
      }),
    )
    .default([]),
  raw_summary: z.string().trim().max(500).nullable().default(null),
});

export const approveReceiptSchema = z.object({
  tx_type: z.enum(['income', 'expense', 'transfer', 'debt_payment']).optional(),
  account_id: z.string().uuid().nullable().optional(),
  to_account_id: z.string().uuid().nullable().optional(),
  linked_debt_id: z.string().uuid().nullable().optional(),
  statement_id: z.string().uuid().nullable().optional(),
  category_id: z.string().uuid().nullable().optional(),
  category_name: z.string().trim().max(80).nullable().optional(),
  amount: z.number().positive().optional(),
  tx_date: isoDateSchema.optional(),
  merchant_or_note: z.string().trim().max(300).nullable().optional(),
});
export type ApproveReceiptInput = z.infer<typeof approveReceiptSchema>;

export const checkReceiptHashesSchema = z.object({
  hashes: z.array(z.string().trim().min(16).max(128)).max(500),
});
export type CheckReceiptHashesInput = z.infer<typeof checkReceiptHashesSchema>;

export function formatCashflowAccountTypeLabel(type: CashflowAccountType): string {
  switch (type) {
    case 'bank':
      return 'Bank Account';
    case 'e_wallet':
      return 'E-Wallet';
    case 'cash':
      return 'Cash';
    case 'savings':
      return 'Savings';
  }
}

export function formatCashflowTxTypeLabel(type: CashflowTxType): string {
  switch (type) {
    case 'income':
      return 'Income';
    case 'expense':
      return 'Expense';
    case 'transfer':
      return 'Transfer';
    case 'debt_payment':
      return 'Debt Payment';
    case 'adjustment':
      return 'Adjustment';
  }
}
