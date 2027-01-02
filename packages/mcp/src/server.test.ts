import { describe, expect, it, vi } from 'vitest';
import type {
  CreateAuditLogInput,
  IAuditRepository,
  ICashflowRepository,
  IDebtRepository,
} from '@superapp/db';
import {
  ALL_SUPERAPP_TOOLS,
  createSuperAppMcpServer,
  executeRegisteredTool,
  type McpExecutionContext,
} from './index';

function createMockContext(overrides: Partial<McpExecutionContext> = {}): {
  ctx: McpExecutionContext;
  auditLogs: CreateAuditLogInput[];
} {
  const auditLogs: CreateAuditLogInput[] = [];
  const auditRepo: IAuditRepository = {
    record: vi.fn(async (entry) => {
      auditLogs.push(entry);
    }),
    listRecent: vi.fn(async () => []),
  };

  const debtRepo: IDebtRepository = {
    listDebts: vi.fn(async () => []),
    getDebtDetail: vi.fn(async () => null),
    createDebt: vi.fn(async (_userId, input) => ({
      id: '11111111-1111-4111-8111-111111111111',
      user_id: 'owner-1',
      parent_debt_id: input.parent_debt_id ?? null,
      name: input.name,
      source: input.source,
      debt_type: input.debt_type,
      status: 'active' as const,
      currency: input.currency ?? 'THB',
      current_balance: input.current_balance ?? 0,
      credit_limit: input.credit_limit ?? null,
      original_amount: input.original_amount ?? null,
      apr: input.apr ?? 0,
      min_payment_type: input.min_payment_type ?? 'percent_or_fixed',
      min_payment_value: input.min_payment_value ?? 5,
      min_payment_floor: input.min_payment_floor ?? 500,
      statement_day: input.statement_day ?? null,
      payment_due_day: input.payment_due_day ?? null,
      total_installments: input.total_installments ?? null,
      paid_installments: input.paid_installments ?? null,
      monthly_installment: input.monthly_installment ?? null,
      start_date: input.start_date ?? null,
      next_due_date: input.next_due_date ?? null,
      last_four: input.last_four ?? null,
      card_style: input.card_style ?? 'slate_navy',
      card_network: input.card_network ?? 'none',
      notes: input.notes ?? null,
      created_at: '2026-01-01T00:00:00Z',
      updated_at: '2026-01-01T00:00:00Z',
    })),
    updateDebt: vi.fn(),
    deleteDebt: vi.fn(async (_userId, debtId) => ({ deletedId: debtId })),
    recordTransaction: vi.fn(),
    listTransactions: vi.fn(async () => []),
    deleteTransaction: vi.fn(),
    closeStatement: vi.fn(),
    markCyclePaid: vi.fn(),
    listStatements: vi.fn(async () => []),
    convertToInstallment: vi.fn(),
    getPortfolioSummary: vi.fn(async () => ({
      currency: 'THB',
      totalOutstandingDebt: 184500,
      totalMonthlyMinimum: 14200,
      totalCreditLimit: 180000,
      totalRevolvingUsed: 80200,
      overallCreditUtilizationPercent: 44.6,
      dueWithin7DaysAmount: 6500,
      dueWithin7DaysCount: 1,
      overdueCount: 0,
      activeAccountsCount: 4,
      byType: {
        credit_card: { count: 1, totalBalance: 48200 },
        cash_card: { count: 1, totalBalance: 32000 },
        installment: { count: 1, totalBalance: 36000 },
        personal: { count: 1, totalBalance: 68300 },
      },
    })),
    getUpcomingObligations: vi.fn(async () => []),
  };

  const cashflowRepo: ICashflowRepository = {
    getSettings: vi.fn(async () => ({
      user_id: 'owner-1',
      payday_start_day: 25,
      monthly_savings_target: 20000,
      default_currency: 'THB',
      auto_post_receipts: false,
      auto_post_min_confidence: 0.9,
      created_at: '2026-01-01T00:00:00Z',
      updated_at: '2026-01-01T00:00:00Z',
    })),
    updateSettings: vi.fn(),
    listAccounts: vi.fn(async () => []),
    createAccount: vi.fn(),
    updateAccount: vi.fn(),
    deleteAccount: vi.fn(async (_userId, id) => ({ deletedId: id })),
    listCategories: vi.fn(async () => []),
    createCategory: vi.fn(),
    updateCategory: vi.fn(),
    deleteCategory: vi.fn(),
    listBudgets: vi.fn(async () => []),
    upsertBudget: vi.fn(),
    deleteBudget: vi.fn(),
    listTransactions: vi.fn(async () => []),
    recordTransaction: vi.fn(),
    deleteTransaction: vi.fn(async (_userId, txId) => ({
      deletedTransactionId: txId,
      account: null,
      toAccount: null,
      debt: null,
    })),
    getCycleSummary: vi.fn(async () => ({
      currency: 'THB',
      cycle: {
        cycleKey: '2026-03',
        label: 'Feb 25 – Mar 24, 2026',
        startDate: '2026-02-25',
        endDate: '2026-03-24',
        paydayStartDay: 25,
      },
      totalLiquidCash: 120000,
      totalOutstandingDebt: 184500,
      netCashPosition: -64500,
      cycleIncome: 75000,
      cycleLiquidExpenses: 18000,
      cycleCreditCardExpenses: 6000,
      cycleTotalExpenses: 24000,
      cycleDebtRepayments: 12000,
      netLiquidCashFlow: 45000,
      netSavings: 51000,
      savingsRatePercent: 68,
      monthlySavingsTarget: 20000,
      savingsTargetProgressPercent: 255,
      totalBudgetLimit: 30000,
      totalBudgetedSpent: 24000,
      pendingReceiptsCount: 3,
      categoryBreakdown: [],
      trend: [],
    })),
    findExistingReceiptHashes: vi.fn(async () => []),
    findReceiptByProviderRef: vi.fn(async () => null),
    createReceipt: vi.fn(),
    listReceipts: vi.fn(async () => []),
    getReceipt: vi.fn(async () => null),
    updateReceiptDraft: vi.fn(),
    approveReceipt: vi.fn(),
    discardReceipt: vi.fn(),
    deleteReceipt: vi.fn(),
  };

  const ctx: McpExecutionContext = {
    userId: 'owner-1',
    authMethod: 'oauth',
    clientLabel: 'Gemini App',
    scopes: ['mcp:read', 'mcp:write'],
    debtRepo,
    cashflowRepo,
    auditRepo,
    ...overrides,
  };

  return { ctx, auditLogs };
}

describe('Super App MCP Server & Tool Guardrails', () => {
  it('registers all 27 Debt Tracker + Cash Flow tools and initializes an McpServer', () => {
    expect(ALL_SUPERAPP_TOOLS).toHaveLength(27);
    const { ctx } = createMockContext();
    const server = createSuperAppMcpServer(ctx);
    expect(server).toBeDefined();
  });

  it('executes Cash Flow read tools and enforces confirm=true on destructive delete', async () => {
    const { ctx, auditLogs } = createMockContext();
    const res = await executeRegisteredTool('cashflow_get_summary', {}, ctx);
    expect((res.summary as { totalLiquidCash: number }).totalLiquidCash).toBe(120000);
    expect(auditLogs[0]?.status).toBe('success');

    const txId = '33333333-3333-4333-8333-333333333333';
    await expect(
      executeRegisteredTool('cashflow_delete_transaction', { transaction_id: txId, confirm: false }, ctx),
    ).rejects.toThrow(/Confirmation required/);

    const delOk = await executeRegisteredTool(
      'cashflow_delete_transaction',
      { transaction_id: txId, confirm: true },
      ctx,
    );
    expect(delOk.deletedTransactionId).toBe(txId);
  });

  it('executes read tools and records a success audit log', async () => {
    const { ctx, auditLogs } = createMockContext();
    const result = await executeRegisteredTool('debt_get_summary', {}, ctx);
    expect((result.summary as { totalOutstandingDebt: number }).totalOutstandingDebt).toBe(184500);
    expect(auditLogs).toHaveLength(1);
    expect(auditLogs[0]?.status).toBe('success');
    expect(auditLogs[0]?.toolName).toBe('debt_get_summary');
  });

  it('blocks write tools when token only has mcp:read scope', async () => {
    const { ctx, auditLogs } = createMockContext({ scopes: ['mcp:read'] });
    await expect(
      executeRegisteredTool(
        'debt_create',
        { name: 'Test Card', source: 'KBank', debt_type: 'credit_card' },
        ctx,
      ),
    ).rejects.toThrow(/Insufficient scope/);
    expect(auditLogs[0]?.status).toBe('denied');
  });

  it('blocks destructive tools without confirm=true and allows with confirm=true', async () => {
    const { ctx, auditLogs } = createMockContext();
    const targetId = '22222222-2222-4222-8222-222222222222';

    await expect(
      executeRegisteredTool('debt_delete', { debt_id: targetId, confirm: false }, ctx),
    ).rejects.toThrow(/Confirmation required/);
    expect(auditLogs[0]?.status).toBe('denied');

    const ok = await executeRegisteredTool('debt_delete', { debt_id: targetId, confirm: true }, ctx);
    expect(ok.deletedId).toBe(targetId);
    expect(auditLogs[1]?.status).toBe('success');
  });

  it('rejects invalid Zod inputs and logs an error audit entry', async () => {
    const { ctx, auditLogs } = createMockContext();
    await expect(
      executeRegisteredTool('debt_record_payment', { debt_id: 'not-a-uuid', amount: -50 }, ctx),
    ).rejects.toThrow(/Invalid arguments/);
    expect(auditLogs[0]?.status).toBe('error');
  });
});
