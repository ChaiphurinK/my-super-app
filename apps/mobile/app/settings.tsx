import { useFocusEffect, useRouter } from 'expo-router';
import { FolderSearch, LogOut, RefreshCw, Shield, Trash2 } from 'lucide-react-native';
import React, { useCallback, useState } from 'react';
import {
  Alert,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import type { CashflowSettingsRecord } from '@superapp/core';
import { AtmosphericCanvas, StaggeredEntrance } from '@/components/ui/Atmosphere';
import {
  FieldInput,
  Hairline,
  ScreenHeader,
  SectionGroup,
  SectionHeader,
  SegmentedControl,
  TactileButton,
  TactilePressable,
} from '@/components/ui/Primitives';
import { useToast } from '@/components/ui/ToastProvider';
import { hapticSelect } from '@/lib/haptics';
import {
  mobileApi,
  type MobileApiToken,
  type MobileAuditLog,
  type MobileOAuthConnection,
} from '@/lib/api';
import { useAuth } from '@/lib/auth';
import {
  DEFAULT_SYNC_CONFIG,
  listDevicePhotoAlbums,
  loadGallerySyncConfig,
  saveGallerySyncConfig,
  syncWatchedGalleryFolders,
  type BackgroundSyncIntervalHours,
  type GallerySyncConfig,
} from '@/lib/receipt-sync';
import { getActiveApiBaseUrl, setApiBaseUrlOverride } from '@/lib/supabase';
import { useAppTheme, type ThemePreference } from '@/theme/ThemeProvider';
import { RADII, SPACING, TYPE } from '@/theme/tokens';

export default function SettingsScreen() {
  const { palette, preference, setPreference } = useAppTheme();
  const { showToast } = useToast();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user, signOut } = useAuth();

  const [cfSettings, setCfSettings] = useState<CashflowSettingsRecord | null>(null);
  const [syncConfig, setSyncConfig] = useState<GallerySyncConfig>(DEFAULT_SYNC_CONFIG);
  const [deviceAlbums, setDeviceAlbums] = useState<
    Array<{ id: string; title: string; assetCount: number }>
  >([]);
  const [loadingAlbums, setLoadingAlbums] = useState(false);
  const [testingSync, setTestingSync] = useState(false);
  const [customFolderDraft, setCustomFolderDraft] = useState('');
  const [tokens, setTokens] = useState<MobileApiToken[]>([]);
  const [connections, setConnections] = useState<MobileOAuthConnection[]>([]);
  const [logs, setLogs] = useState<MobileAuditLog[]>([]);
  const [newTokenName, setNewTokenName] = useState('');
  const [createdRawToken, setCreatedRawToken] = useState<string | null>(null);
  const [apiUrlDraft, setApiUrlDraft] = useState('');

  const loadAll = useCallback(async () => {
    try {
      const [cfRes, cfg, tokRes, connRes, logRes, activeUrl] = await Promise.all([
        mobileApi.getCashflowSettings().catch(() => null),
        loadGallerySyncConfig(),
        mobileApi.listTokens().catch(() => ({ tokens: [] })),
        mobileApi.listOAuthConnections().catch(() => ({ connections: [] })),
        mobileApi.listAuditLogs().catch(() => ({ logs: [] })),
        getActiveApiBaseUrl(),
      ]);
      if (cfRes?.settings) setCfSettings(cfRes.settings);
      setSyncConfig(cfg);
      setTokens(tokRes.tokens);
      setConnections(connRes.connections);
      setLogs(logRes.logs.slice(0, 12));
      setApiUrlDraft(activeUrl);
    } catch {
      // ignore
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadAll();
    }, [loadAll]),
  );

  async function updateSync(next: GallerySyncConfig) {
    setSyncConfig(next);
    await saveGallerySyncConfig(next);
  }

  async function handleDiscoverAlbums() {
    setLoadingAlbums(true);
    try {
      const { albums, accessPrivileges } = await listDevicePhotoAlbums();
      setDeviceAlbums(albums);
      if (albums.length === 0) {
        showToast(
          accessPrivileges === 'limited'
            ? 'Limited photo access detected. Switch to "Always allow all" in Android Settings.'
            : 'No device albums found. Check Android photo permissions.',
          'warning',
          4500,
        );
      } else {
        showToast(`Found ${albums.length} photo folders on this phone.`, 'success');
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to read photo folders', 'danger');
    } finally {
      setLoadingAlbums(false);
    }
  }

  function toggleAlbum(title: string) {
    const exists = syncConfig.watchedAlbums.some((a) => a.toLowerCase() === title.toLowerCase());
    const nextAlbums = exists
      ? syncConfig.watchedAlbums.filter((a) => a.toLowerCase() !== title.toLowerCase())
      : [...syncConfig.watchedAlbums, title];
    void updateSync({ ...syncConfig, watchedAlbums: nextAlbums });
  }

  function confirmSignOut() {
    Alert.alert('Sign Out?', 'You will need to sign in again to access your data.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign Out', style: 'destructive', onPress: () => void signOut() },
    ]);
  }

  return (
    <AtmosphericCanvas variant="calm">
      <SafeAreaView style={styles.safe} edges={['top']}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 36 }]}
        >
          <ScreenHeader
            eyebrow="Preferences"
            title="Settings"
            subtitle={user?.email ?? 'Private sanctuary'}
            onBack={() => router.back()}
          />

          {/* Appearance */}
          <StaggeredEntrance index={0} style={{ gap: SPACING.sm }}>
            <SectionHeader title="Atmosphere Mode" />
            <SectionGroup style={styles.paddedCard}>
              <SegmentedControl<ThemePreference>
                value={preference}
                onChange={setPreference}
                options={[
                  { value: 'system', label: 'System' },
                  { value: 'light', label: 'Morning Mist' },
                  { value: 'dark', label: 'Midnight' },
                ]}
              />
            </SectionGroup>
          </StaggeredEntrance>

          {/* Android Gallery Auto-Sync */}
          <StaggeredEntrance index={1} style={{ gap: SPACING.sm }}>
          <SectionHeader
            title="Gallery Receipt Auto-Sync"
            actionLabel="App Permissions"
            onAction={() => void Linking.openSettings()}
          />
          <SectionGroup>
            <View style={styles.paddedCard}>
              <Text style={[TYPE.caption, { color: palette.textMuted }]}>
                Battery-safe Android WorkManager scans only your selected bank-slip folders.
              </Text>
              <SegmentedControl<string>
                value={String(syncConfig.backgroundIntervalHours)}
                onChange={(v) =>
                  void updateSync({
                    ...syncConfig,
                    backgroundIntervalHours: Number(v) as BackgroundSyncIntervalHours,
                  })
                }
                options={[
                  { value: '0', label: 'Manual' },
                  { value: '1', label: '1h' },
                  { value: '4', label: '4h' },
                  { value: '12', label: '12h' },
                ]}
              />
            </View>

            <Hairline inset={16} />
            <View style={styles.switchRow}>
              <Text style={[TYPE.body, { color: palette.textPrimary }]}>Wi-Fi only in background</Text>
              <Switch
                value={syncConfig.wifiOnly}
                trackColor={{ false: palette.bgSurfaceSubtle, true: palette.accent }}
                onValueChange={(v) => {
                  hapticSelect();
                  void updateSync({ ...syncConfig, wifiOnly: v });
                }}
              />
            </View>

            <Hairline inset={16} />
            <View style={styles.switchRow}>
              <Text style={[TYPE.body, { color: palette.textPrimary }]}>Notify when new slips sync</Text>
              <Switch
                value={syncConfig.notifyOnNewReceipts}
                trackColor={{ false: palette.bgSurfaceSubtle, true: palette.accent }}
                onValueChange={(v) => {
                  hapticSelect();
                  void updateSync({ ...syncConfig, notifyOnNewReceipts: v });
                }}
              />
            </View>

            {cfSettings && (
              <>
                <Hairline inset={16} />
                <View style={styles.switchRow}>
                  <View style={{ flex: 1, paddingRight: 12 }}>
                    <Text style={[TYPE.body, { color: palette.textPrimary }]}>
                      Auto-post high-confidence slips
                    </Text>
                    <Text style={[TYPE.caption, { color: palette.textMuted }]}>
                      At least {Math.round(cfSettings.auto_post_min_confidence * 100)}% confidence
                    </Text>
                  </View>
                  <Switch
                    value={cfSettings.auto_post_receipts}
                    trackColor={{ false: palette.bgSurfaceSubtle, true: palette.success }}
                    onValueChange={async (v) => {
                      hapticSelect();
                      try {
                        const res = await mobileApi.updateCashflowSettings({ auto_post_receipts: v });
                        setCfSettings(res.settings);
                        showToast(v ? 'Auto-post enabled.' : 'Auto-post turned off.', 'success');
                      } catch (err) {
                        showToast(err instanceof Error ? err.message : 'Update failed', 'danger');
                      }
                    }}
                  />
                </View>
              </>
            )}

            <Hairline inset={16} />
            <View style={[styles.paddedCard, { gap: 12 }]}>
              <View style={styles.row2}>
                <TactileButton
                  label={
                    loadingAlbums
                      ? 'Scanning...'
                      : `Pick Folders (${syncConfig.watchedAlbums.length})`
                  }
                  variant="secondary"
                  compact
                  disabled={loadingAlbums}
                  onPress={handleDiscoverAlbums}
                  icon={<FolderSearch size={15} color={palette.textPrimary} />}
                  style={{ flex: 1 }}
                />
                <TactileButton
                  label={testingSync ? 'Syncing...' : 'Test Sync'}
                  compact
                  disabled={testingSync}
                  onPress={async () => {
                    setTestingSync(true);
                    try {
                      const res = await syncWatchedGalleryFolders('gallery_manual', {
                        forceLookbackDays: 7,
                      });
                      if (res.skippedReason === 'no_matching_device_albums') {
                        showToast('Tap Pick Folders to select your bank-slip folders.', 'warning');
                      } else if (res.firstError && res.uploadedCount === 0) {
                        showToast(
                          `Sync error (${res.candidateCount} found): ${res.firstError}`,
                          'danger',
                          6000,
                        );
                      } else {
                        showToast(
                          `Checked ${res.matchedAlbumCount} folders · scanned ${res.scannedCount} · uploaded ${res.uploadedCount}${res.skippedCount > 0 ? ` (${res.skippedCount} skipped)` : ''}.`,
                          res.uploadedCount > 0 ? 'success' : 'info',
                          4500,
                        );
                      }
                    } catch (err) {
                      showToast(err instanceof Error ? err.message : 'Sync failed', 'danger');
                    } finally {
                      setTestingSync(false);
                    }
                  }}
                  icon={<RefreshCw size={14} color={palette.accentFg} />}
                />
              </View>

              <View style={styles.chipRow}>
                {syncConfig.watchedAlbums.map((title) => (
                  <TactilePressable
                    key={title}
                    onPress={() => toggleAlbum(title)}
                    haptic="select"
                    accessibilityLabel={`Remove ${title}`}
                    style={[
                      styles.chip,
                      { backgroundColor: palette.successSoft, borderColor: palette.success },
                    ]}
                  >
                    <Text style={[TYPE.micro, { color: palette.successSoftFg }]}>
                      {title} ×
                    </Text>
                  </TactilePressable>
                ))}
              </View>

              <View style={styles.inlineInputRow}>
                <View style={{ flex: 1 }}>
                  <FieldInput
                    label="Add folder manually"
                    value={customFolderDraft}
                    onChangeText={setCustomFolderDraft}
                    placeholder="e.g. K PLUS"
                  />
                </View>
                <TactileButton
                  label="Add"
                  variant="secondary"
                  compact
                  onPress={() => {
                    const trimmed = customFolderDraft.trim();
                    if (!trimmed) return;
                    if (
                      !syncConfig.watchedAlbums.some(
                        (a) => a.toLowerCase() === trimmed.toLowerCase(),
                      )
                    ) {
                      void updateSync({
                        ...syncConfig,
                        watchedAlbums: [...syncConfig.watchedAlbums, trimmed],
                      });
                      showToast(`Added "${trimmed}" to watched folders.`, 'success');
                    }
                    setCustomFolderDraft('');
                  }}
                />
              </View>

              {deviceAlbums.length > 0 && (
                <View style={{ gap: 8 }}>
                  <Text style={[TYPE.micro, { color: palette.textMuted }]}>
                    DETECTED ON THIS PHONE ({deviceAlbums.length})
                  </Text>
                  <View style={styles.chipRow}>
                    {deviceAlbums.slice(0, 25).map((a) => {
                      const active = syncConfig.watchedAlbums.some(
                        (w) => w.toLowerCase() === a.title.toLowerCase(),
                      );
                      return (
                        <TactilePressable
                          key={a.id}
                          onPress={() => toggleAlbum(a.title)}
                          haptic="select"
                          accessibilityLabel={`Toggle ${a.title}`}
                          style={[
                            styles.chip,
                            {
                              backgroundColor: active
                                ? palette.successSoft
                                : palette.bgSurfaceSubtle,
                              borderColor: active ? palette.success : palette.borderSubtle,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              TYPE.micro,
                              { color: active ? palette.successSoftFg : palette.textSecondary },
                            ]}
                          >
                            {a.title} ({a.assetCount})
                          </Text>
                        </TactilePressable>
                      );
                    })}
                  </View>
                </View>
              )}
            </View>
          </SectionGroup>
          </StaggeredEntrance>

        {/* Backend Server URL */}
        <View style={{ gap: SPACING.sm }}>
          <SectionHeader title="Backend Server" />
          <SectionGroup style={styles.paddedCard}>
            <View style={styles.inlineInputRow}>
              <View style={{ flex: 1 }}>
                <FieldInput
                  label="API Base URL"
                  value={apiUrlDraft}
                  onChangeText={setApiUrlDraft}
                  autoCapitalize="none"
                  autoCorrect={false}
                  keyboardType="url"
                  placeholder="http://192.168.1.33:3000"
                />
              </View>
              <TactileButton
                label="Save"
                compact
                onPress={async () => {
                  const saved = await setApiBaseUrlOverride(apiUrlDraft);
                  setApiUrlDraft(saved);
                  showToast(`Server updated to ${saved}`, 'success');
                  await loadAll();
                }}
              />
            </View>
          </SectionGroup>
        </View>

        {/* MCP Personal Access Tokens */}
        <View style={{ gap: SPACING.sm }}>
          <SectionHeader title={`Personal Access Tokens (${tokens.length})`} />
          <SectionGroup>
            <View style={styles.paddedCard}>
              <View style={styles.inlineInputRow}>
                <View style={{ flex: 1 }}>
                  <FieldInput
                    label="New token label"
                    value={newTokenName}
                    onChangeText={setNewTokenName}
                    placeholder="e.g. Gemini CLI"
                  />
                </View>
                <TactileButton
                  label="Create"
                  compact
                  onPress={async () => {
                    if (!newTokenName.trim()) return;
                    try {
                      const res = await mobileApi.createToken(newTokenName.trim(), [
                        'mcp:read',
                        'mcp:write',
                      ]);
                      setNewTokenName('');
                      setCreatedRawToken(res.rawToken);
                      showToast('Token created. Copy it below now.', 'success');
                      await loadAll();
                    } catch (err) {
                      showToast(err instanceof Error ? err.message : 'Failed to create token', 'danger');
                    }
                  }}
                />
              </View>

              {createdRawToken && (
                <View style={[styles.tokenBox, { backgroundColor: palette.accentSoft }]}>
                  <Text style={[TYPE.micro, { color: palette.accentSoftFg }]}>
                    COPY ONCE (SHOWN ONLY NOW)
                  </Text>
                  <Text
                    selectable
                    style={[TYPE.caption, { color: palette.accentSoftFg, fontWeight: '700', marginTop: 4 }]}
                  >
                    {createdRawToken}
                  </Text>
                </View>
              )}
            </View>

            {tokens.map((t) => (
              <React.Fragment key={t.id}>
                <Hairline inset={16} />
                <View style={styles.itemRow}>
                  <Shield size={16} color={palette.accent} />
                  <View style={{ flex: 1 }}>
                    <Text style={[TYPE.body, { fontWeight: '600', color: palette.textPrimary }]}>
                      {t.name}
                    </Text>
                    <Text style={[TYPE.caption, { color: palette.textMuted }]}>
                      {t.token_prefix}...
                    </Text>
                  </View>
                  <Pressable
                    hitSlop={10}
                    accessibilityRole="button"
                    accessibilityLabel={`Revoke ${t.name}`}
                    onPress={() => {
                      Alert.alert('Revoke Token?', `Revoke "${t.name}" immediately?`, [
                        { text: 'Cancel', style: 'cancel' },
                        {
                          text: 'Revoke',
                          style: 'destructive',
                          onPress: async () => {
                            await mobileApi.revokeToken(t.id);
                            showToast('Token revoked.', 'info');
                            await loadAll();
                          },
                        },
                      ]);
                    }}
                  >
                    <Trash2 size={16} color={palette.danger} />
                  </Pressable>
                </View>
              </React.Fragment>
            ))}
          </SectionGroup>
        </View>

        {/* Connected MCP OAuth Clients */}
        {connections.length > 0 && (
          <View style={{ gap: SPACING.sm }}>
            <SectionHeader title={`Connected MCP Clients (${connections.length})`} />
            <SectionGroup>
              {connections.map((c, idx) => (
                <React.Fragment key={c.id}>
                  {idx > 0 && <Hairline inset={16} />}
                  <View style={styles.itemRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={[TYPE.body, { fontWeight: '600', color: palette.textPrimary }]}>
                        {c.client_name}
                      </Text>
                      <Text style={[TYPE.caption, { color: palette.textMuted }]}>
                        {c.scopes.join(', ')}
                      </Text>
                    </View>
                    <Pressable
                      hitSlop={10}
                      onPress={() => {
                        Alert.alert('Disconnect Client?', `Disconnect "${c.client_name}"?`, [
                          { text: 'Cancel', style: 'cancel' },
                          {
                            text: 'Disconnect',
                            style: 'destructive',
                            onPress: async () => {
                              await mobileApi.revokeOAuthConnection(c.id);
                              showToast('Client disconnected.', 'info');
                              await loadAll();
                            },
                          },
                        ]);
                      }}
                    >
                      <Trash2 size={16} color={palette.danger} />
                    </Pressable>
                  </View>
                </React.Fragment>
              ))}
            </SectionGroup>
          </View>
        )}

        {/* Recent MCP Audit Logs */}
        {logs.length > 0 && (
          <View style={{ gap: SPACING.sm }}>
            <SectionHeader title={`MCP Audit Log (${logs.length})`} />
            <SectionGroup>
              {logs.map((l, idx) => (
                <React.Fragment key={l.id}>
                  {idx > 0 && <Hairline inset={16} />}
                  <View style={styles.itemRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={[TYPE.caption, { fontWeight: '700', color: palette.textPrimary }]}>
                        {l.tool_name}
                      </Text>
                      <Text style={[TYPE.micro, { color: palette.textMuted, marginTop: 2 }]}>
                        {l.client_label} · {l.created_at.slice(0, 16).replace('T', ' ')}
                      </Text>
                    </View>
                    <Text
                      style={[
                        TYPE.micro,
                        {
                          color:
                            l.status === 'success'
                              ? palette.success
                              : l.status === 'denied'
                                ? palette.warning
                                : palette.danger,
                          textTransform: 'uppercase',
                        },
                      ]}
                    >
                      {l.status}
                    </Text>
                  </View>
                </React.Fragment>
              ))}
            </SectionGroup>
          </View>
        )}

        {/* Sign Out */}
        <TactileButton
          label="Sign Out"
          variant="danger"
          onPress={confirmSignOut}
          icon={<LogOut size={16} color={palette.dangerSoftFg} />}
        />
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
    gap: SPACING.xl,
  },
  paddedCard: {
    padding: 16,
    gap: 12,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    minHeight: 54,
  },
  row2: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'center',
  },
  inlineInputRow: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'flex-end',
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    borderWidth: 1,
    borderRadius: RADII.pill,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  tokenBox: {
    borderRadius: RADII.input,
    padding: 12,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 13,
    minHeight: 52,
  },
});
