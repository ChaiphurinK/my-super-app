'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useTheme } from 'next-themes';
import { useEffect, useState } from 'react';
import {
  CreditCard,
  Home,
  LogOut,
  Moon,
  Repeat,
  Settings,
  Sun,
  Wallet,
} from 'lucide-react';
import { SUPERAPP_MODULES } from '@superapp/core';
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
      return <CreditCard className={className} />;
  }
}

export function AppShell({ children, userEmail, mcpConnectedCount }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const activeModules = SUPERAPP_MODULES.filter((m) => m.status === 'active');
  const upcomingModules = SUPERAPP_MODULES.filter((m) => m.status === 'coming_soon');

  async function handleSignOut() {
    const supabase = createBrowserSupabaseClient();
    await supabase.auth.signOut();
    router.push('/login');
    router.refresh();
  }

  function isRouteActive(href: string) {
    if (href === '/') return pathname === '/';
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  const isDark = mounted && theme === 'dark';

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Desktop Left Sidebar (240px per Stitch DESIGN.md) */}
      <aside className="hidden md:flex md:w-[240px] md:shrink-0 md:flex-col md:justify-between border-r border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-5 sticky top-0 h-screen">
        <div>
          {/* Brand Header */}
          <Link href="/" className="flex items-center gap-2.5 px-2.5 mb-7 group">
            <img
              src="/brand/logo.png"
              alt="Owen's HQ"
              width={34}
              height={34}
              className="h-[34px] w-[34px] rounded-lg shadow-xs ring-1 ring-black/10 dark:ring-white/10 transition-transform duration-150 group-hover:scale-105"
            />
            <div className="leading-tight">
              <div className="font-heading text-[15px] font-bold tracking-tight text-[var(--text-primary)]">
                Owen&apos;s HQ
              </div>
              <div className="text-[11px] text-[var(--text-muted)]">One-stop Super App</div>
            </div>
          </Link>

          {/* Primary Navigation */}
          <nav className="space-y-1">
            <Link
              href="/"
              className={`flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors duration-150 ${
                isRouteActive('/')
                  ? 'bg-[var(--accent-soft)] text-[var(--accent-soft-fg)]'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface-subtle)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Home className="h-4 w-4 shrink-0" />
              Home
            </Link>

            {activeModules.map((mod) => (
              <Link
                key={mod.id}
                href={mod.basePath}
                className={`flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors duration-150 ${
                  isRouteActive(mod.basePath)
                    ? 'bg-[var(--accent-soft)] text-[var(--accent-soft-fg)]'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface-subtle)] hover:text-[var(--text-primary)]'
                }`}
              >
                <ModuleIcon name={mod.icon} className="h-4 w-4 shrink-0" />
                {mod.name}
              </Link>
            ))}
          </nav>

          {/* Future Modular Everyday Slots */}
          <div className="mt-7">
            <div className="px-2.5 mb-2 text-[11px] font-medium tracking-wide text-[var(--text-muted)]">
              Everyday Modules
            </div>
            <div className="space-y-1">
              {upcomingModules.map((mod) => (
                <div
                  key={mod.id}
                  className="flex items-center justify-between rounded-lg px-2.5 py-2 text-sm text-[var(--text-muted)] select-none"
                >
                  <span className="flex items-center gap-2.5">
                    <ModuleIcon name={mod.icon} className="h-4 w-4 shrink-0 opacity-70" />
                    {mod.name}
                  </span>
                  <span className="text-[11px] opacity-70">Soon</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Sidebar Footer: MCP Status + Settings + Theme Toggle */}
        <div className="space-y-2 pt-4 border-t border-[var(--border-subtle)]">
          <Link
            href="/settings"
            className="flex items-center gap-2 rounded-lg bg-[var(--bg-surface-subtle)] px-2.5 py-2 text-xs text-[var(--text-secondary)] hover:bg-[var(--bg-surface-muted)] transition-colors"
          >
            <span
              className={`h-2 w-2 rounded-full shrink-0 ${
                mcpConnectedCount > 0 ? 'bg-[var(--success)] animate-live-dot' : 'bg-[var(--warning)]'
              }`}
            />
            <span className="truncate">
              {mcpConnectedCount > 0 ? 'Gemini MCP Connected' : 'Setup Gemini MCP'}
            </span>
          </Link>

          <div className="flex items-center justify-between gap-1">
            <Link
              href="/settings"
              className={`flex flex-1 items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors ${
                isRouteActive('/settings')
                  ? 'bg-[var(--accent-soft)] text-[var(--accent-soft-fg)]'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface-subtle)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Settings className="h-4 w-4 shrink-0" />
              Settings
            </Link>

            <button
              type="button"
              aria-label="Toggle color theme"
              onClick={() => setTheme(isDark ? 'light' : 'dark')}
              className="flex h-9 w-9 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-surface-subtle)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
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
              className="p-1 hover:text-[var(--text-primary)] transition-colors cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Top Bar */}
      <header className="md:hidden sticky top-0 z-30 flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3">
        <Link href="/" className="flex items-center gap-2">
          <img
            src="/brand/logo.png"
            alt="Owen's HQ"
            width={28}
            height={28}
            className="h-7 w-7 rounded-lg shadow-xs ring-1 ring-black/10 dark:ring-white/10"
          />
          <span className="font-heading text-sm font-bold text-[var(--text-primary)]">
            Owen&apos;s HQ
          </span>
        </Link>

        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-label="Toggle color theme"
            onClick={() => setTheme(isDark ? 'light' : 'dark')}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-subtle)] text-[var(--text-secondary)]"
          >
            {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
          <button
            type="button"
            aria-label="Sign out"
            onClick={handleSignOut}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-subtle)] text-[var(--text-secondary)]"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 min-w-0 pb-20 md:pb-8">
        <div className="mx-auto max-w-[1280px] px-4 py-5 md:px-8 md:py-6">{children}</div>
      </main>

      {/* Mobile Bottom Tab Bar */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 flex items-center justify-around border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-2">
        <Link
          href="/"
          className={`flex flex-col items-center gap-1 rounded-lg px-3 py-1 text-[11px] font-medium ${
            isRouteActive('/') ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]'
          }`}
        >
          <Home className="h-4 w-4" />
          Home
        </Link>
        <Link
          href="/debts"
          className={`flex flex-col items-center gap-1 rounded-lg px-3 py-1 text-[11px] font-medium ${
            isRouteActive('/debts') ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]'
          }`}
        >
          <CreditCard className="h-4 w-4" />
          Debts
        </Link>
        <Link
          href="/settings"
          className={`flex flex-col items-center gap-1 rounded-lg px-3 py-1 text-[11px] font-medium ${
            isRouteActive('/settings') ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]'
          }`}
        >
          <Settings className="h-4 w-4" />
          Settings
        </Link>
      </nav>
    </div>
  );
}
