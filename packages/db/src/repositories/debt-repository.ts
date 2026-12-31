import {
  advanceDateByOneMonthUTC,
  computeAvailableCredit,
  computeCycleStatus,
  computeMinimumPayment,
  computeNextCycleDates,
  computeTransactionDelta,
  formatIsoDateUTC,
  roundMoney,
  type CloseStatementInput,
  type ConvertToInstallmentInput,
  type CreateDebtInput,
  type CreditAvailability,
  type CycleDates,
  type CycleStatus,
  type DebtRecord,
  type DebtStatementRecord,
  type DebtStatus,
  type DebtTransactionRecord,
  type DebtType,
  type MarkCyclePaidInput,
  type RecordTransactionInput,
  type SourceActor,
  type UpdateDebtInput,
} from '@superapp/core';
import type { DbClient } from '../client';

export interface DebtWithMetrics extends DebtRecord {
  creditAvailability: CreditAvailability;
  estimatedMinimumPayment: number;
  cycleDates: CycleDates;
  cycleStatus: CycleStatus;
  latestStatement: DebtStatementRecord | null;
  linkedInstallments: DebtRecord[];
}

export interface DebtDetailResponse {
  debt: DebtWithMetrics;
  transactions: DebtTransactionRecord[];
  statements: DebtStatementRecord[];
}

export interface DebtPortfolioSummary {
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
  byType: Record<DebtType, { count: number; totalBalance: number }>;
}

export interface UpcomingObligation {
  debtId: string;
  debtName: string;
  source: string;
  debtType: DebtType;
  eventType: 'payment_due' | 'statement_close';
  date: string;
  daysFromToday: number;
  estimatedAmount: number;
  currency: string;
  cycleStatus: CycleStatus;
}

export interface DebtListFilters {
  debtType?: DebtType;
  status?: DebtStatus;
  source?: string;
}

export interface IDebtRepository {
  listDebts(userId: string, filters?: DebtListFilters): Promise<DebtWithMetrics[]>;
  getDebtDetail(userId: string, debtId: string): Promise<DebtDetailResponse | null>;
  createDebt(userId: string, input: CreateDebtInput): Promise<DebtRecord>;
  updateDebt(userId: string, debtId: string, input: UpdateDebtInput): Promise<DebtRecord>;
  deleteDebt(userId: string, debtId: string): Promise<{ deletedId: string }>;
  recordTransaction(
    userId: string,
    input: RecordTransactionInput,
    actor?: SourceActor,
  ): Promise<{ transaction: DebtTransactionRecord; debt: DebtRecord }>;
  listTransactions(
    userId: string,
    debtId: string,
    limit?: number,
  ): Promise<DebtTransactionRecord[]>;
  deleteTransaction(
    userId: string,
    transactionId: string,
  ): Promise<{ deletedTransactionId: string; debt: DebtRecord }>;
  closeStatement(userId: string, input: CloseStatementInput): Promise<DebtStatementRecord>;
  markCyclePaid(
    userId: string,
    input: MarkCyclePaidInput,
  ): Promise<{ debt: DebtRecord; statement: DebtStatementRecord; nextDueDate: string }>;
  listStatements(userId: string, debtId: string): Promise<DebtStatementRecord[]>;
  convertToInstallment(
    userId: string,
    input: ConvertToInstallmentInput,
    actor?: SourceActor,
  ): Promise<{
    sourceDebt: DebtRecord;
    installmentDebt: DebtRecord;
    conversionTransaction: DebtTransactionRecord;
  }>;
  getPortfolioSummary(userId: string): Promise<DebtPortfolioSummary>;
  getUpcomingObligations(userId: string, daysAhead?: number): Promise<UpcomingObligation[]>;
}

function normalizeDebtRow(row: Record<string, unknown>): DebtRecord {
  return {
    id: String(row.id),
    user_id: String(row.user_id),
    parent_debt_id: row.parent_debt_id ? String(row.parent_debt_id) : null,
    name: String(row.name),
    source: String(row.source),
    debt_type: row.debt_type as DebtType,
    status: row.status as DebtStatus,
    currency: String(row.currency ?? 'THB'),
    current_balance: Number(row.current_balance ?? 0),
    credit_limit: row.credit_limit !== null && row.credit_limit !== undefined ? Number(row.credit_limit) : null,
    original_amount:
      row.original_amount !== null && row.original_amount !== undefined
        ? Number(row.original_amount)
        : null,
    apr: Number(row.apr ?? 0),
    min_payment_type: (row.min_payment_type as DebtRecord['min_payment_type']) ?? 'percent_or_fixed',
    min_payment_value: Number(row.min_payment_value ?? 0),
    min_payment_floor: Number(row.min_payment_floor ?? 0),
    statement_day:
      row.statement_day !== null && row.statement_day !== undefined
        ? Number(row.statement_day)
        : null,
    payment_due_day:
      row.payment_due_day !== null && row.payment_due_day !== undefined
        ? Number(row.payment_due_day)
        : null,
    total_installments:
      row.total_installments !== null && row.total_installments !== undefined
        ? Number(row.total_installments)
        : null,
    paid_installments:
      row.paid_installments !== null && row.paid_installments !== undefined
        ? Number(row.paid_installments)
        : null,
    monthly_installment:
      row.monthly_installment !== null && row.monthly_installment !== undefined
        ? Number(row.monthly_installment)
        : null,
    start_date: row.start_date ? String(row.start_date) : null,
    next_due_date: row.next_due_date ? String(row.next_due_date) : null,
    last_four: row.last_four ? String(row.last_four) : null,
    card_style: (row.card_style as DebtRecord['card_style']) ?? 'slate_navy',
    card_network: (row.card_network as DebtRecord['card_network']) ?? 'none',
    notes: row.notes ? String(row.notes) : null,
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };
}

function normalizeTxRow(row: Record<string, unknown>): DebtTransactionRecord {
  return {
    id: String(row.id),
    user_id: String(row.user_id),
    debt_id: String(row.debt_id),
    statement_id: row.statement_id ? String(row.statement_id) : null,
    tx_type: row.tx_type as DebtTransactionRecord['tx_type'],
    amount: Number(row.amount ?? 0),
    balance_delta: Number(row.balance_delta ?? 0),
    tx_date: String(row.tx_date),
    merchant_or_note: row.merchant_or_note ? String(row.merchant_or_note) : null,
    category: row.category ? String(row.category) : null,
    source_actor: (row.source_actor as SourceActor) ?? 'user',
    created_at: String(row.created_at),
  };
}

function normalizeStatementRow(row: Record<string, unknown>): DebtStatementRecord {
  return {
    id: String(row.id),
    user_id: String(row.user_id),
    debt_id: String(row.debt_id),
    cycle_start_date: row.cycle_start_date ? String(row.cycle_start_date) : null,
    statement_date: String(row.statement_date),
    due_date: String(row.due_date),
    statement_balance: Number(row.statement_balance ?? 0),
    minimum_due: Number(row.minimum_due ?? 0),
    amount_paid: Number(row.amount_paid ?? 0),
    status: row.status as DebtStatementRecord['status'],
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };
}

export function computePortfolioSummaryFromDebts(
  debts: DebtWithMetrics[],
): DebtPortfolioSummary {
  const activeDebts = debts.filter((d) => d.status === 'active');

  const byType: DebtPortfolioSummary['byType'] = {
    credit_card: { count: 0, totalBalance: 0 },
    cash_card: { count: 0, totalBalance: 0 },
    installment: { count: 0, totalBalance: 0 },
    personal: { count: 0, totalBalance: 0 },
  };

  let totalOutstandingDebt = 0;
  let totalMonthlyMinimum = 0;
  let totalCreditLimit = 0;
  let totalRevolvingUsed = 0;
  let dueWithin7DaysAmount = 0;
  let dueWithin7DaysCount = 0;
  let overdueCount = 0;

  for (const d of activeDebts) {
    totalOutstandingDebt = roundMoney(totalOutstandingDebt + d.current_balance);
    totalMonthlyMinimum = roundMoney(totalMonthlyMinimum + d.estimatedMinimumPayment);

    const bucket = byType[d.debt_type];
    bucket.count += 1;
    bucket.totalBalance = roundMoney(bucket.totalBalance + d.current_balance);

    if (d.credit_limit && d.credit_limit > 0) {
      totalCreditLimit = roundMoney(totalCreditLimit + d.credit_limit);
      totalRevolvingUsed = roundMoney(totalRevolvingUsed + d.creditAvailability.totalUsed);
    }

    if (d.cycleStatus === 'overdue') {
      overdueCount += 1;
    }
    if (
      d.cycleDates.daysUntilDue !== null &&
      d.cycleDates.daysUntilDue >= 0 &&
      d.cycleDates.daysUntilDue <= 7 &&
      d.cycleStatus !== 'paid'
    ) {
      dueWithin7DaysCount += 1;
      dueWithin7DaysAmount = roundMoney(dueWithin7DaysAmount + d.estimatedMinimumPayment);
    }
  }

  const overallCreditUtilizationPercent =
    totalCreditLimit > 0
      ? Math.round((totalRevolvingUsed / totalCreditLimit) * 1000) / 10
      : null;

  return {
    currency: activeDebts[0]?.currency ?? 'THB',
    totalOutstandingDebt,
    totalMonthlyMinimum,
    totalCreditLimit,
    totalRevolvingUsed,
    overallCreditUtilizationPercent,
    dueWithin7DaysAmount,
    dueWithin7DaysCount,
    overdueCount,
    activeAccountsCount: activeDebts.length,
    byType,
  };
}

export class SupabaseDebtRepository implements IDebtRepository {
  constructor(private readonly client: DbClient) {}

  private enrichDebts(
    allDebts: DebtRecord[],
    latestStatementsByDebt: Map<string, DebtStatementRecord>,
    today: Date = new Date(),
  ): DebtWithMetrics[] {
    const childrenByParent = new Map<string, DebtRecord[]>();
    for (const d of allDebts) {
      if (d.parent_debt_id) {
        const list = childrenByParent.get(d.parent_debt_id) ?? [];
        list.push(d);
        childrenByParent.set(d.parent_debt_id, list);
      }
    }

    return allDebts.map((debt) => {
      const linkedInstallments = childrenByParent.get(debt.id) ?? [];
      const latestStatement = latestStatementsByDebt.get(debt.id) ?? null;
      const creditAvailability = computeAvailableCredit(debt, linkedInstallments);
      const estimatedMinimumPayment = computeMinimumPayment(
        debt,
        latestStatement && latestStatement.status !== 'paid'
          ? Math.max(0, latestStatement.statement_balance - latestStatement.amount_paid)
          : undefined,
      );
      const cycleDates = computeNextCycleDates(
        debt.statement_day,
        debt.payment_due_day,
        today,
        latestStatement && latestStatement.status !== 'paid'
          ? latestStatement.due_date
          : debt.next_due_date,
      );
      const cycleStatus = computeCycleStatus(debt, latestStatement, today);

      return {
        ...debt,
        creditAvailability,
        estimatedMinimumPayment,
        cycleDates,
        cycleStatus,
        latestStatement,
        linkedInstallments,
      };
    });
  }

  async listDebts(userId: string, filters: DebtListFilters = {}): Promise<DebtWithMetrics[]> {
    const [debtsRes, statementsRes] = await Promise.all([
      this.client
        .from('debts')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: true }),
      this.client
        .from('debt_statements')
        .select('*')
        .eq('user_id', userId)
        .order('statement_date', { ascending: false }),
    ]);

    if (debtsRes.error) throw new Error(`Failed to list debts: ${debtsRes.error.message}`);
    if (statementsRes.error) {
      throw new Error(`Failed to list statements: ${statementsRes.error.message}`);
    }

    const allDebts = (debtsRes.data ?? []).map((r) =>
      normalizeDebtRow(r as Record<string, unknown>),
    );

    const latestByDebt = new Map<string, DebtStatementRecord>();
    for (const row of statementsRes.data ?? []) {
      const s = normalizeStatementRow(row as Record<string, unknown>);
      if (!latestByDebt.has(s.debt_id)) {
        latestByDebt.set(s.debt_id, s);
      }
    }

    const enriched = this.enrichDebts(allDebts, latestByDebt);

    return enriched.filter((d) => {
      if (filters.debtType && d.debt_type !== filters.debtType) return false;
      if (filters.status && d.status !== filters.status) return false;
      if (
        filters.source &&
        !d.source.toLowerCase().includes(filters.source.toLowerCase()) &&
        !d.name.toLowerCase().includes(filters.source.toLowerCase())
      ) {
        return false;
      }
      return true;
    });
  }

  async getDebtActivity(
    userId: string,
    debtId: string,
  ): Promise<{ transactions: DebtTransactionRecord[]; statements: DebtStatementRecord[] }> {
    const [transactions, statements] = await Promise.all([
      this.listTransactions(userId, debtId, 50),
      this.listStatements(userId, debtId),
    ]);
    return { transactions, statements };
  }

  async getDebtDetail(userId: string, debtId: string): Promise<DebtDetailResponse | null> {
    const [all, activity] = await Promise.all([
      this.listDebts(userId),
      this.getDebtActivity(userId, debtId),
    ]);
    const debt = all.find((d) => d.id === debtId);
    if (!debt) return null;

    return { debt, transactions: activity.transactions, statements: activity.statements };
  }

  async createDebt(userId: string, input: CreateDebtInput): Promise<DebtRecord> {
    const payload = {
      user_id: userId,
      parent_debt_id: input.parent_debt_id ?? null,
      name: input.name,
      source: input.source,
      debt_type: input.debt_type,
      status: input.status ?? 'active',
      currency: input.currency ?? 'THB',
      current_balance: roundMoney(input.current_balance ?? 0),
      credit_limit: input.credit_limit ?? null,
      original_amount: input.original_amount ?? (input.debt_type === 'installment' || input.debt_type === 'personal' ? roundMoney(input.current_balance ?? 0) : null),
      apr: input.apr ?? 0,
      min_payment_type: input.min_payment_type ?? 'percent_or_fixed',
      min_payment_value: input.min_payment_value ?? 5,
      min_payment_floor: input.min_payment_floor ?? 500,
      statement_day: input.statement_day ?? null,
      payment_due_day: input.payment_due_day ?? null,
      total_installments: input.total_installments ?? null,
      paid_installments: input.paid_installments ?? (input.debt_type === 'installment' ? 0 : null),
      monthly_installment: input.monthly_installment ?? null,
      start_date: input.start_date ?? null,
      next_due_date: input.next_due_date ?? null,
      last_four: input.last_four ?? null,
      card_style: input.card_style ?? 'slate_navy',
      card_network: input.card_network ?? 'none',
      notes: input.notes ?? null,
    };

    const { data, error } = await this.client.from('debts').insert(payload).select('*').single();
    if (error) throw new Error(`Failed to create debt: ${error.message}`);
    return normalizeDebtRow(data as Record<string, unknown>);
  }

  async updateDebt(userId: string, debtId: string, input: UpdateDebtInput): Promise<DebtRecord> {
    const { data, error } = await this.client
      .from('debts')
      .update(input)
      .eq('id', debtId)
      .eq('user_id', userId)
      .select('*')
      .single();

    if (error) throw new Error(`Failed to update debt: ${error.message}`);
    return normalizeDebtRow(data as Record<string, unknown>);
  }

  async deleteDebt(userId: string, debtId: string): Promise<{ deletedId: string }> {
    const { error } = await this.client
      .from('debts')
      .delete()
      .eq('id', debtId)
      .eq('user_id', userId);

    if (error) throw new Error(`Failed to delete debt: ${error.message}`);
    return { deletedId: debtId };
  }

  async recordTransaction(
    userId: string,
    input: RecordTransactionInput,
    actor: SourceActor = 'user',
  ): Promise<{ transaction: DebtTransactionRecord; debt: DebtRecord }> {
    const delta = computeTransactionDelta(
      input.tx_type,
      input.amount,
      input.adjustment_direction ?? 'increase',
    );

    const { data, error } = await this.client.rpc('record_debt_transaction', {
      p_user_id: userId,
      p_debt_id: input.debt_id,
      p_tx_type: input.tx_type,
      p_amount: roundMoney(input.amount),
      p_balance_delta: delta,
      p_tx_date: input.tx_date ?? new Date().toISOString().slice(0, 10),
      p_statement_id: input.statement_id ?? null,
      p_merchant_or_note: input.merchant_or_note ?? null,
      p_category: input.category ?? null,
      p_source_actor: actor,
    });

    if (error) throw new Error(`Failed to record transaction: ${error.message}`);

    const parsed = data as {
      transaction: Record<string, unknown>;
      debt: Record<string, unknown>;
    };

    return {
      transaction: normalizeTxRow(parsed.transaction),
      debt: normalizeDebtRow(parsed.debt),
    };
  }

  async listTransactions(
    userId: string,
    debtId: string,
    limit: number = 50,
  ): Promise<DebtTransactionRecord[]> {
    const { data, error } = await this.client
      .from('debt_transactions')
      .select('*')
      .eq('user_id', userId)
      .eq('debt_id', debtId)
      .order('tx_date', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(limit);

    if (error) throw new Error(`Failed to list transactions: ${error.message}`);
    return (data ?? []).map((r) => normalizeTxRow(r as Record<string, unknown>));
  }

  async deleteTransaction(
    userId: string,
    transactionId: string,
  ): Promise<{ deletedTransactionId: string; debt: DebtRecord }> {
    const { data, error } = await this.client.rpc('delete_debt_transaction_and_recalculate', {
      p_user_id: userId,
      p_transaction_id: transactionId,
    });

    if (error) throw new Error(`Failed to delete transaction: ${error.message}`);
    const parsed = data as {
      deleted_transaction_id: string;
      debt: Record<string, unknown>;
    };
    return {
      deletedTransactionId: parsed.deleted_transaction_id,
      debt: normalizeDebtRow(parsed.debt),
    };
  }

  async closeStatement(userId: string, input: CloseStatementInput): Promise<DebtStatementRecord> {
    const { data: debtRow, error: debtErr } = await this.client
      .from('debts')
      .select('*')
      .eq('id', input.debt_id)
      .eq('user_id', userId)
      .single();

    if (debtErr || !debtRow) throw new Error('Debt account not found');
    const debt = normalizeDebtRow(debtRow as Record<string, unknown>);

    const minimumDue =
      input.minimum_due !== undefined
        ? roundMoney(input.minimum_due)
        : computeMinimumPayment(debt, input.statement_balance);

    const status = input.statement_balance <= 0 ? 'paid' : 'unpaid';

    const { data, error } = await this.client
      .from('debt_statements')
      .insert({
        user_id: userId,
        debt_id: input.debt_id,
        cycle_start_date: input.cycle_start_date ?? null,
        statement_date: input.statement_date,
        due_date: input.due_date,
        statement_balance: roundMoney(input.statement_balance),
        minimum_due: minimumDue,
        amount_paid: 0,
        status,
      })
      .select('*')
      .single();

    if (error) throw new Error(`Failed to close statement: ${error.message}`);

    // Keep debt.next_due_date aligned with latest statement due date
    await this.client
      .from('debts')
      .update({ next_due_date: input.due_date })
      .eq('id', input.debt_id)
      .eq('user_id', userId);

    return normalizeStatementRow(data as Record<string, unknown>);
  }

  async markCyclePaid(
    userId: string,
    input: MarkCyclePaidInput,
  ): Promise<{ debt: DebtRecord; statement: DebtStatementRecord; nextDueDate: string }> {
    const { data: debtRow, error: debtErr } = await this.client
      .from('debts')
      .select('*')
      .eq('id', input.debt_id)
      .eq('user_id', userId)
      .single();

    if (debtErr || !debtRow) throw new Error('Debt account not found');
    const debt = normalizeDebtRow(debtRow as Record<string, unknown>);

    const today = new Date();
    const todayIso = formatIsoDateUTC(today);

    const existingStatements = await this.listStatements(userId, input.debt_id);
    const openStatement = existingStatements.find((s) => s.status !== 'paid') ?? null;

    const computedCycle = computeNextCycleDates(
      debt.statement_day,
      debt.payment_due_day,
      today,
      openStatement?.due_date ?? debt.next_due_date,
    );

    const paidDueDate =
      input.paid_due_date ??
      openStatement?.due_date ??
      computedCycle.nextDueDate ??
      todayIso;

    const nextDueDate = advanceDateByOneMonthUTC(paidDueDate, debt.payment_due_day);

    let statement: DebtStatementRecord;
    if (openStatement) {
      const { data: updatedStmt, error: stmtErr } = await this.client
        .from('debt_statements')
        .update({
          amount_paid: openStatement.statement_balance,
          status: 'paid',
        })
        .eq('id', openStatement.id)
        .eq('user_id', userId)
        .select('*')
        .single();

      if (stmtErr) throw new Error(`Failed to mark statement paid: ${stmtErr.message}`);
      statement = normalizeStatementRow(updatedStmt as Record<string, unknown>);
    } else {
      const minDue = computeMinimumPayment(debt, debt.current_balance);
      const stmtBalance = roundMoney(debt.current_balance);
      const { data: createdStmt, error: stmtErr } = await this.client
        .from('debt_statements')
        .insert({
          user_id: userId,
          debt_id: input.debt_id,
          statement_date: todayIso,
          due_date: paidDueDate,
          statement_balance: stmtBalance,
          minimum_due: minDue,
          amount_paid: stmtBalance,
          status: 'paid',
        })
        .select('*')
        .single();

      if (stmtErr) throw new Error(`Failed to record paid cycle statement: ${stmtErr.message}`);
      statement = normalizeStatementRow(createdStmt as Record<string, unknown>);
    }

    const { data: updatedDebt, error: updErr } = await this.client
      .from('debts')
      .update({ next_due_date: nextDueDate })
      .eq('id', input.debt_id)
      .eq('user_id', userId)
      .select('*')
      .single();

    if (updErr) throw new Error(`Failed to advance next_due_date: ${updErr.message}`);

    return {
      debt: normalizeDebtRow(updatedDebt as Record<string, unknown>),
      statement,
      nextDueDate,
    };
  }

  async listStatements(userId: string, debtId: string): Promise<DebtStatementRecord[]> {
    const { data, error } = await this.client
      .from('debt_statements')
      .select('*')
      .eq('user_id', userId)
      .eq('debt_id', debtId)
      .order('statement_date', { ascending: false });

    if (error) throw new Error(`Failed to list statements: ${error.message}`);
    return (data ?? []).map((r) => normalizeStatementRow(r as Record<string, unknown>));
  }

  async convertToInstallment(
    userId: string,
    input: ConvertToInstallmentInput,
    actor: SourceActor = 'user',
  ): Promise<{
    sourceDebt: DebtRecord;
    installmentDebt: DebtRecord;
    conversionTransaction: DebtTransactionRecord;
  }> {
    const { data, error } = await this.client.rpc('convert_balance_to_installment', {
      p_user_id: userId,
      p_source_debt_id: input.source_debt_id,
      p_plan_name: input.plan_name,
      p_amount: roundMoney(input.amount),
      p_total_installments: input.total_installments,
      p_apr: input.apr ?? 0,
      p_monthly_installment: input.monthly_installment ?? null,
      p_start_date: input.start_date ?? new Date().toISOString().slice(0, 10),
      p_payment_due_day: input.payment_due_day ?? null,
      p_link_to_parent_card: input.link_to_parent_card ?? true,
      p_notes: input.notes ?? null,
      p_source_actor: actor,
    });

    if (error) throw new Error(`Failed to convert balance to installment: ${error.message}`);
    const parsed = data as {
      source_debt: Record<string, unknown>;
      installment_debt: Record<string, unknown>;
      conversion_transaction: Record<string, unknown>;
    };

    return {
      sourceDebt: normalizeDebtRow(parsed.source_debt),
      installmentDebt: normalizeDebtRow(parsed.installment_debt),
      conversionTransaction: normalizeTxRow(parsed.conversion_transaction),
    };
  }

  async getPortfolioSummary(userId: string): Promise<DebtPortfolioSummary> {
    const debts = await this.listDebts(userId, { status: 'active' });
    return computePortfolioSummaryFromDebts(debts);
  }

  async getUpcomingObligations(
    userId: string,
    daysAhead: number = 30,
  ): Promise<UpcomingObligation[]> {
    const activeDebts = await this.listDebts(userId, { status: 'active' });
    const events: UpcomingObligation[] = [];

    for (const d of activeDebts) {
      if (d.cycleDates.nextDueDate && d.cycleDates.daysUntilDue !== null) {
        if (d.cycleDates.daysUntilDue <= daysAhead) {
          events.push({
            debtId: d.id,
            debtName: d.name,
            source: d.source,
            debtType: d.debt_type,
            eventType: 'payment_due',
            date: d.cycleDates.nextDueDate,
            daysFromToday: d.cycleDates.daysUntilDue,
            estimatedAmount: d.estimatedMinimumPayment,
            currency: d.currency,
            cycleStatus: d.cycleStatus,
          });
        }
      }

      if (d.cycleDates.nextStatementDate) {
        const stmtDays = Math.round(
          (new Date(`${d.cycleDates.nextStatementDate}T00:00:00Z`).getTime() -
            new Date(`${new Date().toISOString().slice(0, 10)}T00:00:00Z`).getTime()) /
            86_400_000,
        );
        if (stmtDays >= 0 && stmtDays <= daysAhead) {
          events.push({
            debtId: d.id,
            debtName: d.name,
            source: d.source,
            debtType: d.debt_type,
            eventType: 'statement_close',
            date: d.cycleDates.nextStatementDate,
            daysFromToday: stmtDays,
            estimatedAmount: d.current_balance,
            currency: d.currency,
            cycleStatus: d.cycleStatus,
          });
        }
      }
    }

    return events.sort((a, b) => a.date.localeCompare(b.date));
  }
}
