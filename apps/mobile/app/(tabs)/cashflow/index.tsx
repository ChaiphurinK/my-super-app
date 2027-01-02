import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect, useRouter } from 'expo-router';
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  PieChart,
  Plus,
  Trash2,
  Wallet,
} from 'lucide-react-native';
import React, { useCallback, useMemo, useState } from 'react';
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
  ACCOUNT_COLOR_TOKENS,
  CASHFLOW_ACCOUNT_TYPES,
  formatCashflowAccountTypeLabel,
  formatCashflowTxTypeLabel,
  formatCurrency,
  shiftCycleKey,
  THAI_CASHFLOW_PROVIDERS,
  type AccountColorToken,
  type CashflowAccountRecord,
  type CashflowAccountType,
  type CashflowCategoryRecord,
  type CashflowCycleSummary,
  type CashflowTransactionRecord,
  type CashflowTxType,
} from '@superapp/core';
import { AtmosphericCanvas, StaggeredEntrance } from '@/components/ui/Atmosphere';
import {
  EmptyState,
  FieldInput,
  Hairline,
  ScreenHeader,
  SectionGroup,
  SectionHeader,
  SegmentedControl,
  SheetModal,
  SkeletonBlock,
  TactileButton,
  TactilePressable,
} from '@/components/ui/Primitives';
import { useToast } from '@/components/ui/ToastProvider';
import { mobileApi, type MobileDebtWithMetrics } from '@/lib/api';
import { hapticSelect } from '@/lib/haptics';
import { useAppTheme } from '@/theme/ThemeProvider';
import { ACCOUNT_COLOR_GRADIENTS, ELEVATION, FONTS, ON_GRADIENT, RADII, SPACING, TYPE } from '@/theme/tokens';

type LedgerFilter = 'all' | 'expense' | 'income' | 'other';

export default function CashflowTabScreen() {
  const { palette } = useAppTheme();
  const { showToast } = useToast();
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const [cycleKey, setCycleKey] = useState<string | undefined>(undefined);
  const [summary, setSummary] = useState<CashflowCycleSummary | null>(null);
  const [accounts, setAccounts] = useState<CashflowAccountRecord[]>([]);
  const [categories, setCategories] = useState<CashflowCategoryRecord[]>([]);
  const [debts, setDebts] = useState<MobileDebtWithMetrics[]>([]);
  const [transactions, setTransactions] = useState<CashflowTransactionRecord[]>([]);
  const [initialLoading, setInitialLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [ledgerFilter, setLedgerFilter] = useState<LedgerFilter>('all');

  // Add / Edit Account Modal
  const [accModal, setAccModal] = useState(false);
  const [editingAccId, setEditingAccId] = useState<string | null>(null);
  const [accName, setAccName] = useState('');
  const [accProvider, setAccProvider] = useState('Kasikornbank (K PLUS)');
  const [accType, setAccType] = useState<CashflowAccountType>('bank');
  const [accBalance, setAccBalance] = useState('0');
  const [accColor, setAccColor] = useState<AccountColorToken>('emerald');

  // Record Tx Modal
  const [txModal, setTxModal] = useState(false);
  const [txType, setTxType] = useState<CashflowTxType>('expense');
  const [useCard, setUseCard] = useState(false);
  const [txAmount, setTxAmount] = useState('');
  const [txDate, setTxDate] = useState(new Date().toISOString().slice(0, 10));
  const [txAccountId, setTxAccountId] = useState('');
  const [txToAccountId, setTxToAccountId] = useState('');
  const [txDebtId, setTxDebtId] = useState('');
  const [txCategoryId, setTxCategoryId] = useState('');
  const [txNote, setTxNote] = useState('');
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(
    async (targetCycle?: string, isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      try {
        const [sumRes, accRes, catRes, debtRes] = await Promise.all([
          mobileApi.getCashflowSummary(targetCycle),
          mobileApi.listCashflowAccounts(),
          mobileApi.listCashflowCategories(),
          mobileApi.listDebts(false),
        ]);
        setSummary(sumRes.summary);
        if (!targetCycle) setCycleKey(sumRes.summary.cycle.cycleKey);
        setAccounts(accRes.accounts);
        setCategories(catRes.categories);
        setDebts(debtRes.debts.filter((d) => d.status === 'active'));

        const txRes = await mobileApi.listCashflowTransactions({
          startDate: sumRes.summary.cycle.startDate,
          endDate: sumRes.summary.cycle.endDate,
          limit: 200,
        });
        setTransactions(txRes.transactions);
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Unable to load cashflow', 'danger');
      } finally {
        setInitialLoading(false);
        setRefreshing(false);
      }
    },
    [showToast],
  );

  useFocusEffect(
    useCallback(() => {
      void loadData(cycleKey, false);
    }, [cycleKey, loadData]),
  );

  const accountNames = useMemo(() => new Map(accounts.map((a) => [a.id, a.name])), [accounts]);
  const debtNames = useMemo(() => new Map(debts.map((d) => [d.id, d.name])), [debts]);
  const currency = summary?.currency ?? 'THB';

  const filteredTransactions = useMemo(() => {
    if (ledgerFilter === 'all') return transactions;
    if (ledgerFilter === 'expense') return transactions.filter((t) => t.tx_type === 'expense');
    if (ledgerFilter === 'income') return transactions.filter((t) => t.tx_type === 'income');
    return transactions.filter((t) => t.tx_type === 'transfer' || t.tx_type === 'debt_payment');
  }, [transactions, ledgerFilter]);

  function openNewAccountModal() {
    setEditingAccId(null);
    setAccName('');
    setAccProvider('Kasikornbank (K PLUS)');
    setAccType('bank');
    setAccBalance('0');
    setAccColor('emerald');
    setAccModal(true);
  }

  async function handleSaveAccount() {
    if (!accName.trim()) {
      showToast('Enter an account name first.', 'warning');
      return;
    }
    setSaving(true);
    try {
      if (editingAccId) {
        await mobileApi.updateCashflowAccount(editingAccId, {
          name: accName.trim(),
          provider: accProvider.trim(),
          account_type: accType,
          current_balance: Number(accBalance) || 0,
          color_token: accColor,
        });
        showToast('Account updated.', 'success');
      } else {
        await mobileApi.createCashflowAccount({
          name: accName.trim(),
          provider: accProvider.trim(),
          account_type: accType,
          currency: 'THB',
          current_balance: Number(accBalance) || 0,
          color_token: accColor,
          is_default: accounts.length === 0,
        });
        showToast('Account created.', 'success');
      }
      setAccModal(false);
      setEditingAccId(null);
      setAccName('');
      setAccBalance('0');
      await loadData(cycleKey, false);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save account', 'danger');
    } finally {
      setSaving(false);
    }
  }

  async function handleRecordTx() {
    const amt = Number(txAmount);
    if (!Number.isFinite(amt) || amt <= 0) {
      showToast('Enter an amount greater than 0.', 'warning');
      return;
    }
    setSaving(true);
    try {
      const cat = categories.find((c) => c.id === txCategoryId);
      const chosenAcc =
        txAccountId || accounts.find((a) => a.is_default)?.id || accounts[0]?.id || null;
      await mobileApi.recordCashflowTransaction({
        tx_type: txType,
        amount: amt,
        tx_date: txDate,
        account_id: txType === 'expense' && useCard ? null : chosenAcc,
        to_account_id: txType === 'transfer' ? txToAccountId || null : null,
        linked_debt_id:
          (txType === 'expense' && useCard) || txType === 'debt_payment' ? txDebtId || null : null,
        category_id: txType === 'expense' || txType === 'income' ? cat?.id ?? null : null,
        category_name: txType === 'debt_payment' ? 'Debt Payment' : cat?.name ?? null,
        merchant_or_note: txNote.trim() || null,
      });
      setTxModal(false);
      setTxAmount('');
      setTxNote('');
      showToast('Transaction recorded.', 'success');
      await loadData(cycleKey, false);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to record transaction', 'danger');
    } finally {
      setSaving(false);
    }
  }

  function confirmDeleteTx(tx: CashflowTransactionRecord) {
    Alert.alert(
      'Delete Transaction?',
      tx.linked_debt_tx_id
        ? 'This rolls back your liquid account and the synced Debt Tracker entry.'
        : 'This deletes the transaction and recalculates your account balance.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await mobileApi.deleteCashflowTransaction(tx.id);
              showToast('Transaction deleted.', 'info');
              await loadData(cycleKey, false);
            } catch (err) {
              showToast(err instanceof Error ? err.message : 'Delete failed', 'danger');
            }
          },
        },
      ],
    );
  }

  function openRecordModal(initial: CashflowTxType = 'expense') {
    setTxType(initial);
    setUseCard(false);
    const defAcc = accounts.find((a) => a.is_default)?.id ?? accounts[0]?.id ?? '';
    setTxAccountId(defAcc);
    setTxToAccountId(accounts.find((a) => a.id !== defAcc)?.id ?? '');
    setTxDebtId(debts[0]?.id ?? '');
    setTxCategoryId('');
    setTxModal(true);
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
              onRefresh={() => loadData(cycleKey, true)}
              tintColor={palette.accent}
            />
          }
        >
          <ScreenHeader
            eyebrow="Finance Space"
            title="Cashflow"
            subtitle={summary?.cycle.label ?? 'Payday cycle'}
            onSettings={() => router.push('/settings')}
            rightSlot={
              <TactilePressable
                onPress={() => router.push('/(tabs)/cashflow/budgets')}
                haptic="tap"
                hitSlop={8}
                accessibilityLabel="Open Budgets and Trends"
                style={[
                  styles.circleBtn,
                  {
                    backgroundColor: palette.bgSurface,
                    borderColor: palette.borderSubtle,
                    borderTopColor: palette.glassRimTop,
                  },
                ]}
              >
                <PieChart size={18} color={palette.textPrimary} />
              </TactilePressable>
            }
          />

          {initialLoading && !summary ? (
            <View style={{ gap: SPACING.lg }}>
              <SkeletonBlock height={176} />
              <SkeletonBlock height={116} />
              <SkeletonBlock height={210} />
            </View>
          ) : (
            <>
              {/* Frosted Glass Hero Liquid Balance & Cycle Switcher */}
              <StaggeredEntrance index={0}>
                <SectionGroup style={styles.heroCard}>
                  <View style={styles.heroTopRow}>
                    <Text style={[TYPE.micro, { color: palette.textMuted, textTransform: 'uppercase' }]}>
                      Liquid Cash
                    </Text>
                    {summary && (
                      <View
                        style={[
                          styles.cyclePill,
                          {
                            backgroundColor: palette.bgSurfaceSubtle,
                            borderColor: palette.borderSubtle,
                          },
                        ]}
                      >
                        <TactilePressable
                          onPress={() => setCycleKey(shiftCycleKey(summary.cycle.cycleKey, -1))}
                          haptic="select"
                          hitSlop={10}
                          accessibilityLabel="Previous cycle"
                          style={styles.cycleStep}
                        >
                          <ChevronLeft size={16} color={palette.textPrimary} />
                        </TactilePressable>
                        <Text
                          style={[
                            TYPE.caption,
                            { color: palette.textPrimary, fontFamily: FONTS.sansBold },
                          ]}
                          maxFontSizeMultiplier={1.2}
                        >
                          {summary.cycle.label}
                        </Text>
                        <TactilePressable
                          onPress={() => setCycleKey(shiftCycleKey(summary.cycle.cycleKey, 1))}
                          haptic="select"
                          hitSlop={10}
                          accessibilityLabel="Next cycle"
                          style={styles.cycleStep}
                        >
                          <ChevronRight size={16} color={palette.textPrimary} />
                        </TactilePressable>
                      </View>
                    )}
                  </View>

                  <Text
                    style={[TYPE.hero, { color: palette.textPrimary }]}
                    maxFontSizeMultiplier={1.25}
                  >
                    {formatCurrency(summary?.totalLiquidCash ?? 0, currency)}
                  </Text>

                  <View style={styles.actionRow}>
                    <TactileButton
                      label="Record"
                      onPress={() => openRecordModal('expense')}
                      icon={<Plus size={16} color={palette.accentFg} />}
                      style={{ flex: 1 }}
                    />
                    <TactileButton
                      label="Budgets"
                      variant="secondary"
                      onPress={() => router.push('/(tabs)/cashflow/budgets')}
                      icon={<PieChart size={15} color={palette.textPrimary} />}
                      style={{ flex: 1 }}
                    />
                  </View>
                </SectionGroup>
              </StaggeredEntrance>

              {/* Compact 3-Column Cycle Flow Summary */}
              <StaggeredEntrance index={1}>
                <SectionGroup>
                  <View style={styles.flowRow}>
                    <View style={styles.flowCell}>
                      <Text style={[TYPE.micro, { color: palette.textMuted }]}>INCOME</Text>
                      <Text
                        style={[styles.flowValue, { color: palette.success }]}
                        numberOfLines={1}
                        adjustsFontSizeToFit
                      >
                        {formatCurrency(summary?.cycleIncome ?? 0, currency)}
                      </Text>
                    </View>
                    <View style={[styles.vDivider, { backgroundColor: palette.hairline }]} />
                    <View style={styles.flowCell}>
                      <Text style={[TYPE.micro, { color: palette.textMuted }]}>SPENDING</Text>
                      <Text
                        style={[styles.flowValue, { color: palette.textPrimary }]}
                        numberOfLines={1}
                        adjustsFontSizeToFit
                      >
                        {formatCurrency(summary?.cycleTotalExpenses ?? 0, currency)}
                      </Text>
                    </View>
                    <View style={[styles.vDivider, { backgroundColor: palette.hairline }]} />
                    <View style={styles.flowCell}>
                      <Text style={[TYPE.micro, { color: palette.textMuted }]}>DEBT PAID</Text>
                      <Text
                        style={[styles.flowValue, { color: palette.hold }]}
                        numberOfLines={1}
                        adjustsFontSizeToFit
                      >
                        {formatCurrency(summary?.cycleDebtRepayments ?? 0, currency)}
                      </Text>
                    </View>
                  </View>
                </SectionGroup>
              </StaggeredEntrance>

              {/* Accounts Horizontal Rail */}
              <StaggeredEntrance index={2} style={{ gap: SPACING.sm }}>
                <SectionHeader
                  title={`Accounts (${accounts.length})`}
                  actionLabel="Add Account"
                  onAction={openNewAccountModal}
                />
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.accScrollContent}
                  style={styles.accScroll}
                >
                  {accounts.map((acc) => {
                    const grad =
                      ACCOUNT_COLOR_GRADIENTS[acc.color_token] ?? ACCOUNT_COLOR_GRADIENTS.slate_navy;
                    return (
                      <TactilePressable
                        key={acc.id}
                        haptic="tap"
                        accessibilityLabel={`Edit ${acc.name}`}
                        onPress={() => {
                          setEditingAccId(acc.id);
                          setAccName(acc.name);
                          setAccProvider(acc.provider);
                          setAccType(acc.account_type);
                          setAccBalance(String(acc.current_balance));
                          setAccColor(acc.color_token);
                          setAccModal(true);
                        }}
                      >
                        <LinearGradient
                          colors={grad.colors}
                          start={{ x: 0, y: 0 }}
                          end={{ x: 1, y: 1 }}
                          style={[styles.accCard, ELEVATION.card, { borderColor: ON_GRADIENT.rim }]}
                        >
                          <View
                            pointerEvents="none"
                            style={[styles.accOrb, { backgroundColor: ON_GRADIENT.sheen }]}
                          />
                          <View>
                            <Text style={[styles.accType, { color: ON_GRADIENT.muted }]}>
                              {formatCashflowAccountTypeLabel(acc.account_type)}
                            </Text>
                            <Text style={[styles.accName, { color: ON_GRADIENT.primary }]} numberOfLines={1}>
                              {acc.name}
                            </Text>
                          </View>
                          <Text
                            style={[styles.accBalance, { color: ON_GRADIENT.primary }]}
                            numberOfLines={1}
                          >
                            {formatCurrency(acc.current_balance, acc.currency)}
                          </Text>
                        </LinearGradient>
                      </TactilePressable>
                    );
                  })}
                  <TactilePressable
                    onPress={openNewAccountModal}
                    haptic="tap"
                    accessibilityLabel="Add new account"
                    style={[
                      styles.addAccCard,
                      {
                        backgroundColor: palette.bgSurface,
                        borderColor: palette.borderStrong,
                      },
                    ]}
                  >
                    <Plus size={20} color={palette.accent} />
                    <Text style={[TYPE.caption, { color: palette.accent, fontFamily: FONTS.sansBold }]}>
                      New Account
                    </Text>
                  </TactilePressable>
                </ScrollView>
              </StaggeredEntrance>

              {/* Cycle Ledger */}
              <StaggeredEntrance index={3} style={{ gap: SPACING.md }}>
              <SectionHeader title={`Cycle Ledger (${filteredTransactions.length})`} />
              <SegmentedControl
                value={ledgerFilter}
                onChange={setLedgerFilter}
                options={[
                  { value: 'all', label: 'All' },
                  { value: 'expense', label: 'Expense' },
                  { value: 'income', label: 'Income' },
                  { value: 'other', label: 'Transfers' },
                ]}
              />

              {filteredTransactions.length === 0 ? (
                <EmptyState
                  icon={<Wallet size={22} color={palette.textMuted} />}
                  title="No transactions yet"
                  description="Record an expense, salary deposit, transfer, or debt payment for this cycle."
                  actionLabel="Record Activity"
                  onAction={() => openRecordModal('expense')}
                />
              ) : (
                <SectionGroup>
                  {filteredTransactions.map((tx, idx) => {
                    const isInc = tx.tx_type === 'income';
                    const isTransfer = tx.tx_type === 'transfer';
                    const isDebtPay = tx.tx_type === 'debt_payment';
                    const badgeBg = isInc
                      ? palette.successSoft
                      : isDebtPay
                        ? palette.holdSoft
                        : isTransfer
                          ? palette.infoSoft
                          : palette.bgSurfaceSubtle;
                    const badgeIcon = isInc ? (
                      <ArrowDownLeft size={16} color={palette.success} />
                    ) : isDebtPay ? (
                      <CreditCard size={16} color={palette.hold} />
                    ) : isTransfer ? (
                      <ArrowLeftRight size={16} color={palette.info} />
                    ) : (
                      <ArrowUpRight size={16} color={palette.textSecondary} />
                    );
                    const src = tx.account_id
                      ? accountNames.get(tx.account_id) ?? 'Account'
                      : tx.linked_debt_id
                        ? debtNames.get(tx.linked_debt_id) ?? 'Card'
                        : 'Account';

                    return (
                      <React.Fragment key={tx.id}>
                        {idx > 0 && <Hairline inset={62} />}
                        <View style={styles.txRow}>
                          <View style={[styles.txBadge, { backgroundColor: badgeBg }]}>
                            {badgeIcon}
                          </View>
                          <View style={{ flex: 1, gap: 2 }}>
                            <Text
                              style={[TYPE.body, { fontWeight: '600', color: palette.textPrimary }]}
                              numberOfLines={1}
                            >
                              {tx.merchant_or_note ||
                                tx.category_name ||
                                formatCashflowTxTypeLabel(tx.tx_type)}
                            </Text>
                            <Text
                              style={[TYPE.caption, { color: palette.textMuted }]}
                              numberOfLines={1}
                            >
                              {tx.tx_date} · {src}
                              {tx.linked_debt_tx_id ? ' · Synced' : ''}
                            </Text>
                          </View>
                          <Text
                            style={[
                              styles.txAmt,
                              {
                                color: isInc
                                  ? palette.success
                                  : isDebtPay
                                    ? palette.hold
                                    : palette.textPrimary,
                              },
                            ]}
                          >
                            {isInc ? '+' : isTransfer ? '' : '-'}
                            {formatCurrency(tx.amount, currency)}
                          </Text>
                          <Pressable
                            onPress={() => confirmDeleteTx(tx)}
                            hitSlop={10}
                            accessibilityRole="button"
                            accessibilityLabel="Delete transaction"
                            style={styles.deleteTap}
                          >
                            <Trash2 size={15} color={palette.textMuted} />
                          </Pressable>
                        </View>
                      </React.Fragment>
                    );
                  })}
                </SectionGroup>
              )}
              </StaggeredEntrance>
            </>
          )}
        </ScrollView>

      {/* Add / Edit Account Sheet */}
      <SheetModal
        visible={accModal}
        title={editingAccId ? 'Edit Account' : 'Add Account'}
        onClose={() => setAccModal(false)}
      >
        <View style={{ gap: 6 }}>
          <Text style={[TYPE.caption, { color: palette.textSecondary, fontWeight: '600' }]}>
            Quick Provider
          </Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {THAI_CASHFLOW_PROVIDERS.slice(0, 8).map((p) => (
              <Pressable
                key={p.id}
                onPress={() => {
                  setAccProvider(p.name);
                  if (!accName) setAccName(p.name);
                  setAccType(p.accountType);
                  setAccColor(p.suggestedColorToken);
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

        <FieldInput
          label="Account Name"
          value={accName}
          onChangeText={setAccName}
          placeholder="e.g. KBank Main"
        />
        <FieldInput
          label="Bank or Wallet Provider"
          value={accProvider}
          onChangeText={setAccProvider}
          placeholder="Kasikornbank (K PLUS)"
        />

        <View style={{ gap: 6 }}>
          <Text style={[TYPE.caption, { color: palette.textSecondary, fontWeight: '600' }]}>
            Account Type
          </Text>
          <View style={styles.chipWrap}>
            {CASHFLOW_ACCOUNT_TYPES.map((t) => (
              <Pressable
                key={t}
                onPress={() => setAccType(t)}
                style={[
                  styles.chip,
                  {
                    backgroundColor: accType === t ? palette.accent : palette.bgSurfaceSubtle,
                    borderColor: accType === t ? palette.accent : palette.borderSubtle,
                  },
                ]}
              >
                <Text
                  style={[
                    TYPE.caption,
                    {
                      color: accType === t ? palette.accentFg : palette.textPrimary,
                      fontWeight: '700',
                    },
                  ]}
                >
                  {formatCashflowAccountTypeLabel(t)}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>

        <FieldInput
          label="Current Balance (THB)"
          value={accBalance}
          onChangeText={setAccBalance}
          keyboardType="decimal-pad"
          placeholder="0"
        />

        <View style={{ gap: 6 }}>
          <Text style={[TYPE.caption, { color: palette.textSecondary, fontWeight: '600' }]}>
            Card Color
          </Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {ACCOUNT_COLOR_TOKENS.map((tok) => (
              <Pressable
                key={tok}
                onPress={() => setAccColor(tok)}
                accessibilityRole="button"
                accessibilityLabel={`Select ${tok} color`}
                style={[
                  styles.swatch,
                  {
                    backgroundColor: ACCOUNT_COLOR_GRADIENTS[tok].swatch,
                    borderWidth: accColor === tok ? 2.5 : 0,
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
            onPress={() => setAccModal(false)}
            style={{ flex: 1 }}
          />
          <TactileButton
            label={saving ? 'Saving...' : editingAccId ? 'Save' : 'Create'}
            disabled={saving}
            onPress={handleSaveAccount}
            style={{ flex: 1 }}
          />
        </View>
      </SheetModal>

      {/* Record Transaction Sheet */}
      <SheetModal
        visible={txModal}
        title="Record Activity"
        onClose={() => setTxModal(false)}
      >
        <SegmentedControl
          value={txType}
          onChange={setTxType}
          options={[
            { value: 'expense', label: 'Expense' },
            { value: 'income', label: 'Income' },
            { value: 'transfer', label: 'Transfer' },
            { value: 'debt_payment', label: 'Pay Debt' },
          ]}
        />

        <FieldInput
          label="Amount (THB)"
          value={txAmount}
          onChangeText={setTxAmount}
          keyboardType="decimal-pad"
          placeholder="0.00"
        />
        <FieldInput
          label="Date"
          value={txDate}
          onChangeText={setTxDate}
          placeholder="YYYY-MM-DD"
        />

        {txType === 'expense' && debts.length > 0 && (
          <Pressable
            onPress={() => {
              hapticSelect();
              setUseCard((v) => !v);
            }}
            accessibilityRole="switch"
            accessibilityState={{ checked: useCard }}
            style={[
              styles.cardSyncToggle,
              {
                backgroundColor: useCard ? palette.holdSoft : palette.bgSurfaceSubtle,
                borderColor: useCard ? palette.hold : palette.borderSubtle,
              },
            ]}
          >
            <CreditCard size={16} color={useCard ? palette.hold : palette.textSecondary} />
            <Text
              style={[
                TYPE.caption,
                {
                  flex: 1,
                  color: useCard ? palette.holdSoftFg : palette.textPrimary,
                  fontWeight: '700',
                },
              ]}
            >
              {useCard
                ? 'Paid via Credit / Cash Card (syncs to Debt Tracker)'
                : 'Paid via Bank / Wallet (tap to pay by Card)'}
            </Text>
          </Pressable>
        )}

        {!(txType === 'expense' && useCard) && (
          <View style={{ gap: 6 }}>
            <Text style={[TYPE.caption, { color: palette.textSecondary, fontWeight: '600' }]}>
              Account
            </Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              {accounts.map((a) => (
                <Pressable
                  key={a.id}
                  onPress={() => setTxAccountId(a.id)}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: txAccountId === a.id ? palette.accent : palette.bgSurfaceSubtle,
                      borderColor: txAccountId === a.id ? palette.accent : palette.borderSubtle,
                    },
                  ]}
                >
                  <Text
                    style={[
                      TYPE.caption,
                      {
                        color: txAccountId === a.id ? palette.accentFg : palette.textPrimary,
                        fontWeight: '600',
                      },
                    ]}
                  >
                    {a.name}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>
        )}

        {txType === 'transfer' && (
          <View style={{ gap: 6 }}>
            <Text style={[TYPE.caption, { color: palette.textSecondary, fontWeight: '600' }]}>
              Destination Account
            </Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              {accounts
                .filter((a) => a.id !== txAccountId)
                .map((a) => (
                  <Pressable
                    key={a.id}
                    onPress={() => setTxToAccountId(a.id)}
                    style={[
                      styles.chip,
                      {
                        backgroundColor:
                          txToAccountId === a.id ? palette.accent : palette.bgSurfaceSubtle,
                        borderColor: txToAccountId === a.id ? palette.accent : palette.borderSubtle,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        TYPE.caption,
                        {
                          color: txToAccountId === a.id ? palette.accentFg : palette.textPrimary,
                          fontWeight: '600',
                        },
                      ]}
                    >
                      {a.name}
                    </Text>
                  </Pressable>
                ))}
            </ScrollView>
          </View>
        )}

        {((txType === 'expense' && useCard) || txType === 'debt_payment') && (
          <View style={{ gap: 6 }}>
            <Text style={[TYPE.caption, { color: palette.textSecondary, fontWeight: '600' }]}>
              Linked Debt Account
            </Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              {debts.map((d) => (
                <Pressable
                  key={d.id}
                  onPress={() => setTxDebtId(d.id)}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: txDebtId === d.id ? palette.hold : palette.bgSurfaceSubtle,
                      borderColor: txDebtId === d.id ? palette.hold : palette.borderSubtle,
                    },
                  ]}
                >
                  <Text
                    style={[
                      TYPE.caption,
                      {
                        color: txDebtId === d.id ? palette.accentFg : palette.textPrimary,
                        fontWeight: '600',
                      },
                    ]}
                  >
                    {d.name}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>
        )}

        {(txType === 'expense' || txType === 'income') && (
          <View style={{ gap: 6 }}>
            <Text style={[TYPE.caption, { color: palette.textSecondary, fontWeight: '600' }]}>
              Category
            </Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              {categories
                .filter((c) => c.kind === (txType === 'income' ? 'income' : 'expense'))
                .map((c) => (
                  <Pressable
                    key={c.id}
                    onPress={() => setTxCategoryId(c.id)}
                    style={[
                      styles.chip,
                      {
                        backgroundColor:
                          txCategoryId === c.id ? palette.accent : palette.bgSurfaceSubtle,
                        borderColor: txCategoryId === c.id ? palette.accent : palette.borderSubtle,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        TYPE.caption,
                        {
                          color: txCategoryId === c.id ? palette.accentFg : palette.textPrimary,
                          fontWeight: '600',
                        },
                      ]}
                    >
                      {c.name}
                    </Text>
                  </Pressable>
                ))}
            </ScrollView>
          </View>
        )}

        <FieldInput
          label="Merchant or Note"
          value={txNote}
          onChangeText={setTxNote}
          placeholder="e.g. GrabFood, Salary, Rent"
        />

        <View style={styles.sheetActions}>
          <TactileButton
            label="Cancel"
            variant="secondary"
            onPress={() => setTxModal(false)}
            style={{ flex: 1 }}
          />
          <TactileButton
            label={saving ? 'Recording...' : 'Record'}
            disabled={saving}
            onPress={handleRecordTx}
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
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  cyclePill: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: RADII.pill,
    borderWidth: 1,
    paddingHorizontal: 6,
    paddingVertical: 4,
    gap: 6,
  },
  cycleStep: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  flowRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  flowCell: {
    flex: 1,
    paddingVertical: 15,
    paddingHorizontal: 10,
    gap: 4,
  },
  flowValue: {
    fontFamily: FONTS.sansBold,
    fontSize: 15,
    lineHeight: 20,
    fontVariant: ['tabular-nums'],
    includeFontPadding: false,
  },
  vDivider: {
    width: StyleSheet.hairlineWidth,
  },
  accScroll: {
    marginHorizontal: -SPACING.gutter,
  },
  accScrollContent: {
    paddingHorizontal: SPACING.gutter,
    gap: 10,
  },
  accCard: {
    width: 180,
    minHeight: 118,
    borderRadius: RADII.card,
    borderWidth: 1,
    padding: 16,
    justifyContent: 'space-between',
    overflow: 'hidden',
  },
  accOrb: {
    position: 'absolute',
    width: 130,
    height: 130,
    borderRadius: 65,
    top: -64,
    right: -34,
  },
  accType: {
    fontFamily: FONTS.sansBold,
    fontSize: 10,
    textTransform: 'uppercase',
    letterSpacing: 0.7,
    includeFontPadding: false,
  },
  accName: {
    fontFamily: FONTS.serifSemiBold,
    fontSize: 16,
    marginTop: 3,
    includeFontPadding: false,
  },
  accBalance: {
    fontFamily: FONTS.sansBold,
    fontSize: 18,
    fontVariant: ['tabular-nums'],
    letterSpacing: -0.3,
    includeFontPadding: false,
  },
  addAccCard: {
    width: 124,
    minHeight: 118,
    borderRadius: RADII.card,
    borderWidth: 1,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  txRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 13,
    minHeight: 62,
  },
  txBadge: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  txAmt: {
    fontFamily: FONTS.sansBold,
    fontSize: 14,
    fontVariant: ['tabular-nums'],
    includeFontPadding: false,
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
    marginRight: 6,
  },
  swatch: {
    width: 30,
    height: 30,
    borderRadius: 15,
    marginRight: 10,
  },
  cardSyncToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: RADII.input,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  sheetActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
});
