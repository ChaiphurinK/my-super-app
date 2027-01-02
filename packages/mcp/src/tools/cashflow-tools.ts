import { z } from 'zod';
import {
  accountColorTokenSchema,
  cashflowAccountTypeSchema,
  cashflowTxTypeSchema,
  isoDateSchema,
  receiptStatusSchema,
  type CashflowSourceActor,
} from '@superapp/core';
import type { SuperAppToolDefinition } from '../types';

function actorFromAuth(authMethod: 'oauth' | 'pat'): CashflowSourceActor {
  return authMethod === 'oauth' ? 'mcp_oauth' : 'mcp_pat';
}

function defineTool<TShape extends z.ZodRawShape>(
  tool: SuperAppToolDefinition<TShape>,
): SuperAppToolDefinition<z.ZodRawShape> {
  return tool as unknown as SuperAppToolDefinition<z.ZodRawShape>;
}

export const cashflowTools: SuperAppToolDefinition<z.ZodRawShape>[] = [
  defineTool({
    name: 'cashflow_get_summary',
    module: 'cashflow',
    title: 'Get Cash Flow Cycle Summary',
    description:
      'Returns the pay-cycle Cash Flow summary in THB: total liquid cash, total debt, net cash position, cycle income, everyday & credit-card expenses, debt repayments, savings rate, budget progress, 6-cycle trend, and pending receipt count.',
    inputShape: {
      cycle_key: z
        .string()
        .regex(/^\d{4}-\d{2}$/)
        .optional()
        .describe('Optional pay cycle key in YYYY-MM format (defaults to current cycle)'),
    },
    readOnly: true,
    destructive: false,
    idempotent: true,
    requiredScope: 'mcp:read',
    execute: async (args, ctx) => {
      const summary = await ctx.cashflowRepo.getCycleSummary(ctx.userId, {
        cycleKey: args.cycle_key,
      });
      return { summary };
    },
  }),

  defineTool({
    name: 'cashflow_list_accounts',
    module: 'cashflow',
    title: 'List Cash Flow Accounts & Wallets',
    description:
      'Lists tracked liquid money accounts (bank accounts, e-wallets, savings, and cash) with their current balances.',
    inputShape: {
      include_archived: z.boolean().default(false).describe('Include archived accounts'),
    },
    readOnly: true,
    destructive: false,
    idempotent: true,
    requiredScope: 'mcp:read',
    execute: async (args, ctx) => {
      const accounts = await ctx.cashflowRepo.listAccounts(ctx.userId, args.include_archived);
      return { count: accounts.length, accounts };
    },
  }),

  defineTool({
    name: 'cashflow_list_transactions',
    module: 'cashflow',
    title: 'List Cash Flow Transactions',
    description:
      'Lists income, expenses, internal transfers, debt repayments, and adjustments with optional filters for date range, type, account, category, or search term.',
    inputShape: {
      start_date: isoDateSchema.optional().describe('Inclusive start date YYYY-MM-DD'),
      end_date: isoDateSchema.optional().describe('Inclusive end date YYYY-MM-DD'),
      tx_type: cashflowTxTypeSchema.optional().describe('Filter by transaction type'),
      account_id: z.string().uuid().optional().describe('Filter by liquid account UUID'),
      category_id: z.string().uuid().optional().describe('Filter by category UUID'),
      search: z.string().max(100).optional().describe('Search merchant, note, or category name'),
      limit: z.number().int().min(1).max(200).default(50),
    },
    readOnly: true,
    destructive: false,
    idempotent: true,
    requiredScope: 'mcp:read',
    execute: async (args, ctx) => {
      const transactions = await ctx.cashflowRepo.listTransactions(ctx.userId, {
        startDate: args.start_date,
        endDate: args.end_date,
        txType: args.tx_type,
        accountId: args.account_id,
        categoryId: args.category_id,
        search: args.search,
        limit: args.limit,
      });
      return { count: transactions.length, transactions };
    },
  }),

  defineTool({
    name: 'cashflow_list_budgets',
    module: 'cashflow',
    title: 'List Categories & Monthly Budgets',
    description:
      'Lists all expense & income categories along with configured monthly budget limits and current settings.',
    inputShape: {},
    readOnly: true,
    destructive: false,
    idempotent: true,
    requiredScope: 'mcp:read',
    execute: async (_args, ctx) => {
      const [categories, budgets, settings] = await Promise.all([
        ctx.cashflowRepo.listCategories(ctx.userId, false),
        ctx.cashflowRepo.listBudgets(ctx.userId),
        ctx.cashflowRepo.getSettings(ctx.userId),
      ]);
      return {
        categoriesCount: categories.length,
        budgetsCount: budgets.length,
        categories,
        budgets,
        settings,
      };
    },
  }),

  defineTool({
    name: 'cashflow_list_pending_receipts',
    module: 'cashflow',
    title: 'List Ingested Receipts in Inbox',
    description:
      'Lists ingested receipts and Thai bank e-slips (defaults to pending review items) with their AI-extracted amounts, dates, merchants, and confidence scores.',
    inputShape: {
      status: receiptStatusSchema.default('pending'),
      limit: z.number().int().min(1).max(100).default(30),
    },
    readOnly: true,
    destructive: false,
    idempotent: true,
    requiredScope: 'mcp:read',
    execute: async (args, ctx) => {
      const receipts = await ctx.cashflowRepo.listReceipts(ctx.userId, {
        status: args.status,
        limit: args.limit,
      });
      return { count: receipts.length, receipts };
    },
  }),

  defineTool({
    name: 'cashflow_create_account',
    module: 'cashflow',
    title: 'Create Cash Flow Account',
    description:
      'Creates a liquid money account (bank, e_wallet, cash, or savings) with an initial balance.',
    inputShape: {
      name: z.string().min(1).max(100),
      provider: z.string().min(1).max(100),
      account_type: cashflowAccountTypeSchema,
      currency: z.string().min(3).max(6).default('THB'),
      current_balance: z.number().default(0),
      last_four: z
        .string()
        .regex(/^[0-9]{4}$/)
        .nullable()
        .optional(),
      color_token: accountColorTokenSchema.default('slate_navy'),
      is_default: z.boolean().default(false),
      notes: z.string().max(1000).nullable().optional(),
    },
    readOnly: false,
    destructive: false,
    requiredScope: 'mcp:write',
    execute: async (args, ctx) => {
      const account = await ctx.cashflowRepo.createAccount(ctx.userId, args);
      return { account };
    },
  }),

  defineTool({
    name: 'cashflow_update_account',
    module: 'cashflow',
    title: 'Update Cash Flow Account',
    description: 'Updates a liquid money account name, balance, default status, or archived flag.',
    inputShape: {
      account_id: z.string().uuid(),
      name: z.string().min(1).max(100).optional(),
      provider: z.string().min(1).max(100).optional(),
      current_balance: z.number().optional(),
      is_default: z.boolean().optional(),
      is_archived: z.boolean().optional(),
      notes: z.string().max(1000).nullable().optional(),
    },
    readOnly: false,
    destructive: false,
    requiredScope: 'mcp:write',
    execute: async (args, ctx) => {
      const { account_id, ...updates } = args;
      const account = await ctx.cashflowRepo.updateAccount(ctx.userId, account_id, updates);
      return { account };
    },
  }),

  defineTool({
    name: 'cashflow_record_transaction',
    module: 'cashflow',
    title: 'Record Cash Flow Transaction',
    description:
      'Atomically records an income, expense (from liquid account OR linked credit/cash card), internal transfer, debt payment (atomically updating Debt Tracker when linked_debt_id is given), or balance adjustment.',
    inputShape: {
      tx_type: cashflowTxTypeSchema,
      amount: z.number().positive(),
      account_id: z.string().uuid().nullable().optional(),
      to_account_id: z.string().uuid().nullable().optional(),
      linked_debt_id: z
        .string()
        .uuid()
        .nullable()
        .optional()
        .describe('Debt Tracker UUID for card-funded expense or debt_payment sync'),
      statement_id: z.string().uuid().nullable().optional(),
      category_id: z.string().uuid().nullable().optional(),
      category_name: z.string().max(80).nullable().optional(),
      tx_date: isoDateSchema.optional(),
      merchant_or_note: z.string().max(300).nullable().optional(),
      balance_delta: z.number().optional(),
    },
    readOnly: false,
    destructive: false,
    requiredScope: 'mcp:write',
    execute: async (args, ctx) => {
      const result = await ctx.cashflowRepo.recordTransaction(
        ctx.userId,
        args,
        actorFromAuth(ctx.authMethod),
      );
      return result;
    },
  }),

  defineTool({
    name: 'cashflow_delete_transaction',
    module: 'cashflow',
    title: 'Delete Cash Flow Transaction',
    description:
      'Permanently deletes a cash flow transaction and atomically rolls back affected account balances and any linked Debt Tracker transaction. Requires confirm=true.',
    inputShape: {
      transaction_id: z.string().uuid(),
      confirm: z.boolean().describe('Must be true after explicit user confirmation'),
    },
    readOnly: false,
    destructive: true,
    requiredScope: 'mcp:write',
    execute: async (args, ctx) => {
      const result = await ctx.cashflowRepo.deleteTransaction(ctx.userId, args.transaction_id);
      return result;
    },
  }),

  defineTool({
    name: 'cashflow_set_budget',
    module: 'cashflow',
    title: 'Set Category Monthly Budget',
    description: 'Creates or updates the monthly spending limit for a Cash Flow expense category.',
    inputShape: {
      category_id: z.string().uuid(),
      monthly_limit: z.number().min(0),
    },
    readOnly: false,
    destructive: false,
    idempotent: true,
    requiredScope: 'mcp:write',
    execute: async (args, ctx) => {
      const budget = await ctx.cashflowRepo.upsertBudget(ctx.userId, args);
      return { budget };
    },
  }),

  defineTool({
    name: 'cashflow_update_settings',
    module: 'cashflow',
    title: 'Update Cash Flow Settings',
    description:
      'Updates payday cycle start day (1-28), monthly savings target, or receipt auto-post preferences.',
    inputShape: {
      payday_start_day: z.number().int().min(1).max(28).optional(),
      monthly_savings_target: z.number().min(0).optional(),
      default_currency: z.string().min(3).max(6).optional(),
      auto_post_receipts: z.boolean().optional(),
      auto_post_min_confidence: z.number().min(0.5).max(1).optional(),
    },
    readOnly: false,
    destructive: false,
    idempotent: true,
    requiredScope: 'mcp:write',
    execute: async (args, ctx) => {
      const settings = await ctx.cashflowRepo.updateSettings(ctx.userId, args);
      return { settings };
    },
  }),

  defineTool({
    name: 'cashflow_approve_receipt',
    module: 'cashflow',
    title: 'Approve Pending Receipt',
    description:
      'Atomically approves a pending receipt in the Inbox and posts it into Cash Flow (with optional overrides for account, debt, category, amount, date, or note).',
    inputShape: {
      receipt_id: z.string().uuid(),
      tx_type: z.enum(['income', 'expense', 'transfer', 'debt_payment']).optional(),
      account_id: z.string().uuid().nullable().optional(),
      to_account_id: z.string().uuid().nullable().optional(),
      linked_debt_id: z.string().uuid().nullable().optional(),
      category_id: z.string().uuid().nullable().optional(),
      category_name: z.string().max(80).nullable().optional(),
      amount: z.number().positive().optional(),
      tx_date: isoDateSchema.optional(),
      merchant_or_note: z.string().max(300).nullable().optional(),
    },
    readOnly: false,
    destructive: false,
    requiredScope: 'mcp:write',
    execute: async (args, ctx) => {
      const { receipt_id, ...overrides } = args;
      const result = await ctx.cashflowRepo.approveReceipt(ctx.userId, receipt_id, overrides, {
        autoPost: false,
        actor: actorFromAuth(ctx.authMethod),
      });
      return result;
    },
  }),

  defineTool({
    name: 'cashflow_discard_receipt',
    module: 'cashflow',
    title: 'Discard Pending Receipt',
    description: 'Marks a pending receipt in the Inbox as discarded so it is not posted to Cash Flow.',
    inputShape: {
      receipt_id: z.string().uuid(),
    },
    readOnly: false,
    destructive: false,
    idempotent: true,
    requiredScope: 'mcp:write',
    execute: async (args, ctx) => {
      const receipt = await ctx.cashflowRepo.discardReceipt(ctx.userId, args.receipt_id);
      return { receipt };
    },
  }),
];
