import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import {
  formatCurrency,
  formatDebtTypeLabel,
  formatPercent,
  type CardNetwork,
  type CardStyle,
  type DebtType,
} from '@superapp/core';
import { CARD_FINISH_GRADIENTS, ELEVATION, FONTS, ON_GRADIENT, RADII } from '@/theme/tokens';

interface CardArtworkProps {
  name: string;
  source: string;
  debtType: DebtType;
  cardStyle: CardStyle;
  cardNetwork: CardNetwork;
  balance: number;
  currency: string;
  lastFour: string | null;
  creditLimit?: number | null;
  availableCredit?: number | null;
  utilizationPercent?: number | null;
  compact?: boolean;
}

export function CardArtwork({
  name,
  source,
  debtType,
  cardStyle,
  cardNetwork,
  balance,
  currency,
  lastFour,
  creditLimit,
  availableCredit,
  utilizationPercent,
  compact = false,
}: CardArtworkProps) {
  const preset = CARD_FINISH_GRADIENTS[cardStyle] ?? CARD_FINISH_GRADIENTS.slate_navy;
  const isLightFace = preset.textColor === '#102132';
  const mutedText = isLightFace ? 'rgba(16,33,50,0.62)' : 'rgba(255,255,255,0.72)';
  const pillBg = isLightFace ? 'rgba(16,33,50,0.08)' : 'rgba(255,255,255,0.14)';
  const trackBg = isLightFace ? 'rgba(16,33,50,0.12)' : 'rgba(255,255,255,0.18)';
  const fillBg = isLightFace ? '#102132' : '#FFFFFF';
  const sheenBg = isLightFace ? 'rgba(255,255,255,0.42)' : 'rgba(255,255,255,0.08)';
  const rimBorder = isLightFace ? 'rgba(16,33,50,0.12)' : ON_GRADIENT.rim;

  const utilWidth =
    utilizationPercent != null ? Math.min(100, Math.max(0, utilizationPercent)) : null;

  return (
    <LinearGradient
      colors={preset.colors}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[
        styles.card,
        ELEVATION.card,
        compact && styles.cardCompact,
        { borderColor: rimBorder },
      ]}
    >
      {/* Atmospheric aurora orbs across the card surface */}
      <View pointerEvents="none" style={[styles.sheenOrb, { backgroundColor: sheenBg }]} />
      <View pointerEvents="none" style={[styles.sheenOrbBottom, { backgroundColor: sheenBg }]} />

      <View style={styles.topRow}>
        <View style={styles.titleBlock}>
          <Text
            style={[styles.sourceText, { color: mutedText }]}
            numberOfLines={1}
            maxFontSizeMultiplier={1.2}
          >
            {source}
          </Text>
          <Text
            style={[styles.nameText, { color: preset.textColor }]}
            numberOfLines={1}
            maxFontSizeMultiplier={1.25}
          >
            {name}
          </Text>
        </View>
        <View style={[styles.pill, { backgroundColor: pillBg }]}>
          <Text
            style={[styles.pillText, { color: preset.textColor }]}
            maxFontSizeMultiplier={1.2}
          >
            {cardNetwork !== 'none'
              ? cardNetwork.toUpperCase()
              : formatDebtTypeLabel(debtType)}
          </Text>
        </View>
      </View>

      <View style={styles.middleRow}>
        <View style={styles.chipAndBalance}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.balanceLabel, { color: mutedText }]}>Balance</Text>
            <Text
              style={[
                styles.balanceValue,
                compact && styles.balanceCompact,
                { color: preset.textColor },
              ]}
              maxFontSizeMultiplier={1.25}
            >
              {formatCurrency(balance, currency)}
            </Text>
          </View>
          <View
            style={[
              styles.emvChip,
              {
                borderColor: isLightFace ? 'rgba(16,33,50,0.22)' : 'rgba(255,255,255,0.28)',
                backgroundColor: isLightFace ? 'rgba(16,33,50,0.06)' : 'rgba(255,255,255,0.1)',
              },
            ]}
          />
        </View>

        {utilWidth !== null && (
          <View style={styles.utilWrap}>
            <View style={[styles.utilTrack, { backgroundColor: trackBg }]}>
              <View style={[styles.utilFill, { width: `${utilWidth}%`, backgroundColor: fillBg }]} />
            </View>
          </View>
        )}
      </View>

      <View style={styles.bottomRow}>
        <Text style={[styles.lastFour, { color: mutedText }]}>
          {lastFour ? `•••• ${lastFour}` : formatDebtTypeLabel(debtType)}
        </Text>
        {creditLimit != null && availableCredit != null ? (
          <Text style={[styles.limitText, { color: mutedText }]} numberOfLines={1}>
            Avail {formatCurrency(availableCredit, currency)}
            {utilizationPercent != null ? ` · ${formatPercent(utilizationPercent, 0)}` : ''}
          </Text>
        ) : null}
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: RADII.card,
    borderWidth: 1,
    padding: 22,
    minHeight: 192,
    justifyContent: 'space-between',
    overflow: 'hidden',
  },
  cardCompact: {
    minHeight: 164,
    padding: 18,
  },
  sheenOrb: {
    position: 'absolute',
    width: 240,
    height: 240,
    borderRadius: 120,
    top: -120,
    right: -64,
  },
  sheenOrbBottom: {
    position: 'absolute',
    width: 170,
    height: 170,
    borderRadius: 85,
    bottom: -95,
    left: -50,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 10,
  },
  titleBlock: {
    flex: 1,
  },
  sourceText: {
    fontFamily: FONTS.sansBold,
    fontSize: 10.5,
    textTransform: 'uppercase',
    letterSpacing: 0.9,
    includeFontPadding: false,
  },
  nameText: {
    fontFamily: FONTS.serifSemiBold,
    fontSize: 18,
    marginTop: 4,
    letterSpacing: -0.2,
    includeFontPadding: false,
  },
  pill: {
    borderRadius: RADII.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  pillText: {
    fontFamily: FONTS.sansBold,
    fontSize: 10,
    letterSpacing: 0.6,
    includeFontPadding: false,
  },
  middleRow: {
    gap: 10,
    marginVertical: 8,
  },
  chipAndBalance: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 12,
  },
  balanceLabel: {
    fontFamily: FONTS.sansMedium,
    fontSize: 11,
    includeFontPadding: false,
  },
  balanceValue: {
    fontFamily: FONTS.sansBold,
    fontSize: 28,
    lineHeight: 34,
    fontVariant: ['tabular-nums'],
    letterSpacing: -0.7,
    marginTop: 2,
    includeFontPadding: false,
  },
  balanceCompact: {
    fontSize: 24,
    lineHeight: 29,
  },
  emvChip: {
    width: 34,
    height: 24,
    borderRadius: 6,
    borderWidth: 1,
    marginBottom: 4,
  },
  utilWrap: {
    marginTop: 2,
  },
  utilTrack: {
    height: 4,
    borderRadius: 999,
    overflow: 'hidden',
  },
  utilFill: {
    height: '100%',
    borderRadius: 999,
  },
  bottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  lastFour: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 12,
    letterSpacing: 0.6,
    includeFontPadding: false,
  },
  limitText: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 11.5,
    fontVariant: ['tabular-nums'],
    includeFontPadding: false,
  },
});
