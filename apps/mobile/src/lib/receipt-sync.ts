import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';
import * as BackgroundTask from 'expo-background-task';
import * as Crypto from 'expo-crypto';
import * as FileSystem from 'expo-file-system';
import * as ImageManipulator from 'expo-image-manipulator';
import * as MediaLibrary from 'expo-media-library';
import * as Notifications from 'expo-notifications';
import * as TaskManager from 'expo-task-manager';
import { Platform } from 'react-native';
import { DEFAULT_SLIP_GALLERY_FOLDER_HINTS, type ReceiptIngestionChannel } from '@superapp/core';
import { mobileApi } from './api';
import { supabase } from './supabase';

export const RECEIPT_BG_SYNC_TASK = 'OWENSHQ_GALLERY_RECEIPT_SYNC';
const RECEIPTS_CHANNEL_ID = 'receipts';

const SYNC_CONFIG_KEY = 'owenshq_receipt_sync_config_v1';
const LAST_SYNC_TS_KEY = 'owenshq_receipt_last_sync_ts_v1';
const SEEN_ASSET_IDS_KEY = 'owenshq_receipt_seen_asset_ids_v1';

export type BackgroundSyncIntervalHours = 0 | 1 | 4 | 12;

export interface GallerySyncConfig {
  watchedAlbums: string[];
  backgroundIntervalHours: BackgroundSyncIntervalHours;
  wifiOnly: boolean;
  notifyOnNewReceipts: boolean;
}

export interface GallerySyncResult {
  candidateCount: number;
  scannedCount: number;
  uploadedCount: number;
  autoPostedCount: number;
  skippedCount: number;
  matchedAlbumCount: number;
  lastSyncedAt: number;
  skippedReason?: string;
  firstError?: string;
}

export const DEFAULT_SYNC_CONFIG: GallerySyncConfig = {
  watchedAlbums: [...DEFAULT_SLIP_GALLERY_FOLDER_HINTS],
  backgroundIntervalHours: 4,
  wifiOnly: true,
  notifyOnNewReceipts: true,
};

// Configure foreground notifications & Android 8+ notification channel once
try {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
} catch {
  // Ignore if notifications module is unavailable
}

export async function ensureNotificationChannelAndPermission(requestPermission = false): Promise<void> {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(RECEIPTS_CHANNEL_ID, {
      name: 'Receipt Sync Alerts',
      importance: Notifications.AndroidImportance.DEFAULT,
    }).catch(() => {});
  }
  if (requestPermission) {
    await Notifications.requestPermissionsAsync().catch(() => {});
  }
}

export async function loadGallerySyncConfig(): Promise<GallerySyncConfig> {
  const raw = await AsyncStorage.getItem(SYNC_CONFIG_KEY);
  if (!raw) return DEFAULT_SYNC_CONFIG;
  try {
    return { ...DEFAULT_SYNC_CONFIG, ...(JSON.parse(raw) as Partial<GallerySyncConfig>) };
  } catch {
    return DEFAULT_SYNC_CONFIG;
  }
}

export async function saveGallerySyncConfig(config: GallerySyncConfig): Promise<void> {
  await AsyncStorage.setItem(SYNC_CONFIG_KEY, JSON.stringify(config));
  if (config.notifyOnNewReceipts) {
    await ensureNotificationChannelAndPermission(true);
  }
  await applyBackgroundTaskSchedule(config);
}

export async function getLastSyncTimestamp(): Promise<number | null> {
  const raw = await AsyncStorage.getItem(LAST_SYNC_TS_KEY);
  return raw ? Number(raw) : null;
}

async function loadSeenAssetIds(): Promise<Set<string>> {
  const raw = await AsyncStorage.getItem(SEEN_ASSET_IDS_KEY);
  if (!raw) return new Set();
  try {
    const parsed = JSON.parse(raw) as string[];
    return new Set(Array.isArray(parsed) ? parsed : []);
  } catch {
    return new Set();
  }
}

async function saveSeenAssetIds(ids: Set<string>): Promise<void> {
  // Cap cache size to the most recent 1,000 scanned asset IDs
  const arr = Array.from(ids).slice(-1000);
  await AsyncStorage.setItem(SEEN_ASSET_IDS_KEY, JSON.stringify(arr));
}

function normalizeImageUri(uri: string): string {
  const trimmed = uri.trim();
  if (trimmed.startsWith('/')) {
    return `file://${trimmed}`;
  }
  return trimmed;
}

/**
 * Decodes base64 to raw bytes without relying on Node's Buffer so SHA-256 matches
 * backend `crypto.createHash('sha256').update(Buffer.from(base64, 'base64'))` identically.
 */
function base64ToUint8Array(base64: string): Uint8Array<ArrayBuffer> {
  const clean = base64.replace(/[^A-Za-z0-9+/=]/g, '');
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  const padding = clean.endsWith('==') ? 2 : clean.endsWith('=') ? 1 : 0;
  const outLen = Math.floor((clean.length * 3) / 4) - padding;
  const out = new Uint8Array(new ArrayBuffer(outLen));

  let outIdx = 0;
  for (let i = 0; i < clean.length; i += 4) {
    const a = alphabet.indexOf(clean[i] ?? 'A');
    const b = alphabet.indexOf(clean[i + 1] ?? 'A');
    const c = clean[i + 2] === '=' ? 0 : alphabet.indexOf(clean[i + 2] ?? 'A');
    const d = clean[i + 3] === '=' ? 0 : alphabet.indexOf(clean[i + 3] ?? 'A');
    const triple = (a << 18) | (b << 12) | (c << 6) | d;
    if (outIdx < outLen) out[outIdx++] = (triple >> 16) & 0xff;
    if (outIdx < outLen) out[outIdx++] = (triple >> 8) & 0xff;
    if (outIdx < outLen) out[outIdx++] = triple & 0xff;
  }
  return out;
}

async function sha256HexOfBase64Bytes(base64: string): Promise<string> {
  const bytes = base64ToUint8Array(base64);
  const digestBuffer = await Crypto.digest(Crypto.CryptoDigestAlgorithm.SHA256, bytes);
  const digestBytes = new Uint8Array(digestBuffer);
  let hex = '';
  for (let i = 0; i < digestBytes.length; i += 1) {
    hex += (digestBytes[i] ?? 0).toString(16).padStart(2, '0');
  }
  return hex;
}

async function compressAndHashImage(uri: string): Promise<{
  base64: string;
  sha256: string;
  mimeType: string;
}> {
  const safeUri = normalizeImageUri(uri);
  const manipulated = await ImageManipulator.manipulateAsync(
    safeUri,
    [{ resize: { width: 1280 } }],
    {
      compress: 0.78,
      format: ImageManipulator.SaveFormat.JPEG,
      base64: true,
    },
  );

  const base64 =
    manipulated.base64 ??
    (await FileSystem.readAsStringAsync(manipulated.uri, {
      encoding: FileSystem.EncodingType.Base64,
    }));

  const sha256 = await sha256HexOfBase64Bytes(base64);
  return { base64, sha256, mimeType: 'image/jpeg' };
}

/**
 * Ingests one or more explicitly selected/shared receipt images (Share Sheet, Camera, Multi-Picker).
 */
export async function ingestImageUris(
  uris: string[],
  channel: ReceiptIngestionChannel,
): Promise<{
  uploadedCount: number;
  autoPostedCount: number;
  skippedCount: number;
  parseWarnings: string[];
}> {
  let uploadedCount = 0;
  let autoPostedCount = 0;
  let skippedCount = 0;
  const parseWarnings: string[] = [];

  for (const uri of uris) {
    const { base64, mimeType } = await compressAndHashImage(uri);
    const res = await mobileApi.uploadReceiptBase64({
      image_base64: base64,
      mime_type: mimeType,
      ingestion_channel: channel,
    });
    if (res.skipped) {
      skippedCount += 1;
    } else {
      uploadedCount += 1;
      if (res.auto_posted) autoPostedCount += 1;
      if (res.receipt?.error_message) {
        parseWarnings.push(res.receipt.error_message);
      }
    }
  }

  return { uploadedCount, autoPostedCount, skippedCount, parseWarnings };
}

export interface DeviceAlbumsResult {
  albums: Array<{ id: string; title: string; assetCount: number }>;
  accessPrivileges: 'all' | 'limited' | 'none' | undefined;
}

/**
 * Lists all photo albums on the Android device using photo-only granular permissions (Android 13+).
 * Checks getPermissionsAsync first to avoid OEM ROM hangs when requesting an already-granted permission.
 */
export async function listDevicePhotoAlbums(): Promise<DeviceAlbumsResult> {
  let perm = await MediaLibrary.getPermissionsAsync(false, ['photo']);
  if (!perm.granted) {
    perm = await MediaLibrary.requestPermissionsAsync(false, ['photo']);
  }
  if (!perm.granted) {
    throw new Error('Photo library permission is required to list gallery folders.');
  }
  const albums = await MediaLibrary.getAlbumsAsync({ includeSmartAlbums: false });
  return {
    albums: albums
      .map((a) => ({ id: a.id, title: a.title, assetCount: a.assetCount }))
      .sort((a, b) => b.assetCount - a.assetCount),
    accessPrivileges: perm.accessPrivileges,
  };
}

/**
 * Battery-friendly incremental gallery sync:
 * - Queries MediaStore strictly for `createdAfter = new Date(lastSyncedAt)` inside selected albums
 * - Compresses + computes raw-byte SHA-256 matching the server
 * - Calls `/api/cashflow/receipts/check-hashes` first so already-processed slips are never re-uploaded
 */
export async function syncWatchedGalleryFolders(
  channel: 'gallery_background' | 'gallery_manual' = 'gallery_manual',
  options?: { forceLookbackDays?: number },
): Promise<GallerySyncResult> {
  const now = Date.now();
  const { data: sessionData } = await supabase.auth.getSession();
  if (!sessionData.session) {
    return {
      candidateCount: 0,
      scannedCount: 0,
      uploadedCount: 0,
      autoPostedCount: 0,
      skippedCount: 0,
      matchedAlbumCount: 0,
      lastSyncedAt: now,
      skippedReason: 'not_authenticated',
    };
  }

  const config = await loadGallerySyncConfig();
  if (config.watchedAlbums.length === 0) {
    return {
      candidateCount: 0,
      scannedCount: 0,
      uploadedCount: 0,
      autoPostedCount: 0,
      skippedCount: 0,
      matchedAlbumCount: 0,
      lastSyncedAt: now,
      skippedReason: 'no_watched_albums',
    };
  }

  if (channel === 'gallery_background' && config.wifiOnly) {
    const net = await NetInfo.fetch();
    if (net.type !== 'wifi') {
      return {
        candidateCount: 0,
        scannedCount: 0,
        uploadedCount: 0,
        autoPostedCount: 0,
        skippedCount: 0,
        matchedAlbumCount: 0,
        lastSyncedAt: now,
        skippedReason: 'waiting_for_wifi',
      };
    }
  }

  const perm = await MediaLibrary.getPermissionsAsync(false, ['photo']);
  if (!perm.granted) {
    if (channel === 'gallery_background') {
      return {
        candidateCount: 0,
        scannedCount: 0,
        uploadedCount: 0,
        autoPostedCount: 0,
        skippedCount: 0,
        matchedAlbumCount: 0,
        lastSyncedAt: now,
        skippedReason: 'missing_permission',
      };
    }
    const req = await MediaLibrary.requestPermissionsAsync(false, ['photo']);
    if (!req.granted) {
      throw new Error('Gallery photo permission denied');
    }
  }

  // On first sync (or lookback window), inspect photos modified in the last 7 days.
  // NOTE: Do NOT pass `createdAfter` to MediaLibrary.getAssetsAsync on Android because
  // expo-media-library filters by EXIF `DATE_TAKEN`, which is NULL on generated Thai bank e-slips!
  const storedLast = await getLastSyncTimestamp();
  const cutoffMs = options?.forceLookbackDays
    ? now - options.forceLookbackDays * 24 * 60 * 60 * 1000
    : (storedLast ?? now - 7 * 24 * 60 * 60 * 1000);
  const seenAssetIds = options?.forceLookbackDays ? new Set<string>() : await loadSeenAssetIds();

  const albums = await MediaLibrary.getAlbumsAsync({ includeSmartAlbums: false });
  const watchedLower = new Set(config.watchedAlbums.map((t) => t.toLowerCase()));
  const matchingAlbums = albums.filter((a) => watchedLower.has(a.title.toLowerCase()));

  if (matchingAlbums.length === 0) {
    return {
      candidateCount: 0,
      scannedCount: 0,
      uploadedCount: 0,
      autoPostedCount: 0,
      skippedCount: 0,
      matchedAlbumCount: 0,
      lastSyncedAt: now,
      skippedReason: 'no_matching_device_albums',
    };
  }

  const candidates: Array<{ assetId: string; uri: string; ts: number }> = [];
  for (const album of matchingAlbums) {
    const page = await MediaLibrary.getAssetsAsync({
      album,
      mediaType: MediaLibrary.MediaType.photo,
      first: 20,
      sortBy: [[MediaLibrary.SortBy.modificationTime, false]],
    });
    for (const asset of page.assets) {
      if (seenAssetIds.has(asset.id)) continue;
      // modificationTime is in ms in expo-media-library; normalize in case an OEM returns seconds
      const modMs = asset.modificationTime > 0 && asset.modificationTime < 1e12
        ? asset.modificationTime * 1000
        : asset.modificationTime;
      const createMs = asset.creationTime > 0 && asset.creationTime < 1e12
        ? asset.creationTime * 1000
        : asset.creationTime;
      const effectiveMs = Math.max(modMs || 0, createMs || 0);
      if (effectiveMs === 0 || effectiveMs >= cutoffMs) {
        candidates.push({ assetId: asset.id, uri: asset.uri, ts: effectiveMs });
      }
    }
  }
  candidates.sort((a, b) => b.ts - a.ts);

  if (candidates.length === 0) {
    await AsyncStorage.setItem(LAST_SYNC_TS_KEY, String(now));
    return {
      candidateCount: 0,
      scannedCount: 0,
      uploadedCount: 0,
      autoPostedCount: 0,
      skippedCount: 0,
      matchedAlbumCount: matchingAlbums.length,
      lastSyncedAt: now,
    };
  }

  // Compress & hash up to 15 newest candidates per run to keep battery & memory footprint tiny.
  // IMPORTANT: On Android, MediaLibrary.getAssetsAsync already returns a direct `file://...` URI.
  // Do NOT call getAssetInfoAsync() on Android because it calls MediaStore.setRequireOriginal()
  // for GPS EXIF and throws UnsupportedOperationException when ACCESS_MEDIA_LOCATION is disabled!
  const batch = candidates.slice(0, 15);
  const prepared: Array<{
    assetId: string;
    base64: string;
    sha256: string;
    mimeType: string;
  }> = [];
  let firstError: string | undefined;

  for (const item of batch) {
    try {
      let localUri = item.uri;
      if (!localUri.startsWith('file://') && !localUri.startsWith('content://')) {
        const info = await MediaLibrary.getAssetInfoAsync(item.assetId);
        localUri = info.localUri ?? item.uri;
      }

      let compressed: { base64: string; sha256: string; mimeType: string };
      try {
        compressed = await compressAndHashImage(localUri);
      } catch (primaryErr) {
        if (Platform.OS === 'android') {
          const contentUri = `content://media/external/images/media/${item.assetId}`;
          compressed = await compressAndHashImage(contentUri);
        } else {
          throw primaryErr;
        }
      }
      prepared.push({ assetId: item.assetId, ...compressed });
    } catch (err) {
      if (!firstError) {
        firstError = err instanceof Error ? err.message : 'Unable to read image file';
      }
    }
  }

  if (prepared.length === 0) {
    return {
      candidateCount: batch.length,
      scannedCount: 0,
      uploadedCount: 0,
      autoPostedCount: 0,
      skippedCount: 0,
      matchedAlbumCount: matchingAlbums.length,
      lastSyncedAt: now,
      firstError,
    };
  }

  const hashCheck = await mobileApi.checkReceiptHashes(prepared.map((p) => p.sha256));
  const existingSet = new Set(hashCheck.existingHashes);

  let uploadedCount = 0;
  let autoPostedCount = 0;
  let skippedCount = 0;

  for (const item of prepared) {
    if (existingSet.has(item.sha256)) {
      seenAssetIds.add(item.assetId);
      skippedCount += 1;
      continue;
    }
    try {
      const res = await mobileApi.uploadReceiptBase64({
        image_base64: item.base64,
        mime_type: item.mimeType,
        ingestion_channel: channel,
        device_asset_id: item.assetId,
      });
      seenAssetIds.add(item.assetId);
      if (res.skipped) {
        skippedCount += 1;
      } else {
        uploadedCount += 1;
        if (res.auto_posted) autoPostedCount += 1;
      }
    } catch (err) {
      if (!firstError) {
        firstError = err instanceof Error ? err.message : 'Upload failed';
      }
      skippedCount += 1;
    }
  }

  await saveSeenAssetIds(seenAssetIds);
  await AsyncStorage.setItem(LAST_SYNC_TS_KEY, String(now));

  if (uploadedCount > 0 && config.notifyOnNewReceipts) {
    await ensureNotificationChannelAndPermission(false);
    await Notifications.scheduleNotificationAsync({
      content: {
        title: "Owen's HQ · Receipts Synced",
        body:
          autoPostedCount > 0
            ? `${uploadedCount} new slip(s) processed (${autoPostedCount} auto-posted).`
            : `${uploadedCount} new receipt(s) ready in your Review Inbox.`,
      },
      trigger:
        Platform.OS === 'android'
          ? { channelId: RECEIPTS_CHANNEL_ID, seconds: 1, type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL }
          : null,
    }).catch(() => {});
  }

  return {
    candidateCount: batch.length,
    scannedCount: prepared.length,
    uploadedCount,
    autoPostedCount,
    skippedCount,
    matchedAlbumCount: matchingAlbums.length,
    lastSyncedAt: now,
    firstError,
  };
}

/**
 * Registers the Android WorkManager periodic background task (minimumInterval is in minutes).
 */
export async function applyBackgroundTaskSchedule(config: GallerySyncConfig): Promise<void> {
  const isRegistered = await TaskManager.isTaskRegisteredAsync(RECEIPT_BG_SYNC_TASK).catch(
    () => false,
  );

  if (config.backgroundIntervalHours === 0) {
    if (isRegistered) {
      await BackgroundTask.unregisterTaskAsync(RECEIPT_BG_SYNC_TASK).catch(() => {});
    }
    return;
  }

  await BackgroundTask.registerTaskAsync(RECEIPT_BG_SYNC_TASK, {
    minimumInterval: config.backgroundIntervalHours * 60,
  }).catch(() => {});
}

// Define top-level background task once per JS bundle lifecycle (defensively guarded)
try {
  if (TaskManager?.isTaskDefined && !TaskManager.isTaskDefined(RECEIPT_BG_SYNC_TASK)) {
    TaskManager.defineTask(RECEIPT_BG_SYNC_TASK, async () => {
      try {
        await syncWatchedGalleryFolders('gallery_background');
        return BackgroundTask.BackgroundTaskResult.Success;
      } catch {
        return BackgroundTask.BackgroundTaskResult.Failed;
      }
    });
  }
} catch {
  // Ignore if TaskManager is unavailable in the current runtime
}
