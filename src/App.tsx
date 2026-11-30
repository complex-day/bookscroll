import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  BookOpen,
  Flame,
  Moon,
  Sparkles,
  Sun,
  Type,
  Upload,
} from 'lucide-react';
import { SnapFeed } from './components/SnapFeed';
import { UploadSheet } from './components/UploadSheet';
import { createStarterBook } from './data/starterBook';
import {
  ensurePersistentStorage,
  getAllBooks,
  getAllHighlights,
  getBookCards,
  recordCardRead,
  saveBookWithCards,
  toggleHighlight,
  updateBookProgress,
  updateCardSelection,
} from './storage/db';
import { applyThemeToDocument, loadPrefs, savePrefs } from './storage/prefs';
import type { Book, Highlight, ScrollCard, UserPrefs } from './types';
import {
  cycleFontSize,
  cycleTheme,
  FONT_SIZE_LABEL,
  THEME_LABEL,
} from './utils/themeTokens';

export function App() {
  const [prefs, setPrefs] = useState<UserPrefs>(() => loadPrefs());
  const [activeBook, setActiveBook] = useState<Book | null>(null);
  const [allCards, setAllCards] = useState<ScrollCard[]>([]);
  const [highlights, setHighlights] = useState<Highlight[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [jumpNonce, setJumpNonce] = useState(0);
  const [uploadOpen, setUploadOpen] = useState(false);
  const seenCardIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    applyThemeToDocument(prefs.theme);
  }, [prefs.theme]);

  useEffect(() => {
    let cancelled = false;

    async function bootstrap() {
      await ensurePersistentStorage();

      let [books, savedHighlights] = await Promise.all([
        getAllBooks(),
        getAllHighlights(),
      ]);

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
      setHighlights(savedHighlights);

      const initialVisible =
        prefs.readingMode === 'flow'
          ? loadedCards.filter((c) => c.type !== 'reflection')
          : loadedCards;
      const targetIdx = initialVisible.findIndex(
        (c) => c.index >= preferred.currentCardIndex,
      );
      setActiveIndex(targetIdx >= 0 ? targetIdx : 0);
      setJumpNonce((n) => n + 1);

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

  const highlightedCardIds = useMemo(
    () => new Set(highlights.map((h) => h.cardId)),
    [highlights],
  );

  const updatePrefs = useCallback((updater: (prev: UserPrefs) => UserPrefs) => {
    setPrefs((prev) => {
      const next = updater(prev);
      savePrefs(next);
      return next;
    });
  }, []);

  const handleToggleReadingMode = useCallback(() => {
    const currentCard = visibleCards[activeIndex];
    updatePrefs((prev) => {
      const nextMode = prev.readingMode === 'flow' ? 'study' : 'flow';
      const nextVisible =
        nextMode === 'flow'
          ? allCards.filter((c) => c.type !== 'reflection')
          : allCards;
      if (currentCard) {
        const mappedIdx = nextVisible.findIndex((c) => c.index >= currentCard.index);
        setActiveIndex(mappedIdx >= 0 ? mappedIdx : Math.max(0, nextVisible.length - 1));
        setJumpNonce((n) => n + 1);
      }
      return { ...prev, readingMode: nextMode };
    });
  }, [activeIndex, allCards, updatePrefs, visibleCards]);

  const handleActiveIndexChange = useCallback(
    (nextIdx: number) => {
      setActiveIndex(nextIdx);
      const card = visibleCards[nextIdx];
      if (!activeBook || !card) return;

      void updateBookProgress(activeBook.id, card.index);

      if (!seenCardIdsRef.current.has(card.id)) {
        seenCardIdsRef.current.add(card.id);
        if (nextIdx > 0) {
          void recordCardRead();
        }
      }
    },
    [activeBook, visibleCards],
  );

  const handleSelectReflection = useCallback(async (cardId: string, option: string) => {
    setAllCards((prev) =>
      prev.map((c) => (c.id === cardId ? { ...c, selectedOption: option } : c)),
    );
    await updateCardSelection(cardId, option);
  }, []);

  const handleToggleHighlight = useCallback(
    async (card: ScrollCard) => {
      if (card.type !== 'paragraph') return;
      const highlightId = `hl-${card.id}`;
      const added = await toggleHighlight({
        id: highlightId,
        bookId: card.bookId,
        cardId: card.id,
        text: card.text,
        createdAt: Date.now(),
      });

      setHighlights((prev) => {
        if (added) {
          return [
            {
              id: highlightId,
              bookId: card.bookId,
              cardId: card.id,
              text: card.text,
              createdAt: Date.now(),
            },
            ...prev.filter((h) => h.id !== highlightId),
          ];
        }
        return prev.filter((h) => h.id !== highlightId);
      });
    },
    [],
  );

  const handleBookCreated = useCallback(
    (book: Book, cards: ScrollCard[]) => {
      setActiveBook(book);
      setAllCards(cards);
      setActiveIndex(0);
      setJumpNonce((n) => n + 1);
      updatePrefs((prev) => ({ ...prev, activeBookId: book.id }));
    },
    [updatePrefs],
  );

  const currentCard = visibleCards[activeIndex];
  const isCurrentHighlighted = currentCard ? highlightedCardIds.has(currentCard.id) : false;
  const progressPercent =
    visibleCards.length > 0 ? ((activeIndex + 1) / visibleCards.length) * 100 : 0;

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
            onClick={handleToggleReadingMode}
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

      {/* Virtualized Vertical Snap Feed */}
      <SnapFeed
        bookTitle={activeBook?.title ?? 'Bookscroll'}
        cards={visibleCards}
        activeIndex={activeIndex}
        jumpNonce={jumpNonce}
        fontSize={prefs.fontSize}
        highlightedIds={highlightedCardIds}
        onActiveIndexChange={handleActiveIndexChange}
        onSelectReflection={handleSelectReflection}
        onToggleHighlight={handleToggleHighlight}
      />

      {/* Bottom-right thumb-reachable action rail */}
      <aside
        className="safe-bottom fixed right-3 bottom-4 z-20 flex flex-col items-center gap-3"
        aria-label="Quick reading controls"
      >
        <button
          type="button"
          disabled={!currentCard || currentCard.type !== 'paragraph'}
          onClick={() => currentCard && void handleToggleHighlight(currentCard)}
          className="flex h-12 w-12 flex-col items-center justify-center rounded-full border backdrop-blur-md transition-transform active:scale-95 disabled:opacity-40"
          style={{
            backgroundColor: isCurrentHighlighted ? 'var(--accent)' : 'var(--bg-elevated)',
            borderColor: isCurrentHighlighted ? 'var(--accent)' : 'var(--border-subtle)',
            color: isCurrentHighlighted ? 'var(--accent-contrast)' : 'var(--text-primary)',
          }}
          aria-label={isCurrentHighlighted ? 'Remove highlight' : 'Save highlight'}
          aria-pressed={isCurrentHighlighted}
          title="Save / Highlight (H)"
        >
          <Bookmark className={`h-4 w-4 ${isCurrentHighlighted ? 'fill-current' : ''}`} />
          <span
            className="text-[10px] leading-tight"
            style={{
              color: isCurrentHighlighted ? 'var(--accent-contrast)' : 'var(--text-muted)',
            }}
          >
            {isCurrentHighlighted ? 'Saved' : 'Save'}
          </span>
        </button>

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

        <button
          type="button"
          onClick={() => setUploadOpen(true)}
          className="flex h-12 w-12 flex-col items-center justify-center rounded-full border backdrop-blur-md transition-transform active:scale-95"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-subtle)',
          }}
          aria-label="Add book from phone or paste text"
          title="Add Book"
        >
          <Upload className="h-4 w-4" style={{ color: 'var(--accent)' }} />
          <span className="text-[10px] leading-tight" style={{ color: 'var(--text-muted)' }}>
            Add
          </span>
        </button>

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

      <UploadSheet
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        onBookCreated={handleBookCreated}
      />
    </div>
  );
}

export default App;
