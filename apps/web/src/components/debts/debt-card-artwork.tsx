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
    label: 'Midnight Slate',
    bgClass: 'bg-gradient-to-br from-[#0C2A42] via-[#134263] to-[#081B2C] border border-white/18',
    textClass: 'text-white',
    pillClass: 'bg-white/15 text-white/95',
    chipClass: 'border-white/35 bg-white/15',
    swatchBg: '#113A57',
  },
  cobalt: {
    label: 'Deep Cobalt',
    bgClass: 'bg-gradient-to-br from-[#183E8F] via-[#2154B8] to-[#10275E] border border-white/18',
    textClass: 'text-white',
    pillClass: 'bg-white/15 text-white/95',
    chipClass: 'border-white/35 bg-white/15',
    swatchBg: '#1D4ED8',
  },
  emerald: {
    label: 'Boreal Emerald',
    bgClass: 'bg-gradient-to-br from-[#0B4C3B] via-[#116B53] to-[#073025] border border-white/18',
    textClass: 'text-white',
    pillClass: 'bg-white/15 text-white/95',
    chipClass: 'border-white/35 bg-white/15',
    swatchBg: '#0F6B50',
  },
  teal: {
    label: 'Glacier Teal',
    bgClass: 'bg-gradient-to-br from-[#0C565E] via-[#137780] to-[#07373D] border border-white/18',
    textClass: 'text-white',
    pillClass: 'bg-white/15 text-white/95',
    chipClass: 'border-white/35 bg-white/15',
    swatchBg: '#0D8A94',
  },
  obsidian: {
    label: 'Obsidian Mist',
    bgClass: 'bg-gradient-to-br from-[#262E3B] via-[#181E28] to-[#0E1219] border border-white/18',
    textClass: 'text-[#F2F5FA]',
    pillClass: 'bg-white/12 text-white/90',
    chipClass: 'border-white/30 bg-white/10',
    swatchBg: '#1A202B',
  },
  titanium: {
    label: 'Brushed Titanium',
    bgClass: 'bg-gradient-to-br from-[#525D6D] via-[#3E4754] to-[#2C333D] border border-white/18',
    textClass: 'text-white',
    pillClass: 'bg-white/15 text-white/95',
    chipClass: 'border-white/35 bg-white/15',
    swatchBg: '#4E5968',
  },
  silver: {
    label: 'Pearl Frost',
    bgClass: 'bg-gradient-to-br from-[#F2F5F8] via-[#E3E9F0] to-[#D0DAE5] border border-[#102132]/15',
    textClass: 'text-[#102132]',
    pillClass: 'bg-[#102132]/10 text-[#102132]',
    chipClass: 'border-[#102132]/25 bg-[#102132]/8',
    swatchBg: '#D8E0EA',
  },
  gold: {
    label: 'Champagne Dusk',
    bgClass: 'bg-gradient-to-br from-[#AE8736] via-[#C69D48] to-[#7E5E1E] border border-white/20',
    textClass: 'text-white',
    pillClass: 'bg-white/18 text-white',
    chipClass: 'border-white/40 bg-white/18',
    swatchBg: '#C0963C',
  },
  amber: {
    label: 'Warm Bronze',
    bgClass: 'bg-gradient-to-br from-[#6B471C] via-[#855A24] to-[#472E10] border border-white/18',
    textClass: 'text-white',
    pillClass: 'bg-white/15 text-white/95',
    chipClass: 'border-white/35 bg-white/15',
    swatchBg: '#7F5624',
  },
  crimson: {
    label: 'Velvet Crimson',
    bgClass: 'bg-gradient-to-br from-[#8B1E28] via-[#AD2733] to-[#5E1118] border border-white/18',
    textClass: 'text-white',
    pillClass: 'bg-white/15 text-white/95',
    chipClass: 'border-white/35 bg-white/15',
    swatchBg: '#A82430',
  },
  rose: {
    label: 'Dusk Rose',
    bgClass: 'bg-gradient-to-br from-[#8F1D4E] via-[#B32663] to-[#691237] border border-white/18',
    textClass: 'text-white',
    pillClass: 'bg-white/15 text-white/95',
    chipClass: 'border-white/35 bg-white/15',
    swatchBg: '#B02561',
  },
  plum: {
    label: 'Twilight Plum',
    bgClass: 'bg-gradient-to-br from-[#452770] via-[#5A3491] to-[#2C184A] border border-white/18',
    textClass: 'text-white',
    pillClass: 'bg-white/15 text-white/95',
    chipClass: 'border-white/35 bg-white/15',
    swatchBg: '#502D82',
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
        className={`relative overflow-hidden rounded-2xl select-none flex flex-col justify-between ${
          tilt.hovered ? 'shadow-xl' : 'shadow-md'
        } ${finish.bgClass} ${finish.textClass} ${
          compact ? 'w-[178px] h-[110px] p-3.5' : 'w-[228px] h-[140px] p-4'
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
            <div className="font-heading text-[13px] font-semibold leading-tight truncate">{name}</div>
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
