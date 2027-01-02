'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useTheme } from 'next-themes';
import { useEffect, useState } from 'react';
import {
  Compass,
  CreditCard,
  LogOut,
  Moon,
  Receipt,
  Repeat,
  Settings,
  Sun,
  Wallet,
} from 'lucide-react';
import { SUPERAPP_MODULES } from '@superapp/core';
import { AtmosphericBackdrop } from '@/components/shell/atmospheric-backdrop';
import { createBrowserSupabaseClient } from '@/lib/supabase/client';

interface AppShellProps {
  children: React.ReactNode;
  userEmail: string;
  mcpConnectedCount: number;
}

function ModuleIcon({ name, className }: { name: string; className?: string }) {
  switch (name) {
    case 'credit-card':
      return <CreditCard className={className} />;
    case 'wallet':
      return <Wallet className={className} />;
    case 'repeat':
      return <Repeat className={className} />;
    default:
      return <Compass className={className} />;
  }
}

export function AppShell({ children, userEmail, mcpConnectedCount }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const upcomingModules = SUPERAPP_MODULES.filter((m) => m.status === 'coming_soon');

  async function handleSignOut() {
    const supabase = createBrowserSupabaseClient();
    await supabase.auth.signOut();
    router.push('/login');
    router.refresh();
  }

  function isRouteActive(href: string) {
    if (href === '/') return pathname === '/';
    if (href === '/cashflow/receipts') {
      return pathname === '/cashflow/receipts' || pathname.startsWith('/cashflow/receipts/');
    }
    if (href === '/cashflow') {
      return (
        pathname === '/cashflow' ||
        (pathname.startsWith('/cashflow/') && !pathname.startsWith('/cashflow/receipts'))
      );
    }
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  const isDark = mounted ? resolvedTheme === 'dark' : true;

  const navItems = [
    { href: '/', label: 'Sanctuary', icon: Compass },
    { href: '/cashflow', label: 'Cashflow', icon: Wallet },
    { href: '/cashflow/receipts', label: 'Receipts', icon: Receipt },
    { href: '/debts', label: 'Debts', icon: CreditCard },
  ] as const;

  return (
    <div className="relative min-h-screen flex flex-col md:flex-row text-[var(--text-primary)]">
      <AtmosphericBackdrop variant="sanctuary" />

      {/* Desktop Floating Frosted-Glass Sidebar */}
      <aside className="hidden md:flex md:w-[272px] md:shrink-0 md:p-4 md:sticky md:top-0 md:h-screen">
        <div className="atmosphere-glass flex flex-1 flex-col justify-between rounded-3xl px-4 py-5 overflow-y-auto">
          <div>
            {/* Sanctuary Brand Crest */}
            <Link href="/" className="flex items-center gap-3 px-2 mb-8 group">
              <div className="relative flex h-10 w-10 items-center justify-center rounded-2xl border border-[var(--border-subtle)] bg-[var(--accent-soft)] text-[var(--accent)] transition-transform duration-300 group-hover:scale-105">
                <Compass className="h-5 w-5" strokeWidth={1.75} />
              </div>
              <div className="leading-tight">
                <div className="font-heading text-[17px] font-semibold tracking-tight text-[var(--text-primary)]">
                  Owen&apos;s HQ
                </div>
                <div className="text-[11px] text-[var(--text-muted)]">Personal Sanctuary</div>
              </div>
            </Link>

            {/* Primary Spaces */}
            <div className="px-2.5 mb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--text-muted)]">
              Spaces
            </div>
            <nav className="space-y-1.5">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = isRouteActive(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`pressable flex items-center gap-3 rounded-2xl px-3 py-2.5 text-sm font-medium ${
                      active
                        ? 'bg-[var(--accent-soft)] text-[var(--accent)] border border-[var(--border-subtle)]'
                        : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface-subtle)] hover:text-[var(--text-primary)] border border-transparent'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" strokeWidth={active ? 2.2 : 1.8} />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>

            {/* Expanding Personal OS Modules */}
            <div className="mt-8">
              <div className="px-2.5 mb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--text-muted)]">
                Expanding Life OS
              </div>
              <div className="space-y-1">
                <div className="flex items-center justify-between rounded-2xl px-3 py-2 text-sm text-[var(--text-muted)] select-none">
                  <span className="flex items-center gap-3">
                    <Moon className="h-4 w-4 shrink-0 opacity-65" />
                    Focus &amp; Rhythm
                  </span>
                  <span className="rounded-full bg-[var(--bg-surface-subtle)] px-2 py-0.5 text-[10px]">
                    Soon
                  </span>
                </div>
                {upcomingModules.map((mod) => (
                  <div
                    key={mod.id}
                    className="flex items-center justify-between rounded-2xl px-3 py-2 text-sm text-[var(--text-muted)] select-none"
                  >
                    <span className="flex items-center gap-3">
                      <ModuleIcon name={mod.icon} className="h-4 w-4 shrink-0 opacity-65" />
                      {mod.name}
                    </span>
                    <span className="rounded-full bg-[var(--bg-surface-subtle)] px-2 py-0.5 text-[10px]">
                      Soon
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Sidebar Footer: MCP Status + Settings + Atmosphere Mode */}
          <div className="space-y-2.5 pt-4 border-t border-[var(--border-subtle)]">
            <Link
              href="/settings"
              className="pressable flex items-center gap-2.5 rounded-2xl bg-[var(--bg-surface-subtle)] border border-[var(--border-subtle)] px-3 py-2.5 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              <span
                className={`h-2 w-2 rounded-full shrink-0 ${
                  mcpConnectedCount > 0
                    ? 'bg-[var(--success)] animate-live-dot'
                    : 'bg-[var(--warning)]'
                }`}
              />
              <span className="truncate font-medium">
                {mcpConnectedCount > 0 ? 'Gemini MCP Live' : 'Connect Gemini MCP'}
              </span>
            </Link>

            <div className="flex items-center gap-1.5">
              <Link
                href="/settings"
                className={`pressable flex flex-1 items-center gap-2.5 rounded-2xl px-3 py-2.5 text-sm font-medium ${
                  isRouteActive('/settings')
                    ? 'bg-[var(--accent-soft)] text-[var(--accent)] border border-[var(--border-subtle)]'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface-subtle)] hover:text-[var(--text-primary)] border border-transparent'
                }`}
              >
                <Settings className="h-4 w-4 shrink-0" />
                Settings
              </Link>

              <button
                type="button"
                aria-label="Toggle atmosphere theme"
                title={isDark ? 'Switch to Morning Mist' : 'Switch to Midnight Sanctuary'}
                onClick={() => setTheme(isDark ? 'light' : 'dark')}
                className="pressable flex h-10 w-10 items-center justify-center rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </button>
            </div>

            <div className="flex items-center justify-between px-2.5 pt-1 text-[11px] text-[var(--text-muted)]">
              <span className="truncate max-w-[165px]" title={userEmail}>
                {userEmail}
              </span>
              <button
                type="button"
                onClick={handleSignOut}
                title="Sign out"
                className="p-1.5 rounded-lg hover:bg-[var(--bg-surface-subtle)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      </aside>

      {/* Mobile Web Top Bar */}
      <header className="md:hidden sticky top-0 z-30 px-4 pt-3 pb-2">
        <div className="atmosphere-glass flex items-center justify-between rounded-full px-4 py-2.5">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--accent-soft)] text-[var(--accent)]">
              <Compass className="h-4 w-4" />
            </div>
            <span className="font-heading text-sm font-semibold text-[var(--text-primary)]">
              Owen&apos;s HQ
            </span>
          </Link>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              aria-label="Toggle atmosphere theme"
              onClick={() => setTheme(isDark ? 'light' : 'dark')}
              className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)]"
            >
              {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <Link
              href="/settings"
              aria-label="Settings"
              className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)]"
            >
              <Settings className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 min-w-0 pb-28 md:pb-10">
        <div className="mx-auto max-w-[1260px] px-4 py-5 md:px-8 md:py-7">{children}</div>
      </main>

      {/* Mobile Web Detached Floating Glass Dock */}
      <nav className="md:hidden fixed bottom-3 inset-x-4 z-30">
        <div className="atmosphere-glass-elevated flex items-center justify-around rounded-full p-1.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = isRouteActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex flex-1 flex-col items-center gap-0.5 rounded-full py-2 text-[10.5px] font-semibold transition-colors ${
                  active
                    ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                    : 'text-[var(--text-muted)]'
                }`}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
