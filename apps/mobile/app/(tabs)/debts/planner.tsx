import { useRouter } from 'expo-router';
import { Sparkles, TrendingDown } from 'lucide-react-native';
import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { formatCurrency, type PayoffComparisonResult } from '@superapp/core';
import { AtmosphericCanvas, StaggeredEntrance } from '@/components/ui/Atmosphere';
import {
  FieldInput,
  Hairline,
  ScreenHeader,
  SectionGroup,
  SectionHeader,
  TactileButton,
  TactilePressable,
} from '@/components/ui/Primitives';
import { useToast } from '@/components/ui/ToastProvider';
import { mobileApi } from '@/lib/api';
import { useAppTheme } from '@/theme/ThemeProvider';
import { FONTS, RADII, SPACING, TYPE } from '@/theme/tokens';

const PRESET_BUDGETS = ['15000', '25000', '40000', '60000'] as const;

export default function DebtPlannerMobileScreen() {
  const { palette } = useAppTheme();
  const { showToast } = useToast();
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const [budget, setBudget] = useState('25000');
  const [result, setResult] = useState<PayoffComparisonResult | null>(null);
  const [busy, setBusy] = useState(false);

  async function runSim(overrideBudget?: string) {
    const val = Number(overrideBudget ?? budget);
    if (!Number.isFinite(val) || val <= 0) {
      showToast('Enter a positive monthly debt budget.', 'warning');
      return;
    }
    setBusy(true);
    try {
      const res = await mobileApi.simulateDebtPayoff(val);
      setResult(res.comparison);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to simulate payoff', 'danger');
    } finally {
      setBusy(false);
    }
  }

  return (
    <AtmosphericCanvas variant="calm">
      <SafeAreaView style={styles.safe} edges={['top']}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={{ flex: 1 }}
        >
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={[
              styles.scroll,
              { paddingBottom: insets.bottom + SPACING.dockClearance },
            ]}
          >
            <ScreenHeader
              eyebrow="Strategy"
              title="Payoff Planner"
              subtitle="Avalanche vs. Snowball"
              onBack={() => router.back()}
            />

            <StaggeredEntrance index={0}>
              <SectionGroup style={{ padding: 18, gap: 14 }}>
                <FieldInput
                  label="Monthly Debt Budget (THB)"
                  value={budget}
                  onChangeText={setBudget}
                  keyboardType="decimal-pad"
                  placeholder="25000"
                />
                <View style={styles.presetRow}>
                  {PRESET_BUDGETS.map((p) => {
                    const active = budget === p;
                    return (
                      <TactilePressable
                        key={p}
                        haptic="select"
                        accessibilityLabel={`Set monthly budget to ${p}`}
                        containerStyle={{ flex: 1 }}
                        onPress={() => {
                          setBudget(p);
                          void runSim(p);
                        }}
                        style={[
                          styles.presetChip,
                          {
                            backgroundColor: active ? palette.accentSoft : palette.bgSurfaceSubtle,
                            borderColor: active ? palette.accent : palette.borderSubtle,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            TYPE.caption,
                            {
                              color: active ? palette.accentSoftFg : palette.textSecondary,
                              fontFamily: FONTS.sansBold,
                              fontVariant: ['tabular-nums'],
                            },
                          ]}
                        >
                          {Number(p).toLocaleString()}
                        </Text>
                      </TactilePressable>
                    );
                  })}
                </View>
                <TactileButton
                  label={busy ? 'Simulating...' : 'Run Simulation'}
                  disabled={busy}
                  onPress={() => runSim()}
                  icon={<TrendingDown size={16} color={palette.accentFg} />}
                />
              </SectionGroup>
            </StaggeredEntrance>

          {result && (
            <>
              <View style={[styles.savingsBanner, { backgroundColor: palette.successSoft }]}>
                <Sparkles size={18} color={palette.success} />
                <View style={{ flex: 1 }}>
                  <Text
                    style={[
                      TYPE.body,
                      { fontSize: 14, fontWeight: '700', color: palette.successSoftFg },
                    ]}
                  >
                    Avalanche saves{' '}
                    {formatCurrency(result.avalancheInterestSavingsOverSnowball, 'THB')}
                  </Text>
                  <Text style={[TYPE.caption, { color: palette.successSoftFg, opacity: 0.85 }]}>
                    Lower total interest by paying highest APR first
                  </Text>
                </View>
              </View>

              {([result.avalanche, result.snowball] as const).map((plan) => {
                const isAvalanche = plan.strategy === 'avalanche';
                return (
                  <View key={plan.strategy} style={{ gap: SPACING.sm }}>
                    <SectionHeader
                      title={
                        isAvalanche
                          ? 'Avalanche Strategy (Highest APR First)'
                          : 'Snowball Strategy (Smallest Balance First)'
                      }
                    />
                    <SectionGroup>
                      <View style={styles.metricRow}>
                        <Text style={[TYPE.body, { fontSize: 14, color: palette.textSecondary }]}>
                          Time to Debt-Free
                        </Text>
                        <Text style={[styles.metricValue, { color: palette.textPrimary }]}>
                          {plan.monthsToPayoff} months
                        </Text>
                      </View>
                      <Hairline inset={16} />
                      <View style={styles.metricRow}>
                        <Text style={[TYPE.body, { fontSize: 14, color: palette.textSecondary }]}>
                          Target Date
                        </Text>
                        <Text style={[styles.metricValue, { color: palette.textPrimary }]}>
                          {plan.debtFreeDate ?? 'N/A'}
                        </Text>
                      </View>
                      <Hairline inset={16} />
                      <View style={styles.metricRow}>
                        <Text style={[TYPE.body, { fontSize: 14, color: palette.textSecondary }]}>
                          Total Interest
                        </Text>
                        <Text
                          style={[
                            styles.metricValue,
                            { color: isAvalanche ? palette.success : palette.hold },
                          ]}
                        >
                          {formatCurrency(plan.totalInterestPaid, 'THB')}
                        </Text>
                      </View>
                      <Hairline inset={16} />
                      <View style={styles.metricRow}>
                        <Text style={[TYPE.body, { fontSize: 14, color: palette.textSecondary }]}>
                          Total Paid
                        </Text>
                        <Text style={[styles.metricValue, { color: palette.textPrimary }]}>
                          {formatCurrency(plan.totalPaid, 'THB')}
                        </Text>
                      </View>
                    </SectionGroup>
                  </View>
                );
              })}
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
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
  presetRow: {
    flexDirection: 'row',
    gap: 8,
  },
  presetChip: {
    flex: 1,
    borderWidth: 1,
    borderRadius: RADII.pill,
    paddingVertical: 7,
    alignItems: 'center',
  },
  savingsBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: RADII.card,
    padding: 16,
  },
  metricRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    minHeight: 50,
  },
  metricValue: {
    fontFamily: FONTS.sansBold,
    fontSize: 15,
    fontVariant: ['tabular-nums'],
    includeFontPadding: false,
  },
});
