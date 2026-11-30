import { useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, Flame, Moon, Sparkles, Sun, Type, Upload } from 'lucide-react';
import { createStarterBook } from './data/starterBook';
import {
  ensurePersistentStorage,
  getAllBooks,
  getBookCards,
  saveBookWithCards,
  updateBookProgress,
} from './storage/db';
import { applyThemeToDocument, loadPrefs, savePrefs } from './storage/prefs';
import type { Book, ScrollCard, UserPrefs } from './types';
import {
  cycleFontSize,
  cycleTheme,
  FONT_SIZE_CLASS,
  FONT_SIZE_LABEL,
  THEME_LABEL,
} from './utils/themeTokens';

export function App() {
  const [prefs, setPrefs] = useState<UserPrefs>(() => loadPrefs());
  const [activeBook, setActiveBook] = useState<Book | null>(null);
  const [allCards, setAllCards] = useState<ScrollCard[]>([]);
  const [cardIndex, setCardIndex] = useState(0);
  const [isReady, setIsReady] = useState(false);
  const feedRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    applyThemeToDocument(prefs.theme);
  }, [prefs.theme]);

  useEffect(() => {
    let cancelled = false;

    async function bootstrap() {
      await ensurePersistentStorage();

      let books = await getAllBooks();
      if (books.length === 0) {
        const starter = createStarterBook();
        await saveBookWithCards(starter.book, starter.cards);
        books = [starter.book];
      }

      const preferred =
        books.find((b) => b.id === prefs.activeBookId) ?? books[0] ?? null;

      if (!preferred || cancelled) return;

      const loadedCards = await getBookCards(preferred.id);
      if (cancelled) return;

      setActiveBook(preferred);
      setAllCards(loadedCards);
      setCardIndex(Math.min(preferred.currentCardIndex, Math.max(0, loadedCards.length - 1)));
      setIsReady(true);

      if (prefs.activeBookId !== preferred.id) {
        const nextPrefs = { ...prefs, activeBookId: preferred.id };
        setPrefs(nextPrefs);
        savePrefs(nextPrefs);
      }
    }

    void bootstrap();
    return () => {
      cancelled = true;
    };
  }, []);

  const visibleCards = useMemo(() => {
    if (prefs.readingMode === 'flow') {
      return allCards.filter((card) => card.type !== 'reflection');
    }
    return allCards;
  }, [allCards, prefs.readingMode]);

  useEffect(() => {
    if (!isReady || !feedRef.current || visibleCards.length === 0) return;
    const targetIdx = Math.min(cardIndex, visibleCards.length - 1);
    feedRef.current.scrollTo({
      top: targetIdx * feedRef.current.clientHeight,
      behavior: 'auto',
    });
  }, [isReady, prefs.readingMode]);

  const updatePrefs = (updater: (prev: UserPrefs) => UserPrefs) => {
    setPrefs((prev) => {
      const next = updater(prev);
      savePrefs(next);
      return next;
    });
  };

  const currentCard = visibleCards[cardIndex];
  const progressPercent =
    visibleCards.length > 0 ? ((cardIndex + 1) / visibleCards.length) * 100 : 0;

  return (
    <div
      className="relative h-[100dvh] w-full overflow-hidden select-none"
      style={{ backgroundColor: 'var(--bg-canvas)', color: 'var(--text-primary)' }}
    >
      {/* Top slim bar */}
      <header className="safe-top pointer-events-none fixed inset-x-0 top-0 z-20 px-4">
        <div className="mx-auto flex max-w-xl items-center justify-between gap-2">
          <div
            className="pointer-events-auto flex min-h-10 max-w-[62%] items-center gap-2 rounded-full border px-3.5 py-1.5 backdrop-blur-md"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <BookOpen className="h-4 w-4 shrink-0" style={{ color: 'var(--accent)' }} />
            <span className="truncate text-xs font-semibold tracking-tight">
              {activeBook ? activeBook.title : 'Loading book...'}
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

      {/* Vertical Snap Feed */}
      <main
        ref={feedRef}
        className="snap-feed"
        tabIndex={0}
        aria-label={activeBook ? `${activeBook.title} reading feed` : 'Book reading feed'}
        onScroll={(e) => {
          const el = e.currentTarget;
          const idx = Math.round(el.scrollTop / Math.max(el.clientHeight, 1));
          if (idx !== cardIndex && idx >= 0 && idx < visibleCards.length) {
            setCardIndex(idx);
            const snappedCard = visibleCards[idx];
            if (activeBook && snappedCard) {
              void updateBookProgress(activeBook.id, snappedCard.index);
            }
          }
        }}
      >
        {visibleCards.map((card, index) => (
          <section
            key={card.id}
            className="snap-card flex items-center justify-center px-6 pr-18 sm:px-10"
            aria-label={`Card ${index + 1} of ${visibleCards.length}`}
          >
            <article className="mx-auto w-full max-w-[38rem]">
              <p
                className="mb-4 text-xs font-semibold tracking-wider uppercase"
                style={{ color: 'var(--accent)' }}
              >
                {card.type === 'milestone'
                  ? 'Milestone'
                  : card.type === 'reflection'
                    ? 'Quick Reflection • Swipe to skip'
                    : card.chapterTitle}
              </p>

              <p
                className={`reading-serif whitespace-pre-line select-text ${FONT_SIZE_CLASS[prefs.fontSize]}`}
              >
                {card.text}
              </p>

              <div
                className="mt-6 flex items-center gap-3 text-xs"
                style={{ color: 'var(--text-muted)' }}
              >
                <span>
                  Card {index + 1}/{visibleCards.length}
                </span>
                <span>•</span>
                <span>{card.wordCount} words</span>
                {currentCard?.id === card.id && index === 0 ? (
                  <>
                    <span>•</span>
                    <span>Swipe up</span>
                  </>
                ) : null}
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
