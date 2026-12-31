'use client';

import { useState } from 'react';
import { Banknote, CreditCard, Handshake, Layers } from 'lucide-react';
import {
  formatDebtTypeLabel,
  type CardNetwork,
  type CardStyle,
  type DebtType,
} from '@superapp/core';

export const CARD_FINISH_PRESETS: Record<
  CardStyle,
  {
    label: string;
    bgClass: string;
    textClass: string;
    pillClass: string;
    chipClass: string;
    swatchBg: string;
  }
> = {
  slate_navy: {
    label: 'Slate Navy',
    bgClass: 'bg-gradient-to-br from-[#00324B] via-[#0B4664] to-[#002235]',
    textClass: 'text-white',
    pillClass: 'bg-white/15 text-white/95',
    chipClass: 'border-white/35 bg-white/15',
    swatchBg: '#00324B',
  },
  cobalt: {
    label: 'Royal Blue',
    bgClass: 'bg-gradient-to-br from-[#1946A8] via-[#1E56C5] to-[#12317A]',
    textClass: 'text-white',
    pillClass: 'bg-white/15 text-white/95',
    chipClass: 'border-white/35 bg-white/15',
    swatchBg: '#1D4ED8',
  },
  emerald: {
    label: 'Emerald',
    bgClass: 'bg-gradient-to-br from-[#0D5B3E] via-[#126F4C] to-[#083E29]',
    textClass: 'text-white',
    pillClass: 'bg-white/15 text-white/95',
    chipClass: 'border-white/35 bg-white/15',
    swatchBg: '#0F6B46',
  },
  teal: {
    label: 'Ocean Teal',
    bgClass: 'bg-gradient-to-br from-[#0E6B6E] via-[#128185] to-[#084A4D]',
    textClass: 'text-white',
    pillClass: 'bg-white/15 text-white/95',
    chipClass: 'border-white/35 bg-white/15',
    swatchBg: '#0D9488',
  },
  obsidian: {
    label: 'Obsidian',
    bgClass: 'bg-gradient-to-br from-[#23262A] via-[#181B1E] to-[#0E1012] border border-white/15',
    textClass: 'text-[#F1F3F5]',
    pillClass: 'bg-white/12 text-white/90',
    chipClass: 'border-white/30 bg-white/10',
    swatchBg: '#121417',
  },
  titanium: {
    label: 'Brushed Titanium',
    bgClass: 'bg-gradient-to-br from-[#5B6470] via-[#48505B] to-[#343B44]',
    textClass: 'text-white',
    pillClass: 'bg-white/15 text-white/95',
    chipClass: 'border-white/35 bg-white/15',
    swatchBg: '#525B66',
  },
  silver: {
    label: 'Pearl Silver',
    bgClass: 'bg-gradient-to-br from-[#ECEFF3] via-[#DFE4EB] to-[#CFD6E0] border border-[#C1C7CE]',
    textClass: 'text-[#1A1C1E]',
    pillClass: 'bg-[#1A1C1E]/10 text-[#1A1C1E]',
    chipClass: 'border-[#1A1C1E]/25 bg-[#1A1C1E]/8',
    swatchBg: '#D8DEE6',
  },
  gold: {
    label: 'Champagne Gold',
    bgClass: 'bg-gradient-to-br from-[#B8923A] via-[#C9A34A] to-[#8E6C22]',
    textClass: 'text-white',
    pillClass: 'bg-white/18 text-white',
    chipClass: 'border-white/40 bg-white/18',
    swatchBg: '#C49A3A',
  },
  amber: {
    label: 'Warm Bronze',
    bgClass: 'bg-gradient-to-br from-[#6D491B] via-[#835823] to-[#4B310F]',
    textClass: 'text-white',
    pillClass: 'bg-white/15 text-white/95',
    chipClass: 'border-white/35 bg-white/15',
    swatchBg: '#7D5725',
  },
  crimson: {
    label: 'Crimson Red',
    bgClass: 'bg-gradient-to-br from-[#981B22] via-[#B4232B] to-[#6E1117]',
    textClass: 'text-white',
    pillClass: 'bg-white/15 text-white/95',
    chipClass: 'border-white/35 bg-white/15',
    swatchBg: '#B91C1C',
  },
  rose: {
    label: 'Rose Berry',
    bgClass: 'bg-gradient-to-br from-[#9E2A6B] via-[#B5377D] to-[#741C4E]',
    textClass: 'text-white',
    pillClass: 'bg-white/15 text-white/95',
    chipClass: 'border-white/35 bg-white/15',
    swatchBg: '#BE185D',
  },
  plum: {
    label: 'Deep Plum',
    bgClass: 'bg-gradient-to-br from-[#41284E] via-[#533463] to-[#2C1A36]',
    textClass: 'text-white',
    pillClass: 'bg-white/15 text-white/95',
    chipClass: 'border-white/35 bg-white/15',
    swatchBg: '#4A2D59',
  },
};

function CardNetworkMark({ network }: { network: CardNetwork }) {
  if (network === 'none') return null;
  const labels: Record<Exclude<CardNetwork, 'none'>, string> = {
    visa: 'VISA',
    mastercard: 'MC',
    jcb: 'JCB',
    unionpay: 'UnionPay',
  };
  return (
    <span className="font-mono-code text-[10px] font-semibold tracking-wider opacity-85 uppercase">
      {labels[network]}
    </span>
  );
}

interface DebtCardArtworkProps {
  name: string;
  source: string;
  debtType: DebtType;
  cardStyle?: CardStyle;
  lastFour?: string | null;
  cardNetwork?: CardNetwork;
  compact?: boolean;
  interactive?: boolean;
}

/**
 * Minimalist banking card illustration with subtle 3D pointer tilt & dynamic specular sheen.
 */
export function DebtCardArtwork({
  name,
  source,
  debtType,
  cardStyle = 'slate_navy',
  lastFour,
  cardNetwork = 'none',
  compact = false,
  interactive = true,
}: DebtCardArtworkProps) {
  const finish = CARD_FINISH_PRESETS[cardStyle] ?? CARD_FINISH_PRESETS.slate_navy;
  const isPhysicalCard = debtType === 'credit_card' || debtType === 'cash_card';

  const [tilt, setTilt] = useState({ rotateX: 0, rotateY: 0, glareX: 50, glareY: 50, hovered: false });

  function handleMouseMove(e: React.MouseEvent<HTMLDivElement>) {
    if (!interactive) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    setTilt({
      rotateX: (0.5 - py) * 11,
      rotateY: (px - 0.5) * 14,
      glareX: Math.round(px * 100),
      glareY: Math.round(py * 100),
      hovered: true,
    });
  }

  function handleMouseLeave() {
    setTilt({ rotateX: 0, rotateY: 0, glareX: 50, glareY: 50, hovered: false });
  }

  return (
    <div style={{ perspective: '700px' }} className="shrink-0">
      <div
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        style={{
          transform: tilt.hovered
            ? `rotateX(${tilt.rotateX}deg) rotateY(${tilt.rotateY}deg) translateY(-2px)`
            : 'rotateX(0deg) rotateY(0deg) translateY(0px)',
          transition: tilt.hovered
            ? 'transform 90ms ease-out, box-shadow 200ms ease-out'
            : 'transform 360ms cubic-bezier(0.2, 0.8, 0.2, 1), box-shadow 260ms ease-out',
        }}
        className={`relative overflow-hidden rounded-xl select-none flex flex-col justify-between ${
          tilt.hovered ? 'shadow-lg' : 'shadow-sm'
        } ${finish.bgClass} ${finish.textClass} ${
          compact ? 'w-[176px] h-[108px] p-3' : 'w-[222px] h-[136px] p-3.5'
        }`}
      >
        {/* Dynamic interactive glare reflection */}
        <div
          aria-hidden="true"
          style={{
            opacity: tilt.hovered ? 1 : 0,
            background: `radial-gradient(circle at ${tilt.glareX}% ${tilt.glareY}%, rgba(255,255,255,0.22) 0%, rgba(255,255,255,0) 62%)`,
            transition: 'opacity 220ms ease-out',
          }}
          className="pointer-events-none absolute inset-0"
        />

        {/* Subtle geometric matte highlights */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-full bg-white/[0.06]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-6 -bottom-10 h-24 w-24 rounded-full bg-black/[0.08]"
        />

        {/* Top Row: Name + Type Pill */}
        <div className="relative flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[12px] font-semibold leading-tight truncate">{name}</div>
            <div className="text-[10px] opacity-75 truncate mt-0.5">{source}</div>
          </div>
          <span
            className={`shrink-0 rounded-full px-2 py-0.5 text-[9px] font-medium leading-none ${finish.pillClass}`}
          >
            {formatDebtTypeLabel(debtType)}
          </span>
        </div>

        {/* Bottom Row: EMV Chip / Account Icon + Masked Digits */}
        <div className="relative flex items-end justify-between gap-2">
          {isPhysicalCard ? (
            <div
              aria-hidden="true"
              className={`h-5 w-7 rounded-[4px] border flex flex-col justify-center gap-[2px] px-[3px] ${finish.chipClass}`}
            >
              <div className="h-[1px] w-full bg-current opacity-40" />
              <div className="h-[1px] w-full bg-current opacity-40" />
            </div>
          ) : (
            <div
              className={`flex h-6 w-6 items-center justify-center rounded-md ${finish.pillClass}`}
            >
              {debtType === 'installment' ? (
                <Layers className="h-3.5 w-3.5" />
              ) : (
                <Handshake className="h-3.5 w-3.5" />
              )}
            </div>
          )}

          <div className="flex flex-col items-end">
            <CardNetworkMark network={cardNetwork} />
            <div className="font-mono-code text-[11px] tracking-widest opacity-90 tabular-nums">
              {lastFour
                ? `•••• ${lastFour}`
                : isPhysicalCard
                  ? '•••• ••••'
                  : debtType.toUpperCase()}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Compact left-list mini account-type swatch matching Option B's Stitch design.
 */
export function DebtMiniSwatch({
  debtType,
  cardStyle = 'slate_navy',
}: {
  debtType: DebtType;
  cardStyle?: CardStyle;
}) {
  const finish = CARD_FINISH_PRESETS[cardStyle] ?? CARD_FINISH_PRESETS.slate_navy;

  if (debtType === 'credit_card') {
    return (
      <div
        className={`flex h-8 w-10 shrink-0 items-center justify-center rounded-md shadow-2xs transition-transform duration-150 group-hover:scale-105 ${finish.bgClass} ${finish.textClass}`}
      >
        <CreditCard className="h-3.5 w-3.5" />
      </div>
    );
  }
  if (debtType === 'cash_card') {
    return (
      <div
        className={`flex h-8 w-10 shrink-0 items-center justify-center rounded-md shadow-2xs transition-transform duration-150 group-hover:scale-105 ${finish.bgClass} ${finish.textClass}`}
      >
        <Banknote className="h-3.5 w-3.5" />
      </div>
    );
  }
  if (debtType === 'installment') {
    return (
      <div className="flex h-8 w-10 shrink-0 items-center justify-center rounded-md bg-[var(--hold-soft)] text-[var(--hold-soft-fg)] transition-transform duration-150 group-hover:scale-105">
        <Layers className="h-3.5 w-3.5" />
      </div>
    );
  }
  return (
    <div className="flex h-8 w-10 shrink-0 items-center justify-center rounded-md bg-[var(--bg-surface-muted)] text-[var(--text-secondary)] transition-transform duration-150 group-hover:scale-105">
      <Handshake className="h-3.5 w-3.5" />
    </div>
  );
}
