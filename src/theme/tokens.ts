import type { TextStyle } from 'react-native';

/** Values from design.md. Components read from here rather than using literals. */
export const color = {
  background: '#101213',
  surface: '#1A1E20',
  raised: '#282D30',
  atmospheric: '#8B9395',
  text: '#F1F3F2',
  textSecondary: '#B5BDBF',
  silver: '#E0E3E2',
  pulse: '#F5E5EE',
  outline: '#3D4548',
  /** Meets 3:1 on background, for control edges. `outline` is decorative only. */
  outlineStrong: '#737D80',
  onLight: '#101213',
  success: '#91D5B2',
  warning: '#F0CB88',
  error: '#F4A3A3',
} as const;

export const space = { xs: 4, s: 8, m: 12, l: 16, xl: 20, xxl: 24, x3: 32, x4: 40, x5: 48, x6: 64 } as const;
export const radius = { small: 8, input: 12, panel: 16, immersive: 24, pill: 999 } as const;
export const motion = { press: 100, control: 160, entrance: 240, screen: 320, reveal: 700 } as const;
export const target = 44;

export const font = {
  display: 'SpaceGrotesk_500Medium',
  title: 'SpaceGrotesk_600SemiBold',
  body: 'Inter_400Regular',
  control: 'Inter_600SemiBold',
  mono: 'IBMPlexMono_400Regular',
  /** Only for the "for mom" note in the wordmark. */
  script: 'Caveat_500Medium',
} as const;

export const type = {
  display: { fontFamily: font.display, fontSize: 44, lineHeight: 48, letterSpacing: -1 },
  title: { fontFamily: font.title, fontSize: 32, lineHeight: 38, letterSpacing: -0.5 },
  section: { fontFamily: font.title, fontSize: 22, lineHeight: 28 },
  body: { fontFamily: font.body, fontSize: 16, lineHeight: 24 },
  control: { fontFamily: font.control, fontSize: 15, lineHeight: 20 },
  supporting: { fontFamily: font.body, fontSize: 14, lineHeight: 20 },
  meta: { fontFamily: font.mono, fontSize: 12, lineHeight: 16, fontVariant: ['tabular-nums'] },
} satisfies Record<string, TextStyle>;
