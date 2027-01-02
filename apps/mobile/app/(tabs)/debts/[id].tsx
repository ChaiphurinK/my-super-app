import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  Edit3,
  FileText,
  Layers,
  Plus,
  Receipt,
  Trash2,
} from 'lucide-react-native';
import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  formatCurrency,
  formatPercent,
  type DebtStatementRecord,
  type DebtTransactionRecord,
  type TransactionType,
} from '@superapp/core';
import { CardArtwork } from '@/components/CardArtwork';
import { AtmosphericCanvas, StaggeredEntrance } from '@/components/ui/Atmosphere';
import {
  EmptyState,
  FieldInput,
  Hairline,
  ScreenHeader,
  SectionGroup,
  SectionHeader,
  SheetModal,
  SkeletonBlock,
  TactileButton,
  TactilePressable,
} from '@/components/ui/Primitives';
import { useToast } from '@/components/ui/ToastProvider';
import { mobileApi, type MobileDebtWithMetrics } from '@/lib/api';
import { useAppTheme } from '@/theme/ThemeProvider';
import { FONTS, RADII, SPACING, TYPE } from '@/theme/tokens';

export default function DebtDetailMobileScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { palette } = useAppTheme();
  const { showToast } = useToast();
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const [debt, setDebt] = useState<MobileDebtWithMetrics | null>(null);
  const [transactions, setTransactions] = useState<DebtTransactionRecord[]>([]);
  const [statements, setStatements] = useState<DebtStatementRecord[]>([]);
  const [initialLoading, setInitialLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Record Tx Modal
  const [txModal, setTxModal] = useState(false);
  const [txType, setTxType] = useState<TransactionType>('payment');
  const [txAmount, setTxAmount] = useState('');
  const [txNote, setTxNote] = useState('');

  // Convert Installment Modal
  const [instModal, setInstModal] = useState(false);
  const [planName, setPlanName] = useState('');
  const [instAmount, setInstAmount] = useState('');
  const [instMonths, setInstMonths] = useState('10');

  // Edit Debt Modal
  const [editModal, setEditModal] = useState(false);
  const [editName, setEditName] = useState('');
  const [editBalance, setEditBalance] = useState('');
  const [editLimit, setEditLimit] = useState('');
  const [editApr, setEditApr] = useState('');
  const [editDueDay, setEditDueDay] = useState('');

  // Close Statement Modal
  const [stmtModal, setStmtModal] = useState(false);
  const [stmtBalance, setStmtBalance] = useState('');
  const [stmtMinDue, setStmtMinDue] = useState('');
  const [stmtDueDate, setStmtDueDate] = useState(new Date().toISOString().slice(0, 10));

  const [saving, setSaving] = useState(false);

  const loadDetail = useCallback(
    async (isRefresh = false) => {
      if (!id) return;
      if (isRefresh) setRefreshing(true);
      try {
        const res = await mobileApi.getDebtDetail(id);
        setDebt(res.debt);
        setTransactions(res.transactions);
        setStatements(res.statements);
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Unable to load debt detail', 'danger');
      } finally {
        setInitialLoading(false);
        setRefreshing(false);
      }
    },
    [id, showToast],
  );

  useEffect(() => {
    void loadDetail(false);
  }, [loadDetail]);

  if (initialLoading || !debt) {
    return (
      <AtmosphericCanvas variant="calm">
        <SafeAreaView style={styles.safe} edges={['top']}>
          <View style={[styles.scroll, { paddingTop: SPACING.md }]}>
            <ScreenHeader eyebrow="Account" title="Account Detail" onBack={() => router.back()} />
            <SkeletonBlock height={192} />
            <SkeletonBlock height={110} />
            <SkeletonBlock height={180} />
          </View>
        </SafeAreaView>
      </AtmosphericCanvas>
    );
  }

  async function handleRecordTx() {
    if (!debt) return;
    const amt = Number(txAmount);
    if (!Number.isFinite(amt) || amt <= 0) {
      showToast('Enter an amount greater than 0.', 'warning');
      return;
    }
    setSaving(true);
    try {
      await mobileApi.recordDebtTransaction(debt.id, {
        tx_type: txType,
        amount: amt,
        merchant_or_note: txNote.trim() || null,
      });
      setTxModal(false);
      setTxAmount('');
      setTxNote('');
      showToast('Activity recorded.', 'success');
      await loadDetail(false);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to record activity', 'danger');
    } finally {
      setSaving(false);
    }
  }

  function handleMarkCyclePaid() {
    if (!debt) return;
    Alert.alert(
      'Mark Cycle Paid?',
      'Marks the current billing cycle paid without altering balance and advances the next due date.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Mark Paid',
          onPress: async () => {
            try {
              await mobileApi.markDebtCyclePaid(debt.id, {});
              showToast('Billing cycle marked paid.', 'success');
              await loadDetail(false);
            } catch (err) {
              showToast(err instanceof Error ? err.message : 'Failed', 'danger');
            }
          },
        },
      ],
    );
  }

  async function handleConvertInstallment() {
    if (!debt) return;
    const amt = Number(instAmount);
    const months = Number(instMonths);
    if (!planName.trim() || !amt || !months) {
      showToast('Fill in plan name, principal amount, and months.', 'warning');
      return;
    }
    setSaving(true);
    try {
      await mobileApi.convertDebtToInstallment(debt.id, {
        plan_name: planName.trim(),
        amount: amt,
        total_installments: months,
        apr: 0,
        link_to_parent_card: true,
      });
      setInstModal(false);
      setPlanName('');
      setInstAmount('');
      showToast('Converted to installment plan.', 'success');
      await loadDetail(false);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Conversion failed', 'danger');
    } finally {
      setSaving(false);
    }
  }

  function handleDeleteDebt() {
    if (!debt) return;
    Alert.alert('Delete Debt Account?', 'This permanently deletes the account and its history.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await mobileApi.deleteDebt(debt.id);
            showToast('Debt account deleted.', 'info');
            router.back();
          } catch (err) {
            showToast(err instanceof Error ? err.message : 'Delete failed', 'danger');
          }
        },
      },
    ]);
  }

  const isRevolvingCard = debt.debt_type === 'credit_card' || debt.debt_type === 'cash_card';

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
              onRefresh={() => loadDetail(true)}
              tintColor={palette.accent}
            />
          }
        >
          <ScreenHeader
            eyebrow="Debt Account"
            title={debt.name}
            subtitle={debt.source}
            onBack={() => router.back()}
            rightSlot={
              <View style={styles.headerTools}>
                <TactilePressable
                  onPress={() => {
                    setEditName(debt.name);
                    setEditBalance(String(debt.current_balance));
                    setEditLimit(debt.credit_limit != null ? String(debt.credit_limit) : '');
                    setEditApr(String(debt.apr));
                    setEditDueDay(debt.payment_due_day != null ? String(debt.payment_due_day) : '');
                    setEditModal(true);
                  }}
                  haptic="tap"
                  hitSlop={8}
                  accessibilityLabel="Edit debt account"
                  style={[
                    styles.circleBtn,
                    {
                      backgroundColor: palette.bgSurface,
                      borderColor: palette.borderSubtle,
                      borderTopColor: palette.glassRimTop,
                    },
                  ]}
                >
                  <Edit3 size={17} color={palette.textPrimary} />
                </TactilePressable>
                <TactilePressable
                  onPress={handleDeleteDebt}
                  haptic="tap"
                  hitSlop={8}
                  accessibilityLabel="Delete debt account"
                  style={[
                    styles.circleBtn,
                    { backgroundColor: palette.dangerSoft, borderColor: palette.dangerSoft },
                  ]}
                >
                  <Trash2 size={17} color={palette.danger} />
                </TactilePressable>
              </View>
            }
          />

          <StaggeredEntrance index={0}>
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
            />
          </StaggeredEntrance>

          {/* Quick Actions Grid */}
          <StaggeredEntrance index={1} style={styles.actionsGrid}>
          <TactileButton
            label="Record Activity"
            compact
            onPress={() => {
              setTxType('payment');
              setTxModal(true);
            }}
            icon={<Plus size={15} color={palette.accentFg} />}
            style={styles.gridBtn}
          />
          <TactileButton
            label="Cycle Paid"
            variant="secondary"
            compact
            onPress={handleMarkCyclePaid}
            icon={<CheckCircle2 size={15} color={palette.success} />}
            style={styles.gridBtn}
          />
          {isRevolvingCard && (
            <>
              <TactileButton
                label="Close Stmt"
                variant="secondary"
                compact
                onPress={() => {
                  setStmtBalance(String(debt.current_balance));
                  setStmtMinDue(String(debt.estimatedMinimumPayment));
                  setStmtDueDate(
                    debt.cycleDates.nextDueDate ?? new Date().toISOString().slice(0, 10),
                  );
                  setStmtModal(true);
                }}
                icon={<FileText size={15} color={palette.accent} />}
                style={styles.gridBtn}
              />
              <TactileButton
                label="Installment"
                variant="secondary"
                compact
                onPress={() => setInstModal(true)}
                icon={<Layers size={15} color={palette.hold} />}
                style={styles.gridBtn}
              />
            </>
          )}
          </StaggeredEntrance>

        {/* Account Metrics */}
        <View style={{ gap: SPACING.sm }}>
          <SectionHeader title="Account Metrics" />
          <SectionGroup>
            <View style={styles.metricRow}>
              <Text style={[TYPE.body, { fontSize: 14, color: palette.textSecondary }]}>
                Est. Minimum Payment
              </Text>
              <Text style={[styles.metricValue, { color: palette.textPrimary }]}>
                {formatCurrency(debt.estimatedMinimumPayment, debt.currency)}
              </Text>
            </View>
            <Hairline inset={16} />
            <View style={styles.metricRow}>
              <Text style={[TYPE.body, { fontSize: 14, color: palette.textSecondary }]}>APR</Text>
              <Text style={[styles.metricValue, { color: palette.textPrimary }]}>
                {formatPercent(debt.apr, 2)}
              </Text>
            </View>
            <Hairline inset={16} />
            <View style={styles.metricRow}>
              <Text style={[TYPE.body, { fontSize: 14, color: palette.textSecondary }]}>
                Installment Holds
              </Text>
              <Text style={[styles.metricValue, { color: palette.hold }]}>
                {formatCurrency(debt.creditAvailability.linkedInstallmentHold, debt.currency)}
              </Text>
            </View>
            <Hairline inset={16} />
            <View style={styles.metricRow}>
              <Text style={[TYPE.body, { fontSize: 14, color: palette.textSecondary }]}>
                Next Due Date
              </Text>
              <Text style={[styles.metricValue, { color: palette.textPrimary }]}>
                {debt.cycleDates.nextDueDate ?? 'Not set'}
              </Text>
            </View>
          </SectionGroup>
        </View>

        {/* Transactions Ledger */}
        <View style={{ gap: SPACING.sm }}>
          <SectionHeader title={`Ledger (${transactions.length})`} />
          {transactions.length === 0 ? (
            <EmptyState
              icon={<Receipt size={20} color={palette.textMuted} />}
              title="No activity yet"
              description="Record a payment, charge, fee, interest, or refund to track this account."
              actionLabel="Record Activity"
              onAction={() => {
                setTxType('payment');
                setTxModal(true);
              }}
            />
          ) : (
            <SectionGroup>
              {transactions.map((tx, idx) => {
                const reducesBalance = tx.balance_delta < 0;
                return (
                  <React.Fragment key={tx.id}>
                    {idx > 0 && <Hairline inset={62} />}
                    <View style={styles.txRow}>
                      <View
                        style={[
                          styles.txBadge,
                          {
                            backgroundColor: reducesBalance
                              ? palette.successSoft
                              : palette.bgSurfaceSubtle,
                          },
                        ]}
                      >
                        {reducesBalance ? (
                          <ArrowDownLeft size={15} color={palette.success} />
                        ) : (
                          <ArrowUpRight size={15} color={palette.textSecondary} />
                        )}
                      </View>
                      <View style={{ flex: 1, gap: 2 }}>
                        <Text
                          style={[TYPE.body, { fontWeight: '600', color: palette.textPrimary }]}
                          numberOfLines={1}
                        >
                          {tx.merchant_or_note || tx.tx_type}
                        </Text>
                        <Text style={[TYPE.caption, { color: palette.textMuted }]}>
                          {tx.tx_date} · {tx.tx_type}
                        </Text>
                      </View>
                      <Text
                        style={[
                          styles.metricValue,
                          { color: reducesBalance ? palette.success : palette.textPrimary },
                        ]}
                      >
                        {reducesBalance ? '-' : '+'}
                        {formatCurrency(tx.amount, debt.currency)}
                      </Text>
                      <Pressable
                        onPress={() => {
                          Alert.alert('Delete entry?', 'Recalculates balance automatically.', [
                            { text: 'Cancel', style: 'cancel' },
                            {
                              text: 'Delete',
                              style: 'destructive',
                              onPress: async () => {
                                try {
                                  await mobileApi.deleteDebtTransaction(debt.id, tx.id);
                                  showToast('Entry deleted.', 'info');
                                  await loadDetail(false);
                                } catch (err) {
                                  showToast(
                                    err instanceof Error ? err.message : 'Delete failed',
                                    'danger',
                                  );
                                }
                              },
                            },
                          ]);
                        }}
                        hitSlop={10}
                        accessibilityRole="button"
                        accessibilityLabel="Delete entry"
                        style={styles.deleteTap}
                      >
                        <Trash2 size={14} color={palette.textMuted} />
                      </Pressable>
                    </View>
                  </React.Fragment>
                );
              })}
            </SectionGroup>
          )}
        </View>

        {/* Statements */}
        {statements.length > 0 && (
          <View style={{ gap: SPACING.sm }}>
            <SectionHeader title={`Statements (${statements.length})`} />
            <SectionGroup>
              {statements.map((st, idx) => (
                <React.Fragment key={st.id}>
                  {idx > 0 && <Hairline inset={16} />}
                  <View style={styles.metricRow}>
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text style={[TYPE.body, { fontSize: 14, fontWeight: '600', color: palette.textPrimary }]}>
                        {st.statement_date}
                      </Text>
                      <Text style={[TYPE.caption, { color: palette.textMuted }]}>
                        Due {st.due_date} · {st.status}
                      </Text>
                    </View>
                    <Text style={[styles.metricValue, { color: palette.textPrimary }]}>
                      {formatCurrency(st.statement_balance, debt.currency)}
                    </Text>
                  </View>
                </React.Fragment>
              ))}
            </SectionGroup>
          </View>
        )}
      </ScrollView>

      {/* Record Debt Activity Sheet */}
      <SheetModal
        visible={txModal}
        title="Record Debt Activity"
        onClose={() => setTxModal(false)}
      >
        <View style={styles.chipWrap}>
          {(['payment', 'charge', 'fee', 'interest', 'refund'] as const).map((t) => (
            <Pressable
              key={t}
              onPress={() => setTxType(t)}
              style={[
                styles.chip,
                {
                  backgroundColor: txType === t ? palette.accent : palette.bgSurfaceSubtle,
                  borderColor: txType === t ? palette.accent : palette.borderSubtle,
                },
              ]}
            >
              <Text
                style={[
                  TYPE.caption,
                  {
                    color: txType === t ? palette.accentFg : palette.textPrimary,
                    fontWeight: '700',
                    textTransform: 'capitalize',
                  },
                ]}
              >
                {t}
              </Text>
            </Pressable>
          ))}
        </View>
        <FieldInput
          label="Amount (THB)"
          value={txAmount}
          onChangeText={setTxAmount}
          keyboardType="decimal-pad"
          placeholder="0.00"
        />
        <FieldInput
          label="Merchant or Note"
          value={txNote}
          onChangeText={setTxNote}
          placeholder="Optional note"
        />
        <View style={styles.sheetActions}>
          <TactileButton
            label="Cancel"
            variant="secondary"
            onPress={() => setTxModal(false)}
            style={{ flex: 1 }}
          />
          <TactileButton
            label={saving ? 'Saving...' : 'Save'}
            disabled={saving}
            onPress={handleRecordTx}
            style={{ flex: 1 }}
          />
        </View>
      </SheetModal>

      {/* Convert to Installment Sheet */}
      <SheetModal
        visible={instModal}
        title="Convert to Installment"
        onClose={() => setInstModal(false)}
      >
        <FieldInput
          label="Plan Name"
          value={planName}
          onChangeText={setPlanName}
          placeholder="e.g. iPhone 0% 10M"
        />
        <FieldInput
          label="Principal Amount (THB)"
          value={instAmount}
          onChangeText={setInstAmount}
          keyboardType="decimal-pad"
          placeholder="0"
        />
        <FieldInput
          label="Total Months"
          value={instMonths}
          onChangeText={setInstMonths}
          keyboardType="number-pad"
          placeholder="10"
        />
        <View style={styles.sheetActions}>
          <TactileButton
            label="Cancel"
            variant="secondary"
            onPress={() => setInstModal(false)}
            style={{ flex: 1 }}
          />
          <TactileButton
            label={saving ? 'Converting...' : 'Convert'}
            disabled={saving}
            onPress={handleConvertInstallment}
            style={{ flex: 1 }}
          />
        </View>
      </SheetModal>

      {/* Edit Debt Sheet */}
      <SheetModal
        visible={editModal}
        title="Edit Debt Account"
        onClose={() => setEditModal(false)}
      >
        <FieldInput
          label="Account Name"
          value={editName}
          onChangeText={setEditName}
          placeholder="Account Name"
        />
        <FieldInput
          label="Current Balance (THB)"
          value={editBalance}
          onChangeText={setEditBalance}
          keyboardType="decimal-pad"
        />
        <FieldInput
          label="Credit Limit (Optional)"
          value={editLimit}
          onChangeText={setEditLimit}
          keyboardType="decimal-pad"
          placeholder="Leave blank if none"
        />
        <View style={styles.row2}>
          <View style={{ flex: 1 }}>
            <FieldInput
              label="APR %"
              value={editApr}
              onChangeText={setEditApr}
              keyboardType="decimal-pad"
            />
          </View>
          <View style={{ flex: 1 }}>
            <FieldInput
              label="Due Day (1-31)"
              value={editDueDay}
              onChangeText={setEditDueDay}
              keyboardType="number-pad"
            />
          </View>
        </View>
        <View style={styles.sheetActions}>
          <TactileButton
            label="Cancel"
            variant="secondary"
            onPress={() => setEditModal(false)}
            style={{ flex: 1 }}
          />
          <TactileButton
            label={saving ? 'Saving...' : 'Save'}
            disabled={saving}
            onPress={async () => {
              setSaving(true);
              try {
                await mobileApi.updateDebt(debt.id, {
                  name: editName.trim() || debt.name,
                  current_balance: Number(editBalance) || 0,
                  credit_limit: editLimit.trim() ? Number(editLimit) : null,
                  apr: Number(editApr) || 0,
                  payment_due_day: editDueDay.trim() ? Number(editDueDay) : null,
                });
                setEditModal(false);
                showToast('Debt account updated.', 'success');
                await loadDetail(false);
              } catch (err) {
                showToast(err instanceof Error ? err.message : 'Update failed', 'danger');
              } finally {
                setSaving(false);
              }
            }}
            style={{ flex: 1 }}
          />
        </View>
      </SheetModal>

      {/* Close Statement Sheet */}
      <SheetModal
        visible={stmtModal}
        title="Close Monthly Statement"
        onClose={() => setStmtModal(false)}
      >
        <FieldInput
          label="Statement Balance (THB)"
          value={stmtBalance}
          onChangeText={setStmtBalance}
          keyboardType="decimal-pad"
        />
        <FieldInput
          label="Minimum Due (THB)"
          value={stmtMinDue}
          onChangeText={setStmtMinDue}
          keyboardType="decimal-pad"
        />
        <FieldInput
          label="Due Date"
          value={stmtDueDate}
          onChangeText={setStmtDueDate}
          placeholder="YYYY-MM-DD"
        />
        <View style={styles.sheetActions}>
          <TactileButton
            label="Cancel"
            variant="secondary"
            onPress={() => setStmtModal(false)}
            style={{ flex: 1 }}
          />
          <TactileButton
            label={saving ? 'Closing...' : 'Close Statement'}
            disabled={saving}
            onPress={async () => {
              setSaving(true);
              try {
                await mobileApi.closeDebtStatement(debt.id, {
                  statement_date: new Date().toISOString().slice(0, 10),
                  due_date: stmtDueDate,
                  statement_balance: Number(stmtBalance) || 0,
                  minimum_due: Number(stmtMinDue) || 0,
                });
                setStmtModal(false);
                showToast('Statement closed.', 'success');
                await loadDetail(false);
              } catch (err) {
                showToast(
                  err instanceof Error ? err.message : 'Failed to close statement',
                  'danger',
                );
              } finally {
                setSaving(false);
              }
            }}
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
  actionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  gridBtn: {
    flexGrow: 1,
    minWidth: '46%',
  },
  metricRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    minHeight: 52,
    gap: 12,
  },
  metricValue: {
    fontFamily: FONTS.sansBold,
    fontSize: 14,
    fontVariant: ['tabular-nums'],
    includeFontPadding: false,
  },
  txRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    minHeight: 60,
  },
  txBadge: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteTap: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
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
  },
  row2: {
    flexDirection: 'row',
    gap: 10,
  },
  sheetActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
});
