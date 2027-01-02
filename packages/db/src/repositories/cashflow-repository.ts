import {
  computeCashflowBalanceDelta,
  computeCashflowCycleSummary,
  computePayCycleWindow,
  computePayCycleWindowFromKey,
  DEFAULT_CASHFLOW_CATEGORIES,
  shiftCycleKey,
  slugifyCategoryName,
  type ApproveReceiptInput,
  type CashflowAccountRecord,
  type CashflowBudgetRecord,
  type CashflowCategoryRecord,
  type CashflowCycleSummary,
  type CashflowReceiptRecord,
  type CashflowSettingsRecord,
  type CashflowSourceActor,
  type CashflowTransactionRecord,
  type CashflowTxType,
  type CreateCashflowAccountInput,
  type CreateCashflowCategoryInput,
  type DebtRecord,
  type ParsedReceiptPayload,
  type ReceiptIngestionChannel,
  type ReceiptStatus,
  type RecordCashflowTransactionInput,
  type UpdateCashflowAccountInput,
  type UpdateCashflowCategoryInput,
  type UpdateCashflowSettingsInput,
  type UpsertCashflowBudgetInput,
} from '@superapp/core';
import type { DbClient } from '../client';
import { SupabaseDebtRepository } from './debt-repository';

export interface CashflowTransactionFilters {
  startDate?: string;
  endDate?: string;
  txType?: CashflowTxType;
  accountId?: string;
  categoryId?: string;
  search?: string;
  limit?: number;
}

export interface CreateReceiptInput {
  ingestionChannel: ReceiptIngestionChannel;
  imagePath: string;
  imageSha256: string;
  providerRefId?: string | null;
  qrRawPayload?: string | null;
  parsedPayload?: ParsedReceiptPayload | null;
  confidence?: number;
  deviceAssetId?: string | null;
  status?: ReceiptStatus;
  errorMessage?: string | null;
}

export interface ICashflowRepository {
  getSettings(userId: string): Promise<CashflowSettingsRecord>;
  updateSettings(userId: string, input: UpdateCashflowSettingsInput): Promise<CashflowSettingsRecord>;

  listAccounts(userId: string, includeArchived?: boolean): Promise<CashflowAccountRecord[]>;
  createAccount(userId: string, input: CreateCashflowAccountInput): Promise<CashflowAccountRecord>;
  updateAccount(
    userId: string,
    accountId: string,
    input: UpdateCashflowAccountInput,
  ): Promise<CashflowAccountRecord>;
  deleteAccount(userId: string, accountId: string): Promise<{ deletedId: string }>;

  listCategories(userId: string, includeArchived?: boolean): Promise<CashflowCategoryRecord[]>;
  createCategory(
    userId: string,
    input: CreateCashflowCategoryInput,
  ): Promise<CashflowCategoryRecord>;
  updateCategory(
    userId: string,
    categoryId: string,
    input: UpdateCashflowCategoryInput,
  ): Promise<CashflowCategoryRecord>;
  deleteCategory(userId: string, categoryId: string): Promise<{ deletedId: string }>;

  listBudgets(userId: string): Promise<CashflowBudgetRecord[]>;
  upsertBudget(userId: string, input: UpsertCashflowBudgetInput): Promise<CashflowBudgetRecord>;
  deleteBudget(userId: string, categoryId: string): Promise<{ deletedCategoryId: string }>;

  listTransactions(
    userId: string,
    filters?: CashflowTransactionFilters,
  ): Promise<CashflowTransactionRecord[]>;
  recordTransaction(
    userId: string,
    input: RecordCashflowTransactionInput,
    actor?: CashflowSourceActor,
  ): Promise<{
    transaction: CashflowTransactionRecord;
    account: CashflowAccountRecord | null;
    toAccount: CashflowAccountRecord | null;
    debt: DebtRecord | null;
  }>;
  deleteTransaction(
    userId: string,
    transactionId: string,
  ): Promise<{
    deletedTransactionId: string;
    account: CashflowAccountRecord | null;
    toAccount: CashflowAccountRecord | null;
    debt: DebtRecord | null;
  }>;

  getCycleSummary(
    userId: string,
    options?: { cycleKey?: string; referenceDate?: string },
  ): Promise<CashflowCycleSummary>;

  findExistingReceiptHashes(userId: string, hashes: string[]): Promise<string[]>;
  findReceiptByProviderRef(userId: string, providerRefId: string): Promise<CashflowReceiptRecord | null>;
  createReceipt(userId: string, input: CreateReceiptInput): Promise<CashflowReceiptRecord>;
  listReceipts(
    userId: string,
    options?: { status?: ReceiptStatus; limit?: number },
  ): Promise<CashflowReceiptRecord[]>;
  getReceipt(userId: string, receiptId: string): Promise<CashflowReceiptRecord | null>;
  updateReceiptDraft(
    userId: string,
    receiptId: string,
    parsedPayload: ParsedReceiptPayload,
  ): Promise<CashflowReceiptRecord>;
  approveReceipt(
    userId: string,
    receiptId: string,
    overrides: ApproveReceiptInput,
    options?: { autoPost?: boolean; actor?: CashflowSourceActor },
  ): Promise<{
    receipt: CashflowReceiptRecord;
    transaction: CashflowTransactionRecord;
    account: CashflowAccountRecord | null;
    toAccount: CashflowAccountRecord | null;
    debt: DebtRecord | null;
  }>;
  discardReceipt(userId: string, receiptId: string): Promise<CashflowReceiptRecord>;
  deleteReceipt(userId: string, receiptId: string): Promise<{ deletedId: string; imagePath: string | null }>;
}

function normalizeSettings(row: Record<string, unknown>): CashflowSettingsRecord {
  return {
    user_id: String(row.user_id),
    payday_start_day: Number(row.payday_start_day ?? 1),
    monthly_savings_target: Number(row.monthly_savings_target ?? 0),
    default_currency: String(row.default_currency ?? 'THB'),
    auto_post_receipts: Boolean(row.auto_post_receipts ?? false),
    auto_post_min_confidence: Number(row.auto_post_min_confidence ?? 0.9),
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };
}

function normalizeAccount(row: Record<string, unknown>): CashflowAccountRecord {
  return {
    id: String(row.id),
    user_id: String(row.user_id),
    name: String(row.name),
    provider: String(row.provider),
    account_type: row.account_type as CashflowAccountRecord['account_type'],
    currency: String(row.currency ?? 'THB'),
    current_balance: Number(row.current_balance ?? 0),
    last_four: row.last_four ? String(row.last_four) : null,
    color_token: (row.color_token as CashflowAccountRecord['color_token']) ?? 'slate_navy',
    is_default: Boolean(row.is_default),
    is_archived: Boolean(row.is_archived),
    notes: row.notes ? String(row.notes) : null,
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };
}

function normalizeCategory(row: Record<string, unknown>): CashflowCategoryRecord {
  return {
    id: String(row.id),
    user_id: String(row.user_id),
    slug: String(row.slug),
    name: String(row.name),
    kind: row.kind as CashflowCategoryRecord['kind'],
    icon: String(row.icon ?? 'tag'),
    color: String(row.color ?? '#00324B'),
    is_system: Boolean(row.is_system),
    is_archived: Boolean(row.is_archived),
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };
}

function normalizeBudget(row: Record<string, unknown>): CashflowBudgetRecord {
  return {
    id: String(row.id),
    user_id: String(row.user_id),
    category_id: String(row.category_id),
    monthly_limit: Number(row.monthly_limit ?? 0),
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };
}

function normalizeTransaction(row: Record<string, unknown>): CashflowTransactionRecord {
  return {
    id: String(row.id),
    user_id: String(row.user_id),
    tx_type: row.tx_type as CashflowTxType,
    account_id: row.account_id ? String(row.account_id) : null,
    to_account_id: row.to_account_id ? String(row.to_account_id) : null,
    linked_debt_id: row.linked_debt_id ? String(row.linked_debt_id) : null,
    linked_debt_tx_id: row.linked_debt_tx_id ? String(row.linked_debt_tx_id) : null,
    receipt_id: row.receipt_id ? String(row.receipt_id) : null,
    category_id: row.category_id ? String(row.category_id) : null,
    category_name: row.category_name ? String(row.category_name) : null,
    amount: Number(row.amount ?? 0),
    balance_delta: Number(row.balance_delta ?? 0),
    tx_date: String(row.tx_date),
    merchant_or_note: row.merchant_or_note ? String(row.merchant_or_note) : null,
    source_actor: (row.source_actor as CashflowSourceActor) ?? 'user',
    created_at: String(row.created_at),
  };
}

function normalizeReceipt(row: Record<string, unknown>): CashflowReceiptRecord {
  return {
    id: String(row.id),
    user_id: String(row.user_id),
    status: row.status as ReceiptStatus,
    ingestion_channel: row.ingestion_channel as ReceiptIngestionChannel,
    image_path: String(row.image_path),
    image_sha256: String(row.image_sha256),
    provider_ref_id: row.provider_ref_id ? String(row.provider_ref_id) : null,
    qr_raw_payload: row.qr_raw_payload ? String(row.qr_raw_payload) : null,
    parsed_payload: (row.parsed_payload as ParsedReceiptPayload | null) ?? null,
    confidence: Number(row.confidence ?? 0),
    device_asset_id: row.device_asset_id ? String(row.device_asset_id) : null,
    error_message: row.error_message ? String(row.error_message) : null,
    linked_transaction_id: row.linked_transaction_id ? String(row.linked_transaction_id) : null,
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };
}

export class SupabaseCashflowRepository implements ICashflowRepository {
  constructor(private readonly db: DbClient) {}

  async getSettings(userId: string): Promise<CashflowSettingsRecord> {
    const { data, error } = await this.db
      .from('cashflow_settings')
      .select('*')
      .eq('user_id', userId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (data) return normalizeSettings(data as Record<string, unknown>);

    const { data: created, error: insertErr } = await this.db
      .from('cashflow_settings')
      .upsert({ user_id: userId }, { onConflict: 'user_id' })
      .select('*')
      .single();
    if (insertErr) throw new Error(insertErr.message);
    return normalizeSettings(created as Record<string, unknown>);
  }

  async updateSettings(
    userId: string,
    input: UpdateCashflowSettingsInput,
  ): Promise<CashflowSettingsRecord> {
    await this.getSettings(userId);
    const { data, error } = await this.db
      .from('cashflow_settings')
      .update(input)
      .eq('user_id', userId)
      .select('*')
      .single();
    if (error) throw new Error(error.message);
    return normalizeSettings(data as Record<string, unknown>);
  }

  async listAccounts(userId: string, includeArchived = false): Promise<CashflowAccountRecord[]> {
    let query = this.db
      .from('cashflow_accounts')
      .select('*')
      .eq('user_id', userId)
      .order('is_default', { ascending: false })
      .order('created_at', { ascending: true });
    if (!includeArchived) {
      query = query.eq('is_archived', false);
    }
    const { data, error } = await query;
    if (error) throw new Error(error.message);
    return (data ?? []).map((r) => normalizeAccount(r as Record<string, unknown>));
  }

  async createAccount(
    userId: string,
    input: CreateCashflowAccountInput,
  ): Promise<CashflowAccountRecord> {
    if (input.is_default) {
      await this.db
        .from('cashflow_accounts')
        .update({ is_default: false })
        .eq('user_id', userId);
    }
    const { data, error } = await this.db
      .from('cashflow_accounts')
      .insert({
        user_id: userId,
        name: input.name,
        provider: input.provider,
        account_type: input.account_type,
        currency: input.currency,
        current_balance: input.current_balance,
        last_four: input.last_four ?? null,
        color_token: input.color_token,
        is_default: input.is_default,
        notes: input.notes ?? null,
      })
      .select('*')
      .single();
    if (error) throw new Error(error.message);
    return normalizeAccount(data as Record<string, unknown>);
  }

  async updateAccount(
    userId: string,
    accountId: string,
    input: UpdateCashflowAccountInput,
  ): Promise<CashflowAccountRecord> {
    if (input.is_default) {
      await this.db
        .from('cashflow_accounts')
        .update({ is_default: false })
        .eq('user_id', userId)
        .neq('id', accountId);
    }
    const { data, error } = await this.db
      .from('cashflow_accounts')
      .update(input)
      .eq('id', accountId)
      .eq('user_id', userId)
      .select('*')
      .single();
    if (error) throw new Error(error.message);
    return normalizeAccount(data as Record<string, unknown>);
  }

  async deleteAccount(userId: string, accountId: string): Promise<{ deletedId: string }> {
    const { error } = await this.db
      .from('cashflow_accounts')
      .delete()
      .eq('id', accountId)
      .eq('user_id', userId);
    if (error) throw new Error(error.message);
    return { deletedId: accountId };
  }

  async listCategories(userId: string, includeArchived = false): Promise<CashflowCategoryRecord[]> {
    const { data: existing, error } = await this.db
      .from('cashflow_categories')
      .select('*')
      .eq('user_id', userId)
      .order('kind', { ascending: true })
      .order('name', { ascending: true });
    if (error) throw new Error(error.message);

    let rows = (existing ?? []).map((r) => normalizeCategory(r as Record<string, unknown>));

    if (rows.length === 0) {
      const seedPayload = DEFAULT_CASHFLOW_CATEGORIES.map((c) => ({
        user_id: userId,
        slug: c.slug,
        name: c.name,
        kind: c.kind,
        icon: c.icon,
        color: c.color,
        is_system: true,
      }));
      const { data: seeded, error: seedErr } = await this.db
        .from('cashflow_categories')
        .upsert(seedPayload, { onConflict: 'user_id,slug' })
        .select('*');
      if (seedErr) throw new Error(seedErr.message);
      rows = (seeded ?? []).map((r) => normalizeCategory(r as Record<string, unknown>));
      rows.sort((a, b) => a.kind.localeCompare(b.kind) || a.name.localeCompare(b.name));
    }

    return includeArchived ? rows : rows.filter((c) => !c.is_archived);
  }

  async createCategory(
    userId: string,
    input: CreateCashflowCategoryInput,
  ): Promise<CashflowCategoryRecord> {
    const slug = input.slug ?? slugifyCategoryName(input.name);
    const { data, error } = await this.db
      .from('cashflow_categories')
      .insert({
        user_id: userId,
        slug,
        name: input.name,
        kind: input.kind,
        icon: input.icon,
        color: input.color,
        is_system: false,
      })
      .select('*')
      .single();
    if (error) throw new Error(error.message);
    return normalizeCategory(data as Record<string, unknown>);
  }

  async updateCategory(
    userId: string,
    categoryId: string,
    input: UpdateCashflowCategoryInput,
  ): Promise<CashflowCategoryRecord> {
    const { data, error } = await this.db
      .from('cashflow_categories')
      .update(input)
      .eq('id', categoryId)
      .eq('user_id', userId)
      .select('*')
      .single();
    if (error) throw new Error(error.message);
    return normalizeCategory(data as Record<string, unknown>);
  }

  async deleteCategory(userId: string, categoryId: string): Promise<{ deletedId: string }> {
    const { error } = await this.db
      .from('cashflow_categories')
      .delete()
      .eq('id', categoryId)
      .eq('user_id', userId);
    if (error) throw new Error(error.message);
    return { deletedId: categoryId };
  }

  async listBudgets(userId: string): Promise<CashflowBudgetRecord[]> {
    const { data, error } = await this.db
      .from('cashflow_budgets')
      .select('*')
      .eq('user_id', userId);
    if (error) throw new Error(error.message);
    return (data ?? []).map((r) => normalizeBudget(r as Record<string, unknown>));
  }

  async upsertBudget(
    userId: string,
    input: UpsertCashflowBudgetInput,
  ): Promise<CashflowBudgetRecord> {
    const { data, error } = await this.db
      .from('cashflow_budgets')
      .upsert(
        {
          user_id: userId,
          category_id: input.category_id,
          monthly_limit: input.monthly_limit,
        },
        { onConflict: 'user_id,category_id' },
      )
      .select('*')
      .single();
    if (error) throw new Error(error.message);
    return normalizeBudget(data as Record<string, unknown>);
  }

  async deleteBudget(userId: string, categoryId: string): Promise<{ deletedCategoryId: string }> {
    const { error } = await this.db
      .from('cashflow_budgets')
      .delete()
      .eq('user_id', userId)
      .eq('category_id', categoryId);
    if (error) throw new Error(error.message);
    return { deletedCategoryId: categoryId };
  }

  async listTransactions(
    userId: string,
    filters: CashflowTransactionFilters = {},
  ): Promise<CashflowTransactionRecord[]> {
    let query = this.db
      .from('cashflow_transactions')
      .select('*')
      .eq('user_id', userId)
      .order('tx_date', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(filters.limit ?? 200);

    if (filters.startDate) query = query.gte('tx_date', filters.startDate);
    if (filters.endDate) query = query.lte('tx_date', filters.endDate);
    if (filters.txType) query = query.eq('tx_type', filters.txType);
    if (filters.accountId) {
      query = query.or(
        `account_id.eq.${filters.accountId},to_account_id.eq.${filters.accountId}`,
      );
    }
    if (filters.categoryId) query = query.eq('category_id', filters.categoryId);

    const { data, error } = await query;
    if (error) throw new Error(error.message);
    let rows = (data ?? []).map((r) => normalizeTransaction(r as Record<string, unknown>));

    if (filters.search?.trim()) {
      const q = filters.search.trim().toLowerCase();
      rows = rows.filter(
        (t) =>
          (t.merchant_or_note?.toLowerCase().includes(q) ?? false) ||
          (t.category_name?.toLowerCase().includes(q) ?? false),
      );
    }
    return rows;
  }

  async recordTransaction(
    userId: string,
    input: RecordCashflowTransactionInput,
    actor: CashflowSourceActor = 'user',
  ) {
    const balanceDelta = computeCashflowBalanceDelta(
      input.tx_type,
      input.amount,
      input.balance_delta,
    );

    const { data, error } = await this.db.rpc('record_cashflow_transaction', {
      p_user_id: userId,
      p_tx_type: input.tx_type,
      p_amount: input.amount,
      p_balance_delta: balanceDelta,
      p_tx_date: input.tx_date ?? new Date().toISOString().slice(0, 10),
      p_account_id: input.account_id ?? null,
      p_to_account_id: input.to_account_id ?? null,
      p_linked_debt_id: input.linked_debt_id ?? null,
      p_statement_id: input.statement_id ?? null,
      p_receipt_id: input.receipt_id ?? null,
      p_category_id: input.category_id ?? null,
      p_category_name: input.category_name ?? null,
      p_merchant_or_note: input.merchant_or_note ?? null,
      p_source_actor: actor,
    });
    if (error) throw new Error(error.message);

    const payload = data as Record<string, unknown>;
    return {
      transaction: normalizeTransaction(payload.transaction as Record<string, unknown>),
      account: payload.account ? normalizeAccount(payload.account as Record<string, unknown>) : null,
      toAccount: payload.to_account
        ? normalizeAccount(payload.to_account as Record<string, unknown>)
        : null,
      debt: (payload.debt as DebtRecord | null) ?? null,
    };
  }

  async deleteTransaction(userId: string, transactionId: string) {
    const { data, error } = await this.db.rpc('delete_cashflow_transaction_and_recalculate', {
      p_user_id: userId,
      p_transaction_id: transactionId,
    });
    if (error) throw new Error(error.message);

    const payload = data as Record<string, unknown>;
    return {
      deletedTransactionId: String(payload.deleted_transaction_id),
      account: payload.account ? normalizeAccount(payload.account as Record<string, unknown>) : null,
      toAccount: payload.to_account
        ? normalizeAccount(payload.to_account as Record<string, unknown>)
        : null,
      debt: (payload.debt as DebtRecord | null) ?? null,
    };
  }

  async getCycleSummary(
    userId: string,
    options: { cycleKey?: string; referenceDate?: string } = {},
  ): Promise<CashflowCycleSummary> {
    const settings = await this.getSettings(userId);
    const cycle = options.cycleKey
      ? computePayCycleWindowFromKey(options.cycleKey, settings.payday_start_day)
      : computePayCycleWindow(options.referenceDate ?? new Date(), settings.payday_start_day);

    const earliestCycle = computePayCycleWindowFromKey(
      shiftCycleKey(cycle.cycleKey, -5),
      settings.payday_start_day,
    );

    const debtRepo = new SupabaseDebtRepository(this.db);

    const [accounts, categories, budgets, trendTransactions, debtSummary, pendingCountRes] =
      await Promise.all([
        this.listAccounts(userId, false),
        this.listCategories(userId, false),
        this.listBudgets(userId),
        this.listTransactions(userId, {
          startDate: earliestCycle.startDate,
          endDate: cycle.endDate,
          limit: 2000,
        }),
        debtRepo.getPortfolioSummary(userId).catch(() => null),
        this.db
          .from('cashflow_receipts')
          .select('id', { count: 'exact', head: true })
          .eq('user_id', userId)
          .eq('status', 'pending'),
      ]);

    const cycleTransactions = trendTransactions.filter(
      (t) => t.tx_date >= cycle.startDate && t.tx_date <= cycle.endDate,
    );

    return computeCashflowCycleSummary({
      cycle,
      accounts,
      categories,
      budgets,
      cycleTransactions,
      trendTransactions,
      settings,
      totalOutstandingDebt: debtSummary?.totalOutstandingDebt ?? 0,
      pendingReceiptsCount: pendingCountRes.count ?? 0,
    });
  }

  async findExistingReceiptHashes(userId: string, hashes: string[]): Promise<string[]> {
    if (hashes.length === 0) return [];
    const { data, error } = await this.db
      .from('cashflow_receipts')
      .select('image_sha256')
      .eq('user_id', userId)
      .in('image_sha256', hashes);
    if (error) throw new Error(error.message);
    return (data ?? []).map((r) => String((r as Record<string, unknown>).image_sha256));
  }

  async findReceiptByProviderRef(
    userId: string,
    providerRefId: string,
  ): Promise<CashflowReceiptRecord | null> {
    const { data, error } = await this.db
      .from('cashflow_receipts')
      .select('*')
      .eq('user_id', userId)
      .eq('provider_ref_id', providerRefId)
      .neq('status', 'discarded')
      .maybeSingle();
    if (error) throw new Error(error.message);
    return data ? normalizeReceipt(data as Record<string, unknown>) : null;
  }

  async createReceipt(userId: string, input: CreateReceiptInput): Promise<CashflowReceiptRecord> {
    const { data, error } = await this.db
      .from('cashflow_receipts')
      .insert({
        user_id: userId,
        status: input.status ?? 'pending',
        ingestion_channel: input.ingestionChannel,
        image_path: input.imagePath,
        image_sha256: input.imageSha256,
        provider_ref_id: input.providerRefId ?? null,
        qr_raw_payload: input.qrRawPayload ?? null,
        parsed_payload: input.parsedPayload ?? null,
        confidence: input.confidence ?? 0,
        device_asset_id: input.deviceAssetId ?? null,
        error_message: input.errorMessage ?? null,
      })
      .select('*')
      .single();
    if (error) throw new Error(error.message);
    return normalizeReceipt(data as Record<string, unknown>);
  }

  async listReceipts(
    userId: string,
    options: { status?: ReceiptStatus; limit?: number } = {},
  ): Promise<CashflowReceiptRecord[]> {
    let query = this.db
      .from('cashflow_receipts')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(options.limit ?? 100);
    if (options.status) {
      query = query.eq('status', options.status);
    }
    const { data, error } = await query;
    if (error) throw new Error(error.message);
    return (data ?? []).map((r) => normalizeReceipt(r as Record<string, unknown>));
  }

  async getReceipt(userId: string, receiptId: string): Promise<CashflowReceiptRecord | null> {
    const { data, error } = await this.db
      .from('cashflow_receipts')
      .select('*')
      .eq('id', receiptId)
      .eq('user_id', userId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return data ? normalizeReceipt(data as Record<string, unknown>) : null;
  }

  async updateReceiptDraft(
    userId: string,
    receiptId: string,
    parsedPayload: ParsedReceiptPayload,
  ): Promise<CashflowReceiptRecord> {
    const { data, error } = await this.db
      .from('cashflow_receipts')
      .update({
        parsed_payload: parsedPayload,
        confidence: parsedPayload.confidence,
        provider_ref_id: parsedPayload.provider_ref_id,
      })
      .eq('id', receiptId)
      .eq('user_id', userId)
      .select('*')
      .single();
    if (error) throw new Error(error.message);
    return normalizeReceipt(data as Record<string, unknown>);
  }

  async approveReceipt(
    userId: string,
    receiptId: string,
    overrides: ApproveReceiptInput,
    options: { autoPost?: boolean; actor?: CashflowSourceActor } = {},
  ) {
    const receipt = await this.getReceipt(userId, receiptId);
    if (!receipt) {
      throw new Error('Receipt not found');
    }

    const parsed = receipt.parsed_payload;
    const txType = overrides.tx_type ?? parsed?.tx_type ?? 'expense';
    const amount = overrides.amount ?? parsed?.amount ?? null;
    if (!amount || amount <= 0) {
      throw new Error('Receipt approval requires a positive amount');
    }

    const accountId =
      overrides.account_id !== undefined
        ? overrides.account_id
        : (parsed?.matched_account_id ?? null);
    const toAccountId =
      overrides.to_account_id !== undefined
        ? overrides.to_account_id
        : (parsed?.matched_to_account_id ?? null);
    const linkedDebtId =
      overrides.linked_debt_id !== undefined
        ? overrides.linked_debt_id
        : (parsed?.matched_debt_id ?? null);

    let categoryId = overrides.category_id ?? null;
    let categoryName = overrides.category_name ?? parsed?.suggested_category_name ?? null;
    if (!categoryId && parsed?.suggested_category_slug) {
      const cats = await this.listCategories(userId, false);
      const matchedCat = cats.find((c) => c.slug === parsed.suggested_category_slug);
      if (matchedCat) {
        categoryId = matchedCat.id;
        categoryName = matchedCat.name;
      }
    }

    const txDate = overrides.tx_date ?? parsed?.tx_date ?? new Date().toISOString().slice(0, 10);
    const merchantOrNote =
      overrides.merchant_or_note !== undefined
        ? overrides.merchant_or_note
        : (parsed?.merchant_or_note ?? null);

    const balanceDelta = computeCashflowBalanceDelta(txType, amount);

    const { data, error } = await this.db.rpc('approve_cashflow_receipt', {
      p_user_id: userId,
      p_receipt_id: receiptId,
      p_target_status: options.autoPost ? 'auto_posted' : 'approved',
      p_tx_type: txType,
      p_amount: amount,
      p_balance_delta: balanceDelta,
      p_tx_date: txDate,
      p_account_id: accountId,
      p_to_account_id: toAccountId,
      p_linked_debt_id: linkedDebtId,
      p_statement_id: overrides.statement_id ?? null,
      p_category_id: categoryId,
      p_category_name: categoryName,
      p_merchant_or_note: merchantOrNote,
      p_source_actor: options.actor ?? 'user',
    });
    if (error) throw new Error(error.message);

    const payload = data as Record<string, unknown>;
    return {
      receipt: normalizeReceipt(payload.receipt as Record<string, unknown>),
      transaction: normalizeTransaction(payload.transaction as Record<string, unknown>),
      account: payload.account ? normalizeAccount(payload.account as Record<string, unknown>) : null,
      toAccount: payload.to_account
        ? normalizeAccount(payload.to_account as Record<string, unknown>)
        : null,
      debt: (payload.debt as DebtRecord | null) ?? null,
    };
  }

  async discardReceipt(userId: string, receiptId: string): Promise<CashflowReceiptRecord> {
    const { data, error } = await this.db
      .from('cashflow_receipts')
      .update({ status: 'discarded' })
      .eq('id', receiptId)
      .eq('user_id', userId)
      .select('*')
      .single();
    if (error) throw new Error(error.message);
    return normalizeReceipt(data as Record<string, unknown>);
  }

  async deleteReceipt(
    userId: string,
    receiptId: string,
  ): Promise<{ deletedId: string; imagePath: string | null }> {
    const existing = await this.getReceipt(userId, receiptId);
    const { error } = await this.db
      .from('cashflow_receipts')
      .delete()
      .eq('id', receiptId)
      .eq('user_id', userId);
    if (error) throw new Error(error.message);
    return { deletedId: receiptId, imagePath: existing?.image_path ?? null };
  }
}
