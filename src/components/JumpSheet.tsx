import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, BookOpen, ChevronDown, ChevronRight, ListOrdered } from 'lucide-react';
import type { ChapterEntry } from '../engine/chapters';
import type { ScrollCard } from '../types';
import { BottomSheet } from './BottomSheet';

interface JumpSheetProps {
  open: boolean;
  bookTitle: string;
  cards: ScrollCard[];
  chapters: ChapterEntry[];
  activeIndex: number;
  mainContentIndex: number | null;
  onClose: () => void;
  onJumpToIndex: (index: number) => void;
}

export function JumpSheet({
  open,
  bookTitle,
  cards,
  chapters,
  activeIndex,
  mainContentIndex,
  onClose,
  onJumpToIndex,
}: JumpSheetProps) {
  const [sliderIndex, setSliderIndex] = useState(activeIndex);
  const [showFrontMatterList, setShowFrontMatterList] = useState(false);

  useEffect(() => {
    if (open) {
      setSliderIndex(activeIndex);
    }
  }, [activeIndex, open]);

  const totalCards = cards.length;
  const maxIndex = Math.max(0, totalCards - 1);
  const clampedSlider = Math.max(0, Math.min(sliderIndex, maxIndex));
  const previewCard = cards[clampedSlider];
  const sliderPct = totalCards > 0 ? Math.round(((clampedSlider + 1) / totalCards) * 100) : 0;

  const mainChapterTitle =
    mainContentIndex !== null ? cards[mainContentIndex]?.chapterTitle ?? 'Main content' : null;
  const canSkipFrontMatter =
    mainContentIndex !== null && activeIndex < mainContentIndex && mainChapterTitle !== null;

  const { frontMatterEntries, mainChapterEntries, chapterRangeByStart } = useMemo(() => {
    const ranges = new Map<number, number>();
    chapters.forEach((ch, idx) => {
      const next = chapters[idx + 1];
      ranges.set(ch.startIndex, next ? next.startIndex - 1 : totalCards - 1);
    });

    return {
      frontMatterEntries: chapters.filter((c) => c.isFrontMatter),
      mainChapterEntries: chapters.filter((c) => !c.isFrontMatter),
      chapterRangeByStart: ranges,
    };
  }, [chapters, totalCards]);

  const jumpAndClose = (targetIndex: number) => {
    onJumpToIndex(targetIndex);
    onClose();
  };

  const renderChapterRow = (chapter: ChapterEntry) => {
    const chapterEnd = chapterRangeByStart.get(chapter.startIndex) ?? totalCards - 1;
    const isCurrent = activeIndex >= chapter.startIndex && activeIndex <= chapterEnd;

    return (
      <button
        key={`${chapter.startIndex}-${chapter.title}`}
        type="button"
        onClick={() => jumpAndClose(chapter.startIndex)}
        className="flex min-h-12 w-full items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left transition-[background-color,border-color,transform] duration-150 ease-out active:scale-[0.99]"
        style={{
          borderColor: isCurrent ? 'var(--accent)' : 'var(--border-subtle)',
          backgroundColor: isCurrent ? 'var(--bg-raised)' : 'transparent',
        }}
      >
        <div className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium">{chapter.title}</span>
          <div className="folio-mono mt-0.5 text-xs" style={{ color: 'var(--text-muted)' }}>
            Card {chapter.startIndex + 1} · {chapter.cardCount}{' '}
            {chapter.cardCount === 1 ? 'card' : 'cards'}
          </div>
        </div>
        <ArrowRight
          className="h-4 w-4 shrink-0"
          strokeWidth={1.5}
          style={{ color: isCurrent ? 'var(--accent)' : 'var(--text-muted)' }}
        />
      </button>
    );
  };

  return (
    <BottomSheet open={open} title={`Jump in ${bookTitle}`} onClose={onClose}>
      <div className="flex flex-col gap-4">
        {/* Dedicated 1-tap skip for all front matter (Half-Title, Title, Copyright, Dedication, Epigraph, Index, Foreword, Preface, Acknowledgments, Intro) */}
        {canSkipFrontMatter && mainContentIndex !== null ? (
          <button
            type="button"
            onClick={() => jumpAndClose(mainContentIndex)}
            className="flex min-h-12 w-full items-center justify-between gap-3 rounded-xl px-4 py-3 text-left transition-[opacity,transform] duration-150 ease-out active:scale-[0.98]"
            style={{
              backgroundColor: 'var(--accent)',
              color: 'var(--accent-contrast)',
            }}
          >
            <div className="min-w-0">
              <div className="text-sm font-medium">Skip all front matter</div>
              <div className="truncate text-xs opacity-85">
                Jump straight to {mainChapterTitle} (card {mainContentIndex + 1})
              </div>
            </div>
            <ArrowRight className="h-4 w-4 shrink-0" strokeWidth={1.5} />
          </button>
        ) : null}

        {/* Direct card scrubber */}
        {totalCards > 1 ? (
          <div
            className="rounded-xl border p-4"
            style={{
              borderColor: 'var(--border-subtle)',
              backgroundColor: 'var(--bg-canvas)',
            }}
          >
            <div className="mb-2 flex items-center justify-between gap-2 text-xs">
              <span className="font-medium" style={{ color: 'var(--text-secondary)' }}>
                Jump to card
              </span>
              <span className="folio-mono" style={{ color: 'var(--text-muted)' }}>
                {clampedSlider + 1} / {totalCards} ({sliderPct}%)
              </span>
            </div>

            <input
              type="range"
              min={0}
              max={maxIndex}
              value={clampedSlider}
              onChange={(e) => setSliderIndex(Number(e.target.value))}
              className="w-full cursor-pointer"
              style={{ accentColor: 'var(--accent)' }}
              aria-label="Select card position"
            />

            <div className="mt-3 flex items-center justify-between gap-3">
              <span className="truncate text-xs" style={{ color: 'var(--text-muted)' }}>
                {previewCard ? previewCard.chapterTitle : ''}
              </span>
              <button
                type="button"
                onClick={() => jumpAndClose(clampedSlider)}
                className="h-9 shrink-0 rounded-lg border px-3.5 text-xs font-medium transition-[background-color,transform] duration-150 ease-out active:scale-[0.98]"
                style={{
                  backgroundColor: 'var(--bg-raised)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              >
                Go to card {clampedSlider + 1}
              </button>
            </div>
          </div>
        ) : null}

        {/* Separate collapsible Front Matter section */}
        {frontMatterEntries.length > 0 ? (
          <div
            className="rounded-xl border"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <button
              type="button"
              onClick={() => setShowFrontMatterList((openList) => !openList)}
              className="flex min-h-11 w-full items-center justify-between gap-2 px-4 py-2.5 text-left"
              aria-expanded={showFrontMatterList}
            >
              <div className="flex items-center gap-2 text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                <BookOpen className="h-4 w-4" strokeWidth={1.5} />
                <span>
                  Front matter ({frontMatterEntries.length} — Title, Index, Preface, Intro)
                </span>
              </div>
              {showFrontMatterList ? (
                <ChevronDown className="h-4 w-4 shrink-0" strokeWidth={1.5} style={{ color: 'var(--text-muted)' }} />
              ) : (
                <ChevronRight className="h-4 w-4 shrink-0" strokeWidth={1.5} style={{ color: 'var(--text-muted)' }} />
              )}
            </button>

            {showFrontMatterList ? (
              <div className="flex flex-col gap-2 border-t p-3" style={{ borderColor: 'var(--border-subtle)' }}>
                {frontMatterEntries.map(renderChapterRow)}
              </div>
            ) : null}
          </div>
        ) : null}

        {/* Main Book Chapters */}
        {mainChapterEntries.length > 0 ? (
          <div>
            <div
              className="mb-2 flex items-center gap-2 text-xs font-medium"
              style={{ color: 'var(--text-secondary)' }}
            >
              <ListOrdered className="h-4 w-4" strokeWidth={1.5} />
              <span>Book chapters ({mainChapterEntries.length})</span>
            </div>

            <div className="flex flex-col gap-2">
              {mainChapterEntries.map(renderChapterRow)}
            </div>
          </div>
        ) : null}
      </div>
    </BottomSheet>
  );
}
