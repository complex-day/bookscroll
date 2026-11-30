import { Award, Bookmark, Check, ChevronDown, Sparkles } from 'lucide-react';
import type { FontSize, ScrollCard } from '../types';
import { FONT_SIZE_CLASS } from '../utils/themeTokens';

interface BookCardProps {
  card: ScrollCard;
  displayIndex: number;
  totalCount: number;
  fontSize: FontSize;
  isHighlighted: boolean;
  onSelectReflection: (cardId: string, option: string) => void;
  onToggleHighlight: (card: ScrollCard) => void;
}

export function BookCard({
  card,
  displayIndex,
  totalCount,
  fontSize,
  isHighlighted,
  onSelectReflection,
  onToggleHighlight,
}: BookCardProps) {
  const estSeconds = Math.max(5, Math.round(card.wordCount / 3.2));

  if (card.type === 'milestone') {
    return (
      <article className="mx-auto w-full max-w-[36rem]">
        <div
          className="rounded-3xl border p-6 sm:p-8"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <div className="mb-4 flex items-center gap-2">
            <span
              className="inline-flex h-8 w-8 items-center justify-center rounded-full"
              style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
            >
              <Award className="h-4 w-4" />
            </span>
            <span
              className="text-xs font-semibold tracking-wider uppercase"
              style={{ color: 'var(--accent)' }}
            >
              Milestone
            </span>
          </div>

          <p className="text-lg font-semibold leading-relaxed sm:text-xl">{card.text}</p>

          <div
            className="mt-6 flex items-center justify-between text-xs"
            style={{ color: 'var(--text-muted)' }}
          >
            <span>
              Card {displayIndex + 1} of {totalCount}
            </span>
            <span className="inline-flex items-center gap-1 font-medium">
              Swipe to continue <ChevronDown className="h-3.5 w-3.5" />
            </span>
          </div>
        </div>
      </article>
    );
  }

  if (card.type === 'reflection') {
    return (
      <article className="mx-auto w-full max-w-[36rem]">
        <div
          className="rounded-3xl border p-6 sm:p-8"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <div className="mb-4 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span
                className="inline-flex h-8 w-8 items-center justify-center rounded-full"
                style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
              >
                <Sparkles className="h-4 w-4" />
              </span>
              <span
                className="text-xs font-semibold tracking-wider uppercase"
                style={{ color: 'var(--accent)' }}
              >
                Quick Reflection
              </span>
            </div>
            <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
              Swipe to skip
            </span>
          </div>

          <p className="text-lg font-medium leading-relaxed sm:text-xl">{card.text}</p>

          {card.promptOptions && card.promptOptions.length > 0 ? (
            <div className="mt-5 flex flex-wrap gap-2.5">
              {card.promptOptions.map((option) => {
                const selected = card.selectedOption === option;
                return (
                  <button
                    key={option}
                    type="button"
                    onClick={() => onSelectReflection(card.id, option)}
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-semibold transition-transform active:scale-95"
                    style={{
                      backgroundColor: selected ? 'var(--accent)' : 'transparent',
                      color: selected ? 'var(--accent-contrast)' : 'var(--text-primary)',
                      borderColor: selected ? 'var(--accent)' : 'var(--border-subtle)',
                    }}
                    aria-pressed={selected}
                  >
                    {selected ? <Check className="h-3.5 w-3.5" /> : null}
                    <span>{option}</span>
                  </button>
                );
              })}
            </div>
          ) : null}

          <div
            className="mt-6 flex items-center justify-between text-xs"
            style={{ color: 'var(--text-muted)' }}
          >
            <span>{card.chapterTitle}</span>
            <span>
              {displayIndex + 1}/{totalCount}
            </span>
          </div>
        </div>
      </article>
    );
  }

  return (
    <article className="mx-auto w-full max-w-[38rem]">
      <div className="mb-4 flex items-center justify-between gap-2">
        <p
          className="truncate text-xs font-semibold tracking-wider uppercase"
          style={{ color: 'var(--accent)' }}
        >
          {card.chapterTitle}
        </p>

        {isHighlighted ? (
          <button
            type="button"
            onClick={() => onToggleHighlight(card)}
            className="inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium"
            style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
            aria-label="Highlighted card. Tap to remove highlight."
          >
            <Bookmark className="h-3 w-3 fill-current" />
            <span>Saved</span>
          </button>
        ) : null}
      </div>

      <p className={`reading-serif whitespace-pre-line select-text ${FONT_SIZE_CLASS[fontSize]}`}>
        {card.text}
      </p>

      <div
        className="mt-6 flex flex-wrap items-center gap-2.5 text-xs"
        style={{ color: 'var(--text-muted)' }}
      >
        <span>
          Card {displayIndex + 1}/{totalCount}
        </span>
        <span aria-hidden="true">•</span>
        <span>{card.wordCount} words</span>
        <span aria-hidden="true">•</span>
        <span>~{estSeconds}s</span>
        {displayIndex === 0 ? (
          <>
            <span aria-hidden="true">•</span>
            <span className="inline-flex items-center gap-0.5 font-medium">
              Swipe up <ChevronDown className="h-3.5 w-3.5" />
            </span>
          </>
        ) : null}
      </div>
    </article>
  );
}
