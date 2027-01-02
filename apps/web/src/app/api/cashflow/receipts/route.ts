import crypto from 'node:crypto';
import { NextResponse, type NextRequest } from 'next/server';
import {
  receiptIngestionChannelSchema,
  receiptStatusSchema,
  type CashflowSourceActor,
  type ReceiptIngestionChannel,
} from '@superapp/core';
import { SupabaseCashflowRepository, SupabaseDebtRepository } from '@superapp/db';
import { createReceiptParser } from '@/lib/receipts/parser';
import { requireAuthenticatedOwner } from '@/lib/supabase/server';

export const runtime = 'nodejs';

const MAX_RECEIPT_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

function extensionForMime(mimeType: string): string {
  switch (mimeType) {
    case 'image/png':
      return 'png';
    case 'image/webp':
      return 'webp';
    default:
      return 'jpg';
  }
}

function actorForChannel(channel: ReceiptIngestionChannel): CashflowSourceActor {
  switch (channel) {
    case 'gallery_background':
    case 'gallery_manual':
      return 'mobile_auto';
    case 'share_sheet':
      return 'mobile_share';
    default:
      return 'user';
  }
}

export async function GET(request: NextRequest) {
  const auth = await requireAuthenticatedOwner();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  try {
    const sp = new URL(request.url).searchParams;
    const rawStatus = sp.get('status');
    const status = rawStatus ? receiptStatusSchema.parse(rawStatus) : undefined;
    const limitParam = sp.get('limit');
    const limit = limitParam ? Math.min(200, Math.max(1, Number(limitParam))) : 50;

    const repo = new SupabaseCashflowRepository(auth.supabase);
    const receipts = await repo.listReceipts(auth.user.id, { status, limit });

    // Generate short-lived signed URLs for private receipt previews
    const withUrls = await Promise.all(
      receipts.map(async (r) => {
        if (!r.image_path) return { ...r, signed_image_url: null as string | null };
        const { data } = await auth.supabase.storage
          .from('receipts')
          .createSignedUrl(r.image_path, 60 * 30);
        return {
          ...r,
          signed_image_url: data?.signedUrl ?? null,
        };
      }),
    );

    return NextResponse.json({ receipts: withUrls });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to list receipts' },
      { status: 400 },
    );
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireAuthenticatedOwner();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  try {
    const contentType = request.headers.get('content-type') ?? '';
    let buffer: Buffer;
    let mimeType = 'image/jpeg';
    let ingestionChannel: ReceiptIngestionChannel = 'web_upload';
    let qrRawPayload: string | null = null;
    let deviceAssetId: string | null = null;

    if (contentType.includes('multipart/form-data')) {
      const form = await request.formData();
      const file = form.get('file');
      if (!(file instanceof File)) {
        return NextResponse.json({ error: 'Multipart field "file" is required' }, { status: 400 });
      }
      mimeType = file.type || 'image/jpeg';
      buffer = Buffer.from(await file.arrayBuffer());
      const rawChannel = form.get('ingestion_channel');
      if (typeof rawChannel === 'string' && rawChannel) {
        ingestionChannel = receiptIngestionChannelSchema.parse(rawChannel);
      }
      const rawQr = form.get('qr_raw_payload');
      if (typeof rawQr === 'string' && rawQr.trim()) qrRawPayload = rawQr.trim();
      const rawAsset = form.get('device_asset_id');
      if (typeof rawAsset === 'string' && rawAsset.trim()) deviceAssetId = rawAsset.trim();
    } else {
      const body = (await request.json()) as {
        image_base64?: string;
        mime_type?: string;
        ingestion_channel?: string;
        qr_raw_payload?: string | null;
        device_asset_id?: string | null;
      };
      if (!body.image_base64) {
        return NextResponse.json({ error: 'image_base64 is required' }, { status: 400 });
      }
      const cleanBase64 = body.image_base64.replace(/^data:[^;]+;base64,/, '');
      buffer = Buffer.from(cleanBase64, 'base64');
      mimeType = body.mime_type || 'image/jpeg';
      if (body.ingestion_channel) {
        ingestionChannel = receiptIngestionChannelSchema.parse(body.ingestion_channel);
      }
      qrRawPayload = body.qr_raw_payload?.trim() || null;
      deviceAssetId = body.device_asset_id?.trim() || null;
    }

    if (!ALLOWED_MIME_TYPES.has(mimeType)) {
      return NextResponse.json(
        { error: `Unsupported image type: ${mimeType}. Use JPEG, PNG, or WebP.` },
        { status: 400 },
      );
    }

    if (buffer.byteLength === 0 || buffer.byteLength > MAX_RECEIPT_BYTES) {
      return NextResponse.json(
        { error: 'Receipt image must be between 1 byte and 5 MB' },
        { status: 400 },
      );
    }

    const imageSha256 = crypto.createHash('sha256').update(buffer).digest('hex');
    const cashflowRepo = new SupabaseCashflowRepository(auth.supabase);
    const debtRepo = new SupabaseDebtRepository(auth.supabase);

    // 1. Fast SHA-256 deduplication check
    const existingHashes = await cashflowRepo.findExistingReceiptHashes(auth.user.id, [imageSha256]);
    if (existingHashes.includes(imageSha256)) {
      return NextResponse.json(
        { skipped: true, reason: 'duplicate_image', image_sha256: imageSha256 },
        { status: 200 },
      );
    }

    // 2. Load user context in parallel for accurate AI matching
    const [settings, accounts, categories, debts] = await Promise.all([
      cashflowRepo.getSettings(auth.user.id),
      cashflowRepo.listAccounts(auth.user.id, false),
      cashflowRepo.listCategories(auth.user.id, false),
      debtRepo.listDebts(auth.user.id, { status: 'active' }),
    ]);

    // 3. Parse via swappable ReceiptParser (Gemini Vision + Thai QR)
    const parser = createReceiptParser();
    const outcome = await parser.parse({
      imageBase64: buffer.toString('base64'),
      mimeType,
      qrRawPayload,
      accounts: accounts.map((a) => ({
        id: a.id,
        name: a.name,
        provider: a.provider,
        account_type: a.account_type,
        last_four: a.last_four,
      })),
      debts: debts.map((d) => ({
        id: d.id,
        name: d.name,
        source: d.source,
        debt_type: d.debt_type,
        last_four: d.last_four,
      })),
      categories: categories.map((c) => ({
        id: c.id,
        slug: c.slug,
        name: c.name,
        kind: c.kind,
      })),
    });

    // 4. Filter out non-receipt photos silently for background/gallery scans
    if (
      !outcome.parsed.is_receipt &&
      (ingestionChannel === 'gallery_background' || ingestionChannel === 'gallery_manual')
    ) {
      return NextResponse.json(
        { skipped: true, reason: 'not_a_receipt', image_sha256: imageSha256 },
        { status: 200 },
      );
    }

    // 5. Deduplicate by Thai bank slip provider_ref_id if extracted
    const providerRefId = outcome.parsed.provider_ref_id ?? outcome.qrInfo?.providerRefId ?? null;
    if (providerRefId) {
      const existingByRef = await cashflowRepo.findReceiptByProviderRef(auth.user.id, providerRefId);
      if (existingByRef) {
        return NextResponse.json(
          {
            skipped: true,
            reason: 'duplicate_provider_ref',
            provider_ref_id: providerRefId,
            existing_receipt_id: existingByRef.id,
          },
          { status: 200 },
        );
      }
    }

    // 6. Upload compressed image to private Supabase Storage
    const receiptFileId = crypto.randomUUID();
    const imagePath = `${auth.user.id}/${receiptFileId}.${extensionForMime(mimeType)}`;
    const { error: uploadErr } = await auth.supabase.storage
      .from('receipts')
      .upload(imagePath, buffer, { contentType: mimeType, upsert: false });

    if (uploadErr) {
      throw new Error(`Storage upload failed: ${uploadErr.message}`);
    }

    // 7. Persist receipt record
    const createdReceipt = await cashflowRepo.createReceipt(auth.user.id, {
      ingestionChannel,
      imagePath,
      imageSha256,
      providerRefId,
      qrRawPayload,
      parsedPayload: outcome.parsed,
      confidence: outcome.parsed.confidence,
      deviceAssetId,
      status: 'pending',
      errorMessage: outcome.errorMessage ?? null,
    });

    // 8. Optional high-confidence auto-post when user enabled Auto-Post in Settings
    const hasPostingTarget =
      (outcome.parsed.tx_type === 'transfer' &&
        Boolean(outcome.parsed.matched_account_id) &&
        Boolean(outcome.parsed.matched_to_account_id)) ||
      (outcome.parsed.tx_type === 'debt_payment' &&
        Boolean(outcome.parsed.matched_account_id) &&
        Boolean(outcome.parsed.matched_debt_id)) ||
      (outcome.parsed.tx_type === 'expense' &&
        (Boolean(outcome.parsed.matched_account_id) || Boolean(outcome.parsed.matched_debt_id))) ||
      (outcome.parsed.tx_type === 'income' && Boolean(outcome.parsed.matched_account_id));

    const shouldAutoPost =
      settings.auto_post_receipts &&
      outcome.parsed.is_receipt &&
      !outcome.errorMessage &&
      outcome.parsed.amount !== null &&
      outcome.parsed.amount > 0 &&
      outcome.parsed.confidence >= settings.auto_post_min_confidence &&
      hasPostingTarget;

    if (shouldAutoPost) {
      try {
        const posted = await cashflowRepo.approveReceipt(
          auth.user.id,
          createdReceipt.id,
          {},
          { autoPost: true, actor: actorForChannel(ingestionChannel) },
        );
        const { data: signed } = await auth.supabase.storage
          .from('receipts')
          .createSignedUrl(imagePath, 60 * 30);

        return NextResponse.json(
          {
            receipt: { ...posted.receipt, signed_image_url: signed?.signedUrl ?? null },
            transaction: posted.transaction,
            auto_posted: true,
          },
          { status: 201 },
        );
      } catch {
        // If auto-post fails for any reason, leave safely in pending Review Inbox
      }
    }

    const { data: signed } = await auth.supabase.storage
      .from('receipts')
      .createSignedUrl(imagePath, 60 * 30);

    return NextResponse.json(
      {
        receipt: { ...createdReceipt, signed_image_url: signed?.signedUrl ?? null },
        auto_posted: false,
      },
      { status: 201 },
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to ingest receipt' },
      { status: 500 },
    );
  }
}
