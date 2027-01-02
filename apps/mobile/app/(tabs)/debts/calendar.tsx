import { useRouter } from 'expo-router';
import { Calendar, ChevronRight } from 'lucide-react-native';
import React, { useCallback, useEffect, useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { formatCurrency } from '@superapp/core';
import { AtmosphericCanvas, StaggeredEntrance } from '@/components/ui/Atmosphere';
import {
  EmptyState,
  Hairline,
  ScreenHeader,
  SectionGroup,
  SkeletonBlock,
  TactilePressable,
} from '@/components/ui/Primitives';
import { useToast } from '@/components/ui/ToastProvider';
import { mobileApi, type MobileUpcomingObligation } from '@/lib/api';
import { useAppTheme } from '@/theme/ThemeProvider';
import { FONTS, RADII, SPACING, TYPE } from '@/theme/tokens';

export default function DebtCalendarMobileScreen() {
  const { palette } = useAppTheme();
  const { showToast } = useToast();
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const [obligations, setObligations] = useState<MobileUpcomingObligation[]>([]);
  const [initialLoading, setInitialLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      try {
        const res = await mobileApi.getUpcomingDues(60);
        setObligations(res.obligations);
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Unable to load calendar', 'danger');
      } finally {
        setInitialLoading(false);
        setRefreshing(false);
      }
    },
    [showToast],
  );

  useEffect(() => {
    void load(false);
  }, [load]);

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
              onRefresh={() => load(true)}
              tintColor={palette.accent}
            />
          }
        >
          <ScreenHeader
            eyebrow="Horizon"
            title="Due Calendar"
            subtitle="Next 60 days"
            onBack={() => router.back()}
          />

          {initialLoading ? (
            <View style={{ gap: SPACING.md }}>
              <SkeletonBlock height={72} />
              <SkeletonBlock height={72} />
              <SkeletonBlock height={72} />
            </View>
          ) : obligations.length === 0 ? (
            <StaggeredEntrance index={0}>
              <EmptyState
                icon={<Calendar size={22} color={palette.accent} />}
                title="Quiet horizon"
                description="Add statement or payment due days to your debt accounts to see them scheduled here."
              />
            </StaggeredEntrance>
          ) : (
            <StaggeredEntrance index={0}>
              <SectionGroup>
                {obligations.map((ev, idx) => {
                  const isPayment = ev.eventType === 'payment_due';
                  const statusBadge =
                    ev.daysFromToday < 0
                      ? {
                          label: `${Math.abs(ev.daysFromToday)}d overdue`,
                          bg: palette.dangerSoft,
                          fg: palette.dangerSoftFg,
                        }
                      : ev.daysFromToday === 0
                        ? {
                            label: 'Today',
                            bg: palette.warningSoft,
                            fg: palette.warningSoftFg,
                          }
                        : {
                            label: `In ${ev.daysFromToday}d`,
                            bg: palette.bgSurfaceSubtle,
                            fg: palette.textSecondary,
                          };

                  return (
                    <React.Fragment key={`${ev.debtId}-${ev.date}-${ev.eventType}-${idx}`}>
                      {idx > 0 && <Hairline inset={16} />}
                      <TactilePressable
                        onPress={() => router.push(`/(tabs)/debts/${ev.debtId}`)}
                        haptic="tap"
                        scaleTo={0.99}
                        accessibilityLabel={`Open ${ev.debtName}`}
                        style={styles.row}
                      >
                        <View style={{ flex: 1, gap: 4 }}>
                          <Text
                            style={[
                              TYPE.body,
                              { fontFamily: FONTS.sansSemiBold, color: palette.textPrimary },
                            ]}
                            numberOfLines={1}
                          >
                            {ev.debtName}
                          </Text>
                          <View style={styles.metaRow}>
                            <Text style={[TYPE.caption, { color: palette.textMuted }]}>
                              {ev.date} · {isPayment ? 'Payment Due' : 'Statement Close'}
                            </Text>
                            <View style={[styles.pill, { backgroundColor: statusBadge.bg }]}>
                              <Text style={[TYPE.micro, { color: statusBadge.fg, fontSize: 10 }]}>
                                {statusBadge.label}
                              </Text>
                            </View>
                          </View>
                        </View>
                        <Text style={[styles.amount, { color: palette.textPrimary }]}>
                          {formatCurrency(ev.estimatedAmount, ev.currency)}
                        </Text>
                        <ChevronRight size={16} color={palette.textMuted} />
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
    gap: SPACING.xl,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    minHeight: 68,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  pill: {
    borderRadius: RADII.pill,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  amount: {
    fontFamily: FONTS.sansBold,
    fontSize: 15,
    fontVariant: ['tabular-nums'],
    includeFontPadding: false,
  },
});
