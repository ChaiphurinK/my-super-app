import { useFocusEffect, useRouter } from 'expo-router';
import { Calendar, CreditCard, Plus, TrendingDown } from 'lucide-react-native';
import React, { useCallback, useMemo, useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  CARD_STYLES,
  DEBT_SORT_OPTIONS,
  DEBT_TYPES,
  formatCurrency,
  formatDebtTypeLabel,
  formatPercent,
  getProvidersForDebtType,
  sortDebts,
  type CardStyle,
  type DebtSortKey,
  type DebtType,
} from '@superapp/core';
import { CardArtwork } from '@/components/CardArtwork';
import { AtmosphericCanvas, StaggeredEntrance } from '@/components/ui/Atmosphere';
import {
  EmptyState,
  FieldInput,
  ScreenHeader,
  SectionGroup,
  SectionHeader,
  SheetModal,
  SkeletonBlock,
  TactileButton,
  TactilePressable,
} from '@/components/ui/Primitives';
import { useToast } from '@/components/ui/ToastProvider';
import {
  mobileApi,
  type MobileDebtPortfolioSummary,
  type MobileDebtWithMetrics,
} from '@/lib/api';
import { hapticSelect } from '@/lib/haptics';
import { useAppTheme } from '@/theme/ThemeProvider';
import { CARD_FINISH_GRADIENTS, FONTS, RADII, SPACING, TYPE } from '@/theme/tokens';

export default function DebtsTabScreen() {
  const { palette } = useAppTheme();
  const { showToast } = useToast();
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const [debts, setDebts] = useState<MobileDebtWithMetrics[]>([]);
  const [summary, setSummary] = useState<MobileDebtPortfolioSummary | null>(null);
  const [sortBy, setSortBy] = useState<DebtSortKey>('due_in');
  const [initialLoading, setInitialLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Add Debt Modal
  const [addOpen, setAddOpen] = useState(false);
  const [name, setName] = useState('');
  const [source, setSource] = useState('');
  const [debtType, setDebtType] = useState<DebtType>('credit_card');
  const [balance, setBalance] = useState('0');
  const [creditLimit, setCreditLimit] = useState('');
  const [apr, setApr] = useState('16');
  const [statementDay, setStatementDay] = useState('');
  const [dueDay, setDueDay] = useState('');
  const [lastFour, setLastFour] = useState('');
  const [cardStyle, setCardStyle] = useState<CardStyle>('slate_navy');
  const [saving, setSaving] = useState(false);

  const loadDebts = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      try {
        const res = await mobileApi.listDebts(true);
        setDebts(res.debts);
        setSummary(res.summary ?? null);
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Unable to load debts', 'danger');
      } finally {
        setInitialLoading(false);
        setRefreshing(false);
      }
    },
    [showToast],
  );

  useFocusEffect(
    useCallback(() => {
      void loadDebts(false);
    }, [loadDebts]),
  );

  const sortedDebts = useMemo(() => sortDebts(debts, sortBy), [debts, sortBy]);
  const currency = summary?.currency ?? 'THB';
  const providers = getProvidersForDebtType(debtType);

  async function handleCreateDebt() {
    if (!name.trim() || !source.trim()) {
      showToast('Enter both account name and bank or source.', 'warning');
      return;
    }
    setSaving(true);
    try {
      await mobileApi.createDebt({
        name: name.trim(),
        source: source.trim(),
        debt_type: debtType,
        status: 'active',
        currency: 'THB',
        current_balance: Number(balance) || 0,
        credit_limit: creditLimit.trim() ? Number(creditLimit) : null,
        apr: Number(apr) || 0,
        min_payment_type: 'percent_or_fixed',
        min_payment_value: 5,
        min_payment_floor: 500,
        statement_day: statementDay.trim() ? Number(statementDay) : null,
        payment_due_day: dueDay.trim() ? Number(dueDay) : null,
        last_four: lastFour.trim() ? lastFour.trim() : null,
        card_style: cardStyle,
        card_network: 'none',
      });
      setAddOpen(false);
      setName('');
      setSource('');
      setBalance('0');
      setCreditLimit('');
      showToast('Debt account created.', 'success');
      await loadDebts(false);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to create debt', 'danger');
    } finally {
      setSaving(false);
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
              onRefresh={() => loadDebts(true)}
              tintColor={palette.accent}
            />
          }
        >
          <ScreenHeader
            eyebrow="Finance Space"
            title="Debts"
            subtitle={`${summary?.activeAccountsCount ?? 0} active accounts`}
            onSettings={() => router.push('/settings')}
            rightSlot={
              <View style={styles.headerTools}>
                <TactilePressable
                  onPress={() => router.push('/(tabs)/debts/calendar')}
                  haptic="tap"
                  hitSlop={8}
                  accessibilityLabel="Due-Date Calendar"
                  style={[
                    styles.circleBtn,
                    {
                      backgroundColor: palette.bgSurface,
                      borderColor: palette.borderSubtle,
                      borderTopColor: palette.glassRimTop,
                    },
                  ]}
                >
                  <Calendar size={18} color={palette.textPrimary} />
                </TactilePressable>
                <TactilePressable
                  onPress={() => router.push('/(tabs)/debts/planner')}
                  haptic="tap"
                  hitSlop={8}
                  accessibilityLabel="Payoff Planner"
                  style={[
                    styles.circleBtn,
                    {
                      backgroundColor: palette.bgSurface,
                      borderColor: palette.borderSubtle,
                      borderTopColor: palette.glassRimTop,
                    },
                  ]}
                >
                  <TrendingDown size={18} color={palette.textPrimary} />
                </TactilePressable>
              </View>
            }
          />

          {initialLoading && !summary ? (
            <View style={{ gap: SPACING.lg }}>
              <SkeletonBlock height={164} />
              <SkeletonBlock height={172} />
              <SkeletonBlock height={172} />
            </View>
          ) : (
            <>
              {/* Frosted Glass Hero Total Outstanding Debt */}
              <StaggeredEntrance index={0}>
                <SectionGroup style={styles.heroCard}>
                  <Text style={[TYPE.micro, { color: palette.textMuted, textTransform: 'uppercase' }]}>
                    Total Outstanding Debt
                  </Text>
                  <Text
                    style={[TYPE.hero, { color: palette.textPrimary }]}
                    maxFontSizeMultiplier={1.25}
                  >
                    {formatCurrency(summary?.totalOutstandingDebt ?? 0, currency)}
                  </Text>
                  <View style={styles.actionRow}>
                    <TactileButton
                      label="Add Debt"
                      onPress={() => setAddOpen(true)}
                      icon={<Plus size={16} color={palette.accentFg} />}
                      style={{ flex: 1 }}
                    />
                    <TactileButton
                      label="Payoff Plan"
                      variant="secondary"
                      onPress={() => router.push('/(tabs)/debts/planner')}
                      icon={<TrendingDown size={15} color={palette.textPrimary} />}
                      style={{ flex: 1 }}
                    />
                  </View>
                </SectionGroup>
              </StaggeredEntrance>

              {/* Compact 3-Column Portfolio Strip */}
              <StaggeredEntrance index={1}>
                <SectionGroup>
                  <View style={styles.statRow}>
                    <View style={styles.statCell}>
                      <Text style={[TYPE.micro, { color: palette.textMuted }]}>MONTHLY MIN</Text>
                      <Text
                        style={[styles.statVal, { color: palette.textPrimary }]}
                        numberOfLines={1}
                        adjustsFontSizeToFit
                      >
                        {formatCurrency(summary?.totalMonthlyMinimum ?? 0, currency)}
                      </Text>
                    </View>
                    <View style={[styles.vDivider, { backgroundColor: palette.hairline }]} />
                    <View style={styles.statCell}>
                      <Text style={[TYPE.micro, { color: palette.textMuted }]}>UTILIZATION</Text>
                      <Text
                        style={[styles.statVal, { color: palette.textPrimary }]}
                        numberOfLines={1}
                        adjustsFontSizeToFit
                      >
                        {summary?.overallCreditUtilizationPercent != null
                          ? formatPercent(summary.overallCreditUtilizationPercent, 0)
                          : 'N/A'}
                      </Text>
                    </View>
                    <View style={[styles.vDivider, { backgroundColor: palette.hairline }]} />
                    <View style={styles.statCell}>
                      <Text style={[TYPE.micro, { color: palette.textMuted }]}>DUE IN 7D</Text>
                      <Text
                        style={[styles.statVal, { color: palette.hold }]}
                        numberOfLines={1}
                        adjustsFontSizeToFit
                      >
                        {formatCurrency(summary?.dueWithin7DaysAmount ?? 0, currency)}
                      </Text>
                    </View>
                  </View>
                </SectionGroup>
              </StaggeredEntrance>

              {/* Sort Rail + Card Stack */}
              <StaggeredEntrance index={2} style={{ gap: SPACING.md }}>
                <SectionHeader
                  title={`Accounts (${sortedDebts.length})`}
                  actionLabel="Calendar"
                  onAction={() => router.push('/(tabs)/debts/calendar')}
                />

                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  style={styles.sortScroll}
                  contentContainerStyle={styles.sortContent}
                >
                  {DEBT_SORT_OPTIONS.map((opt) => {
                    const active = sortBy === opt.key;
                    return (
                      <Pressable
                        key={opt.key}
                        onPress={() => {
                          hapticSelect();
                          setSortBy(opt.key);
                        }}
                        accessibilityRole="tab"
                        accessibilityState={{ selected: active }}
                        style={[
                          styles.sortChip,
                          {
                            backgroundColor: active ? palette.accent : palette.bgSurface,
                            borderColor: active ? palette.accent : palette.borderSubtle,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            TYPE.caption,
                            {
                              color: active ? palette.accentFg : palette.textSecondary,
                              fontFamily: FONTS.sansBold,
                            },
                          ]}
                        >
                          {opt.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>

                {sortedDebts.length === 0 ? (
                  <EmptyState
                    icon={<CreditCard size={22} color={palette.accent} />}
                    title="No debt accounts yet"
                    description="Add credit cards, cash cards, installments, or personal loans to track balances and due dates."
                    actionLabel="Add Debt Account"
                    onAction={() => setAddOpen(true)}
                  />
                ) : (
                  <View style={{ gap: SPACING.md }}>
                    {sortedDebts.map((debt) => {
                      const isZero = debt.current_balance <= 0;
                      return (
                        <TactilePressable
                          key={debt.id}
                          haptic="tap"
                          scaleTo={0.98}
                          accessibilityLabel={`Open ${debt.name}`}
                          onPress={() => router.push(`/(tabs)/debts/${debt.id}`)}
                          style={{ opacity: isZero ? 0.56 : 1 }}
                        >
                          <CardArtwork
                            name={debt.name}
                            source={debt.source}
                            debtType={debt.debt_type}
                            cardStyle={debt.card_style}
                            cardNetwork={debt.card_network}
                            balance={debt.current_balance}
                            currency={debt.currency}
                            lastFour={debt.last_four}
                            creditLimit={debt.credit_limit}
                            availableCredit={debt.creditAvailability.availableCredit}
                            utilizationPercent={debt.creditAvailability.utilizationPercent}
                            compact
                          />
                        </TactilePressable>
                      );
                    })}
                  </View>
                )}
              </StaggeredEntrance>
            </>
          )}
        </ScrollView>

      {/* Add Debt Sheet */}
      <SheetModal
        visible={addOpen}
        title="Add Debt Account"
        onClose={() => setAddOpen(false)}
      >
        <View style={{ gap: 6 }}>
          <Text style={[TYPE.caption, { color: palette.textSecondary, fontWeight: '600' }]}>
            Debt Type
          </Text>
          <View style={styles.chipWrap}>
            {DEBT_TYPES.map((t) => (
              <Pressable
                key={t}
                onPress={() => setDebtType(t)}
                style={[
                  styles.chip,
                  {
                    backgroundColor: debtType === t ? palette.accent : palette.bgSurfaceSubtle,
                    borderColor: debtType === t ? palette.accent : palette.borderSubtle,
                  },
                ]}
              >
                <Text
                  style={[
                    TYPE.caption,
                    {
                      color: debtType === t ? palette.accentFg : palette.textPrimary,
                      fontWeight: '700',
                    },
                  ]}
                >
                  {formatDebtTypeLabel(t)}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>

        {providers.length > 0 && (
          <View style={{ gap: 6 }}>
            <Text style={[TYPE.caption, { color: palette.textSecondary, fontWeight: '600' }]}>
              Quick Provider
            </Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              {providers.map((p) => (
                <Pressable
                  key={p.id}
                  onPress={() => {
                    setSource(p.name);
                    setCardStyle(p.suggestedCardStyle);
                    if (!name) setName(p.name);
                  }}
                  style={[
                    styles.chip,
                    { backgroundColor: palette.bgSurfaceSubtle, borderColor: palette.borderSubtle },
                  ]}
                >
                  <Text style={[TYPE.caption, { color: palette.textPrimary, fontWeight: '600' }]}>
                    {p.shortLabel}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>
        )}

        <FieldInput
          label="Account Name"
          value={name}
          onChangeText={setName}
          placeholder="e.g. KTC Platinum"
        />
        <FieldInput
          label="Bank, Issuer, or Person"
          value={source}
          onChangeText={setSource}
          placeholder="e.g. Krungthai Card (KTC)"
        />

        <View style={styles.row2}>
          <View style={{ flex: 1 }}>
            <FieldInput
              label="Balance (THB)"
              value={balance}
              onChangeText={setBalance}
              keyboardType="decimal-pad"
              placeholder="0"
            />
          </View>
          <View style={{ flex: 1 }}>
            <FieldInput
              label="Credit Limit"
              value={creditLimit}
              onChangeText={setCreditLimit}
              keyboardType="decimal-pad"
              placeholder="Optional"
            />
          </View>
        </View>

        <View style={styles.row2}>
          <View style={{ flex: 1 }}>
            <FieldInput
              label="APR %"
              value={apr}
              onChangeText={setApr}
              keyboardType="decimal-pad"
              placeholder="16"
            />
          </View>
          <View style={{ flex: 1 }}>
            <FieldInput
              label="Stmt Day"
              value={statementDay}
              onChangeText={setStatementDay}
              keyboardType="number-pad"
              placeholder="1-31"
            />
          </View>
          <View style={{ flex: 1 }}>
            <FieldInput
              label="Due Day"
              value={dueDay}
              onChangeText={setDueDay}
              keyboardType="number-pad"
              placeholder="1-31"
            />
          </View>
        </View>

        <FieldInput
          label="Last 4 Digits (Optional)"
          value={lastFour}
          onChangeText={(t) => setLastFour(t.replace(/[^0-9]/g, '').slice(0, 4))}
          keyboardType="number-pad"
          placeholder="1234"
        />

        <View style={{ gap: 6 }}>
          <Text style={[TYPE.caption, { color: palette.textSecondary, fontWeight: '600' }]}>
            Card Finish
          </Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {CARD_STYLES.map((st) => (
              <Pressable
                key={st}
                onPress={() => setCardStyle(st)}
                accessibilityRole="button"
                accessibilityLabel={CARD_FINISH_GRADIENTS[st].label}
                style={[
                  styles.swatch,
                  {
                    backgroundColor: CARD_FINISH_GRADIENTS[st].swatch,
                    borderWidth: cardStyle === st ? 2.5 : 0,
                    borderColor: palette.textPrimary,
                  },
                ]}
              />
            ))}
          </ScrollView>
        </View>

        <View style={styles.sheetActions}>
          <TactileButton
            label="Cancel"
            variant="secondary"
            onPress={() => setAddOpen(false)}
            style={{ flex: 1 }}
          />
          <TactileButton
            label={saving ? 'Saving...' : 'Create Debt'}
            disabled={saving}
            onPress={handleCreateDebt}
            style={{ flex: 1 }}
          />
        </View>
      </SheetModal>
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
  headerTools: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  circleBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  heroCard: {
    padding: 22,
    gap: 12,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  statRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  statCell: {
    flex: 1,
    paddingVertical: 15,
    paddingHorizontal: 10,
    gap: 4,
  },
  statVal: {
    fontFamily: FONTS.sansBold,
    fontSize: 15,
    lineHeight: 20,
    fontVariant: ['tabular-nums'],
    includeFontPadding: false,
  },
  vDivider: {
    width: StyleSheet.hairlineWidth,
  },
  sortScroll: {
    marginHorizontal: -SPACING.gutter,
  },
  sortContent: {
    paddingHorizontal: SPACING.gutter,
    gap: 8,
  },
  sortChip: {
    borderWidth: 1,
    borderRadius: RADII.pill,
    paddingHorizontal: 13,
    paddingVertical: 7,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    borderWidth: 1,
    borderRadius: RADII.pill,
    paddingHorizontal: 13,
    paddingVertical: 8,
    marginRight: 6,
  },
  row2: {
    flexDirection: 'row',
    gap: 10,
  },
  swatch: {
    width: 30,
    height: 30,
    borderRadius: 15,
    marginRight: 10,
  },
  sheetActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
});
