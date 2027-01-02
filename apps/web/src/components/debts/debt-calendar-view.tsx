'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { ArrowLeft, ChevronLeft, ChevronRight } from 'lucide-react';
import { formatCurrency, formatDayOrdinal } from '@superapp/core';
import type { DebtWithMetrics, UpcomingObligation } from '@superapp/db';

interface DebtCalendarViewProps {
  debts: DebtWithMetrics[];
  obligations: UpcomingObligation[];
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function DebtCalendarView({ debts, obligations }: DebtCalendarViewProps) {
  const now = new Date();
  const [year, setYear] = useState(now.getUTCFullYear());
  const [month, setMonth] = useState(now.getUTCMonth()); // 0-indexed

  const activeDebts = debts.filter((d) => d.status === 'active');

  const monthLabel = new Date(Date.UTC(year, month, 1)).toLocaleString('en-US', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });

  const daysGrid = useMemo(() => {
    const firstWeekday = new Date(Date.UTC(year, month, 1)).getUTCDay();
    const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
    const cells: Array<{ day: number | null }> = [];
    for (let i = 0; i < firstWeekday; i++) cells.push({ day: null });
    for (let d = 1; d <= daysInMonth; d++) cells.push({ day: d });
    return cells;
  }, [year, month]);

  const eventsByDay = useMemo(() => {
    const map = new Map<
      number,
      Array<{ debtId: string; name: string; type: 'due' | 'statement'; amount: number; currency: string }>
    >();
    const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();

    for (const d of activeDebts) {
      if (d.payment_due_day) {
        const clamped = Math.min(d.payment_due_day, daysInMonth);
        const list = map.get(clamped) ?? [];
        list.push({
          debtId: d.id,
          name: d.name,
          type: 'due',
          amount: d.estimatedMinimumPayment,
          currency: d.currency,
        });
        map.set(clamped, list);
      }
      if (d.statement_day) {
        const clamped = Math.min(d.statement_day, daysInMonth);
        const list = map.get(clamped) ?? [];
        list.push({
          debtId: d.id,
          name: d.name,
          type: 'statement',
          amount: d.current_balance,
          currency: d.currency,
        });
        map.set(clamped, list);
      }
    }
    return map;
  }, [activeDebts, year, month]);

  function prevMonth() {
    if (month === 0) {
      setYear((y) => y - 1);
      setMonth(11);
    } else {
      setMonth((m) => m - 1);
    }
  }

  function nextMonth() {
    if (month === 11) {
      setYear((y) => y + 1);
      setMonth(0);
    } else {
      setMonth((m) => m + 1);
    }
  }

  const totalMinimum = activeDebts.reduce((s, d) => s + d.estimatedMinimumPayment, 0);
  const currency = activeDebts[0]?.currency ?? 'THB';
  const upcomingDues = obligations.filter((o) => o.eventType === 'payment_due').slice(0, 8);

  return (
    <div className="space-y-5">
      <div className="animate-fade-up flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <Link
            href="/debts"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] mb-1.5 transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Debt Tracker
          </Link>
          <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--accent)] mb-1">
            Horizon
          </div>
          <h1 className="font-heading text-3xl font-semibold tracking-tight text-[var(--text-primary)]">
            Due-Date Calendar
          </h1>
          <p className="text-xs sm:text-sm text-[var(--text-muted)] mt-1">
            Statement closing dates, payment due dates, and monthly minimum schedule
          </p>
        </div>

        <div className="atmosphere-glass inline-flex items-center gap-1 rounded-full px-2 py-1 self-start">
          <button
            type="button"
            onClick={prevMonth}
            className="rounded-full p-2 hover:bg-[var(--bg-surface-subtle)] cursor-pointer transition-colors"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="min-w-[140px] text-center font-heading text-sm font-semibold">
            {monthLabel}
          </span>
          <button
            type="button"
            onClick={nextMonth}
            className="rounded-full p-2 hover:bg-[var(--bg-surface-subtle)] cursor-pointer transition-colors"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Main Monthly Grid */}
        <div className="lg:col-span-8 atmosphere-glass animate-fade-up rounded-3xl p-5 sm:p-6">
          <div className="flex items-center gap-4 text-xs text-[var(--text-muted)] mb-4">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[var(--warning)]" />
              Payment Due
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[var(--accent)]" />
              Statement Close
            </span>
          </div>

          <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-medium text-[var(--text-muted)] mb-2">
            {WEEKDAYS.map((w) => (
              <div key={w} className="py-1">
                {w}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {daysGrid.map((cell, idx) => {
              const events = cell.day ? eventsByDay.get(cell.day) ?? [] : [];
              const isToday =
                cell.day === now.getUTCDate() &&
                month === now.getUTCMonth() &&
                year === now.getUTCFullYear();

              return (
                <div
                  key={idx}
                  className={`min-h-[82px] rounded-lg border p-1.5 text-left ${
                    cell.day
                      ? isToday
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)]/25'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-surface)]'
                      : 'border-transparent bg-transparent'
                  }`}
                >
                  {cell.day && (
                    <>
                      <div className="text-[11px] font-mono-code font-medium text-[var(--text-secondary)]">
                        {cell.day}
                      </div>
                      <div className="mt-1 space-y-1">
                        {events.map((ev, eIdx) => (
                          <Link
                            key={`${ev.debtId}-${ev.type}-${eIdx}`}
                            href={`/debts/${ev.debtId}`}
                            className={`block truncate rounded px-1.5 py-0.5 text-[10px] font-medium ${
                              ev.type === 'due'
                                ? 'bg-[var(--warning-soft)] text-[var(--warning-soft-fg)]'
                                : 'bg-[var(--accent-soft)] text-[var(--accent-soft-fg)]'
                            }`}
                            title={`${ev.name} (${ev.type === 'due' ? 'Due' : 'Statement'})`}
                          >
                            {ev.name}
                          </Link>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Sticky Right Rail (inspired by Option C's clean summary rail) */}
        <div className="lg:col-span-4 space-y-4">
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-heading text-sm font-bold text-[var(--text-primary)]">
                Upcoming Due Dates
              </h2>
              <span className="text-xs text-[var(--text-muted)]">Next 30 days</span>
            </div>
            {upcomingDues.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)]">No upcoming payment dates.</p>
            ) : (
              <div className="space-y-2.5">
                {upcomingDues.map((ev) => (
                  <Link
                    key={`${ev.debtId}-${ev.date}`}
                    href={`/debts/${ev.debtId}`}
                    className="flex items-center justify-between gap-2 text-xs hover:opacity-80"
                  >
                    <div className="min-w-0">
                      <div className="font-medium text-[var(--text-primary)] truncate">
                        {ev.debtName}
                      </div>
                      <div className="font-mono-code text-[11px] text-[var(--text-muted)]">
                        {ev.date}
                      </div>
                    </div>
                    <div className="font-semibold tabular-nums text-[var(--text-primary)]">
                      {formatCurrency(ev.estimatedAmount, ev.currency)}
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
            <h2 className="font-heading text-sm font-bold text-[var(--text-primary)] mb-3">
              Statement Closing Dates
            </h2>
            <div className="space-y-2 text-xs">
              {activeDebts.filter((d) => d.statement_day).length === 0 ? (
                <p className="text-[var(--text-muted)]">No statement days configured.</p>
              ) : (
                activeDebts
                  .filter((d) => d.statement_day)
                  .map((d) => (
                    <div key={d.id} className="flex items-center justify-between">
                      <span className="text-[var(--text-primary)]">{d.name}</span>
                      <span className="font-mono-code text-[var(--text-muted)]">
                        {formatDayOrdinal(d.statement_day)} monthly
                      </span>
                    </div>
                  ))
              )}
            </div>
          </div>

          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
            <h2 className="font-heading text-sm font-bold text-[var(--text-primary)] mb-3">
              Monthly Minimum Breakdown
            </h2>
            <div className="space-y-2 text-xs tabular-nums">
              {activeDebts.map((d) => (
                <div key={d.id} className="flex items-center justify-between">
                  <span className="text-[var(--text-secondary)] truncate pr-2">{d.name}</span>
                  <span className="text-[var(--text-primary)] font-medium">
                    {formatCurrency(d.estimatedMinimumPayment, d.currency)}
                  </span>
                </div>
              ))}
              <div className="pt-2.5 mt-2.5 border-t border-[var(--border-subtle)] flex items-center justify-between font-bold text-sm">
                <span>Total Monthly Minimum</span>
                <span className="text-[var(--accent)]">
                  {formatCurrency(totalMinimum, currency)}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
