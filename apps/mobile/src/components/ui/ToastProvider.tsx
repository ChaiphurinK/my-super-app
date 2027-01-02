import { AlertCircle, CheckCircle2, Sparkles } from 'lucide-react-native';
import React, { createContext, useCallback, useContext, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { hapticError, hapticSuccess, hapticTap, hapticWarning } from '@/lib/haptics';
import { useAppTheme } from '@/theme/ThemeProvider';
import { ELEVATION, FONTS, RADII, SPACING } from '@/theme/tokens';

export type ToastTone = 'info' | 'success' | 'warning' | 'danger';

interface ToastState {
  message: string;
  tone: ToastTone;
}

interface ToastContextValue {
  showToast: (message: string, tone?: ToastTone, durationMs?: number) => void;
}

const ToastContext = createContext<ToastContextValue>({
  showToast: () => {},
});

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const { palette } = useAppTheme();
  const insets = useSafeAreaInsets();
  const [toast, setToast] = useState<ToastState | null>(null);
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(-20)).current;
  const scale = useRef(new Animated.Value(0.95)).current;
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const hideToast = useCallback(() => {
    Animated.parallel([
      Animated.timing(opacity, { toValue: 0, duration: 200, useNativeDriver: true }),
      Animated.timing(translateY, { toValue: -16, duration: 200, useNativeDriver: true }),
      Animated.timing(scale, { toValue: 0.96, duration: 200, useNativeDriver: true }),
    ]).start(() => setToast(null));
  }, [opacity, translateY, scale]);

  const showToast = useCallback(
    (message: string, tone: ToastTone = 'info', durationMs = 3400) => {
      if (timerRef.current) clearTimeout(timerRef.current);

      if (tone === 'success') hapticSuccess();
      else if (tone === 'warning') hapticWarning();
      else if (tone === 'danger') hapticError();
      else hapticTap();

      setToast({ message, tone });
      opacity.setValue(0);
      translateY.setValue(-20);
      scale.setValue(0.95);

      Animated.parallel([
        Animated.timing(opacity, { toValue: 1, duration: 220, useNativeDriver: true }),
        Animated.spring(translateY, {
          toValue: 0,
          friction: 9,
          tension: 85,
          useNativeDriver: true,
        }),
        Animated.spring(scale, {
          toValue: 1,
          friction: 9,
          tension: 85,
          useNativeDriver: true,
        }),
      ]).start();

      timerRef.current = setTimeout(hideToast, durationMs);
    },
    [hideToast, opacity, translateY, scale],
  );

  const colors = (() => {
    switch (toast?.tone) {
      case 'success':
        return {
          bg: palette.bgSurfaceElevated,
          fg: palette.textPrimary,
          icon: palette.success,
          border: palette.success,
        };
      case 'warning':
        return {
          bg: palette.bgSurfaceElevated,
          fg: palette.textPrimary,
          icon: palette.warning,
          border: palette.warning,
        };
      case 'danger':
        return {
          bg: palette.bgSurfaceElevated,
          fg: palette.textPrimary,
          icon: palette.danger,
          border: palette.danger,
        };
      default:
        return {
          bg: palette.bgSurfaceElevated,
          fg: palette.textPrimary,
          icon: palette.accent,
          border: palette.glassRimTop,
        };
    }
  })();

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      {toast && (
        <Animated.View
          pointerEvents="box-none"
          style={[
            styles.wrapper,
            {
              top: insets.top + 12,
              opacity,
              transform: [{ translateY }, { scale }],
            },
          ]}
        >
          <Pressable
            onPress={hideToast}
            accessibilityRole="alert"
            style={[
              styles.pill,
              ELEVATION.floating,
              {
                backgroundColor: colors.bg,
                borderColor: colors.border,
              },
            ]}
          >
            {toast.tone === 'success' ? (
              <CheckCircle2 size={17} color={colors.icon} />
            ) : toast.tone === 'danger' || toast.tone === 'warning' ? (
              <AlertCircle size={17} color={colors.icon} />
            ) : (
              <Sparkles size={16} color={colors.icon} />
            )}
            <View style={{ flex: 1 }}>
              <Text
                style={[styles.text, { color: colors.fg }]}
                maxFontSizeMultiplier={1.3}
                numberOfLines={3}
              >
                {toast.message}
              </Text>
            </View>
          </Pressable>
        </Animated.View>
      )}
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: SPACING.gutter,
    right: SPACING.gutter,
    zIndex: 100,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: RADII.dock,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 13,
  },
  text: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 13,
    lineHeight: 18,
    includeFontPadding: false,
  },
});
