'use client';

import { useState } from 'react';
import { Check, Copy, KeyRound, Plus, ShieldCheck, Sparkles, Trash2 } from 'lucide-react';
import type { ApiTokenSummary, McpAuditLogEntry, OAuthConnectionSummary } from '@superapp/db';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';

interface SettingsHubProps {
  mcpEndpointUrl: string;
  initialTokens: ApiTokenSummary[];
  initialConnections: OAuthConnectionSummary[];
  initialAuditLogs: McpAuditLogEntry[];
}

export function SettingsHub({
  mcpEndpointUrl,
  initialTokens,
  initialConnections,
  initialAuditLogs,
}: SettingsHubProps) {
  const [tokens, setTokens] = useState(initialTokens);
  const [connections, setConnections] = useState(initialConnections);
  const [auditLogs] = useState(initialAuditLogs);

  const [newTokenName, setNewTokenName] = useState('');
  const [creating, setCreating] = useState(false);
  const [revealedToken, setRevealedToken] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pendingRevoke, setPendingRevoke] = useState<
    | null
    | { kind: 'pat'; id: string; label: string }
    | { kind: 'oauth'; id: string; label: string }
  >(null);
  const [revoking, setRevoking] = useState(false);

  async function copyText(key: string, value: string) {
    await navigator.clipboard.writeText(value);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1800);
  }

  async function handleCreateToken(e: React.FormEvent) {
    e.preventDefault();
    if (!newTokenName.trim()) return;
    setCreating(true);
    setError(null);
    try {
      const res = await fetch('/api/settings/tokens', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: newTokenName.trim(), scopes: ['mcp:read', 'mcp:write'] }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Failed to create token');
        return;
      }
      setRevealedToken(data.token);
      setTokens((prev) => [data.summary, ...prev]);
      setNewTokenName('');
    } finally {
      setCreating(false);
    }
  }

  async function handleConfirmRevoke() {
    if (!pendingRevoke) return;
    setRevoking(true);
    try {
      if (pendingRevoke.kind === 'pat') {
        const res = await fetch(`/api/settings/tokens/${pendingRevoke.id}`, {
          method: 'DELETE',
        });
        if (res.ok) {
          setTokens((prev) =>
            prev.map((t) =>
              t.id === pendingRevoke.id ? { ...t, revoked_at: new Date().toISOString() } : t,
            ),
          );
        }
      } else {
        const res = await fetch(`/api/settings/oauth-connections/${pendingRevoke.id}`, {
          method: 'DELETE',
        });
        if (res.ok) {
          setConnections((prev) =>
            prev.map((c) =>
              c.id === pendingRevoke.id ? { ...c, revoked_at: new Date().toISOString() } : c,
            ),
          );
        }
      }
      setPendingRevoke(null);
    } finally {
      setRevoking(false);
    }
  }

  const cliConfigSnippet = JSON.stringify(
    {
      mcpServers: {
        'owens-hq': {
          httpUrl: mcpEndpointUrl,
          headers: {
            Authorization: 'Bearer <YOUR_PERSONAL_ACCESS_TOKEN>',
          },
        },
      },
    },
    null,
    2,
  );

  return (
    <div className="space-y-6">
      <div className="animate-fade-up">
        <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--accent)] mb-1">
          Preferences &amp; Integrations
        </div>
        <h1 className="font-heading text-3xl font-semibold tracking-tight text-[var(--text-primary)]">
          Settings &amp; Gemini MCP
        </h1>
        <p className="text-xs sm:text-sm text-[var(--text-muted)] mt-1">
          Connect the Gemini App (OAuth 2.1) or external MCP clients (PAT) and audit every tool call
        </p>
      </div>

      {/* 1. Gemini App Remote MCP Connection Guide */}
      <section className="atmosphere-glass animate-fade-up stagger-1 rounded-3xl p-6 space-y-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent)]">
            <Sparkles className="h-4 w-4" />
          </div>
          <div>
            <h2 className="font-heading text-lg font-semibold text-[var(--text-primary)]">
              Connect to Gemini App (Streamable HTTP + OAuth 2.1)
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Gemini calls your Super App tools directly with OAuth 2.1 consent
            </p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-3">
          <code className="flex-1 font-mono-code text-xs text-[var(--text-primary)] break-all">
            {mcpEndpointUrl}
          </code>
          <button
            type="button"
            onClick={() => copyText('endpoint', mcpEndpointUrl)}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-surface-muted)] cursor-pointer shrink-0"
          >
            {copiedKey === 'endpoint' ? <Check className="h-3.5 w-3.5 text-[var(--success)]" /> : <Copy className="h-3.5 w-3.5" />}
            {copiedKey === 'endpoint' ? 'Copied' : 'Copy MCP URL'}
          </button>
        </div>

        <ol className="list-decimal list-inside space-y-1.5 text-xs text-[var(--text-secondary)]">
          <li>
            Deploy this app to Vercel so the MCP endpoint above is reachable over public HTTPS.
          </li>
          <li>
            Open <strong>gemini.google.com</strong> → <strong>Settings</strong> →{' '}
            <strong>Connected Apps</strong> → <strong>Add Custom MCP Server</strong>.
          </li>
          <li>
            Paste the MCP URL above and click <strong>Connect</strong>. Gemini will automatically
            discover OAuth 2.1 metadata and open your Owen&apos;s HQ sign-in and consent screen.
          </li>
        </ol>
      </section>

      {/* 2. Connected OAuth Apps */}
      <section className="atmosphere-glass animate-fade-up stagger-2 rounded-3xl p-6 space-y-4">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-[var(--success)]" />
          <h2 className="font-heading text-base font-bold text-[var(--text-primary)]">
            Connected OAuth MCP Apps
          </h2>
        </div>

        {connections.length === 0 ? (
          <p className="text-xs text-[var(--text-muted)]">
            No OAuth MCP apps connected yet. Once you authorize Gemini App, it will appear here.
          </p>
        ) : (
          <div className="divide-y divide-[var(--border-subtle)] rounded-lg border border-[var(--border-subtle)]">
            {connections.map((c) => (
              <div
                key={c.id}
                className="flex items-center justify-between gap-3 px-4 py-3 text-xs"
              >
                <div>
                  <div className="font-semibold text-[var(--text-primary)]">
                    {c.client_name}
                    {c.revoked_at && (
                      <span className="ml-2 rounded-full bg-[var(--danger-soft)] px-2 py-0.5 text-[10px] text-[var(--danger-soft-fg)]">
                        Revoked
                      </span>
                    )}
                  </div>
                  <div className="text-[var(--text-muted)] font-mono-code mt-0.5">
                    Scopes: {c.scopes.join(', ')} · Last used:{' '}
                    {c.last_used_at ? c.last_used_at.slice(0, 16).replace('T', ' ') : 'Never'}
                  </div>
                </div>
                {!c.revoked_at && (
                  <button
                    type="button"
                    onClick={() =>
                      setPendingRevoke({ kind: 'oauth', id: c.id, label: c.client_name })
                    }
                    className="pressable inline-flex items-center gap-1 rounded-lg border border-[var(--border-strong)] px-2.5 py-1.5 text-xs text-[var(--danger)] hover:bg-[var(--danger-soft)] cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Revoke
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 3. Personal Access Tokens (for Gemini CLI / Antigravity / Scripts) */}
      <section className="atmosphere-glass animate-fade-up stagger-3 rounded-3xl p-6 space-y-4">
        <div className="flex items-center gap-2.5">
          <KeyRound className="h-4 w-4 text-[var(--accent)]" />
          <h2 className="font-heading text-lg font-semibold text-[var(--text-primary)]">
            Personal Access Tokens (PATs)
          </h2>
        </div>

        {error && (
          <div className="rounded-lg bg-[var(--danger-soft)] px-3 py-2 text-xs text-[var(--danger-soft-fg)]">
            {error}
          </div>
        )}

        {revealedToken && (
          <div className="rounded-xl border border-[var(--success)]/40 bg-[var(--success-soft)] p-4 space-y-2">
            <div className="text-xs font-semibold text-[var(--success-soft-fg)]">
              Copy your new token now — it will only be shown once:
            </div>
            <div className="flex items-center gap-2">
              <code className="flex-1 rounded bg-[var(--bg-surface)] px-3 py-2 font-mono-code text-xs text-[var(--text-primary)] break-all">
                {revealedToken}
              </code>
              <button
                type="button"
                onClick={() => copyText('new-pat', revealedToken)}
                className="rounded-lg bg-[var(--accent)] px-3 py-2 text-xs font-medium text-[var(--accent-fg)] cursor-pointer shrink-0"
              >
                {copiedKey === 'new-pat' ? 'Copied!' : 'Copy'}
              </button>
            </div>
          </div>
        )}

        <form onSubmit={handleCreateToken} className="flex flex-col sm:flex-row gap-2">
          <input
            value={newTokenName}
            onChange={(e) => setNewTokenName(e.target.value)}
            placeholder="Token label (e.g. Gemini CLI Laptop)"
            className="flex-1 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
          />
          <button
            type="submit"
            disabled={creating || !newTokenName.trim()}
            className="atmosphere-btn-primary inline-flex items-center justify-center gap-1.5 rounded-2xl px-4 py-2.5 text-sm font-semibold disabled:opacity-50 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            {creating ? 'Creating...' : 'Generate Token'}
          </button>
        </form>

        {tokens.length > 0 && (
          <div className="divide-y divide-[var(--border-subtle)] rounded-lg border border-[var(--border-subtle)]">
            {tokens.map((t) => (
              <div
                key={t.id}
                className="flex items-center justify-between gap-3 px-4 py-3 text-xs"
              >
                <div>
                  <div className="font-semibold text-[var(--text-primary)]">
                    {t.name}
                    {t.revoked_at && (
                      <span className="ml-2 rounded-full bg-[var(--danger-soft)] px-2 py-0.5 text-[10px] text-[var(--danger-soft-fg)]">
                        Revoked
                      </span>
                    )}
                  </div>
                  <div className="font-mono-code text-[var(--text-muted)] mt-0.5">
                    {t.token_prefix}•••••••• · Last used:{' '}
                    {t.last_used_at ? t.last_used_at.slice(0, 16).replace('T', ' ') : 'Never'}
                  </div>
                </div>
                {!t.revoked_at && (
                  <button
                    type="button"
                    onClick={() => setPendingRevoke({ kind: 'pat', id: t.id, label: t.name })}
                    className="pressable inline-flex items-center gap-1 rounded-lg border border-[var(--border-strong)] px-2.5 py-1.5 text-xs text-[var(--danger)] hover:bg-[var(--danger-soft)] cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Revoke
                  </button>
                )}
              </div>
            ))}
          </div>
        )}

        <div className="pt-2">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-xs font-medium text-[var(--text-secondary)]">
              MCP Client Config Snippet (Gemini CLI / Antigravity)
            </span>
            <button
              type="button"
              onClick={() => copyText('snippet', cliConfigSnippet)}
              className="text-xs font-medium text-[var(--accent)] hover:underline cursor-pointer"
            >
              {copiedKey === 'snippet' ? 'Copied' : 'Copy JSON'}
            </button>
          </div>
          <pre className="overflow-x-auto rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-3 font-mono-code text-[11px] text-[var(--text-secondary)]">
            {cliConfigSnippet}
          </pre>
        </div>
      </section>

      {/* 4. MCP Action Audit Log */}
      <section className="atmosphere-glass animate-fade-up stagger-4 rounded-3xl p-6 space-y-4">
        <h2 className="font-heading text-lg font-semibold text-[var(--text-primary)]">
          MCP Action Audit Log
        </h2>

        {auditLogs.length === 0 ? (
          <p className="text-xs text-[var(--text-muted)]">
            Every tool call executed by Gemini or an MCP client will be logged here.
          </p>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-[var(--border-subtle)]">
            <table className="w-full text-left text-xs">
              <thead className="bg-[var(--bg-surface-subtle)] text-[11px] font-medium text-[var(--text-muted)]">
                <tr>
                  <th className="px-4 py-2.5">Timestamp</th>
                  <th className="px-4 py-2.5">Tool</th>
                  <th className="px-4 py-2.5">Client</th>
                  <th className="px-4 py-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {auditLogs.map((log) => (
                  <tr key={log.id}>
                    <td className="px-4 py-2.5 font-mono-code text-[var(--text-muted)] whitespace-nowrap">
                      {log.created_at.slice(0, 19).replace('T', ' ')}
                    </td>
                    <td className="px-4 py-2.5 font-mono-code font-medium text-[var(--text-primary)]">
                      {log.tool_name}
                    </td>
                    <td className="px-4 py-2.5 text-[var(--text-secondary)]">
                      {log.client_label}{' '}
                      <span className="text-[10px] uppercase text-[var(--text-muted)]">
                        ({log.auth_method})
                      </span>
                    </td>
                    <td className="px-4 py-2.5">
                      <span
                        className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-medium capitalize ${
                          log.status === 'success'
                            ? 'bg-[var(--success-soft)] text-[var(--success-soft-fg)]'
                            : log.status === 'denied'
                              ? 'bg-[var(--warning-soft)] text-[var(--warning-soft-fg)]'
                              : 'bg-[var(--danger-soft)] text-[var(--danger-soft-fg)]'
                        }`}
                      >
                        {log.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <ConfirmDialog
        open={pendingRevoke !== null}
        title={
          pendingRevoke?.kind === 'pat'
            ? `Revoke "${pendingRevoke.label}"?`
            : `Disconnect "${pendingRevoke?.label ?? 'App'}"?`
        }
        description={
          pendingRevoke?.kind === 'pat'
            ? 'Any MCP client or script authenticating with this Personal Access Token will immediately lose access.'
            : "This OAuth MCP app session will be disconnected immediately and will need to re-authorize to access Owen's HQ again."
        }
        confirmLabel={pendingRevoke?.kind === 'pat' ? 'Revoke Token' : 'Disconnect App'}
        tone="danger"
        loading={revoking}
        onConfirm={handleConfirmRevoke}
        onCancel={() => setPendingRevoke(null)}
      />
    </div>
  );
}
