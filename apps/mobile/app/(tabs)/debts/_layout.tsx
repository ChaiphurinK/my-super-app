import { Stack } from 'expo-router';
import React from 'react';
import { useAppTheme } from '@/theme/ThemeProvider';

export default function DebtsStackLayout() {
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
