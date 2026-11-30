import type { FontSize, ThemeChoice } from '../types';

export const FONT_SIZE_CLASS: Record<FontSize, string> = {
  sm: 'text-[1.0625rem] leading-[1.7]',
  md: 'text-[1.2rem] leading-[1.72]',
  lg: 'text-[1.375rem] leading-[1.68]',
};

export const FONT_SIZE_LABEL: Record<FontSize, string> = {
  sm: 'S',
  md: 'M',
  lg: 'L',
};

export const THEME_LABEL: Record<ThemeChoice, string> = {
  system: 'Auto',
  dark: 'Midnight',
  paper: 'Paper',
};

export function cycleTheme(current: ThemeChoice): ThemeChoice {
  if (current === 'system') return 'dark';
  if (current === 'dark') return 'paper';
  return 'system';
}

export function cycleFontSize(current: FontSize): FontSize {
  if (current === 'sm') return 'md';
  if (current === 'md') return 'lg';
  return 'sm';
}
