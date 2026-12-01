import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getVisibleWindow } from '../engine/virtualizer';
import type { FontSize, ScrollCard } from '../types';
import { BookCard } from './BookCard';

interface SnapFeedProps {
  bookTitle: string;
  cards: ScrollCard[];
  activeIndex: number;
  jumpNonce: number;
  fontSize: FontSize;
  highlightedIds: Set<string>;
  skipTarget?: { index: number; label: string } | null;
  onActiveIndexChange: (index: number) => void;
  onSelectReflection: (cardId: string, option: string) => void;
  onToggleHighlight: (card: ScrollCard) => void;
  onJumpTo?: (index: number) => void;
  onOpenJump?: () => void;
}

export function SnapFeed({
  bookTitle,
  cards,
  activeIndex,
  jumpNonce,
  fontSize,
  highlightedIds,
  skipTarget,
  onActiveIndexChange,
  onSelectReflection,
  onToggleHighlight,
  onJumpTo,
  onOpenJump,
}: SnapFeedProps) {
  const feedRef = useRef<HTMLElement | null>(null);
  const [viewportHeight, setViewportHeight] = useState<number>(() =>
    typeof window !== 'undefined' ? Math.max(360, window.innerHeight - 130) : 640,
  );

  // Measure the exact visible reading height between header and bottom dock.
  useEffect(() => {
    const el = feedRef.current;
    if (!el) return;

    const updateHeight = () => {
      const h = el.clientHeight;
      if (h > 0) setViewportHeight(h);
    };

    updateHeight();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(updateHeight);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Scroll programmatically when opening a book, jumping chapters, or switching modes.
  useEffect(() => {
    const el = feedRef.current;
    if (!el || viewportHeight <= 0 || cards.length === 0) return;
    const clamped = Math.max(0, Math.min(activeIndex, cards.length - 1));
    el.scrollTo({
      top: clamped * viewportHeight,
      behavior: 'auto',
    });
  }, [jumpNonce, viewportHeight]);

  // Listen to native `scrollsnapchange` when supported, alongside rAF-throttled onScroll.
  useEffect(() => {
    const el = feedRef.current;
    if (!el || typeof HTMLElement === 'undefined') return;
    if (!('onscrollsnapchange' in HTMLElement.prototype)) return;

    const handler = (event: Event) => {
      const snapEvent = event as Event & { snapTargetBlock?: Element | null };
      const idxAttr = snapEvent.snapTargetBlock?.getAttribute('data-card-index');
      if (idxAttr == null) return;
      const parsed = Number(idxAttr);
      if (Number.isInteger(parsed) && parsed >= 0 && parsed < cards.length) {
        onActiveIndexChange(parsed);
      }
    };

    el.addEventListener('scrollsnapchange', handler);
    return () => el.removeEventListener('scrollsnapchange', handler);
  }, [cards.length, onActiveIndexChange]);

  const scrollRafRef = useRef<number | null>(null);
  const handleScroll = useCallback(() => {
    if (scrollRafRef.current !== null) return;
    scrollRafRef.current = window.requestAnimationFrame(() => {
      scrollRafRef.current = null;
      const el = feedRef.current;
      if (!el || viewportHeight <= 0 || cards.length === 0) return;
      const nextIdx = Math.max(
        0,
        Math.min(Math.round(el.scrollTop / viewportHeight), cards.length - 1),
      );
      if (nextIdx !== activeIndex) {
        onActiveIndexChange(nextIdx);
      }
    });
  }, [activeIndex, cards.length, onActiveIndexChange, viewportHeight]);

  useEffect(() => {
    return () => {
      if (scrollRafRef.current !== null) {
        window.cancelAnimationFrame(scrollRafRef.current);
      }
    };
  }, []);

  const scrollToOffset = useCallback(
    (delta: number) => {
      const el = feedRef.current;
      if (!el || cards.length === 0) return;
      const target = Math.max(0, Math.min(activeIndex + delta, cards.length - 1));
      el.scrollTo({
        top: target * viewportHeight,
        behavior: 'smooth',
      });
    },
    [activeIndex, cards.length, viewportHeight],
  );

  useEffect(() => {
    const onWindowKeyDown = (e: KeyboardEvent) => {
      if (document.querySelector('dialog[open]')) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || tag === 'BUTTON') {
        return;
      }

      if (e.key === 'ArrowDown' || e.key === 'PageDown' || e.key === ' ' || e.key === 'j') {
        e.preventDefault();
        scrollToOffset(1);
      } else if (e.key === 'ArrowUp' || e.key === 'PageUp' || e.key === 'k') {
        e.preventDefault();
        scrollToOffset(-1);
      } else if (e.key.toLowerCase() === 'h') {
        const current = cards[activeIndex];
        if (current && current.type === 'paragraph') {
          e.preventDefault();
          onToggleHighlight(current);
        }
      }
    };

    window.addEventListener('keydown', onWindowKeyDown);
    return () => window.removeEventListener('keydown', onWindowKeyDown);
  }, [activeIndex, cards, onToggleHighlight, scrollToOffset]);

  // Virtualize DOM: render only current card ± 2 neighboring cards.
  const win = useMemo(
    () => getVisibleWindow(activeIndex, cards.length, viewportHeight, 2),
    [activeIndex, cards.length, viewportHeight],
  );

  const renderedSlice = useMemo(() => {
    if (win.endIndex < win.startIndex) return [];
    return cards.slice(win.startIndex, win.endIndex + 1);
  }, [cards, win.endIndex, win.startIndex]);

  return (
    <main
      ref={feedRef}
      className="snap-feed focus:outline-none"
      tabIndex={0}
      aria-label={`${bookTitle} reading feed`}
      onScroll={handleScroll}
    >
      {win.topSpacerPx > 0 ? (
        <div aria-hidden="true" style={{ height: `${win.topSpacerPx}px` }} />
      ) : null}

      {renderedSlice.map((card, offset) => {
        const actualIndex = win.startIndex + offset;
        const cardSkipTarget =
          skipTarget && actualIndex < skipTarget.index ? skipTarget : null;

        return (
          <section
            key={card.id}
            data-card-index={actualIndex}
            className="snap-card flex flex-col overflow-y-auto px-5 py-6 sm:px-8"
            style={{ height: `${viewportHeight}px` }}
            aria-label={`Card ${actualIndex + 1} of ${cards.length}`}
          >
            <div className="my-auto w-full">
              <BookCard
                bookTitle={bookTitle}
                card={card}
                displayIndex={actualIndex}
                totalCount={cards.length}
                fontSize={fontSize}
                isHighlighted={highlightedIds.has(card.id)}
                skipTarget={cardSkipTarget}
                onSelectReflection={onSelectReflection}
                onToggleHighlight={onToggleHighlight}
                onJumpTo={onJumpTo}
                onOpenJump={onOpenJump}
              />
            </div>
          </section>
        );
      })}

      {win.bottomSpacerPx > 0 ? (
        <div aria-hidden="true" style={{ height: `${win.bottomSpacerPx}px` }} />
      ) : null}
    </main>
  );
}
