import { z } from 'zod';

export const DEBT_TYPES = ['credit_card', 'cash_card', 'installment', 'personal'] as const;
export const debtTypeSchema = z.enum(DEBT_TYPES);
export type DebtType = z.infer<typeof debtTypeSchema>;

export const DEBT_STATUSES = ['active', 'paid_off', 'closed', 'archived'] as const;
export const debtStatusSchema = z.enum(DEBT_STATUSES);
export type DebtStatus = z.infer<typeof debtStatusSchema>;

export const MIN_PAYMENT_TYPES = ['fixed', 'percent_or_fixed'] as const;
export const minPaymentTypeSchema = z.enum(MIN_PAYMENT_TYPES);
export type MinPaymentType = z.infer<typeof minPaymentTypeSchema>;

export const TRANSACTION_TYPES = [
  'charge',
  'cash_advance',
  'interest',
  'fee',
  'payment',
  'refund',
  'adjustment',
  'installment_conversion',
] as const;
export const transactionTypeSchema = z.enum(TRANSACTION_TYPES);
export type TransactionType = z.infer<typeof transactionTypeSchema>;

export const STATEMENT_STATUSES = ['open', 'unpaid', 'partial', 'paid', 'overdue'] as const;
export const statementStatusSchema = z.enum(STATEMENT_STATUSES);
export type StatementStatus = z.infer<typeof statementStatusSchema>;

export const CARD_STYLES = [
  'slate_navy',
  'cobalt',
  'emerald',
  'teal',
  'obsidian',
  'titanium',
  'silver',
  'gold',
  'amber',
  'crimson',
  'rose',
  'plum',
] as const;
export const cardStyleSchema = z.enum(CARD_STYLES);
export type CardStyle = z.infer<typeof cardStyleSchema>;

export const CARD_NETWORKS = ['visa', 'mastercard', 'jcb', 'unionpay', 'none'] as const;
export const cardNetworkSchema = z.enum(CARD_NETWORKS);
export type CardNetwork = z.infer<typeof cardNetworkSchema>;

export const SOURCE_ACTORS = ['user', 'mcp_oauth', 'mcp_pat'] as const;
export const sourceActorSchema = z.enum(SOURCE_ACTORS);
export type SourceActor = z.infer<typeof sourceActorSchema>;

export const isoDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Must be an ISO date in YYYY-MM-DD format');

export const dayOfMonthSchema = z.number().int().min(1).max(31);

export interface DebtRecord {
  id: string;
  user_id: string;
  parent_debt_id: string | null;
  name: string;
  source: string;
  debt_type: DebtType;
  status: DebtStatus;
  currency: string;
  current_balance: number;
  credit_limit: number | null;
  original_amount: number | null;
  apr: number;
  min_payment_type: MinPaymentType;
  min_payment_value: number;
  min_payment_floor: number;
  statement_day: number | null;
  payment_due_day: number | null;
  total_installments: number | null;
  paid_installments: number | null;
  monthly_installment: number | null;
  start_date: string | null;
  next_due_date: string | null;
  last_four: string | null;
  card_style: CardStyle;
  card_network: CardNetwork;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface DebtTransactionRecord {
  id: string;
  user_id: string;
  debt_id: string;
  statement_id: string | null;
  tx_type: TransactionType;
  amount: number;
  balance_delta: number;
  tx_date: string;
  merchant_or_note: string | null;
  category: string | null;
  source_actor: SourceActor;
  created_at: string;
}

export interface DebtStatementRecord {
  id: string;
  user_id: string;
  debt_id: string;
  cycle_start_date: string | null;
  statement_date: string;
  due_date: string;
  statement_balance: number;
  minimum_due: number;
  amount_paid: number;
  status: StatementStatus;
  created_at: string;
  updated_at: string;
}

export const createDebtSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(100),
  source: z.string().trim().min(1, 'Source / issuer is required').max(100),
  debt_type: debtTypeSchema,
  status: debtStatusSchema.default('active'),
  currency: z.string().trim().min(3).max(6).default('THB'),
  parent_debt_id: z.string().uuid().nullable().optional(),
  current_balance: z.number().min(0).default(0),
  credit_limit: z.number().min(0).nullable().optional(),
  original_amount: z.number().min(0).nullable().optional(),
  apr: z.number().min(0).max(200).default(0),
  min_payment_type: minPaymentTypeSchema.default('percent_or_fixed'),
  min_payment_value: z.number().min(0).default(5),
  min_payment_floor: z.number().min(0).default(500),
  statement_day: dayOfMonthSchema.nullable().optional(),
  payment_due_day: dayOfMonthSchema.nullable().optional(),
  total_installments: z.number().int().min(1).max(360).nullable().optional(),
  paid_installments: z.number().int().min(0).max(360).nullable().optional(),
  monthly_installment: z.number().min(0).nullable().optional(),
  start_date: isoDateSchema.nullable().optional(),
  next_due_date: isoDateSchema.nullable().optional(),
  last_four: z
    .string()
    .trim()
    .regex(/^\d{4}$/, 'Last 4 digits must be 4 numeric characters')
    .nullable()
    .optional(),
  card_style: cardStyleSchema.default('slate_navy'),
  card_network: cardNetworkSchema.default('none'),
  notes: z.string().max(1000).nullable().optional(),
});
export type CreateDebtInput = z.infer<typeof createDebtSchema>;

export const updateDebtSchema = createDebtSchema.partial();
export type UpdateDebtInput = z.infer<typeof updateDebtSchema>;

export const recordTransactionSchema = z.object({
  debt_id: z.string().uuid(),
  statement_id: z.string().uuid().nullable().optional(),
  tx_type: transactionTypeSchema,
  amount: z.number().positive('Amount must be greater than 0'),
  /**
   * Optional sign override used ONLY when tx_type is 'adjustment'
   * ('increase' adds to balance, 'decrease' subtracts from balance).
   */
  adjustment_direction: z.enum(['increase', 'decrease']).optional(),
  tx_date: isoDateSchema.optional(),
  merchant_or_note: z.string().trim().max(240).nullable().optional(),
  category: z.string().trim().max(80).nullable().optional(),
});
export type RecordTransactionInput = z.infer<typeof recordTransactionSchema>;

export const recordPaymentSchema = z.object({
  debt_id: z.string().uuid(),
  statement_id: z.string().uuid().nullable().optional(),
  amount: z.number().positive('Payment amount must be greater than 0'),
  tx_date: isoDateSchema.optional(),
  merchant_or_note: z.string().trim().max(240).nullable().optional(),
});
export type RecordPaymentInput = z.infer<typeof recordPaymentSchema>;

export const closeStatementSchema = z.object({
  debt_id: z.string().uuid(),
  cycle_start_date: isoDateSchema.nullable().optional(),
  statement_date: isoDateSchema,
  due_date: isoDateSchema,
  statement_balance: z.number().min(0),
  minimum_due: z.number().min(0).optional(),
});
export type CloseStatementInput = z.infer<typeof closeStatementSchema>;

export const markCyclePaidSchema = z.object({
  debt_id: z.string().uuid(),
  paid_due_date: isoDateSchema.optional(),
});
export type MarkCyclePaidInput = z.infer<typeof markCyclePaidSchema>;

export const convertToInstallmentSchema = z.object({
  source_debt_id: z.string().uuid(),
  plan_name: z.string().trim().min(1).max(100),
  amount: z.number().positive('Amount must be greater than 0'),
  total_installments: z.number().int().min(2).max(120),
  apr: z.number().min(0).max(100).default(0),
  monthly_installment: z.number().positive().optional(),
  start_date: isoDateSchema.optional(),
  payment_due_day: dayOfMonthSchema.nullable().optional(),
  link_to_parent_card: z.boolean().default(true),
  notes: z.string().max(1000).nullable().optional(),
});
export type ConvertToInstallmentInput = z.infer<typeof convertToInstallmentSchema>;

export const payoffStrategySchema = z.enum(['avalanche', 'snowball']);
export type PayoffStrategy = z.infer<typeof payoffStrategySchema>;

export const payoffSimulationSchema = z.object({
  monthly_budget: z.number().positive('Monthly budget must be greater than 0'),
  strategy: payoffStrategySchema.optional(),
  include_debt_ids: z.array(z.string().uuid()).optional(),
});
export type PayoffSimulationInput = z.infer<typeof payoffSimulationSchema>;
