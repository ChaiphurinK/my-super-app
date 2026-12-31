import { z } from 'zod';
import {
  cardNetworkSchema,
  cardStyleSchema,
  comparePayoffStrategies,
  dayOfMonthSchema,
  debtStatusSchema,
  debtTypeSchema,
  isoDateSchema,
  minPaymentTypeSchema,
  payoffStrategySchema,
  simulatePayoff,
  transactionTypeSchema,
  type SourceActor,
} from '@superapp/core';
import type { SuperAppToolDefinition } from '../types';

function actorFromAuth(authMethod: 'oauth' | 'pat'): SourceActor {
  return authMethod === 'oauth' ? 'mcp_oauth' : 'mcp_pat';
}

// Helper to preserve strong typing per tool while storing in a heterogeneous array
function defineTool<TShape extends z.ZodRawShape>(
  tool: SuperAppToolDefinition<TShape>,
): SuperAppToolDefinition<z.ZodRawShape> {
  return tool as unknown as SuperAppToolDefinition<z.ZodRawShape>;
}

export const debtTools: SuperAppToolDefinition<z.ZodRawShape>[] = [
  defineTool({
    name: 'debt_get_summary',
    module: 'debt-tracker',
    title: 'Get Debt Portfolio Summary',
    description:
      'Returns the overall debt portfolio summary in THB (or primary currency): total outstanding debt, monthly minimum obligations, credit utilization across cards/cash cards, breakdown by debt type, and overdue / due-within-7-days totals.',
    inputShape: {},
    readOnly: true,
    destructive: false,
    idempotent: true,
    requiredScope: 'mcp:read',
    execute: async (_args, ctx) => {
      const summary = await ctx.debtRepo.getPortfolioSummary(ctx.userId);
      return { summary };
    },
  }),

  defineTool({
    name: 'debt_list',
    module: 'debt-tracker',
    title: 'List Debt Accounts',
    description:
      'Lists tracked debt accounts (credit cards, cash cards, installments, personal debts) with computed available credit (accounting for linked installment holds), utilization %, estimated minimum payment, next due date, and cycle status.',
    inputShape: {
      debt_type: debtTypeSchema.optional().describe('Filter by debt type'),
      status: debtStatusSchema.optional().describe('Filter by status (default shows all)'),
      source: z.string().optional().describe('Filter by bank/issuer/person name or account name'),
    },
    readOnly: true,
    destructive: false,
    idempotent: true,
    requiredScope: 'mcp:read',
    execute: async (args, ctx) => {
      const debts = await ctx.debtRepo.listDebts(ctx.userId, {
        debtType: args.debt_type,
        status: args.status,
        source: args.source,
      });
      return { count: debts.length, debts };
    },
  }),

  defineTool({
    name: 'debt_get_detail',
    module: 'debt-tracker',
    title: 'Get Debt Account Detail',
    description:
      'Returns a complete banking-app view of a single debt account: balance, credit limit, available credit, linked installments, recent ledger transactions, and monthly statement history.',
    inputShape: {
      debt_id: z.string().uuid().describe('UUID of the debt account'),
    },
    readOnly: true,
    destructive: false,
    idempotent: true,
    requiredScope: 'mcp:read',
    execute: async (args, ctx) => {
      const detail = await ctx.debtRepo.getDebtDetail(ctx.userId, args.debt_id);
      if (!detail) {
        throw new Error(`Debt account ${args.debt_id} not found`);
      }
      return { ...detail };
    },
  }),

  defineTool({
    name: 'debt_get_upcoming_dues',
    module: 'debt-tracker',
    title: 'Get Upcoming Due Dates & Statement Dates',
    description:
      'Lists upcoming payment due dates and statement closing dates across all active debt accounts within the specified number of days (default 30).',
    inputShape: {
      days_ahead: z.number().int().min(1).max(365).default(30).describe('Days ahead to look'),
    },
    readOnly: true,
    destructive: false,
    idempotent: true,
    requiredScope: 'mcp:read',
    execute: async (args, ctx) => {
      const obligations = await ctx.debtRepo.getUpcomingObligations(ctx.userId, args.days_ahead);
      return { count: obligations.length, obligations };
    },
  }),

  defineTool({
    name: 'debt_create',
    module: 'debt-tracker',
    title: 'Create Debt Account',
    description:
      'Creates a new tracked debt account: credit_card, cash_card, installment (standalone or linked to a parent card via parent_debt_id), or personal debt.',
    inputShape: {
      name: z.string().min(1).max(100).describe('Account display name, e.g. KBank Platinum'),
      source: z.string().min(1).max(100).describe('Bank, issuer, or person name'),
      debt_type: debtTypeSchema.describe('credit_card | cash_card | installment | personal'),
      currency: z.string().min(3).max(6).default('THB'),
      parent_debt_id: z
        .string()
        .uuid()
        .nullable()
        .optional()
        .describe('Optional parent credit/cash card UUID for card-linked installments'),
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
        .regex(/^\d{4}$/)
        .nullable()
        .optional()
        .describe('Optional last 4 digits for card display'),
      card_style: cardStyleSchema.default('slate_navy'),
      card_network: cardNetworkSchema.default('none'),
      notes: z.string().max(1000).nullable().optional(),
    },
    readOnly: false,
    destructive: false,
    requiredScope: 'mcp:write',
    execute: async (args, ctx) => {
      const debt = await ctx.debtRepo.createDebt(ctx.userId, {
        ...args,
        status: 'active',
      });
      return { debt };
    },
  }),

  defineTool({
    name: 'debt_update',
    module: 'debt-tracker',
    title: 'Update Debt Account',
    description:
      'Updates properties of an existing debt account such as credit limit, APR, statement day, payment due day, minimum payment rule, card finish, status, or notes.',
    inputShape: {
      debt_id: z.string().uuid(),
      name: z.string().min(1).max(100).optional(),
      source: z.string().min(1).max(100).optional(),
      status: debtStatusSchema.optional(),
      current_balance: z.number().min(0).optional(),
      credit_limit: z.number().min(0).nullable().optional(),
      apr: z.number().min(0).max(200).optional(),
      min_payment_type: minPaymentTypeSchema.optional(),
      min_payment_value: z.number().min(0).optional(),
      min_payment_floor: z.number().min(0).optional(),
      statement_day: dayOfMonthSchema.nullable().optional(),
      payment_due_day: dayOfMonthSchema.nullable().optional(),
      total_installments: z.number().int().min(1).max(360).nullable().optional(),
      paid_installments: z.number().int().min(0).max(360).nullable().optional(),
      monthly_installment: z.number().min(0).nullable().optional(),
      next_due_date: isoDateSchema.nullable().optional(),
      last_four: z
        .string()
        .regex(/^\d{4}$/)
        .nullable()
        .optional(),
      card_style: cardStyleSchema.optional(),
      card_network: cardNetworkSchema.optional(),
      notes: z.string().max(1000).nullable().optional(),
    },
    readOnly: false,
    destructive: false,
    requiredScope: 'mcp:write',
    execute: async (args, ctx) => {
      const { debt_id, ...patch } = args;
      const debt = await ctx.debtRepo.updateDebt(ctx.userId, debt_id, patch);
      return { debt };
    },
  }),

  defineTool({
    name: 'debt_record_payment',
    module: 'debt-tracker',
    title: 'Record Debt Payment',
    description:
      'Logs a payment against a debt account, atomically reducing the balance, incrementing paid installments (for installment plans), and updating statement paid progress if statement_id is provided.',
    inputShape: {
      debt_id: z.string().uuid().describe('UUID of the debt account'),
      amount: z.number().positive().describe('Payment amount (positive number)'),
      tx_date: isoDateSchema.optional().describe('Payment date YYYY-MM-DD (defaults to today)'),
      statement_id: z
        .string()
        .uuid()
        .nullable()
        .optional()
        .describe('Optional statement UUID to apply this payment against'),
      merchant_or_note: z
        .string()
        .max(240)
        .nullable()
        .optional()
        .describe('Optional note, e.g. Paid via K PLUS'),
    },
    readOnly: false,
    destructive: false,
    requiredScope: 'mcp:write',
    execute: async (args, ctx) => {
      const result = await ctx.debtRepo.recordTransaction(
        ctx.userId,
        {
          debt_id: args.debt_id,
          statement_id: args.statement_id,
          tx_type: 'payment',
          amount: args.amount,
          tx_date: args.tx_date,
          merchant_or_note: args.merchant_or_note ?? 'Payment recorded',
          category: 'payment',
        },
        actorFromAuth(ctx.authMethod),
      );
      return { ...result };
    },
  }),

  defineTool({
    name: 'debt_record_transaction',
    module: 'debt-tracker',
    title: 'Record Debt Activity / Transaction',
    description:
      'Logs banking activity on a debt account: charge, cash_advance, interest, fee, refund, or balance adjustment. Automatically updates current_balance.',
    inputShape: {
      debt_id: z.string().uuid(),
      tx_type: transactionTypeSchema.describe(
        'charge | cash_advance | interest | fee | payment | refund | adjustment | installment_conversion',
      ),
      amount: z.number().positive().describe('Positive transaction amount'),
      adjustment_direction: z
        .enum(['increase', 'decrease'])
        .optional()
        .describe('Used only when tx_type is adjustment'),
      tx_date: isoDateSchema.optional(),
      statement_id: z.string().uuid().nullable().optional(),
      merchant_or_note: z.string().max(240).nullable().optional(),
      category: z.string().max(80).nullable().optional(),
    },
    readOnly: false,
    destructive: false,
    requiredScope: 'mcp:write',
    execute: async (args, ctx) => {
      const result = await ctx.debtRepo.recordTransaction(
        ctx.userId,
        args,
        actorFromAuth(ctx.authMethod),
      );
      return { ...result };
    },
  }),

  defineTool({
    name: 'debt_close_statement',
    module: 'debt-tracker',
    title: 'Close Monthly Statement',
    description:
      'Snapshots a monthly billing statement for a credit card or cash card with statement_date, due_date, statement_balance, and minimum_due.',
    inputShape: {
      debt_id: z.string().uuid(),
      cycle_start_date: isoDateSchema.nullable().optional(),
      statement_date: isoDateSchema,
      due_date: isoDateSchema,
      statement_balance: z.number().min(0),
      minimum_due: z.number().min(0).optional(),
    },
    readOnly: false,
    destructive: false,
    requiredScope: 'mcp:write',
    execute: async (args, ctx) => {
      const statement = await ctx.debtRepo.closeStatement(ctx.userId, args);
      return { statement };
    },
  }),

  defineTool({
    name: 'debt_mark_cycle_paid',
    module: 'debt-tracker',
    title: 'Mark Current Billing Cycle Paid',
    description:
      'Marks the current billing cycle as paid WITHOUT changing current_balance (ideal when a card was already paid ahead of its due date or before import). Clears Due Within 7 Days, flips badge to Paid for the cycle, and advances next_due_date to next month.',
    inputShape: {
      debt_id: z.string().uuid().describe('UUID of the debt account'),
      paid_due_date: isoDateSchema
        .optional()
        .describe('Optional due date (YYYY-MM-DD) of the cycle being marked paid'),
    },
    readOnly: false,
    destructive: false,
    requiredScope: 'mcp:write',
    execute: async (args, ctx) => {
      const result = await ctx.debtRepo.markCyclePaid(ctx.userId, args);
      return { ...result };
    },
  }),

  defineTool({
    name: 'debt_convert_to_installment',
    module: 'debt-tracker',
    title: 'Convert Balance to Installment Plan',
    description:
      'Converts part or all of a credit card or cash card balance into an installment plan (linked to the parent card by default so available credit still reflects the hold) and records the offsetting balance reduction.',
    inputShape: {
      source_debt_id: z.string().uuid().describe('UUID of the source credit/cash card'),
      plan_name: z.string().min(1).max(100).describe('Name of the installment plan'),
      amount: z.number().positive().describe('Principal amount to convert'),
      total_installments: z.number().int().min(2).max(120),
      apr: z.number().min(0).max(100).default(0),
      monthly_installment: z.number().positive().optional(),
      start_date: isoDateSchema.optional(),
      payment_due_day: dayOfMonthSchema.nullable().optional(),
      link_to_parent_card: z.boolean().default(true),
      notes: z.string().max(1000).nullable().optional(),
    },
    readOnly: false,
    destructive: false,
    requiredScope: 'mcp:write',
    execute: async (args, ctx) => {
      const result = await ctx.debtRepo.convertToInstallment(
        ctx.userId,
        args,
        actorFromAuth(ctx.authMethod),
      );
      return { ...result };
    },
  }),

  defineTool({
    name: 'debt_simulate_payoff',
    module: 'debt-tracker',
    title: 'Simulate Debt Payoff Strategy',
    description:
      'Runs an Avalanche (highest APR first) and/or Snowball (smallest balance first) payoff simulation for a given monthly budget, returning debt-free date, total interest paid, and interest saved vs. minimums.',
    inputShape: {
      monthly_budget: z.number().positive().describe('Total monthly budget allocated to debt payoff'),
      strategy: payoffStrategySchema
        .optional()
        .describe('Specify avalanche or snowball, or omit to compare both side-by-side'),
      include_debt_ids: z.array(z.string().uuid()).optional(),
    },
    readOnly: true,
    destructive: false,
    idempotent: true,
    requiredScope: 'mcp:read',
    execute: async (args, ctx) => {
      const allActive = await ctx.debtRepo.listDebts(ctx.userId, { status: 'active' });
      const targetDebts = args.include_debt_ids?.length
        ? allActive.filter((d) => args.include_debt_ids!.includes(d.id))
        : allActive;

      if (args.strategy) {
        const simulation = simulatePayoff(targetDebts, args.monthly_budget, args.strategy);
        return { simulation };
      }
      const comparison = comparePayoffStrategies(targetDebts, args.monthly_budget);
      return { comparison };
    },
  }),

  defineTool({
    name: 'debt_delete_transaction',
    module: 'debt-tracker',
    title: 'Delete Debt Transaction',
    description:
      'DESTRUCTIVE: Permanently deletes a ledger transaction and recalculates the affected debt balance and statement progress. Requires confirm: true after confirming with the user.',
    inputShape: {
      transaction_id: z.string().uuid(),
      confirm: z
        .boolean()
        .describe('Must be true to execute this destructive deletion after user confirmation'),
    },
    readOnly: false,
    destructive: true,
    requiredScope: 'mcp:write',
    execute: async (args, ctx) => {
      if (!args.confirm) {
        throw new Error(
          'Confirmation required: ask the user to confirm before calling debt_delete_transaction with confirm=true.',
        );
      }
      const result = await ctx.debtRepo.deleteTransaction(ctx.userId, args.transaction_id);
      return { ...result };
    },
  }),

  defineTool({
    name: 'debt_delete',
    module: 'debt-tracker',
    title: 'Delete Debt Account',
    description:
      'DESTRUCTIVE: Permanently deletes a debt account along with its ledger transactions and monthly statements. Requires confirm: true after confirming with the user.',
    inputShape: {
      debt_id: z.string().uuid(),
      confirm: z
        .boolean()
        .describe('Must be true to execute this destructive deletion after user confirmation'),
    },
    readOnly: false,
    destructive: true,
    requiredScope: 'mcp:write',
    execute: async (args, ctx) => {
      if (!args.confirm) {
        throw new Error(
          'Confirmation required: ask the user to confirm before calling debt_delete with confirm=true.',
        );
      }
      const result = await ctx.debtRepo.deleteDebt(ctx.userId, args.debt_id);
      return { ...result };
    },
  }),
];
