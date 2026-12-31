'use client';

import { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Check, Shield, X } from 'lucide-react';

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
    <div className="min-h-screen flex items-center justify-center bg-[var(--bg-canvas)] px-4 py-12">
      <div className="w-full max-w-[440px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8">
        <div className="flex items-center gap-3 mb-5">
          <img
            src="/brand/logo.png"
            alt="Owen's HQ"
            width={40}
            height={40}
            className="h-10 w-10 rounded-xl shadow-xs ring-1 ring-black/10 dark:ring-white/15"
          />
          <div>
            <h1 className="font-heading text-lg font-bold text-[var(--text-primary)]">
              Connect External MCP App
            </h1>
            <p className="text-xs text-[var(--text-muted)]">
              Authorize Gemini or an MCP client to access Owen&apos;s HQ
            </p>
          </div>
        </div>

        {error && (
          <div className="mb-4 rounded-lg border border-[var(--danger)]/30 bg-[var(--danger-soft)] px-3.5 py-2.5 text-xs text-[var(--danger-soft-fg)]">
            {error}
          </div>
        )}

        <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-4 mb-5 space-y-2.5 text-xs">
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
          <p className="text-xs font-medium text-[var(--text-secondary)] mb-2">
            Requested permissions:
          </p>
          <ul className="space-y-2 text-xs text-[var(--text-primary)]">
            {requestedScopes.includes('mcp:read') && (
              <li className="flex items-center gap-2">
                <Shield className="h-3.5 w-3.5 text-[var(--success)]" />
                Read debt summaries, accounts, statements, and upcoming due dates
              </li>
            )}
            {requestedScopes.includes('mcp:write') && (
              <li className="flex items-center gap-2">
                <Shield className="h-3.5 w-3.5 text-[var(--warning)]" />
                Create accounts, log payments/charges, close statements, and convert installments
                (all logged in Audit Log)
              </li>
            )}
          </ul>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            disabled={submitting}
            onClick={() => handleDecision('deny')}
            className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg border border-[var(--border-strong)] px-4 py-2.5 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-surface-subtle)] transition-colors cursor-pointer disabled:opacity-50"
          >
            <X className="h-4 w-4" />
            Deny
          </button>
          <button
            type="button"
            disabled={submitting || !clientId || !redirectUri || !codeChallenge}
            onClick={() => handleDecision('approve')}
            className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-[var(--accent)] px-4 py-2.5 text-sm font-medium text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] transition-colors cursor-pointer disabled:opacity-50"
          >
            <Check className="h-4 w-4" />
            {submitting ? 'Authorizing…' : 'Allow Access'}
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
          Loading authorization request…
        </div>
      }
    >
      <AuthorizeContent />
    </Suspense>
  );
}
