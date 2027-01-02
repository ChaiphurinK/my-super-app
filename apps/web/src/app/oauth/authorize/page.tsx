'use client';

import { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Check, Compass, Shield, X } from 'lucide-react';
import { AtmosphericBackdrop } from '@/components/shell/atmospheric-backdrop';

function AuthorizeContent() {
  const params = useSearchParams();
  const clientId = params.get('client_id') ?? '';
  const redirectUri = params.get('redirect_uri') ?? '';
  const codeChallenge = params.get('code_challenge') ?? '';
  const codeChallengeMethod = params.get('code_challenge_method') ?? 'S256';
  const state = params.get('state') ?? undefined;
  const scope = params.get('scope') || 'mcp:read mcp:write';

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const requestedScopes = scope.split(/\s+/).filter(Boolean);

  async function handleDecision(decision: 'approve' | 'deny') {
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch('/api/oauth/approve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          client_id: clientId,
          redirect_uri: redirectUri,
          code_challenge: codeChallenge,
          code_challenge_method: codeChallengeMethod,
          state,
          scope,
          decision,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Authorization request failed');
        setSubmitting(false);
        return;
      }
      window.location.href = data.redirectUrl;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Network error');
      setSubmitting(false);
    }
  }

  return (
    <div className="relative min-h-screen flex items-center justify-center px-4 py-12">
      <AtmosphericBackdrop variant="immersive" />

      <div className="atmosphere-glass-elevated animate-fade-up w-full max-w-[460px] rounded-3xl p-8">
        <div className="flex items-center gap-3.5 mb-6">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-[var(--border-subtle)] bg-[var(--accent-soft)] text-[var(--accent)]">
            <Compass className="h-5 w-5" />
          </div>
          <div>
            <h1 className="font-heading text-xl font-semibold text-[var(--text-primary)]">
              Connect External MCP App
            </h1>
            <p className="text-xs text-[var(--text-muted)]">
              Authorize Gemini or an MCP client to access Owen&apos;s HQ
            </p>
          </div>
        </div>

        {error && (
          <div className="mb-4 rounded-2xl border border-[var(--danger)]/30 bg-[var(--danger-soft)] px-4 py-3 text-xs text-[var(--danger-soft-fg)]">
            {error}
          </div>
        )}

        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-4 mb-5 space-y-2.5 text-xs">
          <div className="flex justify-between gap-2">
            <span className="text-[var(--text-muted)]">Client ID</span>
            <span className="font-mono-code text-[var(--text-primary)] truncate max-w-[240px]">
              {clientId || 'Missing client_id'}
            </span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-[var(--text-muted)]">Callback</span>
            <span className="font-mono-code text-[var(--text-secondary)] truncate max-w-[240px]">
              {redirectUri || 'Missing redirect_uri'}
            </span>
          </div>
        </div>

        <div className="mb-6">
          <p className="text-xs font-medium text-[var(--text-secondary)] mb-2.5">
            Requested permissions:
          </p>
          <ul className="space-y-2.5 text-xs text-[var(--text-primary)]">
            {requestedScopes.includes('mcp:read') && (
              <li className="flex items-start gap-2.5">
                <Shield className="h-4 w-4 shrink-0 text-[var(--success)] mt-0.5" />
                <span>Read cash flow, debt summaries, accounts, receipts, and upcoming dues</span>
              </li>
            )}
            {requestedScopes.includes('mcp:write') && (
              <li className="flex items-start gap-2.5">
                <Shield className="h-4 w-4 shrink-0 text-[var(--warning)] mt-0.5" />
                <span>
                  Create accounts, log transactions, approve receipts, and manage debts (all logged
                  in Audit Log)
                </span>
              </li>
            )}
          </ul>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            disabled={submitting}
            onClick={() => handleDecision('deny')}
            className="pressable flex-1 inline-flex items-center justify-center gap-1.5 rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface-subtle)] px-4 py-3 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-surface-muted)] cursor-pointer disabled:opacity-50"
          >
            <X className="h-4 w-4" />
            Deny
          </button>
          <button
            type="button"
            disabled={submitting || !clientId || !redirectUri || !codeChallenge}
            onClick={() => handleDecision('approve')}
            className="atmosphere-btn-primary flex-1 inline-flex items-center justify-center gap-1.5 rounded-2xl px-4 py-3 text-sm font-semibold cursor-pointer disabled:opacity-50"
          >
            <Check className="h-4 w-4" />
            {submitting ? 'Authorizing...' : 'Allow Access'}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function OAuthAuthorizePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[var(--bg-canvas)] text-sm text-[var(--text-muted)]">
          Loading authorization request...
        </div>
      }
    >
      <AuthorizeContent />
    </Suspense>
  );
}
