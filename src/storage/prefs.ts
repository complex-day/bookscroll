import type { ThemeChoice, UserPrefs } from '../types';

const PREFS_KEY = 'bookscroll:prefs';

export const DEFAULT_PREFS: UserPrefs = {
  theme: 'system',
  fontSize: 'md',
  readingMode: 'study',
  activeBookId: null,
};

/**
 * Applies the selected theme to `<meta name="color-scheme">` and `data-theme`
 * so native controls, scrollbars, and CSS tokens adapt immediately.
 */
export function applyThemeToDocument(theme: ThemeChoice): void {
  if (typeof document === 'undefined') return;
  const meta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]');
  const root = document.documentElement;

  if (theme === 'dark') {
    meta?.setAttribute('content', 'dark');
    root.dataset.theme = 'dark';
  } else if (theme === 'paper') {
    meta?.setAttribute('content', 'light');
    root.dataset.theme = 'paper';
  } else {
    meta?.setAttribute('content', 'light dark');
    delete root.dataset.theme;
  }
}

export function loadPrefs(): UserPrefs {
  if (typeof window === 'undefined') return DEFAULT_PREFS;
  try {
    const raw = window.localStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw) as Partial<UserPrefs>;
    return {
      theme:
        parsed.theme === 'dark' || parsed.theme === 'paper' || parsed.theme === 'system'
          ? parsed.theme
          : DEFAULT_PREFS.theme,
      fontSize:
        parsed.fontSize === 'sm' || parsed.fontSize === 'md' || parsed.fontSize === 'lg'
          ? parsed.fontSize
          : DEFAULT_PREFS.fontSize,
      readingMode:
        parsed.readingMode === 'flow' || parsed.readingMode === 'study'
          ? parsed.readingMode
          : DEFAULT_PREFS.readingMode,
      activeBookId: typeof parsed.activeBookId === 'string' ? parsed.activeBookId : null,
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

export function savePrefs(prefs: UserPrefs): void {
  applyThemeToDocument(prefs.theme);
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota or private-mode errors gracefully.
  }
}
