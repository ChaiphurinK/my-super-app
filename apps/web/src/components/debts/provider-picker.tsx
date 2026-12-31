'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Building2, Check, ChevronDown, Plus, Search } from 'lucide-react';
import {
  findProviderByName,
  getProvidersForDebtType,
  type CardStyle,
  type DebtType,
  type ThaiCardProvider,
} from '@superapp/core';

interface ProviderPickerProps {
  debtType: DebtType;
  value: string;
  customProviders?: string[];
  onChange: (providerName: string, suggestedStyle?: CardStyle) => void;
}

export function ProviderPicker({
  debtType,
  value,
  customProviders = [],
  onChange,
}: ProviderPickerProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [addingCustom, setAddingCustom] = useState(false);
  const [customInput, setCustomInput] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);

  const builtIn = useMemo(() => getProvidersForDebtType(debtType), [debtType]);

  // Deduplicate any custom sources from existing user accounts that aren't already in built-in list
  const savedCustom = useMemo(() => {
    const builtInLower = new Set(builtIn.map((p) => p.name.toLowerCase()));
    const seen = new Set<string>();
    const list: string[] = [];
    for (const raw of customProviders) {
      const trimmed = raw.trim();
      const lower = trimmed.toLowerCase();
      if (trimmed && !builtInLower.has(lower) && !seen.has(lower)) {
        seen.add(lower);
        list.push(trimmed);
      }
    }
    return list;
  }, [builtIn, customProviders]);

  const filteredBanks = useMemo(() => {
    const q = query.trim().toLowerCase();
    return builtIn.filter(
      (p) =>
        p.category === 'bank' &&
        (!q || p.name.toLowerCase().includes(q) || p.shortLabel.toLowerCase().includes(q)),
    );
  }, [builtIn, query]);

  const filteredNonBanks = useMemo(() => {
    const q = query.trim().toLowerCase();
    return builtIn.filter(
      (p) =>
        p.category === 'non_bank' &&
        (!q || p.name.toLowerCase().includes(q) || p.shortLabel.toLowerCase().includes(q)),
    );
  }, [builtIn, query]);

  const filteredCustom = useMemo(() => {
    const q = query.trim().toLowerCase();
    return savedCustom.filter((c) => !q || c.toLowerCase().includes(q));
  }, [savedCustom, query]);

  const matchedProvider: ThaiCardProvider | undefined = findProviderByName(value);

  useEffect(() => {
    function handleOutsideClick(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
        setAddingCustom(false);
      }
    }
    if (open) {
      document.addEventListener('mousedown', handleOutsideClick);
      return () => document.removeEventListener('mousedown', handleOutsideClick);
    }
  }, [open]);

  function handleSelectBuiltIn(provider: ThaiCardProvider) {
    onChange(provider.name, provider.suggestedCardStyle);
    setOpen(false);
    setQuery('');
    setAddingCustom(false);
  }

  function handleSelectCustom(name: string) {
    const trimmed = name.trim();
    if (!trimmed) return;
    onChange(trimmed);
    setOpen(false);
    setQuery('');
    setCustomInput('');
    setAddingCustom(false);
  }

  return (
    <div ref={containerRef} className="relative">
      {/* Picker Trigger */}
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="w-full flex items-center justify-between gap-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-left text-[var(--text-primary)] hover:border-[var(--accent)] focus:border-[var(--accent)] focus:outline-none transition-colors cursor-pointer"
      >
        <span className="flex items-center gap-2 min-w-0">
          {matchedProvider ? (
            <span
              style={{ backgroundColor: matchedProvider.accentColor }}
              className="inline-flex h-5 min-w-[38px] items-center justify-center rounded px-1.5 font-mono-code text-[9px] font-semibold text-white shrink-0"
            >
              {matchedProvider.shortLabel}
            </span>
          ) : (
            <Building2 className="h-4 w-4 text-[var(--text-muted)] shrink-0" />
          )}
          <span
            className={`truncate ${value ? 'text-[var(--text-primary)]' : 'text-[var(--text-muted)]'}`}
          >
            {value ||
              (debtType === 'cash_card'
                ? 'Select Thai bank or cash card issuer…'
                : 'Select Thai bank or card issuer…')}
          </span>
        </span>
        <ChevronDown
          className={`h-4 w-4 text-[var(--text-muted)] shrink-0 transition-transform duration-150 ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {/* Dropdown Popover */}
      {open && (
        <div className="animate-panel-in absolute z-40 mt-1.5 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-xl overflow-hidden">
          {/* Search Bar */}
          <div className="p-2 border-b border-[var(--border-subtle)]">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
              <input
                type="text"
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search KBank, SCB, KTC, Umay+…"
                className="w-full rounded-lg bg-[var(--bg-surface-subtle)] pl-8 pr-3 py-1.5 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
              />
            </div>
          </div>

          {/* Scrollable Provider List */}
          <div className="max-h-56 overflow-y-auto p-1.5 space-y-2">
            {filteredBanks.length > 0 && (
              <div>
                <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Thai Banks
                </div>
                {filteredBanks.map((p) => {
                  const isSelected = value.toLowerCase() === p.name.toLowerCase();
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => handleSelectBuiltIn(p)}
                      className={`w-full flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-xs transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-[var(--accent-soft)] text-[var(--accent-soft-fg)] font-medium'
                          : 'text-[var(--text-primary)] hover:bg-[var(--bg-surface-subtle)]'
                      }`}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <span
                          style={{ backgroundColor: p.accentColor }}
                          className="inline-flex h-5 min-w-[40px] items-center justify-center rounded px-1.5 font-mono-code text-[9px] font-semibold text-white shrink-0"
                        >
                          {p.shortLabel}
                        </span>
                        <span className="truncate">{p.name}</span>
                      </span>
                      {isSelected && <Check className="h-3.5 w-3.5 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            )}

            {filteredNonBanks.length > 0 && (
              <div>
                <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Card &amp; Cash Card Providers
                </div>
                {filteredNonBanks.map((p) => {
                  const isSelected = value.toLowerCase() === p.name.toLowerCase();
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => handleSelectBuiltIn(p)}
                      className={`w-full flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-xs transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-[var(--accent-soft)] text-[var(--accent-soft-fg)] font-medium'
                          : 'text-[var(--text-primary)] hover:bg-[var(--bg-surface-subtle)]'
                      }`}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <span
                          style={{ backgroundColor: p.accentColor }}
                          className="inline-flex h-5 min-w-[40px] items-center justify-center rounded px-1.5 font-mono-code text-[9px] font-semibold text-white shrink-0"
                        >
                          {p.shortLabel}
                        </span>
                        <span className="truncate">{p.name}</span>
                      </span>
                      {isSelected && <Check className="h-3.5 w-3.5 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            )}

            {filteredCustom.length > 0 && (
              <div>
                <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Your Saved Providers
                </div>
                {filteredCustom.map((name) => {
                  const isSelected = value.toLowerCase() === name.toLowerCase();
                  return (
                    <button
                      key={name}
                      type="button"
                      onClick={() => handleSelectCustom(name)}
                      className={`w-full flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-xs transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-[var(--accent-soft)] text-[var(--accent-soft-fg)] font-medium'
                          : 'text-[var(--text-primary)] hover:bg-[var(--bg-surface-subtle)]'
                      }`}
                    >
                      <span className="truncate">{name}</span>
                      {isSelected && <Check className="h-3.5 w-3.5 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            )}

            {filteredBanks.length === 0 &&
              filteredNonBanks.length === 0 &&
              filteredCustom.length === 0 && (
                <div className="px-3 py-4 text-center text-xs text-[var(--text-muted)]">
                  No matching provider. Add it below.
                </div>
              )}
          </div>

          {/* Add Custom Provider Footer */}
          <div className="border-t border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)]/60 p-2">
            {!addingCustom ? (
              <button
                type="button"
                onClick={() => {
                  setAddingCustom(true);
                  setCustomInput(query);
                }}
                className="w-full flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-[var(--accent)] hover:bg-[var(--accent-soft)]/50 transition-colors cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                {query.trim() ? `Add "${query.trim()}" as custom provider` : 'Add other / custom provider…'}
              </button>
            ) : (
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  autoFocus
                  value={customInput}
                  onChange={(e) => setCustomInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleSelectCustom(customInput);
                    }
                  }}
                  placeholder="Enter provider name…"
                  className="flex-1 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => handleSelectCustom(customInput)}
                  disabled={!customInput.trim()}
                  className="rounded-lg bg-[var(--accent)] px-3 py-1.5 text-xs font-medium text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] disabled:opacity-50 cursor-pointer"
                >
                  Use
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
