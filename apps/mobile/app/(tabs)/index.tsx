import { useFocusEffect, useRouter } from 'expo-router';
import {
  AlertCircle,
  ArrowDownLeft,
  ArrowUpRight,
  ChevronRight,
  CreditCard,
  Moon,
  Plus,
  Receipt,
  RefreshCw,
  Wallet,
} from 'lucide-react-native';
import React, { useCallback, useState } from 'react';
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { formatCurrency, formatPercent, type CashflowCycleSummary } from '@superapp/core';
import {
  AtmosphericCanvas,
  getAtmosphereTimeCue,
  StaggeredEntrance,
} from '@/components/ui/Atmosphere';
import {
  Hairline,
  ScreenHeader,
  SectionGroup,
  SectionHeader,
  SkeletonBlock,
  TactileButton,
  TactilePressable,
} from '@/components/ui/Primitives';
import { useToast } from '@/components/ui/ToastProvider';
import {
  mobileApi,
  type MobileDebtPortfolioSummary,
  type MobileUpcomingObligation,
} from '@/lib/api';
import { syncWatchedGalleryFolders } from '@/lib/receipt-sync';
import { useAppTheme } from '@/theme/ThemeProvider';
import { FONTS, RADII, SPACING, TYPE } from '@/theme/tokens';

export default function SanctuaryTabScreen() {
  const { palette } = useAppTheme();
  const { showToast } = useToast();
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const [cashflow, setCashflow] = useState<CashflowCycleSummary | null>(null);
  const [debtSummary, setDebtSummary] = useState<MobileDebtPortfolioSummary | null>(null);
  const [upcoming, setUpcoming] = useState<MobileUpcomingObligation[]>([]);
  const [initialLoading, setInitialLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [syncingSlips, setSyncingSlips] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const timeCue = getAtmosphereTimeCue();

  const loadOverview = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    setLoadError(null);
    try {
      const [cfRes, debtRes, upRes] = await Promise.all([
        mobileApi.getCashflowSummary(),
        mobileApi.listDebts(true),
        mobileApi.getUpcomingDues(14),
      ]);
      setCashflow(cfRes.summary);
      if (debtRes.summary) setDebtSummary(debtRes.summary);
      setUpcoming(upRes.obligations.filter((o) => o.eventType === 'payment_due').slice(0, 4));
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Unable to reach backend server');
    } finally {
      setInitialLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadOverview(false);
    }, [loadOverview]),
  );

  async function handleQuickSync() {
    setSyncingSlips(true);
    try {
      const res = await syncWatchedGalleryFolders('gallery_manual');
      if (res.skippedReason === 'no_matching_device_albums') {
        showToast('Pick your bank-slip folders in Settings first.', 'warning');
      } else if (res.firstError && res.uploadedCount === 0) {
        showToast(`Sync error: ${res.firstError}`, 'danger', 5000);
      } else if (res.uploadedCount > 0) {
        showToast(
          `Synced ${res.uploadedCount} new slip(s) (${res.autoPostedCount} auto-posted).`,
          'success',
        );
        await loadOverview(false);
      } else {
        showToast('Gallery is up to date. No new slips found.', 'info');
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gallery sync skipped', 'warning');
    } finally {
      setSyncingSlips(false);
    }
  }

  const currency = cashflow?.currency ?? debtSummary?.currency ?? 'THB';
  const liquidCash = cashflow?.totalLiquidCash ?? 0;
  const totalDebt = debtSummary?.totalOutstandingDebt ?? 0;
  const netPosition = liquidCash - totalDebt;
  const totalPool = Math.max(1, liquidCash + totalDebt);
  const cashRatio = Math.min(100, Math.max(0, (liquidCash / totalPool) * 100));

  return (
    <AtmosphericCanvas variant="sanctuary">
      <SafeAreaView style={styles.safe} edges={['top']}>
        <ScrollView
          contentContainerStyle={[
            styles.scroll,
            { paddingBottom: insets.bottom + SPACING.dockClearance },
          ]}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => loadOverview(true)}
              tintColor={palette.accent}
            />
          }
        >
          <ScreenHeader
            eyebrow={timeCue.greeting}
            title="Owen's HQ"
            subtitle={cashflow?.cycle.label ?? timeCue.auraNote}
            onSettings={() => router.push('/settings')}
          />

          {loadError && (
            <TactilePressable
              onPress={() => router.push('/settings')}
              haptic="tap"
              accessibilityLabel="Connection issue, open settings"
              style={[
                styles.offlineBanner,
                { backgroundColor: palette.dangerSoft, borderColor: palette.danger },
              ]}
            >
              <AlertCircle size={16} color={palette.danger} />
              <Text
                style={[
                  TYPE.caption,
                  { flex: 1, color: palette.dangerSoftFg, fontFamily: FONTS.sansSemiBold },
                ]}
              >
                {loadError}
              </Text>
              <ChevronRight size={16} color={palette.dangerSoftFg} />
            </TactilePressable>
          )}

          {initialLoading && !cashflow ? (
            <View style={{ gap: SPACING.lg }}>
              <SkeletonBlock height={206} />
              <SkeletonBlock height={116} />
              <SkeletonBlock height={152} />
            </View>
          ) : (
            <>
              {/* Signature Atmospheric Hero Card */}
              <StaggeredEntrance index={0}>
                <SectionGroup style={styles.heroCard}>
                  <View style={styles.heroHeaderRow}>
                    <Text
                      style={[TYPE.micro, { color: palette.textMuted, textTransform: 'uppercase' }]}
                    >
                      Net Financial Position
                    </Text>
                    <View style={[styles.cycleTag, { backgroundColor: palette.accentSoft }]}>
                      <Text style={[TYPE.micro, { color: palette.accentSoftFg, fontSize: 10 }]}>
                        {cashflow?.cycle.label ?? 'ACTIVE'}
                      </Text>
                    </View>
                  </View>

                  <Text
                    style={[
                      TYPE.hero,
                      {
                        color: netPosition >= 0 ? palette.textPrimary : palette.danger,
                        marginTop: 4,
                      },
                    ]}
                    maxFontSizeMultiplier={1.25}
                  >
                    {formatCurrency(netPosition, currency)}
                  </Text>

                  {/* Luminous Liquid vs Debt Horizon Bar */}
                  <View style={[styles.ratioTrack, { backgroundColor: palette.bgSurfaceSubtle }]}>
                    <View
                      style={[
                        styles.ratioFill,
                        { width: `${cashRatio}%`, backgroundColor: palette.success },
                      ]}
                    />
                  </View>

                  <View style={styles.heroSubRow}>
                    <View style={styles.heroSubItem}>
                      <View style={[styles.dot, { backgroundColor: palette.success }]} />
                      <Text style={[TYPE.caption, { color: palette.textMuted }]}>Liquid</Text>
                      <Text style={[TYPE.caption, styles.numBold, { color: palette.textPrimary }]}>
                        {formatCurrency(liquidCash, currency)}
                      </Text>
                    </View>
                    <View style={styles.heroSubItem}>
                      <View style={[styles.dot, { backgroundColor: palette.hold }]} />
                      <Text style={[TYPE.caption, { color: palette.textMuted }]}>Debt</Text>
                      <Text style={[TYPE.caption, styles.numBold, { color: palette.textPrimary }]}>
                        {formatCurrency(totalDebt, currency)}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.actionRow}>
                    <TactileButton
                      label="Record"
                      onPress={() => router.push('/(tabs)/cashflow')}
                      icon={<Plus size={16} color={palette.accentFg} />}
                      style={{ flex: 1 }}
                    />
                    <TactileButton
                      label={syncingSlips ? 'Syncing...' : 'Sync Slips'}
                      variant="secondary"
                      disabled={syncingSlips}
                      onPress={handleQuickSync}
                      icon={<RefreshCw size={15} color={palette.textPrimary} />}
                      style={{ flex: 1 }}
                    />
                  </View>
                </SectionGroup>
              </StaggeredEntrance>

              {/* Pending Receipts Callout */}
              {(cashflow?.pendingReceiptsCount ?? 0) > 0 && (
                <StaggeredEntrance index={1}>
                  <TactilePressable
                    onPress={() => router.push('/(tabs)/receipts')}
                    haptic="tap"
                    accessibilityLabel="Review pending receipts"
                    style={[
                      styles.pendingBanner,
                      {
                        backgroundColor: palette.warningSoft,
                        borderColor: palette.warning,
                      },
                    ]}
                  >
                    <Receipt size={18} color={palette.warning} />
                    <View style={{ flex: 1 }}>
                      <Text
                        style={[
                          TYPE.body,
                          { fontSize: 14, fontFamily: FONTS.sansBold, color: palette.warningSoftFg },
                        ]}
                      >
                        {cashflow?.pendingReceiptsCount} receipt
                        {cashflow?.pendingReceiptsCount === 1 ? '' : 's'} awaiting review
                      </Text>
                      <Text style={[TYPE.caption, { color: palette.warningSoftFg, opacity: 0.85 }]}>
                        Tap to inspect and approve into Cashflow
                      </Text>
                    </View>
                    <ChevronRight size={18} color={palette.warningSoftFg} />
                  </TactilePressable>
                </StaggeredEntrance>
              )}

              {/* Super-App Modular Spaces Rail */}
              <StaggeredEntrance index={2} style={{ gap: SPACING.sm }}>
                <SectionHeader title="Spaces" />
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  style={styles.spacesScroll}
                  contentContainerStyle={styles.spacesContent}
                >
                  <TactilePressable
                    onPress={() => router.push('/(tabs)/cashflow')}
                    haptic="tap"
                    accessibilityLabel="Open Cashflow space"
                    style={[
                      styles.spaceCard,
                      {
                        backgroundColor: palette.bgSurface,
                        borderColor: palette.borderSubtle,
                        borderTopColor: palette.glassRimTop,
                      },
                    ]}
                  >
                    <View style={[styles.spaceIcon, { backgroundColor: palette.successSoft }]}>
                      <Wallet size={17} color={palette.success} />
                    </View>
                    <Text style={[TYPE.section, { color: palette.textPrimary }]}>Cashflow</Text>
                    <Text
                      style={[TYPE.caption, styles.numBold, { color: palette.textSecondary }]}
                      numberOfLines={1}
                    >
                      {formatCurrency(liquidCash, currency)}
                    </Text>
                  </TactilePressable>

                  <TactilePressable
                    onPress={() => router.push('/(tabs)/debts')}
                    haptic="tap"
                    accessibilityLabel="Open Debt Tracker space"
                    style={[
                      styles.spaceCard,
                      {
                        backgroundColor: palette.bgSurface,
                        borderColor: palette.borderSubtle,
                        borderTopColor: palette.glassRimTop,
                      },
                    ]}
                  >
                    <View style={[styles.spaceIcon, { backgroundColor: palette.holdSoft }]}>
                      <CreditCard size={17} color={palette.hold} />
                    </View>
                    <Text style={[TYPE.section, { color: palette.textPrimary }]}>Debts</Text>
                    <Text
                      style={[TYPE.caption, styles.numBold, { color: palette.textSecondary }]}
                      numberOfLines={1}
                    >
                      {debtSummary?.activeAccountsCount ?? 0} active
                    </Text>
                  </TactilePressable>

                  <TactilePressable
                    onPress={() => router.push('/(tabs)/receipts')}
                    haptic="tap"
                    accessibilityLabel="Open Receipt Inbox space"
                    style={[
                      styles.spaceCard,
                      {
                        backgroundColor: palette.bgSurface,
                        borderColor: palette.borderSubtle,
                        borderTopColor: palette.glassRimTop,
                      },
                    ]}
                  >
                    <View style={[styles.spaceIcon, { backgroundColor: palette.accentSoft }]}>
                      <Receipt size={17} color={palette.accent} />
                    </View>
                    <Text style={[TYPE.section, { color: palette.textPrimary }]}>Receipts</Text>
                    <Text style={[TYPE.caption, { color: palette.textSecondary }]} numberOfLines={1}>
                      {(cashflow?.pendingReceiptsCount ?? 0) > 0
                        ? `${cashflow?.pendingReceiptsCount} pending`
                        : 'All clear'}
                    </Text>
                  </TactilePressable>

                  <View
                    style={[
                      styles.spaceCard,
                      {
                        backgroundColor: palette.bgSurfaceSubtle,
                        borderColor: palette.borderSubtle,
                        opacity: 0.65,
                      },
                    ]}
                  >
                    <View style={[styles.spaceIcon, { backgroundColor: palette.bgSurface }]}>
                      <Moon size={17} color={palette.textMuted} />
                    </View>
                    <Text style={[TYPE.section, { color: palette.textSecondary }]}>Focus</Text>
                    <Text style={[TYPE.caption, { color: palette.textMuted }]} numberOfLines={1}>
                      Coming soon
                    </Text>
                  </View>
                </ScrollView>
              </StaggeredEntrance>

              {/* Cashflow Cycle Breakdown */}
              <StaggeredEntrance index={3} style={{ gap: SPACING.sm }}>
                <SectionHeader
                  title="This Cycle"
                  actionLabel="Details"
                  onAction={() => router.push('/(tabs)/cashflow')}
                />
                <SectionGroup>
                  <View style={styles.metricPairRow}>
                    <View style={styles.metricCell}>
                      <View style={styles.metricIconLabel}>
                        <ArrowDownLeft size={14} color={palette.success} />
                        <Text style={[TYPE.caption, { color: palette.textMuted }]}>Income</Text>
                      </View>
                      <Text style={[styles.metricValue, { color: palette.success }]}>
                        {formatCurrency(cashflow?.cycleIncome ?? 0, currency)}
                      </Text>
                    </View>
                    <View style={[styles.vDivider, { backgroundColor: palette.hairline }]} />
                    <View style={styles.metricCell}>
                      <View style={styles.metricIconLabel}>
                        <ArrowUpRight size={14} color={palette.textSecondary} />
                        <Text style={[TYPE.caption, { color: palette.textMuted }]}>Spending</Text>
                      </View>
                      <Text style={[styles.metricValue, { color: palette.textPrimary }]}>
                        {formatCurrency(cashflow?.cycleTotalExpenses ?? 0, currency)}
                      </Text>
                    </View>
                  </View>
                  <Hairline />
                  <View style={styles.metricPairRow}>
                    <View style={styles.metricCell}>
                      <Text style={[TYPE.caption, { color: palette.textMuted }]}>Debt Repaid</Text>
                      <Text style={[styles.metricValue, { color: palette.hold }]}>
                        {formatCurrency(cashflow?.cycleDebtRepayments ?? 0, currency)}
                      </Text>
                    </View>
                    <View style={[styles.vDivider, { backgroundColor: palette.hairline }]} />
                    <View style={styles.metricCell}>
                      <Text style={[TYPE.caption, { color: palette.textMuted }]}>Savings Rate</Text>
                      <Text style={[styles.metricValue, { color: palette.textPrimary }]}>
                        {cashflow?.savingsRatePercent != null
                          ? formatPercent(cashflow.savingsRatePercent, 0)
                          : '0%'}
                      </Text>
                    </View>
                  </View>
                </SectionGroup>
              </StaggeredEntrance>

              {/* Upcoming Debt Dues */}
              <StaggeredEntrance index={4} style={{ gap: SPACING.sm }}>
                <SectionHeader
                  title="Upcoming Horizon (14 Days)"
                  actionLabel="All Debts"
                  onAction={() => router.push('/(tabs)/debts')}
                />
                {upcoming.length === 0 ? (
                  <SectionGroup style={{ padding: 20, alignItems: 'center' }}>
                    <Text style={[TYPE.caption, { color: palette.textMuted }]}>
                      Quiet horizon. No payment due dates in the next 14 days.
                    </Text>
                  </SectionGroup>
                ) : (
                  <SectionGroup>
                    {upcoming.map((ev, idx) => (
                      <React.Fragment key={`${ev.debtId}-${ev.date}`}>
                        {idx > 0 && <Hairline inset={16} />}
                        <TactilePressable
                          onPress={() => router.push(`/(tabs)/debts/${ev.debtId}`)}
                          haptic="tap"
                          scaleTo={0.99}
                          accessibilityLabel={`Open ${ev.debtName}`}
                          style={styles.listRow}
                        >
                          <View style={{ flex: 1, gap: 2 }}>
                            <Text
                              style={[
                                TYPE.body,
                                { fontFamily: FONTS.sansSemiBold, color: palette.textPrimary },
                              ]}
                              numberOfLines={1}
                            >
                              {ev.debtName}
                            </Text>
                            <Text style={[TYPE.caption, { color: palette.textMuted }]}>
                              {ev.date} ·{' '}
                              {ev.daysFromToday < 0
                                ? `${Math.abs(ev.daysFromToday)}d overdue`
                                : ev.daysFromToday === 0
                                  ? 'Due today'
                                  : `In ${ev.daysFromToday}d`}
                            </Text>
                          </View>
                          <Text style={[styles.rowAmount, { color: palette.textPrimary }]}>
                            {formatCurrency(ev.estimatedAmount, ev.currency)}
                          </Text>
                          <ChevronRight size={16} color={palette.textMuted} />
                        </TactilePressable>
                      </React.Fragment>
                    ))}
                  </SectionGroup>
                )}
              </StaggeredEntrance>
            </>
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
    gap: SPACING.xl,
  },
  offlineBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: RADII.button,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  heroCard: {
    padding: 22,
    gap: 12,
  },
  heroHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cycleTag: {
    borderRadius: RADII.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  ratioTrack: {
    height: 6,
    borderRadius: 999,
    overflow: 'hidden',
    marginTop: 2,
  },
  ratioFill: {
    height: '100%',
    borderRadius: 999,
  },
  heroSubRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  heroSubItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  numBold: {
    fontFamily: FONTS.sansBold,
    fontVariant: ['tabular-nums'],
  },
  actionRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 6,
  },
  pendingBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: RADII.card,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 16,
  },
  spacesScroll: {
    marginHorizontal: -SPACING.gutter,
  },
  spacesContent: {
    paddingHorizontal: SPACING.gutter,
    gap: 10,
  },
  spaceCard: {
    width: 132,
    borderRadius: RADII.card,
    borderWidth: 1,
    padding: 15,
    gap: 6,
  },
  spaceIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  metricPairRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  metricCell: {
    flex: 1,
    padding: 16,
    gap: 6,
  },
  metricIconLabel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  vDivider: {
    width: StyleSheet.hairlineWidth,
  },
  metricValue: {
    fontFamily: FONTS.sansBold,
    fontSize: 18,
    lineHeight: 23,
    fontVariant: ['tabular-nums'],
    letterSpacing: -0.3,
    includeFontPadding: false,
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 15,
    minHeight: 60,
  },
  rowAmount: {
    fontFamily: FONTS.sansBold,
    fontSize: 15,
    fontVariant: ['tabular-nums'],
    includeFontPadding: false,
  },
});
