import { useEffect, useState } from 'react';
import { BookOpen, Flame, Moon, Sparkles, Sun, Type, Upload } from 'lucide-react';
import { applyThemeToDocument, loadPrefs, savePrefs } from './storage/prefs';
import type { UserPrefs } from './types';
import {
  cycleFontSize,
  cycleTheme,
  FONT_SIZE_CLASS,
  FONT_SIZE_LABEL,
  THEME_LABEL,
} from './utils/themeTokens';

const PREVIEW_CARDS = [
  {
    id: 'preview-1',
    chapter: 'Welcome to Bookscroll',
    text: 'Every time you wait for an AI agent, build, or deploy, your thumb reaches for a feed. Bookscroll turns that exact muscle memory into bite-sized book reading — one calm, focused card at a time.',
    wordCount: 35,
  },
  {
    id: 'preview-2',
    chapter: 'Zero-Friction Design',
    text: 'No login walls. No overwhelming 400-word pages. Your books stay local on your phone, split cleanly at sentence boundaries so you never lose the thread.',
    wordCount: 25,
  },
];

export function App() {
  const [prefs, setPrefs] = useState<UserPrefs>(() => loadPrefs());
  const [cardIndex, setCardIndex] = useState(0);

  useEffect(() => {
    applyThemeToDocument(prefs.theme);
  }, [prefs.theme]);

  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === 'bookscroll:prefs') {
        const next = loadPrefs();
        setPrefs(next);
        applyThemeToDocument(next.theme);
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const updatePrefs = (updater: (prev: UserPrefs) => UserPrefs) => {
    setPrefs((prev) => {
      const next = updater(prev);
      savePrefs(next);
      return next;
    });
  };

  const progressPercent = ((cardIndex + 1) / PREVIEW_CARDS.length) * 100;

  return (
    <div
      className="relative h-[100dvh] w-full overflow-hidden select-none"
      style={{ backgroundColor: 'var(--bg-canvas)', color: 'var(--text-primary)' }}
    >
      {/* Top slim bar */}
      <header className="safe-top pointer-events-none fixed inset-x-0 top-0 z-20 px-4">
        <div className="mx-auto flex max-w-xl items-center justify-between gap-2">
          <div
            className="pointer-events-auto flex min-h-10 items-center gap-2 rounded-full border px-3.5 py-1.5 backdrop-blur-md"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <BookOpen className="h-4 w-4 shrink-0" style={{ color: 'var(--accent)' }} />
            <span className="truncate text-xs font-semibold tracking-tight">
              Bookscroll Shell • M1
            </span>
          </div>

          <button
            type="button"
            onClick={() =>
              updatePrefs((p) => ({
                ...p,
                readingMode: p.readingMode === 'flow' ? 'study' : 'flow',
              }))
            }
            className="pointer-events-auto flex min-h-11 items-center gap-1.5 rounded-full border px-3.5 text-xs font-medium backdrop-blur-md transition-opacity active:opacity-80"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-subtle)',
            }}
            aria-label={`Reading mode: ${prefs.readingMode === 'flow' ? 'Flow Mode' : 'Active Study Mode'}. Tap to switch.`}
          >
            <Sparkles className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
            <span>{prefs.readingMode === 'flow' ? 'Flow Mode' : 'Study Mode'}</span>
          </button>
        </div>

        {/* Thin progress line */}
        <div
          className="mx-auto mt-2.5 h-0.5 max-w-xl overflow-hidden rounded-full"
          style={{ backgroundColor: 'var(--border-subtle)' }}
          aria-hidden="true"
        >
          <div
            className="h-full transition-[width] duration-200"
            style={{ width: `${progressPercent}%`, backgroundColor: 'var(--accent)' }}
          />
        </div>
      </header>

      {/* Vertical Snap Scroll Preview */}
      <main
        className="snap-feed"
        tabIndex={0}
        aria-label="Book reading feed"
        onScroll={(e) => {
          const el = e.currentTarget;
          const idx = Math.round(el.scrollTop / Math.max(el.clientHeight, 1));
          if (idx !== cardIndex && idx >= 0 && idx < PREVIEW_CARDS.length) {
            setCardIndex(idx);
          }
        }}
      >
        {PREVIEW_CARDS.map((card, index) => (
          <section
            key={card.id}
            className="snap-card flex items-center justify-center px-6 pr-18 sm:px-10"
            aria-label={`Card ${index + 1} of ${PREVIEW_CARDS.length}`}
          >
            <article className="mx-auto w-full max-w-[38rem]">
              <p
                className="mb-4 text-xs font-semibold tracking-wider uppercase"
                style={{ color: 'var(--accent)' }}
              >
                {card.chapter}
              </p>
              <p className={`reading-serif select-text ${FONT_SIZE_CLASS[prefs.fontSize]}`}>
                {card.text}
              </p>
              <div
                className="mt-6 flex items-center gap-3 text-xs"
                style={{ color: 'var(--text-muted)' }}
              >
                <span>
                  Card {index + 1}/{PREVIEW_CARDS.length}
                </span>
                <span>•</span>
                <span>{card.wordCount} words</span>
                <span>•</span>
                <span>Swipe up</span>
              </div>
            </article>
          </section>
        ))}
      </main>

      {/* Bottom-right thumb-reachable action rail */}
      <aside
        className="safe-bottom fixed right-3 bottom-4 z-20 flex flex-col items-center gap-3"
        aria-label="Quick reading controls"
      >
        <button
          type="button"
          onClick={() => updatePrefs((p) => ({ ...p, theme: cycleTheme(p.theme) }))}
          className="flex h-12 w-12 flex-col items-center justify-center rounded-full border backdrop-blur-md transition-transform active:scale-95"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-subtle)',
          }}
          aria-label={`Theme: ${THEME_LABEL[prefs.theme]}. Tap to switch.`}
          title={`Theme: ${THEME_LABEL[prefs.theme]}`}
        >
          {prefs.theme === 'paper' ? (
            <Sun className="h-4 w-4" style={{ color: 'var(--accent)' }} />
          ) : (
            <Moon className="h-4 w-4" style={{ color: 'var(--accent)' }} />
          )}
          <span className="text-[10px] leading-tight" style={{ color: 'var(--text-muted)' }}>
            {THEME_LABEL[prefs.theme]}
          </span>
        </button>

        <button
          type="button"
          onClick={() => updatePrefs((p) => ({ ...p, fontSize: cycleFontSize(p.fontSize) }))}
          className="flex h-12 w-12 flex-col items-center justify-center rounded-full border backdrop-blur-md transition-transform active:scale-95"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-subtle)',
          }}
          aria-label={`Font size: ${FONT_SIZE_LABEL[prefs.fontSize]}. Tap to cycle.`}
          title={`Font size: ${FONT_SIZE_LABEL[prefs.fontSize]}`}
        >
          <Type className="h-4 w-4" />
          <span className="text-[10px] leading-tight" style={{ color: 'var(--text-muted)' }}>
            {FONT_SIZE_LABEL[prefs.fontSize]}
          </span>
        </button>

        <div
          className="flex h-12 w-12 flex-col items-center justify-center rounded-full border opacity-60 backdrop-blur-md"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-subtle)',
          }}
          title="Upload & Library coming in M4/M5"
          aria-label="Upload coming in Milestone 4"
        >
          <Upload className="h-4 w-4" />
          <span className="text-[10px] leading-tight" style={{ color: 'var(--text-muted)' }}>
            M4
          </span>
        </div>

        <div
          className="flex h-12 w-12 flex-col items-center justify-center rounded-full border opacity-60 backdrop-blur-md"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-subtle)',
          }}
          title="Sprint timer coming in M5"
          aria-label="Sprint timer coming in Milestone 5"
        >
          <Flame className="h-4 w-4" />
          <span className="text-[10px] leading-tight" style={{ color: 'var(--text-muted)' }}>
            M5
          </span>
        </div>
      </aside>
    </div>
  );
}

export default App;
