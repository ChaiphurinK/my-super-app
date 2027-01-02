import { Stack } from 'expo-router';
import React from 'react';
import { useAppTheme } from '@/theme/ThemeProvider';

export default function CashflowStackLayout() {
  const { palette } = useAppTheme();
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: palette.bgCanvas },
      }}
    />
  );
}
