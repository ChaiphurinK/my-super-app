import * as ImagePicker from 'expo-image-picker';
import { useFocusEffect, useRouter } from 'expo-router';
import { useShareIntentContext } from 'expo-share-intent';
import {
  Camera,
  ChevronRight,
  ImagePlus,
  Receipt,
  RefreshCw,
} from 'lucide-react-native';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { formatCurrency, type ReceiptStatus } from '@superapp/core';
import { AtmosphericCanvas, BreathingHalo, StaggeredEntrance } from '@/components/ui/Atmosphere';
import {
  EmptyState,
  Hairline,
  ScreenHeader,
  SectionGroup,
  SegmentedControl,
  SkeletonBlock,
  TactileButton,
  TactilePressable,
} from '@/components/ui/Primitives';
import { useToast } from '@/components/ui/ToastProvider';
import { mobileApi, type MobileReceiptWithUrl } from '@/lib/api';
import {
  getLastSyncTimestamp,
  ingestImageUris,
  syncWatchedGalleryFolders,
} from '@/lib/receipt-sync';
import { useAppTheme } from '@/theme/ThemeProvider';
import { FONTS, RADII, SPACING, TYPE } from '@/theme/tokens';

function formatChannelLabel(channel: string): string {
  switch (channel) {
    case 'share_sheet':
      return 'Share Sheet';
    case 'gallery_auto':
      return 'Auto Sync';
    case 'gallery_manual':
      return 'Gallery';
    case 'camera':
      return 'Camera';
    default:
      return 'Upload';
  }
}

export default function ReceiptsInboxTabScreen() {
  const { palette } = useAppTheme();
  const { showToast } = useToast();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { hasShareIntent, shareIntent, resetShareIntent } = useShareIntentContext();

  const [status, setStatus] = useState<ReceiptStatus>('pending');
  const [receipts, setReceipts] = useState<MobileReceiptWithUrl[]>([]);
  const [initialLoading, setInitialLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busyMessage, setBusyMessage] = useState<string | null>(null);
  const [lastSync, setLastSync] = useState<number | null>(null);
  const handlingShareRef = useRef(false);

  const loadInbox = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      try {
        const [res, ts] = await Promise.all([
          mobileApi.listReceipts(status),
          getLastSyncTimestamp(),
        ]);
        setReceipts(res.receipts);
        setLastSync(ts);
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Unable to load receipts', 'danger');
      } finally {
        setInitialLoading(false);
        setRefreshing(false);
      }
    },
    [status, showToast],
  );

  useFocusEffect(
    useCallback(() => {
      void loadInbox(false);
    }, [loadInbox]),
  );

  // Automatically ingest images shared via Android Share Sheet (K PLUS / SCB EASY / Photos)
  useEffect(() => {
    if (!hasShareIntent || !shareIntent?.files?.length || handlingShareRef.current) return;
    const uris = shareIntent.files.map((f) => f.path).filter(Boolean);
    if (uris.length === 0) {
      resetShareIntent();
      return;
    }

    handlingShareRef.current = true;
    setBusyMessage(`Parsing ${uris.length} shared slip(s) with Gemini...`);
    void ingestImageUris(uris, 'share_sheet')
      .then(async (res) => {
        if (res.parseWarnings.length > 0) {
          showToast(
            `Saved ${res.uploadedCount} slip(s) for manual review: ${res.parseWarnings[0]}`,
            'warning',
            5000,
          );
        } else if (res.autoPostedCount > 0) {
          showToast(
            `${res.uploadedCount} slip(s) processed (${res.autoPostedCount} auto-posted).`,
            'success',
          );
        } else {
          showToast(
            `${res.uploadedCount} slip(s) added to Review Inbox (${res.skippedCount} skipped).`,
            'success',
          );
        }
        await loadInbox(false);
      })
      .catch((err) => {
        showToast(err instanceof Error ? err.message : 'Share import failed', 'danger', 5000);
      })
      .finally(() => {
        handlingShareRef.current = false;
        setBusyMessage(null);
        resetShareIntent();
      });
  }, [hasShareIntent, shareIntent, resetShareIntent, loadInbox, showToast]);

  async function handleSyncGallery() {
    setBusyMessage('Scanning watched bank-slip folders...');
    try {
      const res = await syncWatchedGalleryFolders('gallery_manual');
      if (res.skippedReason === 'no_matching_device_albums') {
        showToast('Pick your bank-slip folders in Settings first.', 'warning', 4500);
      } else if (res.firstError && res.uploadedCount === 0) {
        showToast(`Sync error (${res.candidateCount} found): ${res.firstError}`, 'danger', 6000);
      } else {
        showToast(
          `Checked ${res.matchedAlbumCount} folder(s), scanned ${res.scannedCount}, uploaded ${res.uploadedCount}${res.skippedCount > 0 ? ` (${res.skippedCount} skipped)` : ''}.`,
          res.uploadedCount > 0 ? 'success' : 'info',
          4000,
        );
      }
      await loadInbox(false);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to sync gallery', 'danger');
    } finally {
      setBusyMessage(null);
    }
  }

  async function handlePickGallery() {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      quality: 0.85,
    });
    if (res.canceled || res.assets.length === 0) return;
    setBusyMessage(`Uploading ${res.assets.length} selected image(s)...`);
    try {
      const out = await ingestImageUris(
        res.assets.map((a) => a.uri),
        'gallery_manual',
      );
      if (out.parseWarnings.length > 0) {
        showToast(`Saved ${out.uploadedCount} for review: ${out.parseWarnings[0]}`, 'warning', 5000);
      } else {
        showToast(
          `Added ${out.uploadedCount} slip(s) (${out.autoPostedCount} auto-posted, ${out.skippedCount} skipped).`,
          'success',
        );
      }
      await loadInbox(false);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Upload failed', 'danger');
    } finally {
      setBusyMessage(null);
    }
  }

  async function handleCamera() {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      showToast('Allow camera permission to photograph paper receipts.', 'warning');
      return;
    }
    const res = await ImagePicker.launchCameraAsync({ quality: 0.85 });
    if (res.canceled || !res.assets[0]) return;
    setBusyMessage('Parsing receipt photo with Gemini...');
    try {
      const out = await ingestImageUris([res.assets[0].uri], 'camera');
      if (out.parseWarnings.length > 0) {
        showToast(out.parseWarnings[0] ?? 'Saved for manual review.', 'warning', 5000);
      } else {
        showToast('Receipt parsed and ready.', 'success');
      }
      await loadInbox(false);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Scan failed', 'danger');
    } finally {
      setBusyMessage(null);
    }
  }

  return (
    <AtmosphericCanvas variant="calm">
      <SafeAreaView style={styles.safe} edges={['top']}>
        <ScrollView
          contentContainerStyle={[
            styles.scroll,
            { paddingBottom: insets.bottom + SPACING.dockClearance },
          ]}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => loadInbox(true)}
              tintColor={palette.accent}
            />
          }
        >
          <ScreenHeader
            eyebrow="Automation"
            title="Receipts"
            subtitle={
              lastSync
                ? `Last sync ${new Date(lastSync).toLocaleTimeString()}`
                : 'Share any bank e-slip or sync watched folders'
            }
            onSettings={() => router.push('/settings')}
          />

          {/* Action Strip */}
          <StaggeredEntrance index={0} style={styles.actionsRow}>
            <TactileButton
              label="Sync Folders"
              disabled={Boolean(busyMessage)}
              onPress={handleSyncGallery}
              icon={<RefreshCw size={15} color={palette.accentFg} />}
              style={{ flex: 1.35 }}
            />
            <TactileButton
              label="Camera"
              variant="secondary"
              compact
              disabled={Boolean(busyMessage)}
              onPress={handleCamera}
              icon={<Camera size={15} color={palette.textPrimary} />}
              style={{ flex: 1 }}
            />
            <TactileButton
              label="Pick"
              variant="secondary"
              compact
              disabled={Boolean(busyMessage)}
              onPress={handlePickGallery}
              icon={<ImagePlus size={15} color={palette.textPrimary} />}
              style={{ flex: 0.85 }}
            />
          </StaggeredEntrance>

          {busyMessage && (
            <SectionGroup style={styles.busyBanner}>
              <BreathingHalo size={34} color={palette.accent}>
                <ActivityIndicator size="small" color={palette.accent} />
              </BreathingHalo>
              <Text
                style={[
                  TYPE.caption,
                  { flex: 1, color: palette.textPrimary, fontFamily: FONTS.sansSemiBold },
                ]}
              >
                {busyMessage}
              </Text>
            </SectionGroup>
          )}

          {/* Filter Segmented Control */}
          <StaggeredEntrance index={1}>
            <SegmentedControl
              value={status}
              onChange={setStatus}
              options={[
                { value: 'pending', label: 'Pending' },
                { value: 'auto_posted', label: 'Auto' },
                { value: 'approved', label: 'Approved' },
                { value: 'discarded', label: 'Discarded' },
              ]}
            />
          </StaggeredEntrance>

          {initialLoading ? (
            <View style={{ gap: SPACING.md }}>
              <SkeletonBlock height={76} />
              <SkeletonBlock height={76} />
              <SkeletonBlock height={76} />
            </View>
          ) : receipts.length === 0 ? (
            <StaggeredEntrance index={2}>
              <EmptyState
                icon={<Receipt size={22} color={palette.accent} />}
                title={`No ${status.replace('_', ' ')} receipts`}
                description={
                  status === 'pending'
                    ? 'Share a Thai bank e-slip from K PLUS or SCB EASY, or run a folder sync.'
                    : 'Receipts with this status will appear here.'
                }
                actionLabel={status === 'pending' ? 'Sync Folders' : undefined}
                onAction={status === 'pending' ? handleSyncGallery : undefined}
              />
            </StaggeredEntrance>
          ) : (
            <StaggeredEntrance index={2}>
              <SectionGroup>
                {receipts.map((r, idx) => {
                  const confPct = Math.round(r.confidence * 100);
                  const confColors =
                    confPct >= 90
                      ? { bg: palette.successSoft, fg: palette.successSoftFg }
                      : confPct >= 60
                        ? { bg: palette.warningSoft, fg: palette.warningSoftFg }
                        : { bg: palette.dangerSoft, fg: palette.dangerSoftFg };

                  return (
                    <React.Fragment key={r.id}>
                      {idx > 0 && <Hairline inset={80} />}
                      <TactilePressable
                        onPress={() => router.push(`/(tabs)/receipts/${r.id}`)}
                        haptic="tap"
                        scaleTo={0.99}
                        accessibilityLabel={`Review ${r.parsed_payload?.merchant_or_note || 'receipt'}`}
                        style={styles.receiptRow}
                      >
                        {r.signed_image_url ? (
                          <Image
                            source={{ uri: r.signed_image_url }}
                            style={[styles.thumb, { backgroundColor: palette.bgSurfaceSubtle }]}
                          />
                        ) : (
                          <View
                            style={[
                              styles.thumb,
                              styles.thumbFallback,
                              { backgroundColor: palette.bgSurfaceSubtle },
                            ]}
                          >
                            <Receipt size={18} color={palette.textMuted} />
                          </View>
                        )}

                        <View style={{ flex: 1, gap: 4 }}>
                          <Text
                            style={[
                              TYPE.body,
                              { fontFamily: FONTS.sansSemiBold, color: palette.textPrimary },
                            ]}
                            numberOfLines={1}
                          >
                            {r.parsed_payload?.merchant_or_note || 'Unlabeled Receipt'}
                          </Text>
                          <View style={styles.metaLine}>
                            <Text style={[TYPE.caption, { color: palette.textMuted }]}>
                              {r.parsed_payload?.tx_date ?? r.created_at.slice(0, 10)} ·{' '}
                              {formatChannelLabel(r.ingestion_channel)}
                            </Text>
                            <View style={[styles.confPill, { backgroundColor: confColors.bg }]}>
                              <Text
                                style={[
                                  TYPE.micro,
                                  {
                                    color: confColors.fg,
                                    fontSize: 10,
                                    fontVariant: ['tabular-nums'],
                                  },
                                ]}
                              >
                                {confPct}%
                              </Text>
                            </View>
                          </View>
                        </View>

                        <View style={styles.amountCol}>
                          <Text style={[styles.recAmt, { color: palette.textPrimary }]}>
                            {r.parsed_payload?.amount
                              ? formatCurrency(
                                  r.parsed_payload.amount,
                                  r.parsed_payload.currency || 'THB',
                                )
                              : 'Review'}
                          </Text>
                          <ChevronRight size={15} color={palette.textMuted} />
                        </View>
                      </TactilePressable>
                    </React.Fragment>
                  );
                })}
              </SectionGroup>
            </StaggeredEntrance>
          )}
        </ScrollView>
      </SafeAreaView>
    </AtmosphericCanvas>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: {
    paddingHorizontal: SPACING.gutter,
    paddingTop: SPACING.md,
    gap: SPACING.lg,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  busyBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  receiptRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    minHeight: 74,
  },
  thumb: {
    width: 52,
    height: 52,
    borderRadius: RADII.input,
  },
  thumbFallback: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  metaLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  confPill: {
    borderRadius: RADII.pill,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  amountCol: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  recAmt: {
    fontFamily: FONTS.sansBold,
    fontSize: 14,
    fontVariant: ['tabular-nums'],
    includeFontPadding: false,
  },
});
