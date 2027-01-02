'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Receipt,
  Sparkles,
  Trash2,
  Upload,
  XCircle,
} from 'lucide-react';
import {
  formatCurrency,
  type CashflowAccountRecord,
  type CashflowCategoryRecord,
  type CashflowReceiptRecord,
  type CashflowSettingsRecord,
  type DebtRecord,
  type ReceiptStatus,
} from '@superapp/core';

interface ReceiptWithUrl extends CashflowReceiptRecord {
  signed_image_url: string | null;
}

export function ReceiptInboxView() {
  const [statusFilter, setStatusFilter] = useState<ReceiptStatus>('pending');
  const [receipts, setReceipts] = useState<ReceiptWithUrl[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [accounts, setAccounts] = useState<CashflowAccountRecord[]>([]);
  const [categories, setCategories] = useState<CashflowCategoryRecord[]>([]);
  const [debts, setDebts] = useState<DebtRecord[]>([]);
  const [settings, setSettings] = useState<CashflowSettingsRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [acting, setActing] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Editable fields for the selected receipt
  const [txType, setTxType] = useState<'expense' | 'income' | 'transfer' | 'debt_payment'>('expense');
  const [amount, setAmount] = useState('');
  const [txDate, setTxDate] = useState(new Date().toISOString().slice(0, 10));
  const [merchant, setMerchant] = useState('');
  const [accountId, setAccountId] = useState('');
  const [toAccountId, setToAccountId] = useState('');
  const [linkedDebtId, setLinkedDebtId] = useState('');
  const [categoryId, setCategoryId] = useState('');

  const loadInbox = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [recRes, accRes, catRes, debtRes, setRes] = await Promise.all([
        fetch(`/api/cashflow/receipts?status=${statusFilter}`),
        fetch('/api/cashflow/accounts'),
        fetch('/api/cashflow/categories'),
        fetch('/api/debts?status=active'),
        fetch('/api/cashflow/settings'),
      ]);
      const [recJson, accJson, catJson, debtJson, setJson] = (await Promise.all([
        recRes.json(),
        accRes.json(),
        catRes.json(),
        debtRes.json(),
        setRes.json(),
      ])) as [
        { receipts?: ReceiptWithUrl[]; error?: string },
        { accounts?: CashflowAccountRecord[] },
        { categories?: CashflowCategoryRecord[] },
        { debts?: DebtRecord[] },
        { settings?: CashflowSettingsRecord },
      ];
      if (!recRes.ok) throw new Error(recJson.error || 'Failed to load receipts');
      const list = recJson.receipts ?? [];
      setReceipts(list);
      setAccounts(accJson.accounts ?? []);
      setCategories(catJson.categories ?? []);
      setDebts(debtJson.debts ?? []);
      setSettings(setJson.settings ?? null);
      setSelectedId((prev) => (prev && list.some((r) => r.id === prev) ? prev : (list[0]?.id ?? null)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load receipt inbox');
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    void loadInbox();
  }, [loadInbox]);

  const selected = receipts.find((r) => r.id === selectedId) ?? null;

  useEffect(() => {
    if (!selected) return;
    const p = selected.parsed_payload;
    setTxType(p?.tx_type ?? 'expense');
    setAmount(p?.amount ? String(p.amount) : '');
    setTxDate(p?.tx_date ?? new Date().toISOString().slice(0, 10));
    setMerchant(p?.merchant_or_note ?? '');
    setAccountId(p?.matched_account_id ?? accounts.find((a) => a.is_default)?.id ?? accounts[0]?.id ?? '');
    setToAccountId(p?.matched_to_account_id ?? '');
    setLinkedDebtId(p?.matched_debt_id ?? '');
    const matchedCat = categories.find((c) => c.slug === p?.suggested_category_slug);
    setCategoryId(matchedCat?.id ?? '');
  }, [selected, accounts, categories]);

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError(null);
    setMessage(null);
    try {
      const form = new FormData();
      form.append('file', file);
      form.append('ingestion_channel', 'web_upload');
      const res = await fetch('/api/cashflow/receipts', {
        method: 'POST',
        body: form,
      });
      const json = (await res.json()) as {
        skipped?: boolean;
        reason?: string;
        auto_posted?: boolean;
        receipt?: ReceiptWithUrl;
        error?: string;
      };
      if (!res.ok) throw new Error(json.error || 'Upload failed');
      if (json.skipped) {
        setMessage(`Skipped duplicate receipt (${json.reason}).`);
      } else if (json.receipt?.error_message) {
        setError(`Saved for manual review: ${json.receipt.error_message}`);
      } else if (json.auto_posted) {
        setMessage('High-confidence receipt parsed and auto-posted to Cashflow!');
      } else {
        setMessage('Receipt parsed by Gemini and added to your Review Inbox.');
      }
      await loadInbox();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to upload receipt');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  }

  async function handleApprove() {
    if (!selected) return;
    const numAmount = Number(amount);
    if (!Number.isFinite(numAmount) || numAmount <= 0) {
      setError('Enter a valid amount before approving');
      return;
    }
    setActing(true);
    setError(null);
    try {
      const selectedCat = categories.find((c) => c.id === categoryId);
      const res = await fetch(`/api/cashflow/receipts/${selected.id}/approve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tx_type: txType,
          amount: numAmount,
          tx_date: txDate,
          merchant_or_note: merchant.trim() || null,
          account_id: accountId || null,
          to_account_id: txType === 'transfer' ? toAccountId || null : null,
          linked_debt_id:
            txType === 'debt_payment' || (txType === 'expense' && !accountId)
              ? linkedDebtId || null
              : null,
          category_id: selectedCat?.id ?? null,
          category_name: selectedCat?.name ?? null,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error || 'Approval failed');
      setMessage('Receipt approved and posted to Cashflow.');
      await loadInbox();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to approve receipt');
    } finally {
      setActing(false);
    }
  }

  async function handleDiscard(id: string) {
    setActing(true);
    try {
      await fetch(`/api/cashflow/receipts/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'discard' }),
      });
      await loadInbox();
    } finally {
      setActing(false);
    }
  }

  async function handleToggleAutoPost() {
    if (!settings) return;
    const res = await fetch('/api/cashflow/settings', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ auto_post_receipts: !settings.auto_post_receipts }),
    });
    if (res.ok) {
      const json = (await res.json()) as { settings: CashflowSettingsRecord };
      setSettings(json.settings);
    }
  }

  return (
    <div className="space-y-6">
      <div className="animate-fade-up flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <Link
            href="/cashflow"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] mb-1.5 transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Cashflow
          </Link>
          <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--accent)] mb-1">
            Automation
          </div>
          <h1 className="font-heading text-3xl font-semibold tracking-tight text-[var(--text-primary)]">
            Receipt &amp; E-Slip Inbox
          </h1>
          <p className="text-xs text-[var(--text-muted)] mt-1">
            Parsed automatically by Gemini Vision with Thai PromptPay Mini-QR deduplication
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {settings && (
            <button
              type="button"
              onClick={handleToggleAutoPost}
              className={`pressable inline-flex items-center gap-1.5 rounded-2xl border px-3.5 py-2.5 text-xs font-medium cursor-pointer ${
                settings.auto_post_receipts
                  ? 'border-[var(--success)]/50 bg-[var(--success-soft)] text-[var(--success-soft-fg)]'
                  : 'atmosphere-glass text-[var(--text-secondary)]'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              Auto-Post (≥{Math.round(settings.auto_post_min_confidence * 100)}%):{' '}
              {settings.auto_post_receipts ? 'ON' : 'OFF'}
            </button>
          )}

          <label className="atmosphere-btn-primary inline-flex items-center gap-2 rounded-2xl px-4 py-2.5 text-xs font-semibold cursor-pointer">
            <Upload className="h-3.5 w-3.5" />
            {uploading ? 'Parsing...' : 'Upload Slip / Receipt'}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              disabled={uploading}
              onChange={handleFileUpload}
              className="hidden"
            />
          </label>
        </div>
      </div>

      {message && (
        <div className="rounded-xl border border-[var(--success)]/30 bg-[var(--success-soft)] px-4 py-3 text-xs text-[var(--success-soft-fg)]">
          {message}
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-[var(--danger)]/30 bg-[var(--danger-soft)] px-4 py-3 text-xs text-[var(--danger-soft-fg)]">
          {error}
        </div>
      )}

      {/* Status Tabs */}
      <div className="inline-flex gap-1 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-1">
        {(['pending', 'auto_posted', 'approved', 'discarded'] as const).map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setStatusFilter(st)}
            className={`rounded-xl px-3.5 py-2 text-xs font-semibold capitalize transition-all cursor-pointer ${
              statusFilter === st
                ? 'bg-[var(--bg-surface-elevated)] text-[var(--text-primary)] shadow-sm'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            {st.replace('_', ' ')}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-10 text-center text-xs text-[var(--text-muted)]">
          Loading receipts...
        </div>
      ) : receipts.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)] p-12 text-center space-y-2">
          <Receipt className="h-8 w-8 mx-auto text-[var(--text-muted)] opacity-60" />
          <div className="text-sm font-semibold text-[var(--text-primary)]">
            No {statusFilter.replace('_', ' ')} receipts
          </div>
          <p className="text-xs text-[var(--text-muted)] max-w-md mx-auto">
            Upload a Thai bank e-slip or receipt photo above, or share/sync slips automatically from
            the Owen&apos;s HQ Android app.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Receipt Queue List */}
          <div className="lg:col-span-4 space-y-2">
            {receipts.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => setSelectedId(r.id)}
                className={`w-full text-left rounded-xl border p-3.5 transition-colors cursor-pointer flex items-center gap-3 ${
                  selectedId === r.id
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)]/30'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-subtle)]'
                }`}
              >
                {r.signed_image_url ? (
                  <img
                    src={r.signed_image_url}
                    alt="Receipt thumbnail"
                    className="h-12 w-12 rounded-lg object-cover border border-[var(--border-subtle)] shrink-0"
                  />
                ) : (
                  <div className="h-12 w-12 rounded-lg bg-[var(--bg-surface-subtle)] flex items-center justify-center shrink-0">
                    <Receipt className="h-5 w-5 text-[var(--text-muted)]" />
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-[var(--text-primary)] truncate">
                      {r.parsed_payload?.merchant_or_note || 'Unlabeled Receipt'}
                    </span>
                    <span className="text-xs font-bold tabular-nums text-[var(--text-primary)]">
                      {r.parsed_payload?.amount
                        ? formatCurrency(r.parsed_payload.amount, r.parsed_payload.currency || 'THB')
                        : '—'}
                    </span>
                  </div>
                  <div className="mt-0.5 flex items-center justify-between text-[11px] text-[var(--text-muted)]">
                    <span>{r.parsed_payload?.tx_date ?? r.created_at.slice(0, 10)}</span>
                    <span>{Math.round(r.confidence * 100)}% conf</span>
                  </div>
                </div>
              </button>
            ))}
          </div>

          {/* Detail Review & Approval Pane */}
          {selected && (
            <div className="lg:col-span-8 atmosphere-glass rounded-3xl p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-3">
                <div className="text-xs font-semibold text-[var(--text-secondary)]">
                  Original Image ({selected.ingestion_channel.replace('_', ' ')})
                </div>
                {selected.signed_image_url ? (
                  <img
                    src={selected.signed_image_url}
                    alt="Receipt preview"
                    className="w-full max-h-[460px] object-contain rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]"
                  />
                ) : (
                  <div className="h-64 rounded-xl bg-[var(--bg-surface-subtle)] flex items-center justify-center text-xs text-[var(--text-muted)]">
                    No image preview available
                  </div>
                )}
                {selected.provider_ref_id && (
                  <div className="text-[11px] font-mono-code text-[var(--text-muted)]">
                    Ref ID: {selected.provider_ref_id}
                  </div>
                )}
                {selected.error_message && (
                  <div className="rounded-lg bg-[var(--warning-soft)] px-3 py-2 text-[11px] text-[var(--warning-soft-fg)]">
                    {selected.error_message}
                  </div>
                )}
              </div>

              <div className="space-y-3.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[var(--text-secondary)]">
                    Extracted Details
                  </span>
                  <span className="rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--accent-soft-fg)]">
                    {Math.round(selected.confidence * 100)}% confidence
                  </span>
                </div>

                <div>
                  <label className="block text-xs text-[var(--text-secondary)] mb-1">Type</label>
                  <select
                    value={txType}
                    disabled={selected.status !== 'pending'}
                    onChange={(e) =>
                      setTxType(e.target.value as 'expense' | 'income' | 'transfer' | 'debt_payment')
                    }
                    className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]"
                  >
                    <option value="expense">Expense</option>
                    <option value="income">Income</option>
                    <option value="transfer">Internal Transfer</option>
                    <option value="debt_payment">Debt Payment (Sync Debt Tracker)</option>
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs text-[var(--text-secondary)] mb-1">
                      Amount (THB)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      disabled={selected.status !== 'pending'}
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                      className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-sm font-bold tabular-nums text-[var(--text-primary)]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[var(--text-secondary)] mb-1">Date</label>
                    <input
                      type="date"
                      disabled={selected.status !== 'pending'}
                      value={txDate}
                      onChange={(e) => setTxDate(e.target.value)}
                      className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs text-[var(--text-secondary)] mb-1">
                    Merchant / Note
                  </label>
                  <input
                    disabled={selected.status !== 'pending'}
                    value={merchant}
                    onChange={(e) => setMerchant(e.target.value)}
                    className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]"
                  />
                </div>

                <div>
                  <label className="block text-xs text-[var(--text-secondary)] mb-1">
                    Account / Wallet
                  </label>
                  <select
                    disabled={selected.status !== 'pending'}
                    value={accountId}
                    onChange={(e) => setAccountId(e.target.value)}
                    className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]"
                  >
                    <option value="">None (use linked credit card)</option>
                    {accounts.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name} ({a.provider})
                      </option>
                    ))}
                  </select>
                </div>

                {txType === 'transfer' && (
                  <div>
                    <label className="block text-xs text-[var(--text-secondary)] mb-1">
                      Destination Account
                    </label>
                    <select
                      disabled={selected.status !== 'pending'}
                      value={toAccountId}
                      onChange={(e) => setToAccountId(e.target.value)}
                      className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]"
                    >
                      <option value="">Select destination...</option>
                      {accounts
                        .filter((a) => a.id !== accountId)
                        .map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.name}
                          </option>
                        ))}
                    </select>
                  </div>
                )}

                {(txType === 'debt_payment' || (txType === 'expense' && !accountId)) && (
                  <div>
                    <label className="block text-xs text-[var(--text-secondary)] mb-1">
                      Linked Debt Account
                    </label>
                    <select
                      disabled={selected.status !== 'pending'}
                      value={linkedDebtId}
                      onChange={(e) => setLinkedDebtId(e.target.value)}
                      className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]"
                    >
                      <option value="">Select debt...</option>
                      {debts.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name} ({d.source})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {(txType === 'expense' || txType === 'income') && (
                  <div>
                    <label className="block text-xs text-[var(--text-secondary)] mb-1">
                      Category
                    </label>
                    <select
                      disabled={selected.status !== 'pending'}
                      value={categoryId}
                      onChange={(e) => setCategoryId(e.target.value)}
                      className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]"
                    >
                      <option value="">Uncategorized</option>
                      {categories
                        .filter((c) => c.kind === (txType === 'income' ? 'income' : 'expense'))
                        .map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                    </select>
                  </div>
                )}

                {selected.status === 'pending' ? (
                  <div className="flex gap-2.5 pt-2">
                    <button
                      type="button"
                      disabled={acting}
                      onClick={handleApprove}
                      className="pressable flex-1 inline-flex items-center justify-center gap-1.5 rounded-2xl bg-[var(--success)] px-4 py-3 text-xs font-semibold text-white dark:text-[#051B2C] hover:opacity-90 disabled:opacity-50 cursor-pointer"
                    >
                      <Check className="h-4 w-4" />
                      Approve &amp; Post
                    </button>
                    <button
                      type="button"
                      disabled={acting}
                      onClick={() => handleDiscard(selected.id)}
                      className="pressable inline-flex items-center justify-center gap-1 rounded-2xl border border-[var(--border-strong)] px-3.5 py-3 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--danger-soft)] hover:text-[var(--danger-soft-fg)] cursor-pointer"
                    >
                      <XCircle className="h-4 w-4" />
                      Discard
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center justify-between rounded-lg bg-[var(--bg-surface-subtle)] px-3 py-2.5 text-xs text-[var(--text-secondary)]">
                    <span className="inline-flex items-center gap-1.5 font-medium capitalize">
                      <CheckCircle2 className="h-4 w-4 text-[var(--success)]" />
                      Status: {selected.status.replace('_', ' ')}
                    </span>
                    <button
                      type="button"
                      onClick={async () => {
                        await fetch(`/api/cashflow/receipts/${selected.id}`, { method: 'DELETE' });
                        await loadInbox();
                      }}
                      className="inline-flex items-center gap-1 text-[var(--danger)] hover:underline cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
