// Nexa Hub v2 Theme System — Light Mode default + true Dark Mode toggle.
// Primary: high-contrast structural slate/button in BOTH modes (never flips meaning).
// Accent: warm Nairobi Amber/Orange (#EA580C light / #F97316 dark) for highlights & active states.
// Emerald: Trust Emerald strictly for Trusted Fund & Verification.

export type ThemeMode = 'light' | 'dark';

export interface Palette {
  mode: ThemeMode;
  bg: string;
  surface: string;
  surfaceMuted: string;
  surfaceElevated: string;
  text: string;
  textSecondary: string;
  textMuted: string;
  border: string;
  borderStrong: string;
  primary: string;
  primarySoft: string;
  primaryText: string;
  primaryFg: string;
  accent: string;
  accentSoft: string;
  emerald: string;
  emeraldSoft: string;
  emeraldText: string;
  danger: string;
  dangerSoft: string;
  navBg: string;
  navBorder: string;
  overlay: string;
}

export const LIGHT_PALETTE: Palette = {
  mode: 'light',
  bg: '#F8F7F4',
  surface: '#FFFFFF',
  surfaceMuted: '#EFECE6',
  surfaceElevated: '#FFFFFF',
  text: '#0F172A',
  textSecondary: '#475569',
  textMuted: '#64748B',
  border: '#E6E1D6',
  borderStrong: '#D1CBBF',
  primary: '#0F172A',
  primarySoft: '#F1F5F9',
  primaryText: '#0F172A',
  primaryFg: '#FFFFFF',
  accent: '#EA580C',
  accentSoft: '#FFF7ED',
  emerald: '#059669',
  emeraldSoft: '#ECFDF5',
  emeraldText: '#065F46',
  danger: '#DC2626',
  dangerSoft: '#FEF2F2',
  navBg: 'rgba(255,255,255,0.96)',
  navBorder: '#E2DDD2',
  overlay: 'rgba(15,23,42,0.58)',
};

export const DARK_PALETTE: Palette = {
  mode: 'dark',
  bg: '#0B1120',
  surface: '#151E32',
  surfaceMuted: '#1E293B',
  surfaceElevated: '#1C2740',
  text: '#F8FAFC',
  textSecondary: '#CBD5E1',
  textMuted: '#94A3B8',
  border: '#25324B',
  borderStrong: '#334155',
  primary: '#F1F5F9',
  primarySoft: '#1E293B',
  primaryText: '#F8FAFC',
  primaryFg: '#0F172A',
  accent: '#F97316',
  accentSoft: '#332011',
  emerald: '#10B981',
  emeraldSoft: '#063729',
  emeraldText: '#6EE7B7',
  danger: '#F87171',
  dangerSoft: '#3B1219',
  navBg: 'rgba(21,30,50,0.95)',
  navBorder: '#2C3B59',
  overlay: 'rgba(2,6,23,0.76)',
};

export const getPalette = (mode: ThemeMode): Palette =>
  mode === 'dark' ? DARK_PALETTE : LIGHT_PALETTE;

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 28,
};

export const Radii = {
  sm: 10,
  md: 14,
  lg: 18,
  xl: 24,
  pill: 999,
};

export const Typography = {
  name: { fontSize: 16, fontWeight: '800' as const, lineHeight: 21 },
  price: { fontSize: 17, fontWeight: '900' as const, lineHeight: 22 },
  body: { fontSize: 14, fontWeight: '500' as const, lineHeight: 20 },
  caption: { fontSize: 11.5, fontWeight: '600' as const, lineHeight: 15 },
};

export const Shadow = {
  shadowColor: '#000',
  shadowOpacity: 0.14,
  shadowRadius: 16,
  shadowOffset: { width: 0, height: 8 },
  elevation: 10,
};

export const getSurfaces = (palette: Palette) => ({
  paper: { backgroundColor: palette.bg },
  card: {
    backgroundColor: palette.surface,
    borderColor: palette.border,
    borderWidth: 1,
    borderRadius: Radii.lg,
  },
  glass: {
    backgroundColor: palette.navBg,
    borderColor: palette.navBorder,
    borderWidth: 1,
    ...Shadow,
  },
});

export const formatKES = (amount: number): string =>
  `KES ${amount.toLocaleString('en-KE')}`;
