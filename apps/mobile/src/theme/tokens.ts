import type { TextStyle } from 'react-native';
import type { AccountColorToken, CardStyle } from '@superapp/core';

export const FONTS = {
  serifRegular: 'Lora_400Regular',
  serifMedium: 'Lora_500Medium',
  serifSemiBold: 'Lora_600SemiBold',
  sansRegular: 'PlusJakartaSans_400Regular',
  sansMedium: 'PlusJakartaSans_500Medium',
  sansSemiBold: 'PlusJakartaSans_600SemiBold',
  sansBold: 'PlusJakartaSans_700Bold',
} as const;

export interface ThemePalette {
  mode: 'light' | 'dark';
  bgCanvas: string;
  skyGradient: [string, string, string];
  auroraPrimary: string;
  auroraSecondary: string;
  auroraWarm: string;
  bgSurface: string;
  bgSurfaceElevated: string;
  bgSurfaceSubtle: string;
  bgInput: string;
  glassRimTop: string;
  dockBg: string;
  dockBorder: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  borderSubtle: string;
  borderStrong: string;
  hairline: string;
  ripple: string;
  accent: string;
  accentFg: string;
  accentGlow: string;
  accentSoft: string;
  accentSoftFg: string;
  hold: string;
  holdSoft: string;
  holdSoftFg: string;
  success: string;
  successSoft: string;
  successSoftFg: string;
  warning: string;
  warningSoft: string;
  warningSoftFg: string;
  danger: string;
  dangerSoft: string;
  dangerSoftFg: string;
  info: string;
  infoSoft: string;
  infoSoftFg: string;
  overlay: string;
}

export const LIGHT_PALETTE: ThemePalette = {
  mode: 'light',
  bgCanvas: '#EEF3F8',
  skyGradient: ['#E4EEF8', '#F4F1EC', '#E9F0F6'],
  auroraPrimary: '#98C7E8',
  auroraSecondary: '#B5E1D6',
  auroraWarm: '#F3D4B0',
  bgSurface: 'rgba(255, 255, 255, 0.78)',
  bgSurfaceElevated: 'rgba(255, 255, 255, 0.94)',
  bgSurfaceSubtle: 'rgba(18, 52, 77, 0.06)',
  bgInput: 'rgba(255, 255, 255, 0.86)',
  glassRimTop: 'rgba(255, 255, 255, 0.98)',
  dockBg: 'rgba(255, 255, 255, 0.92)',
  dockBorder: 'rgba(18, 52, 77, 0.11)',
  textPrimary: '#0F2133',
  textSecondary: '#3E556B',
  textMuted: '#6D8196',
  borderSubtle: 'rgba(18, 52, 77, 0.10)',
  borderStrong: 'rgba(18, 52, 77, 0.20)',
  hairline: 'rgba(18, 52, 77, 0.08)',
  ripple: 'rgba(20, 58, 86, 0.08)',
  accent: '#143A56',
  accentFg: '#F7FBFF',
  accentGlow: 'rgba(20, 58, 86, 0.16)',
  accentSoft: 'rgba(20, 58, 86, 0.09)',
  accentSoftFg: '#103149',
  hold: '#9B6A26',
  holdSoft: 'rgba(155, 106, 38, 0.12)',
  holdSoftFg: '#694411',
  success: '#0E7B5B',
  successSoft: 'rgba(14, 123, 91, 0.11)',
  successSoftFg: '#074F3A',
  warning: '#9F6208',
  warningSoft: 'rgba(159, 98, 8, 0.12)',
  warningSoftFg: '#663E03',
  danger: '#BE3A3A',
  dangerSoft: 'rgba(190, 58, 58, 0.11)',
  dangerSoftFg: '#821E1E',
  info: '#1C5882',
  infoSoft: 'rgba(28, 88, 130, 0.11)',
  infoSoftFg: '#133F5E',
  overlay: 'rgba(11, 20, 34, 0.44)',
};

export const DARK_PALETTE: ThemePalette = {
  mode: 'dark',
  bgCanvas: '#070C17',
  skyGradient: ['#060A14', '#0D192E', '#081120'],
  auroraPrimary: '#246499',
  auroraSecondary: '#1B7B74',
  auroraWarm: '#8C6B42',
  bgSurface: 'rgba(17, 28, 48, 0.64)',
  bgSurfaceElevated: 'rgba(24, 39, 64, 0.88)',
  bgSurfaceSubtle: 'rgba(148, 184, 224, 0.10)',
  bgInput: 'rgba(9, 17, 32, 0.72)',
  glassRimTop: 'rgba(210, 232, 255, 0.18)',
  dockBg: 'rgba(11, 19, 35, 0.92)',
  dockBorder: 'rgba(186, 218, 255, 0.16)',
  textPrimary: '#F1F5FB',
  textSecondary: '#B3C2D6',
  textMuted: '#7B8FA9',
  borderSubtle: 'rgba(168, 202, 238, 0.12)',
  borderStrong: 'rgba(168, 202, 238, 0.24)',
  hairline: 'rgba(168, 202, 238, 0.10)',
  ripple: 'rgba(143, 211, 254, 0.14)',
  accent: '#8FD3FE',
  accentFg: '#051B2C',
  accentGlow: 'rgba(143, 211, 254, 0.26)',
  accentSoft: 'rgba(143, 211, 254, 0.14)',
  accentSoftFg: '#CBEAFF',
  hold: '#E8C284',
  holdSoft: 'rgba(232, 194, 132, 0.15)',
  holdSoftFg: '#F7DFB3',
  success: '#5EE6B8',
  successSoft: 'rgba(94, 230, 184, 0.14)',
  successSoftFg: '#B2F7DF',
  warning: '#F3C46E',
  warningSoft: 'rgba(243, 196, 110, 0.15)',
  warningSoftFg: '#FCE2AF',
  danger: '#F58989',
  dangerSoft: 'rgba(245, 137, 137, 0.15)',
  dangerSoftFg: '#FCCACA',
  info: '#93C5FD',
  infoSoft: 'rgba(147, 197, 253, 0.14)',
  infoSoftFg: '#DBEAFE',
  overlay: 'rgba(4, 7, 14, 0.72)',
};

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  gutter: 20,
  xl: 24,
  xxl: 32,
  dockClearance: 108,
} as const;

export const RADII = {
  input: 14,
  button: 16,
  card: 22,
  sheet: 28,
  dock: 28,
  pill: 999,
} as const;

export const TYPE: Record<
  'display' | 'hero' | 'title' | 'section' | 'body' | 'caption' | 'micro',
  TextStyle
> = {
  display: {
    fontFamily: FONTS.serifSemiBold,
    fontSize: 30,
    lineHeight: 38,
    letterSpacing: -0.4,
    includeFontPadding: false,
  },
  hero: {
    fontFamily: FONTS.sansBold,
    fontSize: 36,
    lineHeight: 42,
    letterSpacing: -1.0,
    includeFontPadding: false,
    fontVariant: ['tabular-nums'],
  },
  title: {
    fontFamily: FONTS.serifSemiBold,
    fontSize: 25,
    lineHeight: 32,
    letterSpacing: -0.3,
    includeFontPadding: false,
  },
  section: {
    fontFamily: FONTS.sansBold,
    fontSize: 15,
    lineHeight: 20,
    letterSpacing: -0.1,
    includeFontPadding: false,
  },
  body: {
    fontFamily: FONTS.sansMedium,
    fontSize: 15,
    lineHeight: 22,
    includeFontPadding: false,
  },
  caption: {
    fontFamily: FONTS.sansMedium,
    fontSize: 12.5,
    lineHeight: 17,
    includeFontPadding: false,
  },
  micro: {
    fontFamily: FONTS.sansBold,
    fontSize: 10.5,
    lineHeight: 14,
    letterSpacing: 0.9,
    includeFontPadding: false,
  },
};

export const ELEVATION = {
  card: {
    shadowColor: '#0A1C33',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 20,
    elevation: 3,
  },
  floating: {
    shadowColor: '#050F1E',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.24,
    shadowRadius: 24,
    elevation: 10,
  },
} as const;

export const ON_GRADIENT = {
  primary: '#FFFFFF',
  muted: 'rgba(255,255,255,0.74)',
  sheen: 'rgba(255,255,255,0.09)',
  rim: 'rgba(255,255,255,0.22)',
} as const;

export const CARD_FINISH_GRADIENTS: Record<
  CardStyle,
  { label: string; colors: [string, string, string]; textColor: string; swatch: string }
> = {
  slate_navy: {
    label: 'Midnight Slate',
    colors: ['#0C2A42', '#134263', '#081B2C'],
    textColor: '#FFFFFF',
    swatch: '#113A57',
  },
  cobalt: {
    label: 'Deep Cobalt',
    colors: ['#183E8F', '#2154B8', '#10275E'],
    textColor: '#FFFFFF',
    swatch: '#1D4ED8',
  },
  emerald: {
    label: 'Boreal Emerald',
    colors: ['#0B4C3B', '#116B53', '#073025'],
    textColor: '#FFFFFF',
    swatch: '#0F6B50',
  },
  teal: {
    label: 'Glacier Teal',
    colors: ['#0C565E', '#137780', '#07373D'],
    textColor: '#FFFFFF',
    swatch: '#0D8A94',
  },
  obsidian: {
    label: 'Obsidian Mist',
    colors: ['#262E3B', '#181E28', '#0E1219'],
    textColor: '#F2F5FA',
    swatch: '#1A202B',
  },
  titanium: {
    label: 'Brushed Titanium',
    colors: ['#525D6D', '#3E4754', '#2C333D'],
    textColor: '#FFFFFF',
    swatch: '#4E5968',
  },
  silver: {
    label: 'Pearl Frost',
    colors: ['#F2F5F8', '#E3E9F0', '#D0DAE5'],
    textColor: '#102132',
    swatch: '#D8E0EA',
  },
  gold: {
    label: 'Champagne Dusk',
    colors: ['#AE8736', '#C69D48', '#7E5E1E'],
    textColor: '#FFFFFF',
    swatch: '#C0963C',
  },
  amber: {
    label: 'Warm Bronze',
    colors: ['#6B471C', '#855A24', '#472E10'],
    textColor: '#FFFFFF',
    swatch: '#7F5624',
  },
  crimson: {
    label: 'Velvet Crimson',
    colors: ['#8B1E28', '#AD2733', '#5E1118'],
    textColor: '#FFFFFF',
    swatch: '#A82430',
  },
  rose: {
    label: 'Dusk Rose',
    colors: ['#8F1D4E', '#B32663', '#691237'],
    textColor: '#FFFFFF',
    swatch: '#B02561',
  },
  plum: {
    label: 'Twilight Plum',
    colors: ['#452770', '#5A3491', '#2C184A'],
    textColor: '#FFFFFF',
    swatch: '#502D82',
  },
};

export const ACCOUNT_COLOR_GRADIENTS: Record<
  AccountColorToken,
  { colors: [string, string, string]; swatch: string }
> = {
  slate_navy: { colors: ['#0C2A42', '#144466', '#081B2C'], swatch: '#113A57' },
  emerald: { colors: ['#0B4C3B', '#126D54', '#073025'], swatch: '#0F6B50' },
  plum: { colors: ['#452770', '#5A3491', '#2C184A'], swatch: '#502D82' },
  cobalt: { colors: ['#183E8F', '#2154B8', '#10275E'], swatch: '#1D4ED8' },
  gold: { colors: ['#AE8736', '#C69D48', '#7E5E1E'], swatch: '#C0963C' },
  crimson: { colors: ['#8B1E28', '#AD2733', '#5E1118'], swatch: '#A82430' },
  teal: { colors: ['#0C565E', '#137780', '#07373D'], swatch: '#0D8A94' },
  amber: { colors: ['#9E4D12', '#C26619', '#6E3309'], swatch: '#C26619' },
  rose: { colors: ['#8F1D4E', '#B32663', '#691237'], swatch: '#B02561' },
  obsidian: { colors: ['#262E3B', '#181E28', '#0E1219'], swatch: '#1A202B' },
};
