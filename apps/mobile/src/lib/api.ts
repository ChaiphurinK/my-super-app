import type {
  ApproveReceiptInput,
  CashflowAccountRecord,
  CashflowBudgetRecord,
  CashflowCategoryRecord,
  CashflowCycleSummary,
  CashflowReceiptRecord,
  CashflowSettingsRecord,
  CashflowTransactionRecord,
  CloseStatementInput,
  ConvertToInstallmentInput,
  CreateCashflowAccountInput,
  CreateCashflowCategoryInput,
  CreateDebtInput,
  CreditAvailability,
  CycleDates,
  CycleStatus,
  DebtRecord,
  DebtStatementRecord,
  DebtTransactionRecord,
  MarkCyclePaidInput,
  PayoffComparisonResult,
  ReceiptIngestionChannel,
  ReceiptStatus,
  RecordCashflowTransactionInput,
  RecordTransactionInput,
  UpdateCashflowAccountInput,
  UpdateCashflowSettingsInput,
  UpdateDebtInput,
  UpsertCashflowBudgetInput,
} from '@superapp/core';
import { getActiveApiBaseUrl, supabase } from './supabase';

export interface MobileDebtWithMetrics extends DebtRecord {
  creditAvailability: CreditAvailability;
  estimatedMinimumPayment: number;
  cycleDates: CycleDates;
  cycleStatus: CycleStatus;
  latestStatement: DebtStatementRecord | null;
  linkedInstallments: DebtRecord[];
}

export interface MobileDebtPortfolioSummary {
  currency: string;
  totalOutstandingDebt: number;
  totalMonthlyMinimum: number;
  totalCreditLimit: number;
  totalRevolvingUsed: number;
  overallCreditUtilizationPercent: number | null;
  dueWithin7DaysAmount: number;
  dueWithin7DaysCount: number;
  overdueCount: number;
  activeAccountsCount: number;
}

export interface MobileUpcomingObligation {
  debtId: string;
  debtName: string;
  source: string;
  debtType: DebtRecord['debt_type'];
  eventType: 'payment_due' | 'statement_close';
  date: string;
  daysFromToday: number;
  estimatedAmount: number;
  currency: string;
  cycleStatus: CycleStatus;
}

export interface MobileReceiptWithUrl extends CashflowReceiptRecord {
  signed_image_url: string | null;
}

export interface MobileApiToken {
  id: string;
  name: string;
  token_prefix: string;
  scopes: string[];
  last_used_at: string | null;
  revoked_at: string | null;
  created_at: string;
}

export interface MobileOAuthConnection {
  id: string;
  client_id: string;
  client_name: string;
  scopes: string[];
  last_used_at: string | null;
  created_at: string;
}

export interface MobileAuditLog {
  id: string;
  auth_method: 'oauth' | 'pat';
  client_label: string;
  tool_name: string;
  status: 'success' | 'error' | 'denied';
  error_message: string | null;
  created_at: string;
}

async function getAccessToken(): Promise<string> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) {
    throw new Error('Not signed in');
  }
  return token;
}

async function apiRequest<T>(
  path: string,
  init: RequestInit = {},
  timeoutMs = 20000,
): Promise<T> {
  const [token, baseUrl] = await Promise.all([getAccessToken(), getActiveApiBaseUrl()]);
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${token}`);
  if (init.body && typeof init.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  let res: Response;
  try {
    res = await fetch(`${baseUrl}${path}`, {
      ...init,
      headers,
      signal: controller.signal,
    });
  } catch (err) {
    const isAbort = err instanceof Error && err.name === 'AbortError';
    throw new Error(
      isAbort
        ? `Request timed out reaching ${baseUrl}`
        : `Cannot reach ${baseUrl} — check Wi-Fi or Backend Server URL in Settings`,
    );
  } finally {
    clearTimeout(timer);
  }

  const json = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(json.error || `Request failed (${res.status})`);
  }
  return json;
}

export const mobileApi = {
  // ---------------- Cash Flow ----------------
  getCashflowSummary: (cycle?: string) =>
    apiRequest<{ summary: CashflowCycleSummary }>(
      `/api/cashflow/summary${cycle ? `?cycle=${encodeURIComponent(cycle)}` : ''}`,
    ),
  listCashflowAccounts: () =>
    apiRequest<{ accounts: CashflowAccountRecord[] }>('/api/cashflow/accounts'),
  createCashflowAccount: (input: CreateCashflowAccountInput) =>
    apiRequest<{ account: CashflowAccountRecord }>('/api/cashflow/accounts', {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  updateCashflowAccount: (id: string, input: UpdateCashflowAccountInput) =>
    apiRequest<{ account: CashflowAccountRecord }>(`/api/cashflow/accounts/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    }),
  listCashflowCategories: () =>
    apiRequest<{ categories: CashflowCategoryRecord[] }>('/api/cashflow/categories'),
  createCashflowCategory: (input: CreateCashflowCategoryInput) =>
    apiRequest<{ category: CashflowCategoryRecord }>('/api/cashflow/categories', {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  listCashflowBudgets: () =>
    apiRequest<{ budgets: CashflowBudgetRecord[] }>('/api/cashflow/budgets'),
  upsertCashflowBudget: (input: UpsertCashflowBudgetInput) =>
    apiRequest<{ budget: CashflowBudgetRecord }>('/api/cashflow/budgets', {
      method: 'PUT',
      body: JSON.stringify(input),
    }),
  getCashflowSettings: () =>
    apiRequest<{ settings: CashflowSettingsRecord }>('/api/cashflow/settings'),
  updateCashflowSettings: (input: UpdateCashflowSettingsInput) =>
    apiRequest<{ settings: CashflowSettingsRecord }>('/api/cashflow/settings', {
      method: 'PATCH',
      body: JSON.stringify(input),
    }),
  listCashflowTransactions: (params?: { startDate?: string; endDate?: string; limit?: number }) => {
    const qs = new URLSearchParams();
    if (params?.startDate) qs.set('start_date', params.startDate);
    if (params?.endDate) qs.set('end_date', params.endDate);
    if (params?.limit) qs.set('limit', String(params.limit));
    const q = qs.toString();
    return apiRequest<{ transactions: CashflowTransactionRecord[] }>(
      `/api/cashflow/transactions${q ? `?${q}` : ''}`,
    );
  },
  recordCashflowTransaction: (input: RecordCashflowTransactionInput) =>
    apiRequest<{ transaction: CashflowTransactionRecord }>('/api/cashflow/transactions', {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  deleteCashflowTransaction: (id: string) =>
    apiRequest<{ deletedTransactionId: string }>(`/api/cashflow/transactions/${id}`, {
      method: 'DELETE',
    }),

  // ---------------- Receipts ----------------
  checkReceiptHashes: (hashes: string[]) =>
    apiRequest<{ existingHashes: string[] }>('/api/cashflow/receipts/check-hashes', {
      method: 'POST',
      body: JSON.stringify({ hashes }),
    }),
  listReceipts: (status?: ReceiptStatus) =>
    apiRequest<{ receipts: MobileReceiptWithUrl[] }>(
      `/api/cashflow/receipts${status ? `?status=${status}` : ''}`,
    ),
  getReceipt: (id: string) =>
    apiRequest<{ receipt: MobileReceiptWithUrl }>(`/api/cashflow/receipts/${id}`),
  uploadReceiptBase64: (payload: {
    image_base64: string;
    mime_type: string;
    ingestion_channel: ReceiptIngestionChannel;
    qr_raw_payload?: string | null;
    device_asset_id?: string | null;
  }) =>
    apiRequest<{
      receipt?: MobileReceiptWithUrl;
      skipped?: boolean;
      reason?: string;
      auto_posted?: boolean;
    }>(
      '/api/cashflow/receipts',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      65000,
    ),
  approveReceipt: (id: string, input: ApproveReceiptInput) =>
    apiRequest<{ receipt: CashflowReceiptRecord; transaction: CashflowTransactionRecord }>(
      `/api/cashflow/receipts/${id}/approve`,
      { method: 'POST', body: JSON.stringify(input) },
    ),
  discardReceipt: (id: string) =>
    apiRequest<{ receipt: CashflowReceiptRecord }>(`/api/cashflow/receipts/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ action: 'discard' }),
    }),
  deleteReceipt: (id: string) =>
    apiRequest<{ deletedId: string }>(`/api/cashflow/receipts/${id}`, { method: 'DELETE' }),

  // ---------------- Debt Tracker (Full Phase 1 Parity) ----------------
  listDebts: (includeSummary = true) =>
    apiRequest<{ debts: MobileDebtWithMetrics[]; summary?: MobileDebtPortfolioSummary }>(
      `/api/debts${includeSummary ? '?include_summary=1' : ''}`,
    ),
  getDebtDetail: (id: string) =>
    apiRequest<{
      debt: MobileDebtWithMetrics;
      transactions: DebtTransactionRecord[];
      statements: DebtStatementRecord[];
    }>(`/api/debts/${id}`),
  getUpcomingDues: (days = 30) =>
    apiRequest<{ obligations: MobileUpcomingObligation[] }>(`/api/debts/upcoming?days=${days}`),
  createDebt: (input: CreateDebtInput) =>
    apiRequest<{ debt: DebtRecord }>('/api/debts', {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  updateDebt: (id: string, input: UpdateDebtInput) =>
    apiRequest<{ debt: DebtRecord }>(`/api/debts/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    }),
  deleteDebt: (id: string) =>
    apiRequest<{ deletedId: string }>(`/api/debts/${id}`, { method: 'DELETE' }),
  recordDebtTransaction: (debtId: string, input: Omit<RecordTransactionInput, 'debt_id'>) =>
    apiRequest<{ transaction: DebtTransactionRecord; debt: DebtRecord }>(
      `/api/debts/${debtId}/transactions`,
      { method: 'POST', body: JSON.stringify({ ...input, debt_id: debtId }) },
    ),
  deleteDebtTransaction: (debtId: string, txId: string) =>
    apiRequest<{ deletedTransactionId: string }>(
      `/api/debts/${debtId}/transactions/${txId}`,
      { method: 'DELETE' },
    ),
  closeDebtStatement: (debtId: string, input: Omit<CloseStatementInput, 'debt_id'>) =>
    apiRequest<{ statement: DebtStatementRecord }>(`/api/debts/${debtId}/statements`, {
      method: 'POST',
      body: JSON.stringify({ ...input, debt_id: debtId }),
    }),
  markDebtCyclePaid: (debtId: string, input: Omit<MarkCyclePaidInput, 'debt_id'>) =>
    apiRequest<{ debt: DebtRecord; nextDueDate: string }>(
      `/api/debts/${debtId}/mark-cycle-paid`,
      { method: 'POST', body: JSON.stringify({ ...input, debt_id: debtId }) },
    ),
  convertDebtToInstallment: (
    debtId: string,
    input: Omit<ConvertToInstallmentInput, 'source_debt_id'>,
  ) =>
    apiRequest<{ sourceDebt: DebtRecord; installmentDebt: DebtRecord }>(
      `/api/debts/${debtId}/convert-installment`,
      { method: 'POST', body: JSON.stringify({ ...input, source_debt_id: debtId }) },
    ),
  simulateDebtPayoff: (monthlyBudget: number) =>
    apiRequest<{ comparison: PayoffComparisonResult }>('/api/debts/simulate', {
      method: 'POST',
      body: JSON.stringify({ monthly_budget: monthlyBudget }),
    }),

  // ---------------- Settings & MCP (Full Phase 1 Parity) ----------------
  listTokens: () => apiRequest<{ tokens: MobileApiToken[] }>('/api/settings/tokens'),
  createToken: (name: string, scopes: string[]) =>
    apiRequest<{ token: MobileApiToken; rawToken: string }>('/api/settings/tokens', {
      method: 'POST',
      body: JSON.stringify({ name, scopes }),
    }),
  revokeToken: (id: string) =>
    apiRequest<{ revokedId: string }>(`/api/settings/tokens/${id}`, { method: 'DELETE' }),
  listOAuthConnections: () =>
    apiRequest<{ connections: MobileOAuthConnection[] }>('/api/settings/oauth-connections'),
  revokeOAuthConnection: (id: string) =>
    apiRequest<{ revokedId: string }>(`/api/settings/oauth-connections/${id}`, {
      method: 'DELETE',
    }),
  listAuditLogs: () => apiRequest<{ logs: MobileAuditLog[] }>('/api/settings/audit-logs'),
};
