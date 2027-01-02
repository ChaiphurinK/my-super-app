import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  StyleSheet,
  View,
  type ViewStyle,
} from 'react-native';
import Svg, { Circle, Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { useAppTheme } from '@/theme/ThemeProvider';

export function getAtmosphereTimeCue(): { greeting: string; auraNote: string } {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 12) {
    return { greeting: 'Good morning', auraNote: 'Morning light · Everything in view' };
  }
  if (hour >= 12 && hour < 17) {
    return { greeting: 'Good afternoon', auraNote: 'Afternoon calm · Steady rhythm' };
  }
  if (hour >= 17 && hour < 22) {
    return { greeting: 'Good evening', auraNote: 'Evening twilight · Quiet clarity' };
  }
  return { greeting: 'Late night', auraNote: 'Midnight sanctuary · Unhurried view' };
}

const STAR_COORDS = [
  { cx: '12%', cy: '8%', r: 1.1, o: 0.45 },
  { cx: '29%', cy: '14%', r: 0.9, o: 0.3 },
  { cx: '46%', cy: '6%', r: 1.3, o: 0.5 },
  { cx: '68%', cy: '11%', r: 1.0, o: 0.38 },
  { cx: '84%', cy: '7%', r: 1.4, o: 0.55 },
  { cx: '91%', cy: '19%', r: 0.9, o: 0.32 },
  { cx: '18%', cy: '23%', r: 0.8, o: 0.25 },
  { cx: '58%', cy: '21%', r: 1.1, o: 0.36 },
  { cx: '76%', cy: '27%', r: 0.8, o: 0.28 },
  { cx: '35%', cy: '29%', r: 1.0, o: 0.22 },
  { cx: '8%', cy: '36%', r: 0.9, o: 0.24 },
  { cx: '88%', cy: '38%', r: 1.1, o: 0.3 },
] as const;

export function AtmosphericCanvas({
  children,
  variant = 'calm',
}: {
  children: React.ReactNode;
  variant?: 'sanctuary' | 'calm' | 'immersive';
}) {
  const { palette, isDark } = useAppTheme();
  const [reduceMotion, setReduceMotion] = useState(false);

  const orbA = useRef(new Animated.Value(0)).current;
  const orbB = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    let mounted = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((val) => {
      if (mounted) setReduceMotion(val);
    });
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    return () => {
      mounted = false;
      sub.remove();
    };
  }, []);

  useEffect(() => {
    if (reduceMotion) {
      orbA.setValue(0.5);
      orbB.setValue(0.5);
      return;
    }

    const loopA = Animated.loop(
      Animated.sequence([
        Animated.timing(orbA, {
          toValue: 1,
          duration: 9500,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(orbA, {
          toValue: 0,
          duration: 9500,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ]),
    );

    const loopB = Animated.loop(
      Animated.sequence([
        Animated.timing(orbB, {
          toValue: 1,
          duration: 13000,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(orbB, {
          toValue: 0,
          duration: 13000,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ]),
    );

    loopA.start();
    loopB.start();
    return () => {
      loopA.stop();
      loopB.stop();
    };
  }, [orbA, orbB, reduceMotion]);

  const orbATranslateY = orbA.interpolate({ inputRange: [0, 1], outputRange: [-10, 16] });
  const orbAScale = orbA.interpolate({ inputRange: [0, 1], outputRange: [0.96, 1.08] });
  const orbAOpacity = orbA.interpolate({
    inputRange: [0, 1],
    outputRange: isDark ? [0.22, 0.34] : [0.28, 0.42],
  });

  const orbBTranslateX = orbB.interpolate({ inputRange: [0, 1], outputRange: [12, -16] });
  const orbBScale = orbB.interpolate({ inputRange: [0, 1], outputRange: [1.04, 0.94] });
  const orbBOpacity = orbB.interpolate({
    inputRange: [0, 1],
    outputRange: isDark ? [0.16, 0.26] : [0.24, 0.36],
  });

  const showStars = isDark && (variant === 'sanctuary' || variant === 'immersive');

  return (
    <View style={[styles.root, { backgroundColor: palette.bgCanvas }]}>
      <LinearGradient
        colors={palette.skyGradient}
        start={{ x: 0.15, y: 0 }}
        end={{ x: 0.85, y: 1 }}
        style={StyleSheet.absoluteFill}
      />

      {/* Ambient SVG Horizon Glow + Pinpoint Starlight */}
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Svg width="100%" height="100%">
          <Defs>
            <RadialGradient id="zenithGlow" cx="20%" cy="10%" rx="68%" ry="44%">
              <Stop
                offset="0%"
                stopColor={palette.auroraPrimary}
                stopOpacity={isDark ? 0.3 : 0.35}
              />
              <Stop offset="100%" stopColor={palette.auroraPrimary} stopOpacity={0} />
            </RadialGradient>
            <RadialGradient id="horizonMist" cx="85%" cy="32%" rx="60%" ry="38%">
              <Stop
                offset="0%"
                stopColor={variant === 'immersive' ? palette.auroraWarm : palette.auroraSecondary}
                stopOpacity={isDark ? 0.22 : 0.32}
              />
              <Stop offset="100%" stopColor={palette.auroraSecondary} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Rect x="0" y="0" width="100%" height="100%" fill="url(#zenithGlow)" />
          <Rect x="0" y="0" width="100%" height="100%" fill="url(#horizonMist)" />

          {showStars &&
            STAR_COORDS.map((st, idx) => (
              <Circle
                key={idx}
                cx={st.cx}
                cy={st.cy}
                r={st.r}
                fill={palette.textPrimary}
                opacity={st.o}
              />
            ))}
        </Svg>
      </View>

      {/* Breathing Atmospheric Luminescence Orbs (UI-Thread Native Driver) */}
      <Animated.View
        pointerEvents="none"
        style={[
          styles.orbPrimary,
          {
            backgroundColor: palette.auroraPrimary,
            opacity: orbAOpacity,
            transform: [{ translateY: orbATranslateY }, { scale: orbAScale }],
          },
        ]}
      />
      <Animated.View
        pointerEvents="none"
        style={[
          styles.orbSecondary,
          {
            backgroundColor: variant === 'immersive' ? palette.auroraWarm : palette.auroraSecondary,
            opacity: orbBOpacity,
            transform: [{ translateX: orbBTranslateX }, { scale: orbBScale }],
          },
        ]}
      />

      {children}
    </View>
  );
}

export function BreathingHalo({
  size = 112,
  color,
  children,
}: {
  size?: number;
  color: string;
  children?: React.ReactNode;
}) {
  const pulse = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const anim = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1,
          duration: 3600,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 0,
          duration: 3600,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ]),
    );
    anim.start();
    return () => anim.stop();
  }, [pulse]);

  const outerScale = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1.18] });
  const outerOpacity = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.28, 0.08] });
  const midScale = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.97, 1.09] });
  const midOpacity = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.36, 0.16] });

  return (
    <View style={[styles.haloWrap, { width: size * 1.4, height: size * 1.4 }]}>
      <Animated.View
        pointerEvents="none"
        style={[
          styles.haloRing,
          {
            width: size * 1.32,
            height: size * 1.32,
            borderRadius: (size * 1.32) / 2,
            borderColor: color,
            backgroundColor: color,
            opacity: outerOpacity,
            transform: [{ scale: outerScale }],
          },
        ]}
      />
      <Animated.View
        pointerEvents="none"
        style={[
          styles.haloRing,
          {
            width: size * 1.1,
            height: size * 1.1,
            borderRadius: (size * 1.1) / 2,
            borderColor: color,
            opacity: midOpacity,
            transform: [{ scale: midScale }],
          },
        ]}
      />
      {children}
    </View>
  );
}

export function StaggeredEntrance({
  index = 0,
  children,
  style,
}: {
  index?: number;
  children: React.ReactNode;
  style?: ViewStyle;
}) {
  const cappedIndex = Math.min(index, 6);
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(12)).current;

  useEffect(() => {
    const anim = Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration: 420,
        delay: cappedIndex * 55,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(translateY, {
        toValue: 0,
        duration: 460,
        delay: cappedIndex * 55,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]);
    anim.start();
    return () => anim.stop();
  }, [cappedIndex, opacity, translateY]);

  return (
    <Animated.View style={[{ opacity, transform: [{ translateY }] }, style]}>
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    overflow: 'hidden',
  },
  orbPrimary: {
    position: 'absolute',
    width: 300,
    height: 300,
    borderRadius: 150,
    top: -110,
    left: -80,
  },
  orbSecondary: {
    position: 'absolute',
    width: 260,
    height: 260,
    borderRadius: 130,
    top: 140,
    right: -110,
  },
  haloWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  haloRing: {
    position: 'absolute',
    borderWidth: 1,
  },
});
