import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  BookOpen,
  ChevronDown,
  Layers,
  ListOrdered,
  Plus,
  SlidersHorizontal,
  Timer,
  X,
} from 'lucide-react';
import { JumpSheet } from './components/JumpSheet';
import { LibrarySheet } from './components/LibrarySheet';
import { SnapFeed } from './components/SnapFeed';
import {
  SprintBanner,
  SprintDurationMenu,
  useAgentSprint,
} from './components/SprintControl';
import { UploadSheet } from './components/UploadSheet';
import { createStarterBook } from './data/starterBook';
import { extractChaptersIndex, findMainContentCardIndex } from './engine/chapters';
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
  updateHighlightNote,
} from './storage/db';
import { applyThemeToDocument, loadPrefs, savePrefs } from './storage/prefs';
import type { Book, Highlight, ReadingStats, ScrollCard, UserPrefs } from './types';
import { FONT_SIZE_LABEL, THEME_LABEL } from './utils/themeTokens';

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
  const [jumpOpen, setJumpOpen] = useState(false);
  const [sprintMenuOpen, setSprintMenuOpen] = useState(false);
  const [displayMenuOpen, setDisplayMenuOpen] = useState(false);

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

  const chapters = useMemo(() => extractChaptersIndex(visibleCards), [visibleCards]);

  const mainContentIndex = useMemo(
    () => findMainContentCardIndex(visibleCards),
    [visibleCards],
  );

  const skipTarget = useMemo(() => {
    if (mainContentIndex === null) return null;
    const targetCard = visibleCards[mainContentIndex];
    if (!targetCard) return null;
    return {
      index: mainContentIndex,
      label: targetCard.chapterTitle,
    };
  }, [mainContentIndex, visibleCards]);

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

  const handleJumpToIndex = useCallback(
    (targetIdx: number) => {
      if (visibleCards.length === 0) return;
      const clamped = Math.max(0, Math.min(targetIdx, visibleCards.length - 1));
      setActiveIndex(clamped);
      setJumpNonce((n) => n + 1);
      const card = visibleCards[clamped];
      if (activeBook && card) {
        void updateBookProgress(activeBook.id, card.index);
        setBooks((prev) =>
          prev.map((b) =>
            b.id === activeBook.id
              ? { ...b, currentCardIndex: card.index, lastReadAt: Date.now() }
              : b,
          ),
        );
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

  const handleUpdateHighlightNote = useCallback(async (highlightId: string, note: string) => {
    await updateHighlightNote(highlightId, note);
    const trimmed = note.trim();
    setHighlights((prev) =>
      prev.map((item) => {
        if (item.id !== highlightId) return item;
        if (trimmed) return { ...item, note: trimmed };
        const { note: _removed, ...rest } = item;
        return rest;
      }),
    );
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

  const handleAddSampleBook = useCallback(
    async (sampleId: string) => {
      const { buildSampleBook } = await import('./data/sampleBooks');
      const built = buildSampleBook(sampleId);
      if (!built) return;
      await saveBookWithCards(built.book, built.cards);
      handleBookCreated(built.book, built.cards);
    },
    [handleBookCreated],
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
  const progressScale =
    visibleCards.length > 0 ? Math.min(1, (activeIndex + 1) / visibleCards.length) : 0;

  return (
    <div
      className="flex h-[100dvh] w-full flex-col overflow-hidden select-none"
      style={{ backgroundColor: 'var(--bg-canvas)', color: 'var(--text-primary)' }}
    >
      {/* Top quiet editorial header */}
      <header
        className="safe-top shrink-0 px-5 pb-2 sm:px-8"
        style={{ backgroundColor: 'var(--bg-canvas)' }}
      >
        <div className="mx-auto flex max-w-[38rem] items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setLibraryOpen(true)}
            className="flex h-10 min-w-0 flex-1 items-center gap-2 rounded-lg pr-2 text-left transition-[opacity,transform] duration-150 ease-out active:opacity-75"
            aria-label="Open library and settings"
          >
            <BookOpen
              className="h-4 w-4 shrink-0"
              strokeWidth={1.5}
              style={{ color: 'var(--text-secondary)' }}
            />
            <span className="truncate text-sm font-medium tracking-tight">
              {activeBook ? activeBook.title : 'Loading'}
            </span>
            <ChevronDown
              className="h-4 w-4 shrink-0"
              strokeWidth={1.5}
              style={{ color: 'var(--text-muted)' }}
            />
          </button>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => setJumpOpen(true)}
              className="flex h-9 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-[background-color,transform] duration-150 ease-out active:scale-[0.98]"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-secondary)',
              }}
              aria-label="Jump to chapter or card"
            >
              <ListOrdered className="h-4 w-4 shrink-0" strokeWidth={1.5} />
              <span>Jump</span>
            </button>

            <button
              type="button"
              onClick={handleToggleReadingMode}
              className="flex h-9 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-[background-color,transform] duration-150 ease-out active:scale-[0.98]"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-secondary)',
              }}
              aria-label={`Reading mode: ${prefs.readingMode === 'flow' ? 'Flow' : 'Study'}. Tap to switch`}
            >
              <Layers className="h-4 w-4 shrink-0" strokeWidth={1.5} />
              <span>{prefs.readingMode === 'flow' ? 'Flow' : 'Study'}</span>
            </button>
          </div>
        </div>

        {/* GPU-composited progress hairline */}
        <div
          className="mx-auto mt-2 h-0.5 max-w-[38rem] overflow-hidden rounded-full"
          style={{ backgroundColor: 'var(--border-subtle)' }}
          aria-hidden="true"
        >
          <div
            className="h-full w-full origin-left transition-transform duration-200 ease-out"
            style={{
              transform: `scaleX(${progressScale})`,
              backgroundColor: 'var(--accent)',
            }}
          />
        </div>

        <SprintBanner
          secondsLeft={sprint.secondsLeft}
          completedMessage={sprint.completedMessage}
          onStop={sprint.stopSprint}
          onDismissBanner={sprint.dismissBanner}
        />
      </header>

      {/* Full-width Open Page Virtualized Snap Feed */}
      <div className="relative min-h-0 flex-1">
        <SnapFeed
          bookTitle={activeBook?.title ?? 'Bookscroll'}
          cards={visibleCards}
          activeIndex={activeIndex}
          jumpNonce={jumpNonce}
          fontSize={prefs.fontSize}
          highlightedIds={highlightedCardIds}
          skipTarget={skipTarget}
          onActiveIndexChange={handleActiveIndexChange}
          onSelectReflection={handleSelectReflection}
          onToggleHighlight={handleToggleHighlight}
          onJumpTo={handleJumpToIndex}
          onOpenJump={() => setJumpOpen(true)}
        />
      </div>

      {/* Quiet Bottom Reading Dock */}
      <div className="relative shrink-0">
        {(sprintMenuOpen || displayMenuOpen) ? (
          <div className="absolute inset-x-0 bottom-full z-30 px-4 pb-2">
            <SprintDurationMenu
              open={sprintMenuOpen}
              onClose={() => setSprintMenuOpen(false)}
              onSelectMinutes={sprint.startSprint}
            />

            {displayMenuOpen ? (
              <div
                className="mx-auto flex w-full max-w-[38rem] flex-col gap-3 rounded-xl border p-4 shadow-lg"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-subtle)',
                }}
                role="region"
                aria-label="Display settings"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                    Display
                  </span>
                  <button
                    type="button"
                    onClick={() => setDisplayMenuOpen(false)}
                    className="flex h-8 w-8 items-center justify-center rounded-lg"
                    style={{ color: 'var(--text-muted)' }}
                    aria-label="Close display settings"
                  >
                    <X className="h-4 w-4" strokeWidth={1.5} />
                  </button>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex gap-1.5">
                    {(['system', 'dark', 'paper'] as const).map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => updatePrefs((p) => ({ ...p, theme: t }))}
                        className="h-9 rounded-lg border px-3 text-xs font-medium transition-[background-color,border-color] duration-150 ease-out"
                        style={{
                          borderColor:
                            prefs.theme === t ? 'var(--accent)' : 'var(--border-subtle)',
                          backgroundColor:
                            prefs.theme === t ? 'var(--bg-raised)' : 'transparent',
                        }}
                      >
                        {THEME_LABEL[t]}
                      </button>
                    ))}
                  </div>
                  <div className="flex gap-1.5">
                    {(['sm', 'md', 'lg'] as const).map((size) => (
                      <button
                        key={size}
                        type="button"
                        onClick={() => updatePrefs((p) => ({ ...p, fontSize: size }))}
                        className="folio-mono h-9 min-w-9 rounded-lg border px-2.5 text-xs font-medium transition-[background-color,border-color] duration-150 ease-out"
                        style={{
                          borderColor:
                            prefs.fontSize === size ? 'var(--accent)' : 'var(--border-subtle)',
                          backgroundColor:
                            prefs.fontSize === size ? 'var(--bg-raised)' : 'transparent',
                        }}
                      >
                        {FONT_SIZE_LABEL[size]}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : null}
          </div>
        ) : null}

        <nav
          className="safe-bottom border-t px-3 pt-1.5 sm:px-5"
          style={{
            backgroundColor: 'var(--bg-canvas)',
            borderColor: 'var(--border-subtle)',
          }}
          aria-label="Reading controls"
        >
          <div className="mx-auto grid max-w-[38rem] grid-cols-4 gap-1.5 sm:gap-2">
            <button
              type="button"
              disabled={!currentCard || currentCard.type !== 'paragraph'}
              onClick={() => currentCard && void handleToggleHighlight(currentCard)}
              className="flex h-11 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-2 text-xs font-medium transition-[background-color,color,transform] duration-150 ease-out active:scale-[0.98] disabled:opacity-40"
              style={{
                backgroundColor: isCurrentHighlighted ? 'var(--accent-soft)' : 'transparent',
                color: isCurrentHighlighted ? 'var(--accent)' : 'var(--text-secondary)',
              }}
              aria-label={isCurrentHighlighted ? 'Remove bookmark' : 'Bookmark passage'}
              aria-pressed={isCurrentHighlighted}
              title="Save passage (H)"
            >
              <Bookmark
                className={`h-4 w-4 shrink-0 ${isCurrentHighlighted ? 'fill-current' : ''}`}
                strokeWidth={1.5}
              />
              <span>{isCurrentHighlighted ? 'Saved' : 'Save'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setSprintMenuOpen(false);
                setDisplayMenuOpen((open) => !open);
              }}
              className="flex h-11 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-2 text-xs font-medium transition-[background-color,color,transform] duration-150 ease-out active:scale-[0.98]"
              style={{
                backgroundColor: displayMenuOpen ? 'var(--bg-raised)' : 'transparent',
                color: displayMenuOpen ? 'var(--text-primary)' : 'var(--text-secondary)',
              }}
              aria-label="Theme and text size"
              aria-expanded={displayMenuOpen}
            >
              <SlidersHorizontal className="h-4 w-4 shrink-0" strokeWidth={1.5} />
              <span>Display</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setDisplayMenuOpen(false);
                setSprintMenuOpen((open) => !open);
              }}
              className="flex h-11 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-2 text-xs font-medium transition-[background-color,color,transform] duration-150 ease-out active:scale-[0.98]"
              style={{
                backgroundColor:
                  sprint.secondsLeft !== null || sprintMenuOpen
                    ? 'var(--bg-raised)'
                    : 'transparent',
                color:
                  sprint.secondsLeft !== null ? 'var(--accent)' : 'var(--text-secondary)',
              }}
              aria-label="Start wait sprint timer"
              aria-expanded={sprintMenuOpen}
            >
              <Timer className="h-4 w-4 shrink-0" strokeWidth={1.5} />
              <span>Sprint</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setDisplayMenuOpen(false);
                setSprintMenuOpen(false);
                setUploadOpen(true);
              }}
              className="flex h-11 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-2 text-xs font-medium transition-[background-color,color,transform] duration-150 ease-out active:scale-[0.98]"
              style={{ color: 'var(--text-secondary)' }}
              aria-label="Add book from phone or paste text"
            >
              <Plus className="h-4 w-4 shrink-0" strokeWidth={1.5} />
              <span>Add</span>
            </button>
          </div>
        </nav>
      </div>

      <JumpSheet
        open={jumpOpen}
        bookTitle={activeBook?.title ?? 'Book'}
        cards={visibleCards}
        chapters={chapters}
        activeIndex={activeIndex}
        mainContentIndex={mainContentIndex}
        onClose={() => setJumpOpen(false)}
        onJumpToIndex={handleJumpToIndex}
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
        onAddSampleBook={handleAddSampleBook}
        onDeleteBook={(id) => void handleDeleteBook(id)}
        onRemoveHighlight={(hl) => void handleRemoveHighlight(hl)}
        onUpdateHighlightNote={handleUpdateHighlightNote}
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
