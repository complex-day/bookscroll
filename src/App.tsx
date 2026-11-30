import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  BookOpen,
  ChevronDown,
  Flame,
  Moon,
  Sparkles,
  Sun,
  Type,
  Upload,
} from 'lucide-react';
import { LibrarySheet } from './components/LibrarySheet';
import { SnapFeed } from './components/SnapFeed';
import {
  SprintBanner,
  SprintDurationMenu,
  useAgentSprint,
} from './components/SprintControl';
import { UploadSheet } from './components/UploadSheet';
import { createStarterBook } from './data/starterBook';
import {
  createDefaultStats,
  deleteBook,
  ensurePersistentStorage,
  getAllBooks,
  getAllHighlights,
  getBookCards,
  getReadingStats,
  recordCardRead,
  recordSprintComplete,
  saveBookWithCards,
  toggleHighlight,
  updateBookProgress,
  updateCardSelection,
} from './storage/db';
import { applyThemeToDocument, loadPrefs, savePrefs } from './storage/prefs';
import type { Book, Highlight, ReadingStats, ScrollCard, UserPrefs } from './types';
import {
  cycleFontSize,
  cycleTheme,
  FONT_SIZE_LABEL,
  THEME_LABEL,
} from './utils/themeTokens';

export function App() {
  const [prefs, setPrefs] = useState<UserPrefs>(() => loadPrefs());
  const [books, setBooks] = useState<Book[]>([]);
  const [activeBook, setActiveBook] = useState<Book | null>(null);
  const [allCards, setAllCards] = useState<ScrollCard[]>([]);
  const [highlights, setHighlights] = useState<Highlight[]>([]);
  const [stats, setStats] = useState<ReadingStats>(() => createDefaultStats());
  const [activeIndex, setActiveIndex] = useState(0);
  const [jumpNonce, setJumpNonce] = useState(0);

  const [uploadOpen, setUploadOpen] = useState(false);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [sprintMenuOpen, setSprintMenuOpen] = useState(false);

  const seenCardIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    applyThemeToDocument(prefs.theme);
  }, [prefs.theme]);

  const updatePrefs = useCallback((updater: (prev: UserPrefs) => UserPrefs) => {
    setPrefs((prev) => {
      const next = updater(prev);
      savePrefs(next);
      return next;
    });
  }, []);

  const loadLibraryState = useCallback(
    async (preferredBookId?: string | null) => {
      let [loadedBooks, savedHighlights, loadedStats] = await Promise.all([
        getAllBooks(),
        getAllHighlights(),
        getReadingStats(),
      ]);

      if (loadedBooks.length === 0) {
        const starter = createStarterBook();
        await saveBookWithCards(starter.book, starter.cards);
        loadedBooks = [starter.book];
      }

      const targetId = preferredBookId ?? loadPrefs().activeBookId;
      const preferred =
        loadedBooks.find((b) => b.id === targetId) ?? loadedBooks[0] ?? null;

      setBooks(loadedBooks);
      setHighlights(savedHighlights);
      setStats(loadedStats);

      if (!preferred) return;

      const loadedCards = await getBookCards(preferred.id);
      const currentPrefs = loadPrefs();
      const visible =
        currentPrefs.readingMode === 'flow'
          ? loadedCards.filter((c) => c.type !== 'reflection')
          : loadedCards;
      const targetIdx = visible.findIndex((c) => c.index >= preferred.currentCardIndex);

      setActiveBook(preferred);
      setAllCards(loadedCards);
      setActiveIndex(targetIdx >= 0 ? targetIdx : 0);
      setJumpNonce((n) => n + 1);

      if (currentPrefs.activeBookId !== preferred.id) {
        updatePrefs((p) => ({ ...p, activeBookId: preferred.id }));
      }
    },
    [updatePrefs],
  );

  useEffect(() => {
    let cancelled = false;
    async function bootstrap() {
      await ensurePersistentStorage();
      if (!cancelled) {
        await loadLibraryState(prefs.activeBookId);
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
      setBooks((prev) =>
        prev.map((b) =>
          b.id === activeBook.id
            ? { ...b, currentCardIndex: card.index, lastReadAt: Date.now() }
            : b,
        ),
      );

      if (!seenCardIdsRef.current.has(card.id)) {
        seenCardIdsRef.current.add(card.id);
        if (nextIdx > 0) {
          void recordCardRead().then((nextStats) => setStats(nextStats));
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

  const handleToggleHighlight = useCallback(async (card: ScrollCard) => {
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
  }, []);

  const handleRemoveHighlight = useCallback(async (hl: Highlight) => {
    await toggleHighlight(hl);
    setHighlights((prev) => prev.filter((item) => item.id !== hl.id));
  }, []);

  const handleBookCreated = useCallback(
    (book: Book, cards: ScrollCard[]) => {
      setBooks((prev) => [book, ...prev.filter((b) => b.id !== book.id)]);
      setActiveBook(book);
      setAllCards(cards);
      setActiveIndex(0);
      setJumpNonce((n) => n + 1);
      updatePrefs((prev) => ({ ...prev, activeBookId: book.id }));
    },
    [updatePrefs],
  );

  const handleSelectBook = useCallback(
    async (bookId: string) => {
      await loadLibraryState(bookId);
    },
    [loadLibraryState],
  );

  const handleDeleteBook = useCallback(
    async (bookId: string) => {
      await deleteBook(bookId);
      const nextPreferred =
        activeBook?.id === bookId ? books.find((b) => b.id !== bookId)?.id ?? null : activeBook?.id;
      await loadLibraryState(nextPreferred);
    },
    [activeBook?.id, books, loadLibraryState],
  );

  const handleSprintCompleted = useCallback(() => {
    void recordSprintComplete().then((nextStats) => setStats(nextStats));
  }, []);

  const sprint = useAgentSprint({
    cardsReadCount: stats.totalCardsRead,
    onSprintCompleted: handleSprintCompleted,
  });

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
          <button
            type="button"
            onClick={() => setLibraryOpen(true)}
            className="pointer-events-auto flex min-h-11 max-w-[62%] items-center gap-2 rounded-full border px-3.5 py-1.5 backdrop-blur-md transition-opacity active:opacity-80"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-subtle)',
            }}
            aria-label="Open Library and Settings"
          >
            <BookOpen className="h-4 w-4 shrink-0" style={{ color: 'var(--accent)' }} />
            <span className="truncate text-xs font-semibold tracking-tight">
              {activeBook ? activeBook.title : 'Loading book...'}
            </span>
            <ChevronDown className="h-3.5 w-3.5 shrink-0 opacity-60" />
          </button>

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

        <SprintBanner
          secondsLeft={sprint.secondsLeft}
          completedMessage={sprint.completedMessage}
          onStop={sprint.stopSprint}
          onDismissBanner={sprint.dismissBanner}
        />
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

        <button
          type="button"
          onClick={() => setSprintMenuOpen((open) => !open)}
          className="flex h-12 w-12 flex-col items-center justify-center rounded-full border backdrop-blur-md transition-transform active:scale-95"
          style={{
            backgroundColor:
              sprint.secondsLeft !== null ? 'var(--accent)' : 'var(--bg-elevated)',
            borderColor:
              sprint.secondsLeft !== null ? 'var(--accent)' : 'var(--border-subtle)',
            color:
              sprint.secondsLeft !== null
                ? 'var(--accent-contrast)'
                : 'var(--text-primary)',
          }}
          aria-label="Start Agent-Wait Reading Sprint"
          title="Agent-Wait Sprint Timer"
        >
          <Flame className="h-4 w-4" />
          <span
            className="text-[10px] leading-tight"
            style={{
              color:
                sprint.secondsLeft !== null ? 'var(--accent-contrast)' : 'var(--text-muted)',
            }}
          >
            Sprint
          </span>
        </button>
      </aside>

      <SprintDurationMenu
        open={sprintMenuOpen}
        onClose={() => setSprintMenuOpen(false)}
        onSelectMinutes={sprint.startSprint}
      />

      <UploadSheet
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        onBookCreated={handleBookCreated}
      />

      <LibrarySheet
        open={libraryOpen}
        books={books}
        activeBookId={activeBook?.id ?? null}
        highlights={highlights}
        stats={stats}
        prefs={prefs}
        onClose={() => setLibraryOpen(false)}
        onSelectBook={(id) => void handleSelectBook(id)}
        onDeleteBook={(id) => void handleDeleteBook(id)}
        onRemoveHighlight={(hl) => void handleRemoveHighlight(hl)}
        onOpenUpload={() => setUploadOpen(true)}
        onUpdatePrefs={updatePrefs}
        onBackupRestored={async () => {
          setPrefs(loadPrefs());
          await loadLibraryState(loadPrefs().activeBookId);
        }}
      />
    </div>
  );
}

export default App;
