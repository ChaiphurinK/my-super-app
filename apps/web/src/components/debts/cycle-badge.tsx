'use client';

import type { CycleStatus } from '@superapp/core';

interface CycleBadgeProps {
  status: CycleStatus;
  daysUntilDue?: number | null;
}

export function CycleBadge({ status, daysUntilDue }: CycleBadgeProps) {
  let label = 'Active';
  let classes = 'bg-[var(--info-soft)] text-[var(--info-soft-fg)]';

  switch (status) {
    case 'paid':
      label = 'Paid';
      classes = 'bg-[var(--success-soft)] text-[var(--success-soft-fg)]';
      break;
    case 'overdue':
      label =
        daysUntilDue !== null && daysUntilDue !== undefined && daysUntilDue < 0
          ? `Overdue ${Math.abs(daysUntilDue)}d`
          : 'Overdue';
      classes = 'bg-[var(--danger-soft)] text-[var(--danger-soft-fg)]';
      break;
    case 'due_soon':
      label =
        daysUntilDue !== null && daysUntilDue !== undefined
          ? daysUntilDue === 0
            ? 'Due today'
            : `Due in ${daysUntilDue}d`
          : 'Due soon';
      classes = 'bg-[var(--warning-soft)] text-[var(--warning-soft-fg)]';
      break;
    case 'partial':
      label = 'Partial';
      classes = 'bg-[var(--warning-soft)] text-[var(--warning-soft-fg)]';
      break;
    case 'upcoming':
      label = 'Upcoming';
      classes = 'bg-[var(--info-soft)] text-[var(--info-soft-fg)]';
      break;
    case 'inactive':
      label = 'Closed';
      classes = 'bg-[var(--bg-surface-muted)] text-[var(--text-muted)]';
      break;
  }

  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium leading-tight whitespace-nowrap ${classes}`}
    >
      {label}
    </span>
  );
}
