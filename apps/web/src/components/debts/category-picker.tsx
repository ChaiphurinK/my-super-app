'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Plus, Search, Tag } from 'lucide-react';
import {
  DEBT_TRANSACTION_CATEGORIES,
  findActivityCategory,
  type ActivityCategory,
} from '@superapp/core';

interface CategoryPickerProps {
  value: string;
  customCategories?: string[];
  onChange: (categoryName: string) => void;
}

export function CategoryPicker({
  value,
  customCategories = [],
  onChange,
}: CategoryPickerProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [addingCustom, setAddingCustom] = useState(false);
  const [customInput, setCustomInput] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);

  const savedCustom = useMemo(() => {
    const builtInLower = new Set(
      DEBT_TRANSACTION_CATEGORIES.map((c) => c.name.toLowerCase()),
    );
    const seen = new Set<string>();
    const list: string[] = [];
    for (const raw of customCategories) {
      const trimmed = raw.trim();
      const lower = trimmed.toLowerCase();
      if (trimmed && lower !== 'payment' && lower !== 'installment' && !builtInLower.has(lower) && !seen.has(lower)) {
        seen.add(lower);
        list.push(trimmed);
      }
    }
    return list;
  }, [customCategories]);

  const filteredSpending = useMemo(() => {
    const q = query.trim().toLowerCase();
    return DEBT_TRANSACTION_CATEGORIES.filter(
      (c) => c.group === 'spending' && (!q || c.name.toLowerCase().includes(q)),
    );
  }, [query]);

  const filteredBanking = useMemo(() => {
    const q = query.trim().toLowerCase();
    return DEBT_TRANSACTION_CATEGORIES.filter(
      (c) => c.group === 'banking' && (!q || c.name.toLowerCase().includes(q)),
    );
  }, [query]);

  const filteredCustom = useMemo(() => {
    const q = query.trim().toLowerCase();
    return savedCustom.filter((c) => !q || c.toLowerCase().includes(q));
  }, [savedCustom, query]);

  const matched: ActivityCategory | undefined = findActivityCategory(value);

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

  function selectCategory(name: string) {
    onChange(name);
    setOpen(false);
    setQuery('');
    setCustomInput('');
    setAddingCustom(false);
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="w-full flex items-center justify-between gap-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-left text-[var(--text-primary)] hover:border-[var(--accent)] focus:border-[var(--accent)] focus:outline-none transition-colors cursor-pointer"
      >
        <span className="flex items-center gap-2 min-w-0">
          {matched ? (
            <span
              style={{ backgroundColor: matched.dotColor }}
              className="h-2.5 w-2.5 rounded-full shrink-0"
            />
          ) : (
            <Tag className="h-3.5 w-3.5 text-[var(--text-muted)] shrink-0" />
          )}
          <span
            className={`truncate ${value ? 'text-[var(--text-primary)]' : 'text-[var(--text-muted)]'}`}
          >
            {value || 'Select category…'}
          </span>
        </span>
        <ChevronDown
          className={`h-4 w-4 text-[var(--text-muted)] shrink-0 transition-transform duration-150 ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && (
        <div className="animate-panel-in absolute z-40 mt-1.5 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-xl overflow-hidden">
          <div className="p-2 border-b border-[var(--border-subtle)]">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
              <input
                type="text"
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search category…"
                className="w-full rounded-lg bg-[var(--bg-surface-subtle)] pl-8 pr-3 py-1.5 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
              />
            </div>
          </div>

          <div className="max-h-52 overflow-y-auto p-1.5 space-y-2">
            {filteredSpending.length > 0 && (
              <div>
                <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Everyday Spending
                </div>
                {filteredSpending.map((c) => {
                  const isSelected = value.toLowerCase() === c.name.toLowerCase();
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => selectCategory(c.name)}
                      className={`w-full flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-xs transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-[var(--accent-soft)] text-[var(--accent-soft-fg)] font-medium'
                          : 'text-[var(--text-primary)] hover:bg-[var(--bg-surface-subtle)]'
                      }`}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <span
                          style={{ backgroundColor: c.dotColor }}
                          className="h-2 w-2 rounded-full shrink-0"
                        />
                        <span className="truncate">{c.name}</span>
                      </span>
                      {isSelected && <Check className="h-3.5 w-3.5 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            )}

            {filteredBanking.length > 0 && (
              <div>
                <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Card &amp; Banking
                </div>
                {filteredBanking.map((c) => {
                  const isSelected = value.toLowerCase() === c.name.toLowerCase();
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => selectCategory(c.name)}
                      className={`w-full flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-xs transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-[var(--accent-soft)] text-[var(--accent-soft-fg)] font-medium'
                          : 'text-[var(--text-primary)] hover:bg-[var(--bg-surface-subtle)]'
                      }`}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <span
                          style={{ backgroundColor: c.dotColor }}
                          className="h-2 w-2 rounded-full shrink-0"
                        />
                        <span className="truncate">{c.name}</span>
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
                  Your Custom Categories
                </div>
                {filteredCustom.map((name) => {
                  const isSelected = value.toLowerCase() === name.toLowerCase();
                  return (
                    <button
                      key={name}
                      type="button"
                      onClick={() => selectCategory(name)}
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

            {filteredSpending.length === 0 &&
              filteredBanking.length === 0 &&
              filteredCustom.length === 0 && (
                <div className="px-3 py-4 text-center text-xs text-[var(--text-muted)]">
                  No matching category. Add it below.
                </div>
              )}
          </div>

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
                {query.trim() ? `Add "${query.trim()}" as category` : 'Add custom category…'}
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
                      if (customInput.trim()) selectCategory(customInput.trim());
                    }
                  }}
                  placeholder="Enter category name…"
                  className="flex-1 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (customInput.trim()) selectCategory(customInput.trim());
                  }}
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
