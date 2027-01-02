import type { AccountColorToken } from '@superapp/core';

export const ACCOUNT_COLOR_STYLES: Record<
  AccountColorToken,
  { label: string; bgClass: string; swatch: string }
> = {
  slate_navy: {
    label: 'Midnight Slate',
    bgClass: 'bg-gradient-to-br from-[#0C2A42] via-[#144466] to-[#081B2C] border border-white/15',
    swatch: '#113A57',
  },
  emerald: {
    label: 'Boreal Emerald',
    bgClass: 'bg-gradient-to-br from-[#0B4C3B] via-[#126D54] to-[#073025] border border-white/15',
    swatch: '#0F6B50',
  },
  plum: {
    label: 'Twilight Plum',
    bgClass: 'bg-gradient-to-br from-[#452770] via-[#5A3491] to-[#2C184A] border border-white/15',
    swatch: '#502D82',
  },
  cobalt: {
    label: 'Deep Cobalt',
    bgClass: 'bg-gradient-to-br from-[#183E8F] via-[#2154B8] to-[#10275E] border border-white/15',
    swatch: '#1D4ED8',
  },
  gold: {
    label: 'Champagne Dusk',
    bgClass: 'bg-gradient-to-br from-[#AE8736] via-[#C69D48] to-[#7E5E1E] border border-white/15',
    swatch: '#C0963C',
  },
  crimson: {
    label: 'Velvet Crimson',
    bgClass: 'bg-gradient-to-br from-[#8B1E28] via-[#AD2733] to-[#5E1118] border border-white/15',
    swatch: '#A82430',
  },
  teal: {
    label: 'Glacier Teal',
    bgClass: 'bg-gradient-to-br from-[#0C565E] via-[#137780] to-[#07373D] border border-white/15',
    swatch: '#0D8A94',
  },
  amber: {
    label: 'Warm Bronze',
    bgClass: 'bg-gradient-to-br from-[#9E4D12] via-[#C26619] to-[#6E3309] border border-white/15',
    swatch: '#C26619',
  },
  rose: {
    label: 'Dusk Rose',
    bgClass: 'bg-gradient-to-br from-[#8F1D4E] via-[#B32663] to-[#691237] border border-white/15',
    swatch: '#B02561',
  },
  obsidian: {
    label: 'Obsidian Mist',
    bgClass: 'bg-gradient-to-br from-[#262E3B] via-[#181E28] to-[#0E1219] border border-white/15',
    swatch: '#1A202B',
  },
};
