'use client';

import { Suspense, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Compass, KeyRound, Lock, Mail, ShieldCheck } from 'lucide-react';
import { AtmosphericBackdrop } from '@/components/shell/atmospheric-backdrop';
import { createBrowserSupabaseClient } from '@/lib/supabase/client';

function getTimeGreeting() {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 12) return 'Good morning';
  if (hour >= 12 && hour < 17) return 'Good afternoon';
  if (hour >= 17 && hour < 22) return 'Good evening';
  return 'Late night';
}

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get('next') || '/';
  const urlError = searchParams.get('error');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showEmailForm, setShowEmailForm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(() => {
    if (urlError === 'not_allowed') {
      return 'This account is not on the OWNER_EMAILS allowlist for this personal Super App.';
    }
    if (urlError === 'setup_required') {
      return 'Configure NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, and OWNER_EMAILS in .env.local to sign in.';
    }
    if (urlError === 'auth_failed') {
      return 'Sign-in could not be completed. Please try again.';
    }
    return null;
  });

  const greeting = useMemo(() => getTimeGreeting(), []);

  async function handleEmailSignIn(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setLoading(true);
    try {
      const supabase = createBrowserSupabaseClient();
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (error) {
        setErrorMsg(error.message);
        return;
      }
      router.push(nextPath.startsWith('/') ? nextPath : '/');
      router.refresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to sign in');
    } finally {
      setLoading(false);
    }
  }

  async function handleGoogleSignIn() {
    setErrorMsg(null);
    setLoading(true);
    try {
      const supabase = createBrowserSupabaseClient();
      const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(
        nextPath.startsWith('/') ? nextPath : '/',
      )}`;
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo },
      });
      if (error) {
        setErrorMsg(error.message);
        setLoading(false);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to start Google sign-in');
      setLoading(false);
    }
  }

  return (
    <div className="relative min-h-screen flex flex-col items-center justify-center px-4 py-12">
      <AtmosphericBackdrop variant="immersive" />

      <div className="w-full max-w-[420px] flex flex-col items-center">
        {/* Serene Sanctuary Crest & Breathing Concentric Halo */}
        <div className="animate-fade-up flex flex-col items-center text-center mb-8">
          <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--accent)] mb-4">
            {greeting}
          </span>

          <div className="relative flex h-28 w-28 items-center justify-center mb-5">
            <span
              aria-hidden="true"
              className="animate-halo-breathe absolute inset-0 rounded-full border border-[var(--accent)]/40 bg-[var(--accent-soft)]"
            />
            <span
              aria-hidden="true"
              className="animate-halo-breathe-slow absolute inset-2.5 rounded-full border border-[var(--accent)]/30"
            />
            <div className="atmosphere-glass-elevated relative flex h-20 w-20 items-center justify-center rounded-full text-[var(--accent)]">
              <Compass className="h-9 w-9" strokeWidth={1.5} />
            </div>
          </div>

          <h1 className="font-heading text-3xl font-semibold tracking-tight text-[var(--text-primary)]">
            Owen&apos;s HQ
          </h1>
          <p className="mt-2 max-w-[300px] text-sm leading-relaxed text-[var(--text-secondary)]">
            Your quiet personal sanctuary for clarity, rhythm, and daily life.
          </p>
        </div>

        {/* Frosted Twilight Glass Auth Card */}
        <div className="atmosphere-glass-elevated animate-fade-up stagger-2 w-full rounded-3xl p-7">
          {errorMsg && (
            <div className="mb-5 rounded-2xl border border-[var(--danger)]/30 bg-[var(--danger-soft)] px-4 py-3 text-xs font-medium text-[var(--danger-soft-fg)]">
              {errorMsg}
            </div>
          )}

          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={loading}
            className="atmosphere-btn-primary w-full flex items-center justify-center gap-2.5 rounded-2xl px-4 py-3.5 text-sm font-semibold disabled:opacity-50 cursor-pointer"
          >
            <ShieldCheck className="h-4 w-4" />
            {loading ? 'Entering Sanctuary...' : 'Continue with Google'}
          </button>

          {!showEmailForm ? (
            <button
              type="button"
              onClick={() => setShowEmailForm(true)}
              className="mt-3 w-full flex items-center justify-center gap-2 rounded-2xl px-4 py-2.5 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-surface-subtle)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
            >
              <KeyRound className="h-3.5 w-3.5" />
              Sign in with email and password
            </button>
          ) : (
            <form onSubmit={handleEmailSignIn} className="mt-5 space-y-4 animate-panel-in">
              <div className="flex items-center gap-3">
                <div className="h-px flex-1 bg-[var(--border-subtle)]" />
                <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--text-muted)]">
                  Email Access
                </span>
                <div className="h-px flex-1 bg-[var(--border-subtle)]" />
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                  Email
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-input)] pl-10 pr-3.5 py-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter password"
                    className="w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-input)] pl-10 pr-3.5 py-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="pressable w-full rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface-subtle)] px-4 py-3 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-surface-muted)] disabled:opacity-50 cursor-pointer"
              >
                {loading ? 'Signing in...' : 'Sign In'}
              </button>
            </form>
          )}
        </div>

        <p className="animate-fade-up stagger-3 mt-6 text-center text-xs text-[var(--text-muted)]">
          Private workspace · Protected by Supabase Auth, RLS, and owner allowlist
        </p>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[var(--bg-canvas)] text-sm text-[var(--text-muted)]">
          Entering sanctuary...
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
