import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { Tabs } from 'expo-router';
import { Compass, CreditCard, Receipt, Wallet } from 'lucide-react-native';
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { hapticSelect } from '@/lib/haptics';
import { useAppTheme } from '@/theme/ThemeProvider';
import { ELEVATION, FONTS, RADII } from '@/theme/tokens';

function FloatingAtmosphereDock({ state, descriptors, navigation }: BottomTabBarProps) {
  const { palette } = useAppTheme();
  const insets = useSafeAreaInsets();
  const [dockWidth, setDockWidth] = useState(0);

  const tabCount = state.routes.length;
  const innerPad = 6;
  const itemWidth = dockWidth > 0 ? (dockWidth - innerPad * 2) / tabCount : 0;
  const indicatorX = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (itemWidth <= 0) return;
    Animated.spring(indicatorX, {
      toValue: state.index * itemWidth,
      useNativeDriver: true,
      speed: 22,
      bounciness: 6,
    }).start();
  }, [state.index, itemWidth, indicatorX]);

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.dockOuter,
        { bottom: Math.max(insets.bottom + 8, 14) },
      ]}
    >
      <View
        onLayout={(e) => setDockWidth(e.nativeEvent.layout.width)}
        style={[
          styles.dockBar,
          ELEVATION.floating,
          {
            backgroundColor: palette.dockBg,
            borderColor: palette.dockBorder,
            borderTopColor: palette.glassRimTop,
          },
        ]}
      >
        {itemWidth > 0 && (
          <Animated.View
            pointerEvents="none"
            style={[
              styles.activePill,
              {
                width: itemWidth,
                backgroundColor: palette.accentSoft,
                transform: [{ translateX: indicatorX }],
              },
            ]}
          />
        )}

        {state.routes.map((route, index) => {
          const descriptor = descriptors[route.key];
          const options = descriptor?.options;
          const label =
            typeof options?.tabBarLabel === 'string'
              ? options.tabBarLabel
              : options?.title ?? route.name;
          const isFocused = state.index === index;

          const onPress = () => {
            const event = navigation.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });
            if (!isFocused && !event.defaultPrevented) {
              hapticSelect();
              navigation.navigate(route.name, route.params);
            }
          };

          const color = isFocused ? palette.accent : palette.textMuted;

          return (
            <Pressable
              key={route.key}
              onPress={onPress}
              accessibilityRole="tab"
              accessibilityState={{ selected: isFocused }}
              accessibilityLabel={label}
              style={styles.dockItem}
            >
              {options?.tabBarIcon?.({ focused: isFocused, color, size: 20 })}
              <Text
                style={[
                  styles.dockLabel,
                  {
                    color,
                    fontFamily: isFocused ? FONTS.sansBold : FONTS.sansMedium,
                  },
                ]}
                maxFontSizeMultiplier={1.2}
                numberOfLines={1}
              >
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export default function TabsLayout() {
  return (
    <Tabs
      tabBar={(props) => <FloatingAtmosphereDock {...props} />}
      screenOptions={{
        headerShown: false,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Sanctuary',
          tabBarIcon: ({ color, focused }) => (
            <Compass color={color} size={20} strokeWidth={focused ? 2.2 : 1.75} />
          ),
        }}
      />
      <Tabs.Screen
        name="cashflow"
        options={{
          title: 'Cashflow',
          tabBarIcon: ({ color, focused }) => (
            <Wallet color={color} size={20} strokeWidth={focused ? 2.2 : 1.75} />
          ),
        }}
      />
      <Tabs.Screen
        name="receipts"
        options={{
          title: 'Receipts',
          tabBarIcon: ({ color, focused }) => (
            <Receipt color={color} size={20} strokeWidth={focused ? 2.2 : 1.75} />
          ),
        }}
      />
      <Tabs.Screen
        name="debts"
        options={{
          title: 'Debts',
          tabBarIcon: ({ color, focused }) => (
            <CreditCard color={color} size={20} strokeWidth={focused ? 2.2 : 1.75} />
          ),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  dockOuter: {
    position: 'absolute',
    left: 16,
    right: 16,
    zIndex: 40,
  },
  dockBar: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: RADII.dock,
    borderWidth: 1,
    padding: 6,
    height: 66,
    position: 'relative',
  },
  activePill: {
    position: 'absolute',
    top: 6,
    bottom: 6,
    left: 6,
    borderRadius: 22,
  },
  dockItem: {
    flex: 1,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    zIndex: 1,
  },
  dockLabel: {
    fontSize: 10.5,
    includeFontPadding: false,
  },
});
