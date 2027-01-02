import { useFocusEffect, useRouter } from 'expo-router';
import { Plus, Target } from 'lucide-react-native';
import React, { useCallback, useState } from 'react';
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Line, Rect, Text as SvgText } from 'react-native-svg';
import {
  formatCurrency,
  formatPercent,
  type CashflowBudgetRecord,
  type CashflowCategoryRecord,
  type CashflowCycleSummary,
  type CashflowTrendPoint,
} from '@superapp/core';
import { AtmosphericCanvas, StaggeredEntrance } from '@/components/ui/Atmosphere';
import {
  FieldInput,
  Hairline,
  ScreenHeader,
  SectionGroup,
  SectionHeader,
  SkeletonBlock,
  TactileButton,
} from '@/components/ui/Primitives';
import { useToast } from '@/components/ui/ToastProvider';
import { mobileApi } from '@/lib/api';
import { useAppTheme } from '@/theme/ThemeProvider';
import { FONTS, RADII, SPACING, TYPE } from '@/theme/tokens';

function SixCycleTrendChart({
  trend,
  incomeColor,
  expenseColor,
  debtColor,
  gridColor,
  labelColor,
}: {
  trend: CashflowTrendPoint[];
  incomeColor: string;
  expenseColor: string;
  debtColor: string;
  gridColor: string;
  labelColor: string;
}) {
  const points = trend.slice(-6);
  const maxVal = Math.max(
    1,
    ...points.flatMap((p) => [p.income, p.expenses, p.debtRepayments]),
  );

  const chartWidth = 310;
  const chartHeight = 148;
  const topPad = 12;
  const bottomPad = 24;
  const plotHeight = chartHeight - topPad - bottomPad;
  const groupWidth = chartWidth / Math.max(1, points.length);
  const barWidth = Math.min(10, Math.floor((groupWidth - 14) / 3));
  const barGap = 2.5;

  return (
    <View style={styles.chartWrap}>
      <Svg width="100%" height={chartHeight} viewBox={`0 0 ${chartWidth} ${chartHeight}`}>
        {[0, 0.5, 1].map((ratio) => {
          const y = topPad + plotHeight * ratio;
          return (
            <Line
              key={ratio}
              x1={0}
              x2={chartWidth}
              y1={y}
              y2={y}
              stroke={gridColor}
              strokeWidth={1}
              strokeDasharray={ratio === 1 ? undefined : '3 3'}
            />
          );
        })}

        {points.map((pt, idx) => {
          const groupCenter = idx * groupWidth + groupWidth / 2;
          const totalBarsWidth = barWidth * 3 + barGap * 2;
          const startX = groupCenter - totalBarsWidth / 2;

          const bars = [
            { val: pt.income, color: incomeColor },
            { val: pt.expenses, color: expenseColor },
            { val: pt.debtRepayments, color: debtColor },
          ];

          const shortLabel = pt.cycleKey.slice(5);

          return (
            <React.Fragment key={pt.cycleKey}>
              {bars.map((b, bIdx) => {
                const h = Math.max(b.val > 0 ? 3 : 0, (b.val / maxVal) * plotHeight);
                const x = startX + bIdx * (barWidth + barGap);
                const y = topPad + plotHeight - h;
                return (
                  <Rect
                    key={bIdx}
                    x={x}
                    y={y}
                    width={barWidth}
                    height={h}
                    rx={3}
                    fill={b.color}
                  />
                );
              })}
              <SvgText
                x={groupCenter}
                y={chartHeight - 6}
                fontSize={10}
                fontWeight="600"
                fill={labelColor}
                textAnchor="middle"
              >
                {shortLabel}
              </SvgText>
            </React.Fragment>
          );
        })}
      </Svg>

      <View style={styles.legendRow}>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: incomeColor }]} />
          <Text style={[TYPE.caption, { color: labelColor }]}>Income</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: expenseColor }]} />
          <Text style={[TYPE.caption, { color: labelColor }]}>Spending</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: debtColor }]} />
          <Text style={[TYPE.caption, { color: labelColor }]}>Debt Paid</Text>
        </View>
      </View>
    </View>
  );
}

export default function MobileBudgetsScreen() {
  const { palette } = useAppTheme();
  const { showToast } = useToast();
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const [summary, setSummary] = useState<CashflowCycleSummary | null>(null);
  const [categories, setCategories] = useState<CashflowCategoryRecord[]>([]);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [payday, setPayday] = useState('1');
  const [savingsTarget, setSavingsTarget] = useState('0');
  const [newCat, setNewCat] = useState('');
  const [initialLoading, setInitialLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);

  const load = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      try {
        const [sumRes, catRes, budRes, setRes] = await Promise.all([
          mobileApi.getCashflowSummary(),
          mobileApi.listCashflowCategories(),
          mobileApi.listCashflowBudgets(),
          mobileApi.getCashflowSettings(),
        ]);
        setSummary(sumRes.summary);
        setCategories(catRes.categories);
        const map: Record<string, string> = {};
        for (const b of budRes.budgets as CashflowBudgetRecord[]) {
          map[b.category_id] = String(b.monthly_limit);
        }
        setDrafts(map);
        setPayday(String(setRes.settings.payday_start_day));
        setSavingsTarget(String(setRes.settings.monthly_savings_target));
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Unable to load budgets', 'danger');
      } finally {
        setInitialLoading(false);
        setRefreshing(false);
      }
    },
    [showToast],
  );

  useFocusEffect(
    useCallback(() => {
      void load(false);
    }, [load]),
  );

  const currency = summary?.currency ?? 'THB';
  const spentMap = new Map(summary?.categoryBreakdown.map((c) => [c.categoryId, c]) ?? []);
  const expenseCategories = categories.filter((c) => c.kind === 'expense');

  const savingsPct =
    summary && summary.monthlySavingsTarget > 0
      ? Math.min(100, Math.max(0, summary.savingsTargetProgressPercent ?? 0))
      : 0;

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
            eyebrow="Planning"
            title="Budgets & Trends"
            subtitle={summary?.cycle.label ?? 'Payday cycle'}
            onBack={() => router.back()}
          />

          {initialLoading && !summary ? (
            <View style={{ gap: SPACING.lg }}>
              <SkeletonBlock height={190} />
              <SkeletonBlock height={160} />
              <SkeletonBlock height={240} />
            </View>
          ) : (
            <>
              {/* 6-Cycle Trend Chart */}
              {summary && summary.trend.length > 0 && (
                <StaggeredEntrance index={0} style={{ gap: SPACING.sm }}>
                  <SectionHeader title="6-Cycle Cash Flow Trend" />
                  <SectionGroup style={{ padding: 16 }}>
                    <SixCycleTrendChart
                      trend={summary.trend}
                      incomeColor={palette.success}
                      expenseColor={palette.accent}
                      debtColor={palette.hold}
                      gridColor={palette.hairline}
                      labelColor={palette.textMuted}
                    />
                  </SectionGroup>
                </StaggeredEntrance>
              )}

              {/* Payday Cycle & Savings Target */}
              <StaggeredEntrance index={1} style={{ gap: SPACING.sm }}>
              <SectionHeader title="Payday Cycle & Savings Target" />
              <SectionGroup style={{ padding: 16, gap: 14 }}>
                {summary && summary.monthlySavingsTarget > 0 && (
                  <View style={{ gap: 8 }}>
                    <View style={styles.savingsHeader}>
                      <View style={styles.savingsTitleRow}>
                        <Target size={15} color={palette.success} />
                        <Text style={[TYPE.caption, { color: palette.textSecondary, fontWeight: '700' }]}>
                          Cycle Savings Goal
                        </Text>
                      </View>
                      <Text style={[TYPE.caption, styles.numBold, { color: palette.success }]}>
                        {formatPercent(summary.savingsTargetProgressPercent ?? 0, 0)}
                      </Text>
                    </View>
                    <View style={[styles.barTrack, { backgroundColor: palette.bgSurfaceSubtle }]}>
                      <View
                        style={[
                          styles.barFill,
                          { width: `${savingsPct}%`, backgroundColor: palette.success },
                        ]}
                      />
                    </View>
                    <Text style={[TYPE.caption, { color: palette.textMuted }]}>
                      Saved {formatCurrency(summary.netSavings, currency)} of{' '}
                      {formatCurrency(summary.monthlySavingsTarget, currency)}
                    </Text>
                  </View>
                )}

                <View style={styles.row2}>
                  <View style={{ flex: 1 }}>
                    <FieldInput
                      label="Payday (1-28)"
                      value={payday}
                      onChangeText={setPayday}
                      keyboardType="number-pad"
                      placeholder="1"
                    />
                  </View>
                  <View style={{ flex: 2 }}>
                    <FieldInput
                      label="Monthly Savings Target (THB)"
                      value={savingsTarget}
                      onChangeText={setSavingsTarget}
                      keyboardType="decimal-pad"
                      placeholder="0"
                    />
                  </View>
                </View>

                <TactileButton
                  label={savingSettings ? 'Saving...' : 'Save Cycle Settings'}
                  disabled={savingSettings}
                  onPress={async () => {
                    setSavingSettings(true);
                    try {
                      await mobileApi.updateCashflowSettings({
                        payday_start_day: Math.min(28, Math.max(1, Number(payday) || 1)),
                        monthly_savings_target: Math.max(0, Number(savingsTarget) || 0),
                      });
                      showToast('Cycle settings updated.', 'success');
                      await load(false);
                    } catch (err) {
                      showToast(err instanceof Error ? err.message : 'Save failed', 'danger');
                    } finally {
                      setSavingSettings(false);
                    }
                  }}
                />
              </SectionGroup>
              </StaggeredEntrance>

            {/* Category Budget Limits */}
            <StaggeredEntrance index={2} style={{ gap: SPACING.sm }}>
              <SectionHeader title={`Category Budgets (${expenseCategories.length})`} />
              <SectionGroup>
                {expenseCategories.map((cat, idx) => {
                  const prog = spentMap.get(cat.id);
                  const spent = prog?.spent ?? 0;
                  const limit = prog?.monthlyLimit ?? null;
                  const pct = limit && limit > 0 ? Math.min(100, (spent / limit) * 100) : 0;
                  const isOver = Boolean(prog?.isOverBudget);

                  return (
                    <React.Fragment key={cat.id}>
                      {idx > 0 && <Hairline inset={16} />}
                      <View style={styles.catRow}>
                        <View style={styles.catTop}>
                          <View style={styles.catNameRow}>
                            <Text
                              style={[TYPE.body, { fontWeight: '600', color: palette.textPrimary }]}
                              numberOfLines={1}
                            >
                              {cat.name}
                            </Text>
                            {isOver && (
                              <View
                                style={[styles.overPill, { backgroundColor: palette.dangerSoft }]}
                              >
                                <Text
                                  style={[
                                    TYPE.micro,
                                    { color: palette.dangerSoftFg, fontSize: 10 },
                                  ]}
                                >
                                  OVER
                                </Text>
                              </View>
                            )}
                          </View>
                          <Text
                            style={[
                              TYPE.caption,
                              styles.numBold,
                              { color: isOver ? palette.danger : palette.textSecondary },
                            ]}
                          >
                            {formatCurrency(spent, currency)}
                            {limit ? ` / ${formatCurrency(limit, currency)}` : ''}
                          </Text>
                        </View>

                        {limit != null && limit > 0 && (
                          <View style={[styles.barTrack, { backgroundColor: palette.bgSurfaceSubtle }]}>
                            <View
                              style={[
                                styles.barFill,
                                {
                                  width: `${pct}%`,
                                  backgroundColor: isOver ? palette.danger : palette.success,
                                },
                              ]}
                            />
                          </View>
                        )}

                        <View style={styles.capRow}>
                          <TextInput
                            value={drafts[cat.id] ?? ''}
                            onChangeText={(v) => setDrafts((p) => ({ ...p, [cat.id]: v }))}
                            keyboardType="decimal-pad"
                            placeholder="Monthly cap (THB)"
                            placeholderTextColor={palette.textMuted}
                            style={[
                              styles.capInput,
                              {
                                backgroundColor: palette.bgInput,
                                borderColor: palette.borderSubtle,
                                color: palette.textPrimary,
                              },
                            ]}
                          />
                          <TactileButton
                            label="Set"
                            variant="secondary"
                            compact
                            onPress={async () => {
                              try {
                                await mobileApi.upsertCashflowBudget({
                                  category_id: cat.id,
                                  monthly_limit: Math.max(0, Number(drafts[cat.id] ?? 0)),
                                });
                                showToast(`Budget updated for ${cat.name}.`, 'success');
                                await load(false);
                              } catch (err) {
                                showToast(
                                  err instanceof Error ? err.message : 'Unable to save cap',
                                  'danger',
                                );
                              }
                            }}
                          />
                        </View>
                      </View>
                    </React.Fragment>
                  );
                })}
              </SectionGroup>
            </StaggeredEntrance>

            {/* Add Custom Expense Category */}
            <StaggeredEntrance index={3} style={{ gap: SPACING.sm }}>
              <SectionHeader title="New Expense Category" />
              <SectionGroup style={{ padding: 16, gap: 12 }}>
                <View style={styles.capRow}>
                  <TextInput
                    value={newCat}
                    onChangeText={setNewCat}
                    placeholder="e.g. Gym, Pet Care, Coffee"
                    placeholderTextColor={palette.textMuted}
                    style={[
                      styles.capInput,
                      {
                        backgroundColor: palette.bgInput,
                        borderColor: palette.borderSubtle,
                        color: palette.textPrimary,
                      },
                    ]}
                  />
                  <TactileButton
                    label="Add"
                    compact
                    icon={<Plus size={14} color={palette.accentFg} />}
                    onPress={async () => {
                      if (!newCat.trim()) return;
                      try {
                        await mobileApi.createCashflowCategory({
                          name: newCat.trim(),
                          kind: 'expense',
                          icon: 'tag',
                          color: palette.accent,
                        });
                        setNewCat('');
                        showToast('Category added.', 'success');
                        await load(false);
                      } catch (err) {
                        showToast(
                          err instanceof Error ? err.message : 'Unable to add category',
                          'danger',
                        );
                      }
                    }}
                  />
                </View>
              </SectionGroup>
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
  chartWrap: {
    gap: 10,
  },
  legendRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 18,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  savingsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  savingsTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  numBold: {
    fontFamily: FONTS.sansBold,
    fontVariant: ['tabular-nums'],
  },
  row2: {
    flexDirection: 'row',
    gap: 10,
  },
  catRow: {
    padding: 16,
    gap: 10,
  },
  catTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  catNameRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  overPill: {
    borderRadius: RADII.pill,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  barTrack: {
    height: 6,
    borderRadius: 999,
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    borderRadius: 999,
  },
  capRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  capInput: {
    flex: 1,
    minHeight: 42,
    borderWidth: 1,
    borderRadius: RADII.input,
    paddingHorizontal: 12,
    fontFamily: FONTS.sansMedium,
    fontSize: 14,
  },
});
