import { describe, expect, it, vi } from 'vitest';
import { GeminiReceiptParser } from './parser';

describe('GeminiReceiptParser', () => {
  const sampleContext = {
    imageBase64: 'ZmFrZS1pbWFnZQ==',
    mimeType: 'image/jpeg',
    accounts: [
      {
        id: '11111111-1111-4111-8111-111111111111',
        name: 'KBank Main',
        provider: 'Kasikornbank (K PLUS)',
        account_type: 'bank' as const,
        last_four: '1234',
      },
    ],
    debts: [
      {
        id: '22222222-2222-4222-8222-222222222222',
        name: 'KTC Platinum',
        source: 'KTC',
        debt_type: 'credit_card' as const,
        last_four: '9876',
      },
    ],
    categories: [
      { id: '33333333-3333-4333-8333-333333333333', slug: 'coffee-drinks', name: 'Coffee & Drinks', kind: 'expense' as const },
    ],
    todayIso: '2026-03-10',
  };

  it('gracefully falls back when GEMINI_API_KEY is missing and retains Thai QR ref', async () => {
    const nested = '00060000010103004022001406512345678901234';
    const qrPayload = `00${String(nested.length).padStart(2, '0')}${nested}5102TH9104ABCD`;
    const parser = new GeminiReceiptParser(undefined);
    const outcome = await parser.parse({ ...sampleContext, qrRawPayload: qrPayload });

    expect(outcome.errorMessage).toContain('GEMINI_API_KEY');
    expect(outcome.parsed.provider_ref_id).toBe('01406512345678901234');
    expect(outcome.parsed.source_bank_hint).toContain('Kasikornbank');
    expect(outcome.parsed.confidence).toBe(0);
  });

  it('parses structured Gemini Vision JSON and validates matched UUIDs', async () => {
    const mockFetch = vi.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({
        candidates: [
          {
            content: {
              parts: [
                {
                  text: JSON.stringify({
                    is_receipt: true,
                    confidence: 0.96,
                    tx_type: 'expense',
                    amount: 145.5,
                    currency: 'THB',
                    tx_date: '2026-03-10',
                    merchant_or_note: 'Cafe Amazon',
                    source_bank_hint: 'K PLUS',
                    destination_bank_hint: null,
                    matched_account_id: '11111111-1111-4111-8111-111111111111',
                    matched_to_account_id: 'not-a-valid-uuid',
                    matched_debt_id: null,
                    suggested_category_slug: 'coffee-drinks',
                    suggested_category_name: 'Coffee & Drinks',
                    provider_ref_id: 'KBANK-REF-999',
                    line_items: [{ description: 'Iced Latte', amount: 145.5 }],
                    raw_summary: 'PromptPay transfer to Cafe Amazon',
                  }),
                },
              ],
            },
          },
        ],
      }),
    })) as unknown as typeof fetch;

    const parser = new GeminiReceiptParser('test-key', 'gemini-2.5-flash', mockFetch);
    const outcome = await parser.parse(sampleContext);

    expect(outcome.errorMessage).toBeUndefined();
    expect(outcome.parsed.is_receipt).toBe(true);
    expect(outcome.parsed.amount).toBe(145.5);
    expect(outcome.parsed.matched_account_id).toBe('11111111-1111-4111-8111-111111111111');
    expect(outcome.parsed.matched_to_account_id).toBeNull();
    expect(outcome.parsed.provider_ref_id).toBe('KBANK-REF-999');
  });

  it('automatically falls back to the next Flash model when the primary model returns 404', async () => {
    const mockFetch = vi
      .fn()
      .mockResolvedValueOnce({
        ok: false,
        status: 404,
        text: async () => 'Model not found',
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      is_receipt: true,
                      confidence: 0.94,
                      tx_type: 'expense',
                      amount: 89,
                      currency: 'THB',
                      tx_date: '2026-03-10',
                      merchant_or_note: '7-Eleven',
                    }),
                  },
                ],
              },
            },
          ],
        }),
      }) as unknown as typeof fetch;

    const parser = new GeminiReceiptParser('test-key', 'retired-model-name', mockFetch);
    const outcome = await parser.parse(sampleContext);

    expect(mockFetch).toHaveBeenCalledTimes(2);
    expect(outcome.errorMessage).toBeUndefined();
    expect(outcome.parsed.amount).toBe(89);
    expect(outcome.parserName).toContain('gemini-3.5-flash-lite');
  });

  it('deterministically matches a unique bank account and fills Thai biller from recipient_name', async () => {
    const mockFetch = vi.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({
        candidates: [
          {
            content: {
              parts: [
                {
                  text: JSON.stringify({
                    is_receipt: true,
                    confidence: 0.99,
                    tx_type: 'expense',
                    amount: 55,
                    currency: 'THB',
                    tx_date: '2026-12-29',
                    merchant_or_note: null,
                    recipient_name: 'บริษัท ทีแอลพีที จำกัด',
                    source_bank_hint: 'ธ.กสิกรไทย',
                    source_last_four: null,
                    matched_account_id: null,
                  }),
                },
              ],
            },
          },
        ],
      }),
    })) as unknown as typeof fetch;

    const parser = new GeminiReceiptParser('test-key', 'gemini-3.5-flash-lite', mockFetch);
    const outcome = await parser.parse(sampleContext);

    expect(outcome.parsed.matched_account_id).toBe('11111111-1111-4111-8111-111111111111');
    expect(outcome.parsed.merchant_or_note).toBe('บริษัท ทีแอลพีที จำกัด');
  });

  it('disambiguates multiple accounts at the same bank via last_four, and stays null when ambiguous', async () => {
    const multiKbankContext = {
      ...sampleContext,
      accounts: [
        {
          id: '11111111-1111-4111-8111-111111111111',
          name: 'KBank Main',
          provider: 'Kasikornbank (K PLUS)',
          account_type: 'bank' as const,
          last_four: '3749',
        },
        {
          id: '44444444-4444-4444-8444-444444444444',
          name: 'KBank Savings',
          provider: 'Kasikornbank (K PLUS)',
          account_type: 'savings' as const,
          last_four: '8812',
        },
      ],
    };

    const makeMock = (lastFour: string | null) =>
      vi.fn(async () => ({
        ok: true,
        status: 200,
        json: async () => ({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      is_receipt: true,
                      confidence: 0.99,
                      tx_type: 'expense',
                      amount: 160,
                      currency: 'THB',
                      tx_date: '2027-01-02',
                      merchant_or_note: 'GrabFood',
                      source_bank_hint: 'K PLUS',
                      source_last_four: lastFour,
                      matched_account_id: null,
                    }),
                  },
                ],
              },
            },
          ],
        }),
      })) as unknown as typeof fetch;

    const matched = await new GeminiReceiptParser(
      'test-key',
      'gemini-3.5-flash-lite',
      makeMock('8812'),
    ).parse(multiKbankContext);
    expect(matched.parsed.matched_account_id).toBe('44444444-4444-4444-8444-444444444444');

    const ambiguous = await new GeminiReceiptParser(
      'test-key',
      'gemini-3.5-flash-lite',
      makeMock(null),
    ).parse(multiKbankContext);
    expect(ambiguous.parsed.matched_account_id).toBeNull();
  });

  it('deterministically matches both source bank and target debt on debt_payment slips', async () => {
    const mockFetch = vi.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({
        candidates: [
          {
            content: {
              parts: [
                {
                  text: JSON.stringify({
                    is_receipt: true,
                    confidence: 0.98,
                    tx_type: 'debt_payment',
                    amount: 5000,
                    currency: 'THB',
                    tx_date: '2027-01-02',
                    merchant_or_note: 'บัตรเครดิต KTC',
                    source_bank_hint: 'K PLUS',
                    source_last_four: '1234',
                    destination_bank_hint: 'KTC',
                    destination_last_four: '9876',
                    matched_account_id: null,
                    matched_debt_id: null,
                  }),
                },
              ],
            },
          },
        ],
      }),
    })) as unknown as typeof fetch;

    const parser = new GeminiReceiptParser('test-key', 'gemini-3.5-flash-lite', mockFetch);
    const outcome = await parser.parse(sampleContext);

    expect(outcome.parsed.matched_account_id).toBe('11111111-1111-4111-8111-111111111111');
    expect(outcome.parsed.matched_debt_id).toBe('22222222-2222-4222-8222-222222222222');
  });
});
