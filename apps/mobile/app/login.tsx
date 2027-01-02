import { Compass, KeyRound, Lock, ShieldCheck } from 'lucide-react-native';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  AtmosphericCanvas,
  BreathingHalo,
  getAtmosphereTimeCue,
  StaggeredEntrance,
} from '@/components/ui/Atmosphere';
import {
  FieldInput,
  SectionGroup,
  TactileButton,
  TactilePressable,
} from '@/components/ui/Primitives';
import { useAuth } from '@/lib/auth';
import { API_BASE_URL } from '@/lib/supabase';
import { useAppTheme } from '@/theme/ThemeProvider';
import { FONTS, RADII, SPACING, TYPE } from '@/theme/tokens';

export default function LoginScreen() {
  const { palette } = useAppTheme();
  const insets = useSafeAreaInsets();
  const { signInWithEmail, signInWithGoogle } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showEmailForm, setShowEmailForm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const timeCue = getAtmosphereTimeCue();

  async function handleGoogle() {
    setError(null);
    setBusy(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google sign-in failed');
    } finally {
      setBusy(false);
    }
  }

  async function handleEmail() {
    if (!email.trim() || !password) {
      setError('Enter both email address and password.');
      return;
    }
    setError(null);
    setBusy(true);
    try {
      await signInWithEmail(email, password);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in');
    } finally {
      setBusy(false);
    }
  }

  return (
    <AtmosphericCanvas variant="immersive">
      <SafeAreaView style={styles.safe} edges={['top']}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={{ flex: 1 }}
        >
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={[
              styles.scroll,
              { paddingBottom: Math.max(28, insets.bottom + 20) },
            ]}
          >
            {/* Serene Sanctuary Crest & Breathing Halo */}
            <StaggeredEntrance index={0} style={styles.heroBlock}>
              <Text style={[TYPE.micro, { color: palette.accent, textTransform: 'uppercase' }]}>
                {timeCue.greeting}
              </Text>

              <View style={styles.haloSpacer}>
                <BreathingHalo size={96} color={palette.accent}>
                  <View
                    style={[
                      styles.crestCircle,
                      {
                        backgroundColor: palette.bgSurface,
                        borderColor: palette.glassRimTop,
                      },
                    ]}
                  >
                    <Compass size={34} color={palette.accent} strokeWidth={1.6} />
                  </View>
                </BreathingHalo>
              </View>

              <Text style={[TYPE.display, { color: palette.textPrimary, textAlign: 'center' }]}>
                Owen&apos;s HQ
              </Text>
              <Text
                style={[
                  TYPE.body,
                  {
                    color: palette.textSecondary,
                    textAlign: 'center',
                    maxWidth: 280,
                    fontSize: 14.5,
                  },
                ]}
              >
                Your quiet personal sanctuary for clarity, rhythm, and daily life.
              </Text>
            </StaggeredEntrance>

            {/* Frosted Glass Auth Card */}
            <StaggeredEntrance index={2}>
              <SectionGroup style={styles.formCard}>
                {error && (
                  <View style={[styles.errorBox, { backgroundColor: palette.dangerSoft }]}>
                    <Text
                      style={[
                        TYPE.caption,
                        { color: palette.dangerSoftFg, fontFamily: FONTS.sansSemiBold },
                      ]}
                    >
                      {error}
                    </Text>
                  </View>
                )}

                <TactileButton
                  label={busy ? 'Entering Sanctuary...' : 'Continue with Google'}
                  onPress={handleGoogle}
                  disabled={busy}
                  icon={
                    busy ? (
                      <ActivityIndicator size="small" color={palette.accentFg} />
                    ) : (
                      <ShieldCheck size={18} color={palette.accentFg} />
                    )
                  }
                />

                {!showEmailForm ? (
                  <TactilePressable
                    onPress={() => setShowEmailForm(true)}
                    haptic="tap"
                    accessibilityLabel="Sign in with email instead"
                    style={styles.emailRevealBtn}
                  >
                    <KeyRound size={14} color={palette.textSecondary} />
                    <Text
                      style={[
                        TYPE.caption,
                        { color: palette.textSecondary, fontFamily: FONTS.sansSemiBold },
                      ]}
                    >
                      Sign in with email and password
                    </Text>
                  </TactilePressable>
                ) : (
                  <View style={{ gap: 14 }}>
                    <View style={styles.dividerRow}>
                      <View style={[styles.dividerLine, { backgroundColor: palette.hairline }]} />
                      <Text style={[TYPE.micro, { color: palette.textMuted }]}>EMAIL ACCESS</Text>
                      <View style={[styles.dividerLine, { backgroundColor: palette.hairline }]} />
                    </View>

                    <FieldInput
                      label="Email"
                      value={email}
                      onChangeText={setEmail}
                      placeholder="you@example.com"
                      autoCapitalize="none"
                      autoComplete="email"
                      textContentType="emailAddress"
                      keyboardType="email-address"
                    />

                    <FieldInput
                      label="Password"
                      value={password}
                      onChangeText={setPassword}
                      placeholder="Enter password"
                      secureTextEntry
                      autoComplete="password"
                      textContentType="password"
                    />

                    <TactileButton
                      label="Sign In"
                      variant="secondary"
                      onPress={handleEmail}
                      disabled={busy}
                      icon={<Lock size={15} color={palette.textPrimary} />}
                    />
                  </View>
                )}
              </SectionGroup>
            </StaggeredEntrance>

            <StaggeredEntrance index={3} style={styles.footerBlock}>
              <Text style={[TYPE.caption, { color: palette.textMuted, fontSize: 11.5 }]}>
                Private workspace · End-to-end synced
              </Text>
              <Text
                style={[TYPE.micro, { color: palette.textMuted, opacity: 0.7 }]}
                numberOfLines={1}
              >
                {API_BASE_URL}
              </Text>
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
    flexGrow: 1,
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.gutter,
    paddingTop: 40,
    gap: SPACING.xl,
  },
  heroBlock: {
    alignItems: 'center',
    gap: 10,
    marginTop: 12,
  },
  haloSpacer: {
    marginVertical: 8,
  },
  crestCircle: {
    width: 82,
    height: 82,
    borderRadius: 41,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  formCard: {
    padding: 22,
    gap: 14,
  },
  errorBox: {
    borderRadius: RADII.input,
    padding: 12,
  },
  emailRevealBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 44,
    paddingVertical: 6,
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  dividerLine: {
    flex: 1,
    height: StyleSheet.hairlineWidth,
  },
  footerBlock: {
    alignItems: 'center',
    gap: 4,
    paddingTop: 8,
  },
});
