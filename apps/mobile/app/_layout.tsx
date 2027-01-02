import {
  Lora_400Regular,
  Lora_500Medium,
  Lora_600SemiBold,
} from '@expo-google-fonts/lora';
import {
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
} from '@expo-google-fonts/plus-jakarta-sans';
import { useFonts } from 'expo-font';
import { Stack, useRouter, useSegments } from 'expo-router';
import { useShareIntentContext, ShareIntentProvider } from 'expo-share-intent';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AtmosphericCanvas, BreathingHalo } from '@/components/ui/Atmosphere';
import { ToastProvider } from '@/components/ui/ToastProvider';
import { AuthProvider, useAuth } from '@/lib/auth';
import { applyBackgroundTaskSchedule, loadGallerySyncConfig } from '@/lib/receipt-sync';
import { ThemeProvider, useAppTheme } from '@/theme/ThemeProvider';
import { DARK_PALETTE } from '@/theme/tokens';

void SplashScreen.preventAutoHideAsync().catch(() => {});

class RootErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { error: Error | null }
> {
  state: { error: Error | null } = { error: null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  render() {
    if (this.state.error) {
      return (
        <ScrollView
          contentContainerStyle={{
            flexGrow: 1,
            justifyContent: 'center',
            padding: 24,
            backgroundColor: DARK_PALETTE.bgCanvas,
          }}
        >
          <Text
            style={{
              color: DARK_PALETTE.danger,
              fontSize: 18,
              fontWeight: '700',
              marginBottom: 8,
            }}
          >
            Owen&apos;s HQ Startup Error
          </Text>
          <Text style={{ color: DARK_PALETTE.textPrimary, fontSize: 14, marginBottom: 16 }}>
            {this.state.error.message}
          </Text>
          <Pressable
            onPress={() => this.setState({ error: null })}
            style={{
              backgroundColor: DARK_PALETTE.accent,
              borderRadius: 16,
              paddingVertical: 14,
              alignItems: 'center',
            }}
          >
            <Text style={{ color: DARK_PALETTE.accentFg, fontWeight: '700' }}>Retry</Text>
          </Pressable>
        </ScrollView>
      );
    }
    return this.props.children;
  }
}

function RootNavigator({ fontsReady }: { fontsReady: boolean }) {
  const { session, loading } = useAuth();
  const { palette, isDark } = useAppTheme();
  const segments = useSegments();
  const router = useRouter();
  const { hasShareIntent } = useShareIntentContext();

  useEffect(() => {
    if (fontsReady && !loading) {
      void SplashScreen.hideAsync().catch(() => {});
    }
  }, [fontsReady, loading]);

  useEffect(() => {
    if (loading || !fontsReady) return;
    const inLogin = segments[0] === 'login';
    if (!session && !inLogin) {
      router.replace('/login');
    } else if (session && inLogin) {
      router.replace('/(tabs)');
    }
  }, [session, loading, fontsReady, segments, router]);

  useEffect(() => {
    if (!session) return;
    void loadGallerySyncConfig().then(applyBackgroundTaskSchedule);
  }, [session]);

  useEffect(() => {
    if (session && hasShareIntent) {
      router.push('/(tabs)/receipts');
    }
  }, [session, hasShareIntent, router]);

  if (loading || !fontsReady) {
    return (
      <AtmosphericCanvas variant="immersive">
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <BreathingHalo size={88} color={palette.accent}>
            <ActivityIndicator size="small" color={palette.accent} />
          </BreathingHalo>
        </View>
      </AtmosphericCanvas>
    );
  }

  return (
    <>
      <StatusBar style={isDark ? 'light' : 'dark'} translucent backgroundColor="transparent" />
      <Stack
        screenOptions={{
          headerShown: false,
          animation: 'fade_from_bottom',
          contentStyle: { backgroundColor: palette.bgCanvas },
        }}
      >
        <Stack.Screen name="login" options={{ animation: 'fade' }} />
        <Stack.Screen name="(tabs)" options={{ animation: 'fade' }} />
        <Stack.Screen name="settings" />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Lora_400Regular,
    Lora_500Medium,
    Lora_600SemiBold,
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
  });

  const fontsReady = fontsLoaded || Boolean(fontError);

  return (
    <RootErrorBoundary>
      <SafeAreaProvider>
        <ShareIntentProvider options={{ resetOnBackground: false }}>
          <ThemeProvider>
            <ToastProvider>
              <AuthProvider>
                <RootNavigator fontsReady={fontsReady} />
              </AuthProvider>
            </ToastProvider>
          </ThemeProvider>
        </ShareIntentProvider>
      </SafeAreaProvider>
    </RootErrorBoundary>
  );
}
