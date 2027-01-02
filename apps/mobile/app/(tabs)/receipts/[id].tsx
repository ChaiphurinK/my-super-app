import { useLocalSearchParams, useRouter } from 'expo-router';
import { Check, XCircle } from 'lucide-react-native';
import React, { useEffect, useState } from 'react';
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import type { CashflowAccountRecord, CashflowCategoryRecord } from '@superapp/core';
import { AtmosphericCanvas, StaggeredEntrance } from '@/components/ui/Atmosphere';
import {
  FieldInput,
  ScreenHeader,
  SectionGroup,
  SectionHeader,
  SegmentedControl,
  SkeletonBlock,
  TactileButton,
} from '@/components/ui/Primitives';
import { useToast } from '@/components/ui/ToastProvider';
import { mobileApi, type MobileDebtWithMetrics, type MobileReceiptWithUrl } from '@/lib/api';
import { hapticSelect } from '@/lib/haptics';
import { useAppTheme } from '@/theme/ThemeProvider';
import { FONTS, ON_GRADIENT, RADII, SPACING, TYPE } from '@/theme/tokens';

export default function ReceiptDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { palette } = useAppTheme();
  const { showToast } = useToast();
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const [receipt, setReceipt] = useState<MobileReceiptWithUrl | null>(null);
  const [accounts, setAccounts] = useState<CashflowAccountRecord[]>([]);
  const [categories, setCategories] = useState<CashflowCategoryRecord[]>([]);
  const [debts, setDebts] = useState<MobileDebtWithMetrics[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const [txType, setTxType] = useState<'expense' | 'income' | 'transfer' | 'debt_payment'>(
    'expense',
  );
  const [amount, setAmount] = useState('');
  const [txDate, setTxDate] = useState(new Date().toISOString().slice(0, 10));
  const [merchant, setMerchant] = useState('');
  const [accountId, setAccountId] = useState('');
  const [linkedDebtId, setLinkedDebtId] = useState('');
  const [categoryId, setCategoryId] = useState('');

  useEffect(() => {
    if (!id) return;
    void Promise.all([
      mobileApi.getReceipt(id),
      mobileApi.listCashflowAccounts(),
      mobileApi.listCashflowCategories(),
      mobileApi.listDebts(false),
    ])
      .then(([rRes, aRes, cRes, dRes]) => {
        setReceipt(rRes.receipt);
        setAccounts(aRes.accounts);
        setCategories(cRes.categories);
        setDebts(dRes.debts.filter((d) => d.status === 'active'));
        const p = rRes.receipt.parsed_payload;
        setTxType(p?.tx_type ?? 'expense');
        setAmount(p?.amount ? String(p.amount) : '');
        setTxDate(p?.tx_date ?? new Date().toISOString().slice(0, 10));
        setMerchant(p?.merchant_or_note ?? '');
        setAccountId(
          p?.matched_account_id ??
            aRes.accounts.find((a) => a.is_default)?.id ??
            aRes.accounts[0]?.id ??
            '',
        );
        setLinkedDebtId(p?.matched_debt_id ?? '');
        const matchedCat = cRes.categories.find((c) => c.slug === p?.suggested_category_slug);
        setCategoryId(matchedCat?.id ?? '');
      })
      .catch((err) => {
        showToast(err instanceof Error ? err.message : 'Unable to load receipt', 'danger');
      })
      .finally(() => setLoading(false));
  }, [id, showToast]);

  async function handleApprove() {
    if (!receipt) return;
    const amt = Number(amount);
    if (!Number.isFinite(amt) || amt <= 0) {
      showToast('Enter an amount greater than 0.', 'warning');
      return;
    }
    setBusy(true);
    try {
      const cat = categories.find((c) => c.id === categoryId);
      await mobileApi.approveReceipt(receipt.id, {
        tx_type: txType,
        amount: amt,
        tx_date: txDate,
        merchant_or_note: merchant.trim() || null,
        account_id: accountId || null,
        linked_debt_id: txType === 'debt_payment' ? linkedDebtId || null : null,
        category_id: cat?.id ?? null,
        category_name: cat?.name ?? null,
      });
      showToast('Receipt approved and posted to Cashflow.', 'success');
      router.back();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Approve failed', 'danger');
    } finally {
      setBusy(false);
    }
  }

  async function handleDiscard() {
    if (!receipt) return;
    setBusy(true);
    try {
      await mobileApi.discardReceipt(receipt.id);
      showToast('Receipt discarded.', 'info');
      router.back();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Discard failed', 'danger');
    } finally {
      setBusy(false);
    }
  }

  if (loading || !receipt) {
    return (
      <AtmosphericCanvas variant="calm">
        <SafeAreaView style={styles.safe} edges={['top']}>
          <View style={[styles.scroll, { paddingTop: SPACING.md }]}>
            <ScreenHeader eyebrow="Review" title="Receipt" onBack={() => router.back()} />
            <SkeletonBlock height={300} />
            <SkeletonBlock height={240} />
          </View>
        </SafeAreaView>
      </AtmosphericCanvas>
    );
  }

  const confPct = Math.round(receipt.confidence * 100);
  const confColors =
    confPct >= 90
      ? { bg: palette.successSoft, fg: palette.successSoftFg }
      : confPct >= 60
        ? { bg: palette.warningSoft, fg: palette.warningSoftFg }
        : { bg: palette.dangerSoft, fg: palette.dangerSoftFg };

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
              eyebrow="Verification"
              title="Review Receipt"
              subtitle={receipt.status.replace('_', ' ')}
              onBack={() => router.back()}
            />

            {/* Receipt Preview Card */}
            <StaggeredEntrance index={0}>
              <SectionGroup>
                <View style={[styles.previewHeader, { borderBottomColor: palette.hairline }]}>
                  <View style={[styles.badgePill, { backgroundColor: confColors.bg }]}>
                    <Text style={[TYPE.micro, { color: confColors.fg }]}>
                      {confPct}% CONFIDENCE
                    </Text>
                  </View>
                  {receipt.provider_ref_id ? (
                    <Text
                      style={[TYPE.caption, { color: palette.textMuted, flex: 1, textAlign: 'right' }]}
                      numberOfLines={1}
                    >
                      Ref {receipt.provider_ref_id}
                    </Text>
                  ) : null}
                </View>
                {receipt.signed_image_url && (
                  <View style={[styles.imageStage, { backgroundColor: palette.bgSurfaceSubtle }]}>
                    <Image
                      source={{ uri: receipt.signed_image_url }}
                      style={styles.preview}
                      resizeMode="contain"
                    />
                  </View>
                )}
                {receipt.error_message ? (
                  <View style={[styles.warningBox, { backgroundColor: palette.warningSoft }]}>
                    <Text
                      style={[
                        TYPE.caption,
                        { color: palette.warningSoftFg, fontFamily: FONTS.sansSemiBold },
                      ]}
                    >
                      Parser note: {receipt.error_message}
                    </Text>
                  </View>
                ) : null}
              </SectionGroup>
            </StaggeredEntrance>

            {/* Parsed Form */}
            <StaggeredEntrance index={1} style={{ gap: SPACING.sm }}>
            <SectionHeader title="Transaction Details" />
            <SectionGroup style={{ padding: 16, gap: 14 }}>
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
                value={amount}
                onChangeText={setAmount}
                keyboardType="decimal-pad"
                placeholder="0.00"
              />
              <FieldInput
                label="Date"
                value={txDate}
                onChangeText={setTxDate}
                placeholder="YYYY-MM-DD"
              />
              <FieldInput
                label="Merchant or Note"
                value={merchant}
                onChangeText={setMerchant}
                placeholder="Merchant or description"
              />

              <View style={{ gap: 6 }}>
                <Text style={[TYPE.caption, { color: palette.textSecondary, fontWeight: '600' }]}>
                  Account
                </Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  {accounts.map((a) => (
                    <Pressable
                      key={a.id}
                      onPress={() => {
                        hapticSelect();
                        setAccountId(a.id);
                      }}
                      style={[
                        styles.chip,
                        {
                          backgroundColor:
                            accountId === a.id ? palette.accent : palette.bgSurfaceSubtle,
                          borderColor: accountId === a.id ? palette.accent : palette.borderSubtle,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          TYPE.caption,
                          {
                            color: accountId === a.id ? palette.accentFg : palette.textPrimary,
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

              {txType === 'debt_payment' && (
                <View style={{ gap: 6 }}>
                  <Text style={[TYPE.caption, { color: palette.textSecondary, fontWeight: '600' }]}>
                    Linked Debt Account
                  </Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                    {debts.map((d) => (
                      <Pressable
                        key={d.id}
                        onPress={() => setLinkedDebtId(d.id)}
                        style={[
                          styles.chip,
                          {
                            backgroundColor:
                              linkedDebtId === d.id ? palette.hold : palette.bgSurfaceSubtle,
                            borderColor: linkedDebtId === d.id ? palette.hold : palette.borderSubtle,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            TYPE.caption,
                            {
                              color: linkedDebtId === d.id ? palette.accentFg : palette.textPrimary,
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
                          onPress={() => setCategoryId(c.id)}
                          style={[
                            styles.chip,
                            {
                              backgroundColor:
                                categoryId === c.id ? palette.accent : palette.bgSurfaceSubtle,
                              borderColor:
                                categoryId === c.id ? palette.accent : palette.borderSubtle,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              TYPE.caption,
                              {
                                color: categoryId === c.id ? palette.accentFg : palette.textPrimary,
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
              {receipt.status === 'pending' && (
                <View style={styles.actionsRow}>
                  <TactileButton
                    label="Discard"
                    variant="danger"
                    disabled={busy}
                    onPress={handleDiscard}
                    icon={<XCircle size={16} color={palette.dangerSoftFg} />}
                    style={{ flex: 0.72 }}
                  />
                  <TactileButton
                    label={busy ? 'Posting...' : 'Approve & Post'}
                    variant="success"
                    disabled={busy}
                    onPress={handleApprove}
                    icon={
                      <Check
                        size={16}
                        color={palette.mode === 'dark' ? palette.accentFg : ON_GRADIENT.primary}
                      />
                    }
                    style={{ flex: 1.28 }}
                  />
                </View>
              )}
            </SectionGroup>
          </StaggeredEntrance>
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
  previewHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  badgePill: {
    borderRadius: RADII.pill,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  imageStage: {
    padding: 12,
  },
  preview: {
    width: '100%',
    height: 320,
    borderRadius: RADII.input,
  },
  warningBox: {
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  chip: {
    borderWidth: 1,
    borderRadius: RADII.pill,
    paddingHorizontal: 13,
    paddingVertical: 8,
    marginRight: 6,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 6,
  },
});
