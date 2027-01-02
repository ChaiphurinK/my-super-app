import { ChevronLeft, Settings, X } from 'lucide-react-native';
import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  type TextInputProps,
  View,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { hapticSelect, hapticTap } from '@/lib/haptics';
import { useAppTheme } from '@/theme/ThemeProvider';
import { ELEVATION, FONTS, ON_GRADIENT, RADII, SPACING, TYPE } from '@/theme/tokens';

/**
 * Spring-animated pressable giving every interactive card, pill, or row
 * subtle tactile physics + optional light haptic feedback on the UI thread.
 */
export function TactilePressable({
  children,
  onPress,
  disabled = false,
  scaleTo = 0.975,
  haptic = 'none',
  style,
  containerStyle,
  hitSlop,
  accessibilityLabel,
  accessibilityRole = 'button',
}: {
  children: React.ReactNode;
  onPress?: () => void;
  disabled?: boolean;
  scaleTo?: number;
  haptic?: 'none' | 'tap' | 'select';
  style?: ViewStyle | ViewStyle[];
  containerStyle?: ViewStyle;
  hitSlop?: number;
  accessibilityLabel?: string;
  accessibilityRole?: 'button' | 'tab' | 'switch' | 'link';
}) {
  const scale = useRef(new Animated.Value(1)).current;

  function onPressIn() {
    if (disabled) return;
    Animated.spring(scale, {
      toValue: scaleTo,
      useNativeDriver: true,
      speed: 36,
      bounciness: 4,
    }).start();
  }

  function onPressOut() {
    Animated.spring(scale, {
      toValue: 1,
      useNativeDriver: true,
      speed: 28,
      bounciness: 6,
    }).start();
  }

  function handlePress() {
    if (disabled || !onPress) return;
    if (haptic === 'tap') hapticTap();
    else if (haptic === 'select') hapticSelect();
    onPress();
  }

  return (
    <Pressable
      onPress={handlePress}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      disabled={disabled}
      hitSlop={hitSlop}
      accessibilityRole={accessibilityRole}
      accessibilityLabel={accessibilityLabel}
      style={containerStyle}
    >
      <Animated.View style={[style, { transform: [{ scale }], opacity: disabled ? 0.45 : 1 }]}>
        {children}
      </Animated.View>
    </Pressable>
  );
}

interface ScreenHeaderProps {
  title: string;
  subtitle?: string;
  eyebrow?: string;
  onBack?: () => void;
  onSettings?: () => void;
  rightSlot?: React.ReactNode;
}

export function ScreenHeader({
  title,
  subtitle,
  eyebrow,
  onBack,
  onSettings,
  rightSlot,
}: ScreenHeaderProps) {
  const { palette } = useAppTheme();

  return (
    <View style={styles.headerRow}>
      <View style={styles.headerLeft}>
        {onBack && (
          <TactilePressable
            onPress={onBack}
            haptic="tap"
            hitSlop={8}
            accessibilityLabel="Go back"
            style={[
              styles.circleIconBtn,
              {
                backgroundColor: palette.bgSurface,
                borderColor: palette.borderSubtle,
                borderTopColor: palette.glassRimTop,
              },
            ]}
          >
            <ChevronLeft size={20} color={palette.textPrimary} />
          </TactilePressable>
        )}
        <View style={{ flex: 1 }}>
          {eyebrow ? (
            <Text
              style={[
                TYPE.micro,
                { color: palette.accent, textTransform: 'uppercase', marginBottom: 2 },
              ]}
              numberOfLines={1}
            >
              {eyebrow}
            </Text>
          ) : null}
          <Text
            style={[TYPE.title, { color: palette.textPrimary }]}
            maxFontSizeMultiplier={1.3}
            numberOfLines={1}
          >
            {title}
          </Text>
          {subtitle ? (
            <Text
              style={[TYPE.caption, { color: palette.textMuted, marginTop: 2 }]}
              numberOfLines={1}
            >
              {subtitle}
            </Text>
          ) : null}
        </View>
      </View>

      <View style={styles.headerRight}>
        {rightSlot}
        {onSettings && (
          <TactilePressable
            onPress={onSettings}
            haptic="tap"
            hitSlop={8}
            accessibilityLabel="Open Settings"
            style={[
              styles.circleIconBtn,
              {
                backgroundColor: palette.bgSurface,
                borderColor: palette.borderSubtle,
                borderTopColor: palette.glassRimTop,
              },
            ]}
          >
            <Settings size={18} color={palette.textPrimary} />
          </TactilePressable>
        )}
      </View>
    </View>
  );
}

export function SectionHeader({
  title,
  actionLabel,
  onAction,
}: {
  title: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  const { palette } = useAppTheme();
  return (
    <View style={styles.sectionHeaderRow}>
      <Text
        style={[TYPE.micro, { color: palette.textMuted, textTransform: 'uppercase' }]}
        maxFontSizeMultiplier={1.3}
      >
        {title}
      </Text>
      {actionLabel && onAction && (
        <TactilePressable
          onPress={onAction}
          haptic="tap"
          hitSlop={8}
          accessibilityLabel={actionLabel}
        >
          <Text
            style={[
              TYPE.caption,
              { color: palette.accent, fontFamily: FONTS.sansBold },
            ]}
            maxFontSizeMultiplier={1.3}
          >
            {actionLabel}
          </Text>
        </TactilePressable>
      )}
    </View>
  );
}

export function SectionGroup({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: ViewStyle;
}) {
  const { palette, isDark } = useAppTheme();
  return (
    <View
      style={[
        styles.sectionGroup,
        !isDark && ELEVATION.card,
        {
          backgroundColor: palette.bgSurface,
          borderColor: palette.borderSubtle,
          borderTopColor: palette.glassRimTop,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function Hairline({ inset = 0 }: { inset?: number }) {
  const { palette } = useAppTheme();
  return (
    <View
      style={{
        height: StyleSheet.hairlineWidth,
        backgroundColor: palette.hairline,
        marginLeft: inset,
      }}
    />
  );
}

interface TactileButtonProps {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'success';
  icon?: React.ReactNode;
  disabled?: boolean;
  compact?: boolean;
  style?: ViewStyle;
}

export function TactileButton({
  label,
  onPress,
  variant = 'primary',
  icon,
  disabled = false,
  compact = false,
  style,
}: TactileButtonProps) {
  const { palette } = useAppTheme();
  const scale = useRef(new Animated.Value(1)).current;

  const colors = (() => {
    switch (variant) {
      case 'secondary':
        return {
          bg: palette.bgSurface,
          fg: palette.textPrimary,
          border: palette.borderSubtle,
          topRim: palette.glassRimTop,
        };
      case 'ghost':
        return {
          bg: 'transparent',
          fg: palette.textSecondary,
          border: 'transparent',
          topRim: 'transparent',
        };
      case 'danger':
        return {
          bg: palette.dangerSoft,
          fg: palette.dangerSoftFg,
          border: palette.dangerSoft,
          topRim: palette.dangerSoft,
        };
      case 'success':
        return {
          bg: palette.success,
          fg: palette.mode === 'dark' ? palette.accentFg : ON_GRADIENT.primary,
          border: palette.success,
          topRim: ON_GRADIENT.rim,
        };
      default:
        return {
          bg: palette.accent,
          fg: palette.accentFg,
          border: palette.accent,
          topRim: ON_GRADIENT.rim,
        };
    }
  })();

  function handlePressIn() {
    if (disabled) return;
    Animated.spring(scale, {
      toValue: 0.96,
      useNativeDriver: true,
      speed: 40,
      bounciness: 4,
    }).start();
  }

  function handlePressOut() {
    Animated.spring(scale, {
      toValue: 1,
      useNativeDriver: true,
      speed: 30,
      bounciness: 7,
    }).start();
  }

  return (
    <Pressable
      onPress={() => {
        if (disabled) return;
        hapticTap();
        onPress();
      }}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={style}
    >
      <Animated.View
        style={[
          styles.btnBase,
          compact && styles.btnCompact,
          variant === 'primary' && ELEVATION.card,
          {
            backgroundColor: colors.bg,
            borderColor: colors.border,
            borderTopColor: colors.topRim,
            borderWidth: colors.border === 'transparent' ? 0 : 1,
            opacity: disabled ? 0.45 : 1,
            transform: [{ scale }],
          },
        ]}
      >
        {icon}
        <Text
          style={[
            styles.btnText,
            compact && { fontSize: 13 },
            { color: colors.fg },
          ]}
          maxFontSizeMultiplier={1.3}
          numberOfLines={1}
        >
          {label}
        </Text>
      </Animated.View>
    </Pressable>
  );
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
}: {
  options: ReadonlyArray<{ value: T; label: string }>;
  value: T;
  onChange: (next: T) => void;
}) {
  const { palette } = useAppTheme();
  const [trackWidth, setTrackWidth] = useState(0);
  const activeIndex = Math.max(
    0,
    options.findIndex((o) => o.value === value),
  );
  const slideAnim = useRef(new Animated.Value(0)).current;
  const padding = 4;
  const segmentWidth = trackWidth > 0 ? (trackWidth - padding * 2) / options.length : 0;

  useEffect(() => {
    if (segmentWidth <= 0) return;
    Animated.spring(slideAnim, {
      toValue: activeIndex * segmentWidth,
      useNativeDriver: true,
      speed: 24,
      bounciness: 5,
    }).start();
  }, [activeIndex, segmentWidth, slideAnim]);

  return (
    <View
      onLayout={(e) => setTrackWidth(e.nativeEvent.layout.width)}
      style={[
        styles.segmentTrack,
        {
          backgroundColor: palette.bgSurfaceSubtle,
          borderColor: palette.borderSubtle,
        },
      ]}
    >
      {segmentWidth > 0 && (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.segmentThumb,
            ELEVATION.card,
            {
              width: segmentWidth,
              backgroundColor: palette.bgSurfaceElevated,
              borderColor: palette.glassRimTop,
              transform: [{ translateX: slideAnim }],
            },
          ]}
        />
      )}
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <Pressable
            key={opt.value}
            onPress={() => {
              if (!active) {
                hapticSelect();
                onChange(opt.value);
              }
            }}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            style={styles.segmentItem}
          >
            <Text
              style={[
                styles.segmentText,
                { color: active ? palette.textPrimary : palette.textMuted },
              ]}
              maxFontSizeMultiplier={1.25}
              numberOfLines={1}
            >
              {opt.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

interface FieldInputProps extends TextInputProps {
  label: string;
  hint?: string;
}

export function FieldInput({ label, hint, style, onFocus, onBlur, ...rest }: FieldInputProps) {
  const { palette } = useAppTheme();
  const [focused, setFocused] = useState(false);

  return (
    <View style={{ gap: 6 }}>
      <Text
        style={[
          TYPE.caption,
          { color: focused ? palette.accent : palette.textSecondary, fontFamily: FONTS.sansSemiBold },
        ]}
      >
        {label}
      </Text>
      <TextInput
        placeholderTextColor={palette.textMuted}
        onFocus={(e) => {
          setFocused(true);
          onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          onBlur?.(e);
        }}
        style={[
          styles.fieldInput,
          {
            backgroundColor: palette.bgInput,
            borderColor: focused ? palette.accent : palette.borderSubtle,
            color: palette.textPrimary,
          },
          style,
        ]}
        {...rest}
      />
      {hint ? <Text style={[TYPE.caption, { fontSize: 11.5, color: palette.textMuted }]}>{hint}</Text> : null}
    </View>
  );
}

export function SkeletonBlock({
  height,
  width = '100%',
  radius = RADII.card,
  style,
}: {
  height: number;
  width?: number | `${number}%`;
  radius?: number;
  style?: ViewStyle;
}) {
  const { palette } = useAppTheme();
  const pulse = useRef(new Animated.Value(0.35)).current;

  useEffect(() => {
    const anim = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 0.78, duration: 950, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0.35, duration: 950, useNativeDriver: true }),
      ]),
    );
    anim.start();
    return () => anim.stop();
  }, [pulse]);

  return (
    <Animated.View
      style={[
        {
          height,
          width,
          borderRadius: radius,
          backgroundColor: palette.bgSurface,
          borderWidth: 1,
          borderColor: palette.borderSubtle,
          opacity: pulse,
        },
        style,
      ]}
    />
  );
}

export function EmptyState({
  icon,
  title,
  description,
  actionLabel,
  onAction,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  const { palette } = useAppTheme();
  return (
    <View
      style={[
        styles.emptyWrap,
        {
          backgroundColor: palette.bgSurface,
          borderColor: palette.borderSubtle,
          borderTopColor: palette.glassRimTop,
        },
      ]}
    >
      <View
        style={[
          styles.emptyIconCircle,
          { backgroundColor: palette.accentSoft, borderColor: palette.borderSubtle },
        ]}
      >
        {icon}
      </View>
      <Text
        style={[
          TYPE.title,
          { fontSize: 19, lineHeight: 25, color: palette.textPrimary, textAlign: 'center' },
        ]}
      >
        {title}
      </Text>
      <Text style={[TYPE.caption, { color: palette.textMuted, textAlign: 'center', maxWidth: 270 }]}>
        {description}
      </Text>
      {actionLabel && onAction && (
        <View style={{ marginTop: 10 }}>
          <TactileButton label={actionLabel} onPress={onAction} compact />
        </View>
      )}
    </View>
  );
}

export function SheetModal({
  visible,
  title,
  onClose,
  children,
}: {
  visible: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const { palette } = useAppTheme();
  const insets = useSafeAreaInsets();

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={[styles.modalBackdrop, { backgroundColor: palette.overlay }]}
      >
        <Pressable style={{ flex: 1 }} onPress={onClose} accessibilityLabel="Dismiss sheet" />
        <View
          style={[
            styles.sheetContainer,
            ELEVATION.floating,
            {
              backgroundColor: palette.bgSurfaceElevated,
              borderColor: palette.glassRimTop,
            },
          ]}
        >
          <View style={styles.sheetHandleWrap}>
            <View style={[styles.sheetHandle, { backgroundColor: palette.borderStrong }]} />
          </View>
          <View style={[styles.sheetHeader, { borderBottomColor: palette.hairline }]}>
            <Text style={[TYPE.title, { fontSize: 20, lineHeight: 26, color: palette.textPrimary }]}>
              {title}
            </Text>
            <TactilePressable
              onPress={onClose}
              haptic="tap"
              hitSlop={10}
              accessibilityLabel="Close"
              style={[styles.closeCircle, { backgroundColor: palette.bgSurfaceSubtle }]}
            >
              <X size={16} color={palette.textSecondary} />
            </TactilePressable>
          </View>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={[
              styles.sheetBody,
              { paddingBottom: Math.max(24, insets.bottom + 16) },
            ]}
          >
            {children}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.md,
    minHeight: 48,
  },
  headerLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  circleIconBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
    marginTop: SPACING.xs,
  },
  sectionGroup: {
    borderRadius: RADII.card,
    borderWidth: 1,
    overflow: 'hidden',
  },
  btnBase: {
    minHeight: 50,
    borderRadius: RADII.button,
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    overflow: 'hidden',
  },
  btnCompact: {
    minHeight: 42,
    paddingHorizontal: 14,
  },
  btnText: {
    fontFamily: FONTS.sansBold,
    fontSize: 14,
    includeFontPadding: false,
  },
  segmentTrack: {
    flexDirection: 'row',
    borderRadius: RADII.button,
    borderWidth: 1,
    padding: 4,
    position: 'relative',
  },
  segmentThumb: {
    position: 'absolute',
    top: 4,
    bottom: 4,
    left: 4,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
  },
  segmentItem: {
    flex: 1,
    minHeight: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
    zIndex: 1,
  },
  segmentText: {
    fontFamily: FONTS.sansBold,
    fontSize: 12,
    includeFontPadding: false,
  },
  fieldInput: {
    minHeight: 48,
    borderRadius: RADII.input,
    borderWidth: 1,
    paddingHorizontal: 14,
    fontFamily: FONTS.sansMedium,
    fontSize: 15,
  },
  emptyWrap: {
    borderRadius: RADII.card,
    borderWidth: 1,
    paddingVertical: 36,
    paddingHorizontal: 24,
    alignItems: 'center',
    gap: 8,
  },
  emptyIconCircle: {
    width: 54,
    height: 54,
    borderRadius: 27,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  modalBackdrop: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheetContainer: {
    borderTopLeftRadius: RADII.sheet,
    borderTopRightRadius: RADII.sheet,
    borderTopWidth: 1,
    borderLeftWidth: StyleSheet.hairlineWidth,
    borderRightWidth: StyleSheet.hairlineWidth,
    maxHeight: '88%',
    overflow: 'hidden',
  },
  sheetHandleWrap: {
    alignItems: 'center',
    paddingTop: 10,
    paddingBottom: 4,
  },
  sheetHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.gutter,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  closeCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetBody: {
    padding: SPACING.gutter,
    gap: 16,
  },
});
