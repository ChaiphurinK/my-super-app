import {
  parsedReceiptSchema,
  parseThaiSlipQrPayload,
  type CashflowAccountRecord,
  type CashflowCategoryRecord,
  type DebtRecord,
  type ParsedReceiptPayload,
  type ThaiSlipQrInfo,
} from '@superapp/core';

export interface ReceiptParserContext {
  imageBase64: string;
  mimeType: string;
  qrRawPayload?: string | null;
  accounts: Pick<CashflowAccountRecord, 'id' | 'name' | 'provider' | 'account_type' | 'last_four'>[];
  debts: Pick<DebtRecord, 'id' | 'name' | 'source' | 'debt_type' | 'last_four'>[];
  categories: Pick<CashflowCategoryRecord, 'id' | 'slug' | 'name' | 'kind'>[];
  todayIso?: string;
}

export interface ReceiptParseOutcome {
  parsed: ParsedReceiptPayload;
  qrInfo: ThaiSlipQrInfo | null;
  parserName: string;
  errorMessage?: string;
}

/**
 * Swappable server-side receipt parsing interface.
 * Swap Gemini for OpenAI or a custom OCR pipeline without touching API or Cash Flow logic.
 */
export interface ReceiptParser {
  readonly name: string;
  parse(context: ReceiptParserContext): Promise<ReceiptParseOutcome>;
}

const GEMINI_RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    is_receipt: { type: 'BOOLEAN' },
    confidence: { type: 'NUMBER' },
    tx_type: { type: 'STRING', enum: ['expense', 'income', 'transfer', 'debt_payment'] },
    amount: { type: 'NUMBER', nullable: true },
    currency: { type: 'STRING' },
    tx_date: { type: 'STRING', nullable: true },
    merchant_or_note: { type: 'STRING', nullable: true },
    recipient_name: { type: 'STRING', nullable: true },
    source_bank_hint: { type: 'STRING', nullable: true },
    source_last_four: { type: 'STRING', nullable: true },
    destination_bank_hint: { type: 'STRING', nullable: true },
    destination_last_four: { type: 'STRING', nullable: true },
    matched_account_id: { type: 'STRING', nullable: true },
    matched_to_account_id: { type: 'STRING', nullable: true },
    matched_debt_id: { type: 'STRING', nullable: true },
    suggested_category_slug: { type: 'STRING', nullable: true },
    suggested_category_name: { type: 'STRING', nullable: true },
    provider_ref_id: { type: 'STRING', nullable: true },
    line_items: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          description: { type: 'STRING' },
          amount: { type: 'NUMBER' },
        },
        required: ['description', 'amount'],
      },
    },
    raw_summary: { type: 'STRING', nullable: true },
  },
  required: ['is_receipt', 'confidence', 'tx_type', 'currency'],
};

const BANK_ALIAS_GROUPS: ReadonlyArray<ReadonlyArray<string>> = [
  ['kasikorn', 'kbank', 'k plus', 'kplus', 'k+', 'กสิกร', 'make by kbank'],
  ['siam commercial', 'scb', 'scb easy', 'ไทยพาณิชย์', 'cardx'],
  ['krungthai', 'ktb', 'krungthai next', 'กรุงไทย'],
  ['ktc', 'krungthai card', 'เคทีซี'],
  ['bangkok bank', 'bbl', 'bualuang', 'กรุงเทพ', 'บัวหลวง'],
  ['krungsri', 'bay', 'kma', 'กรุงศรี', 'first choice', 'เฟิร์สช้อยส์'],
  ['ttb', 'tmb', 'thanachart', 'ทหารไทย', 'ธนชาต'],
  ['gsb', 'mymo', 'ออมสิน'],
  ['uob', 'tmrw', 'ยูโอบี'],
  ['truemoney', 'true money', 'ทรูมันนี่'],
  ['line bk', 'linebk'],
  ['aeon', 'อิออน'],
  ['citi', 'citibank'],
  ['promptpay', 'พร้อมเพย์'],
  ['shopee', 'spaylater', 'shopeepay'],
];

function canonicalBankGroupIndex(text: string | null | undefined): number | null {
  if (!text) return null;
  const lower = text.toLowerCase();
  for (let i = 0; i < BANK_ALIAS_GROUPS.length; i += 1) {
    const group = BANK_ALIAS_GROUPS[i];
    if (group?.some((alias) => lower.includes(alias))) {
      return i;
    }
  }
  return null;
}

function extractLastFourDigits(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const matches = raw.match(/\d{4}/g);
  if (!matches || matches.length === 0) return null;
  return matches[matches.length - 1] ?? null;
}

function matchLiquidAccountDeterministically(
  accounts: ReceiptParserContext['accounts'],
  bankHint: string | null,
  lastFour: string | null,
  excludeId?: string | null,
): string | null {
  const pool = excludeId ? accounts.filter((a) => a.id !== excludeId) : accounts;
  if (pool.length === 0) return null;

  const hintGroup = canonicalBankGroupIndex(bankHint);

  // 1. Exact last-4 digits match (handles multiple accounts at the exact same bank)
  if (lastFour) {
    const byLastFour = pool.filter((a) => a.last_four === lastFour);
    if (byLastFour.length === 1) return byLastFour[0]?.id ?? null;
    if (byLastFour.length > 1 && hintGroup !== null) {
      const narrowed = byLastFour.filter(
        (a) => canonicalBankGroupIndex(`${a.provider} ${a.name}`) === hintGroup,
      );
      if (narrowed.length === 1) return narrowed[0]?.id ?? null;
    }
  }

  // 2. Unique bank/provider match (only auto-match if user has strictly 1 account at that bank)
  if (hintGroup !== null) {
    const byBank = pool.filter(
      (a) => canonicalBankGroupIndex(`${a.provider} ${a.name}`) === hintGroup,
    );
    if (byBank.length === 1) return byBank[0]?.id ?? null;
  }

  // 3. Direct substring match on account name/provider if unambiguous
  if (bankHint && bankHint.trim().length >= 3) {
    const lowerHint = bankHint.trim().toLowerCase();
    const byText = pool.filter(
      (a) =>
        a.provider.toLowerCase().includes(lowerHint) || a.name.toLowerCase().includes(lowerHint),
    );
    if (byText.length === 1) return byText[0]?.id ?? null;
  }

  return null;
}

function matchDebtDeterministically(
  debts: ReceiptParserContext['debts'],
  hints: Array<string | null | undefined>,
  lastFour: string | null,
): string | null {
  if (debts.length === 0) return null;
  const combinedHint = hints.filter(Boolean).join(' ');
  const hintGroup = canonicalBankGroupIndex(combinedHint);

  if (lastFour) {
    const byLastFour = debts.filter((d) => d.last_four === lastFour);
    if (byLastFour.length === 1) return byLastFour[0]?.id ?? null;
    if (byLastFour.length > 1 && hintGroup !== null) {
      const narrowed = byLastFour.filter(
        (d) => canonicalBankGroupIndex(`${d.source} ${d.name}`) === hintGroup,
      );
      if (narrowed.length === 1) return narrowed[0]?.id ?? null;
    }
  }

  if (hintGroup !== null) {
    const byBank = debts.filter(
      (d) => canonicalBankGroupIndex(`${d.source} ${d.name}`) === hintGroup,
    );
    if (byBank.length === 1) return byBank[0]?.id ?? null;
  }

  return null;
}

function buildPrompt(ctx: ReceiptParserContext, qrInfo: ThaiSlipQrInfo | null): string {
  const today = ctx.todayIso ?? new Date().toISOString().slice(0, 10);
  const accountsJson = JSON.stringify(ctx.accounts);
  const debtsJson = JSON.stringify(ctx.debts);
  const categoriesJson = JSON.stringify(
    ctx.categories.map((c) => ({ slug: c.slug, name: c.name, kind: c.kind })),
  );

  return [
    'You are a precision Thai & English financial receipt and mobile banking e-slip parser for a personal finance app.',
    `Today's date is ${today}. Note that Thai bank e-slips sometimes display Buddhist Era (BE) years (e.g. 2569 = 2026 CE, subtract 543) or 2-digit BE years (e.g. 69 -> 2026). Always output tx_date in Gregorian ISO format YYYY-MM-DD.`,
    'Determine first whether the image is actually a payment receipt, bank transfer e-slip (K PLUS, SCB EASY, Krungthai NEXT, ttb touch, Krungsri KMA, MAKE by KBank, TrueMoney, Bualuang, etc.), credit card bill payment slip, or invoice. If it is a random photo, meme, or non-financial screenshot, set is_receipt=false and confidence=0.',
    'Classify tx_type carefully:',
    '- "debt_payment": bill payment / transfer paying a credit card, cash card, or loan matching one of the user\'s tracked debts.',
    '- "transfer": moving money between two of the user\'s own liquid accounts.',
    '- "income": salary, refund, or incoming transfer received by the user.',
    '- "expense": everyday purchase, QR PromptPay merchant payment, bill payment, delivery, dining, etc.',
    'IMPORTANT — Merchant / Recipient Extraction:',
    '- Always populate BOTH `merchant_or_note` AND `recipient_name` with the exact merchant, biller, shop, or recipient name printed on the slip (for example "บริษัท ทีแอลพีที จำกัด", "สำนักงานสลากกินแบ่งรัฐบาล", "Cafe Amazon", "7-Eleven", or the PromptPay recipient name). Keep it concise and clean; never leave `merchant_or_note` null if any recipient/biller/merchant name is visible.',
    'IMPORTANT — Account & Bank Identification:',
    '- Always populate `source_bank_hint` with the sending/paying bank or wallet name visible on the slip (e.g. "Kasikornbank (K PLUS)", "SCB EASY", "Krungthai NEXT", "TrueMoney").',
    '- Always populate `source_last_four` with the 4 visible digits of the sending/paying masked account or card number if shown (e.g. from "xxx-x-x3749-x" extract "3749").',
    '- Populate `destination_bank_hint` and `destination_last_four` if a receiving bank/card/account number is shown.',
    '- Match `matched_account_id` / `matched_to_account_id` / `matched_debt_id` ONLY using exact UUIDs from the provided lists below when clearly identifiable (otherwise null).',
    'Pick `suggested_category_slug` from the user\'s categories list when applicable.',
    'Extract `provider_ref_id` (transaction reference number on Thai bank slips) for deduplication if visible.',
    qrInfo?.isMiniQr
      ? `Pre-decoded Thai PromptPay Mini-QR metadata: sendingBankCode=${qrInfo.sendingBankCode}, sendingBankName=${qrInfo.sendingBankName ?? 'unknown'}, providerRefId=${qrInfo.providerRefId}. Prefer this exact providerRefId.`
      : 'No pre-decoded Mini-QR metadata was provided.',
    `User Liquid Accounts: ${accountsJson}`,
    `User Tracked Debts: ${debtsJson}`,
    `User Categories: ${categoriesJson}`,
  ].join('\n');
}

function sanitizeUuidOrNull(value: unknown, allowedIds: Set<string>): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return allowedIds.has(trimmed) ? trimmed : null;
}

function nonEmptyStringOrNull(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

const DEFAULT_GEMINI_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite',
  'gemini-3.6-flash',
] as const;

const PER_MODEL_TIMEOUT_MS = 10000;
const TOTAL_PARSE_BUDGET_MS = 22000;

export class GeminiReceiptParser implements ReceiptParser {
  readonly name = 'gemini-vision';

  constructor(
    private readonly apiKey: string | undefined = process.env.GEMINI_API_KEY,
    private readonly model: string = process.env.GEMINI_RECEIPT_MODEL || DEFAULT_GEMINI_MODELS[0],
    private readonly fetchImpl: typeof fetch = fetch,
  ) {}

  private buildCandidateModels(): string[] {
    const primary = this.model.trim().replace(/^models\//, '');
    return Array.from(new Set([primary, ...DEFAULT_GEMINI_MODELS].filter(Boolean)));
  }

  private buildRequestBody(
    context: ReceiptParserContext,
    qrInfo: ThaiSlipQrInfo | null,
    modelName: string,
  ): string {
    const generationConfig: Record<string, unknown> = {
      temperature: 0.1,
      responseMimeType: 'application/json',
      responseSchema: GEMINI_RESPONSE_SCHEMA,
    };

    // Disable slow thinking tokens on non-lite Flash models so receipt extraction returns in ~2-3s
    if (!modelName.includes('lite')) {
      generationConfig.thinkingConfig = { thinkingBudget: 0 };
    }

    return JSON.stringify({
      contents: [
        {
          role: 'user',
          parts: [
            { text: buildPrompt(context, qrInfo) },
            {
              inlineData: {
                mimeType: context.mimeType,
                data: context.imageBase64,
              },
            },
          ],
        },
      ],
      generationConfig,
    });
  }

  async parse(context: ReceiptParserContext): Promise<ReceiptParseOutcome> {
    const qrInfo = context.qrRawPayload ? parseThaiSlipQrPayload(context.qrRawPayload) : null;

    const fallbackPayload: ParsedReceiptPayload = {
      is_receipt: true,
      confidence: 0,
      tx_type: 'expense',
      amount: null,
      currency: 'THB',
      tx_date: context.todayIso ?? new Date().toISOString().slice(0, 10),
      merchant_or_note: null,
      source_bank_hint: qrInfo?.sendingBankName ?? null,
      destination_bank_hint: null,
      matched_account_id: null,
      matched_to_account_id: null,
      matched_debt_id: null,
      suggested_category_slug: null,
      suggested_category_name: null,
      provider_ref_id: qrInfo?.providerRefId ?? null,
      line_items: [],
      raw_summary: null,
    };

    if (!this.apiKey) {
      return {
        parsed: fallbackPayload,
        qrInfo,
        parserName: this.name,
        errorMessage: 'GEMINI_API_KEY is not configured; receipt saved for manual review.',
      };
    }

    const candidateModels = this.buildCandidateModels();
    let lastError = 'Gemini receipt parsing failed; saved for manual review.';
    const startedAt = Date.now();

    try {
      let response: Response | null = null;
      let usedModel = candidateModels[0] ?? DEFAULT_GEMINI_MODELS[0];

      for (const candidateModel of candidateModels) {
        const remainingBudget = TOTAL_PARSE_BUDGET_MS - (Date.now() - startedAt);
        if (remainingBudget <= 1000) {
          break;
        }
        const attemptTimeout = Math.min(PER_MODEL_TIMEOUT_MS, remainingBudget);

        const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
          candidateModel,
        )}:generateContent?key=${encodeURIComponent(this.apiKey)}`;

        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), attemptTimeout);

        let attempt: Response;
        try {
          attempt = await this.fetchImpl(endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: this.buildRequestBody(context, qrInfo, candidateModel),
            signal: controller.signal,
          });
        } catch (fetchErr) {
          clearTimeout(timer);
          const isAbort = fetchErr instanceof Error && fetchErr.name === 'AbortError';
          lastError = isAbort
            ? `Gemini API (${candidateModel}) timed out after ${Math.round(attemptTimeout / 1000)}s`
            : `Gemini API (${candidateModel}) network error: ${fetchErr instanceof Error ? fetchErr.message : String(fetchErr)}`;
          continue;
        } finally {
          clearTimeout(timer);
        }

        if (attempt.ok) {
          response = attempt;
          usedModel = candidateModel;
          break;
        }

        const bodyText = await attempt.text().catch(() => '');
        lastError = `Gemini API (${candidateModel}) returned ${attempt.status}: ${bodyText.slice(0, 200)}`;

        // Retry next fallback model on unavailable/overloaded/unsupported-config responses
        if (attempt.status !== 404 && attempt.status !== 503 && attempt.status !== 429) {
          break;
        }
      }

      if (!response) {
        return {
          parsed: fallbackPayload,
          qrInfo,
          parserName: this.name,
          errorMessage: lastError,
        };
      }

      const json = (await response.json()) as {
        candidates?: Array<{
          content?: { parts?: Array<{ text?: string }> };
        }>;
      };
      const rawText = json.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!rawText) {
        return {
          parsed: fallbackPayload,
          qrInfo,
          parserName: `${this.name}:${usedModel}`,
          errorMessage: 'Gemini returned an empty response; saved for manual review.',
        };
      }

      const rawObj = JSON.parse(rawText) as Record<string, unknown>;
      const validAccountIds = new Set(context.accounts.map((a) => a.id));
      const validDebtIds = new Set(context.debts.map((d) => d.id));

      const sourceBankHint =
        nonEmptyStringOrNull(rawObj.source_bank_hint) ?? qrInfo?.sendingBankName ?? null;
      const destBankHint = nonEmptyStringOrNull(rawObj.destination_bank_hint);
      const sourceLastFour =
        extractLastFourDigits(rawObj.source_last_four) ?? extractLastFourDigits(sourceBankHint);
      const destLastFour =
        extractLastFourDigits(rawObj.destination_last_four) ?? extractLastFourDigits(destBankHint);
      const merchantOrNote =
        nonEmptyStringOrNull(rawObj.merchant_or_note) ??
        nonEmptyStringOrNull(rawObj.recipient_name) ??
        nonEmptyStringOrNull(rawObj.raw_summary);

      const rawTxType =
        rawObj.tx_type === 'income' ||
        rawObj.tx_type === 'transfer' ||
        rawObj.tx_type === 'debt_payment'
          ? rawObj.tx_type
          : 'expense';

      // Deterministic account matching fallback so Auto-Post never breaks if Gemini Lite omits a 36-char UUID,
      // while staying strictly safe (returns null if ambiguous across multiple accounts at the same bank).
      let matchedAccountId = sanitizeUuidOrNull(rawObj.matched_account_id, validAccountIds);
      let matchedToAccountId = sanitizeUuidOrNull(rawObj.matched_to_account_id, validAccountIds);
      let matchedDebtId = sanitizeUuidOrNull(rawObj.matched_debt_id, validDebtIds);

      if (!matchedAccountId) {
        if (rawTxType === 'income') {
          matchedAccountId =
            matchLiquidAccountDeterministically(context.accounts, destBankHint, destLastFour) ??
            matchLiquidAccountDeterministically(context.accounts, sourceBankHint, sourceLastFour);
        } else {
          matchedAccountId = matchLiquidAccountDeterministically(
            context.accounts,
            sourceBankHint,
            sourceLastFour,
          );
        }
      }

      if (rawTxType === 'transfer' && !matchedToAccountId) {
        matchedToAccountId = matchLiquidAccountDeterministically(
          context.accounts,
          destBankHint,
          destLastFour,
          matchedAccountId,
        );
      }

      if (rawTxType === 'debt_payment' && !matchedDebtId) {
        matchedDebtId = matchDebtDeterministically(
          context.debts,
          [destBankHint, merchantOrNote],
          destLastFour,
        );
      } else if (rawTxType === 'expense' && !matchedAccountId && !matchedDebtId) {
        matchedDebtId = matchDebtDeterministically(
          context.debts,
          [sourceBankHint],
          sourceLastFour,
        );
      }

      const normalizedCandidate = {
        ...rawObj,
        merchant_or_note: merchantOrNote,
        matched_account_id: matchedAccountId,
        matched_to_account_id: matchedToAccountId,
        matched_debt_id: matchedDebtId,
        provider_ref_id: qrInfo?.providerRefId ?? nonEmptyStringOrNull(rawObj.provider_ref_id),
        source_bank_hint: sourceBankHint,
        destination_bank_hint: destBankHint,
        tx_date:
          typeof rawObj.tx_date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(rawObj.tx_date)
            ? rawObj.tx_date
            : null,
        amount:
          typeof rawObj.amount === 'number' && Number.isFinite(rawObj.amount) && rawObj.amount > 0
            ? Math.round(rawObj.amount * 100) / 100
            : null,
      };

      const parsed = parsedReceiptSchema.parse(normalizedCandidate);
      return {
        parsed,
        qrInfo,
        parserName: `${this.name}:${usedModel}`,
      };
    } catch (err) {
      return {
        parsed: fallbackPayload,
        qrInfo,
        parserName: this.name,
        errorMessage:
          err instanceof Error
            ? `Receipt parsing failed (${err.message}); saved for manual review.`
            : 'Receipt parsing failed; saved for manual review.',
      };
    }
  }
}

export function createReceiptParser(): ReceiptParser {
  return new GeminiReceiptParser();
}
