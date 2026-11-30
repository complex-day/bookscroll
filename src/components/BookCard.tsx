import { Bookmark, Check, ChevronDown, Flag, MessageSquare } from 'lucide-react';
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

function formatFolio(index: number, total: number): string {
  const padWidth = Math.max(2, String(total).length);
  const current = String(index + 1).padStart(padWidth, '0');
  const max = String(total).padStart(padWidth, '0');
  return `${current} / ${max}`;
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
  const folio = formatFolio(displayIndex, totalCount);

  if (card.type === 'milestone') {
    return (
      <article className="mx-auto w-full max-w-[38rem]">
        <div
          className="rounded-xl border p-6"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <div className="mb-4 flex items-center gap-2">
            <Flag
              className="h-4 w-4 shrink-0"
              strokeWidth={1.5}
              style={{ color: 'var(--accent)' }}
            />
            <span
              className="text-[13px] font-medium"
              style={{ color: 'var(--text-secondary)' }}
            >
              Milestone
            </span>
          </div>

          <p className="reading-serif text-xl font-normal leading-relaxed">
            {card.text}
          </p>

          <div
            className="mt-6 flex items-center justify-between border-t pt-4 text-xs"
            style={{
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-muted)',
            }}
          >
            <span className="folio-mono">{folio}</span>
            <span className="inline-flex items-center gap-1">
              Swipe to continue
              <ChevronDown className="h-4 w-4" strokeWidth={1.5} />
            </span>
          </div>
        </div>
      </article>
    );
  }

  if (card.type === 'reflection') {
    return (
      <article className="mx-auto w-full max-w-[38rem]">
        <div
          className="rounded-xl border p-6"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <div className="mb-4 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <MessageSquare
                className="h-4 w-4 shrink-0"
                strokeWidth={1.5}
                style={{ color: 'var(--text-secondary)' }}
              />
              <span
                className="text-[13px] font-medium"
                style={{ color: 'var(--text-secondary)' }}
              >
                Reflection
              </span>
            </div>
            <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
              Swipe to skip
            </span>
          </div>

          <p className="reading-serif text-xl font-normal leading-relaxed">
            {card.text}
          </p>

          {card.promptOptions && card.promptOptions.length > 0 ? (
            <div className="mt-5 flex flex-wrap gap-2">
              {card.promptOptions.map((option) => {
                const selected = card.selectedOption === option;
                return (
                  <button
                    key={option}
                    type="button"
                    onClick={() => onSelectReflection(card.id, option)}
                    className="inline-flex h-10 items-center gap-1.5 rounded-lg border px-4 text-[13px] font-medium transition-[background-color,color,border-color,transform] duration-150 ease-out active:scale-[0.98]"
                    style={{
                      backgroundColor: selected ? 'var(--accent)' : 'var(--bg-raised)',
                      color: selected ? 'var(--accent-contrast)' : 'var(--text-primary)',
                      borderColor: selected ? 'var(--accent)' : 'var(--border-subtle)',
                    }}
                    aria-pressed={selected}
                  >
                    {selected ? <Check className="h-4 w-4" strokeWidth={1.5} /> : null}
                    <span>{option}</span>
                  </button>
                );
              })}
            </div>
          ) : null}

          <div
            className="mt-6 flex items-center justify-between border-t pt-4 text-xs"
            style={{
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-muted)',
            }}
          >
            <span className="truncate">{card.chapterTitle}</span>
            <span className="folio-mono shrink-0">{folio}</span>
          </div>
        </div>
      </article>
    );
  }

  return (
    <article className="mx-auto w-full max-w-[38rem]">
      <div className="mb-5 flex items-center justify-between gap-3">
        <p
          className="truncate text-[13px] font-medium"
          style={{ color: 'var(--text-muted)' }}
        >
          {card.chapterTitle}
        </p>

        {isHighlighted ? (
          <button
            type="button"
            onClick={() => onToggleHighlight(card)}
            className="inline-flex h-7 shrink-0 items-center gap-1.5 rounded-md px-2 text-xs font-medium transition-[opacity,transform] duration-150 ease-out active:scale-[0.98]"
            style={{
              backgroundColor: 'var(--accent-soft)',
              color: 'var(--accent)',
            }}
            aria-label="Passage bookmarked. Tap to remove bookmark"
          >
            <Bookmark className="h-3.5 w-3.5 fill-current" strokeWidth={1.5} />
            <span>Saved</span>
          </button>
        ) : null}
      </div>

      <p
        className={`reading-serif whitespace-pre-line font-normal select-text ${FONT_SIZE_CLASS[fontSize]}`}
      >
        {card.text}
      </p>

      <footer
        className="mt-7 flex items-center justify-between gap-3 border-t pt-4 text-xs"
        style={{
          borderColor: 'var(--border-subtle)',
          color: 'var(--text-muted)',
        }}
      >
        <div className="folio-mono flex items-center gap-3">
          <span>{folio}</span>
          <span aria-hidden="true">·</span>
          <span>{card.wordCount} words</span>
          <span aria-hidden="true">·</span>
          <span>{estSeconds}s</span>
        </div>

        {displayIndex === 0 ? (
          <span className="inline-flex items-center gap-1">
            Swipe up
            <ChevronDown className="h-4 w-4" strokeWidth={1.5} />
          </span>
        ) : null}
      </footer>
    </article>
  );
}
