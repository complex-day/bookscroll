import { useState } from 'react';
import {
  ArrowRight,
  Bookmark,
  Check,
  ChevronDown,
  Copy,
  Flag,
  MessageSquare,
} from 'lucide-react';
import type { FontSize, ScrollCard } from '../types';
import { FONT_SIZE_CLASS } from '../utils/themeTokens';

interface BookCardProps {
  bookTitle: string;
  card: ScrollCard;
  displayIndex: number;
  totalCount: number;
  fontSize: FontSize;
  isHighlighted: boolean;
  skipTarget?: { index: number; label: string } | null;
  onSelectReflection: (cardId: string, option: string) => void;
  onToggleHighlight: (card: ScrollCard) => void;
  onJumpTo?: (index: number) => void;
  onOpenJump?: () => void;
}

function formatFolio(index: number, total: number): string {
  const padWidth = Math.max(2, String(total).length);
  const current = String(index + 1).padStart(padWidth, '0');
  const max = String(total).padStart(padWidth, '0');
  return `${current} / ${max}`;
}

export function BookCard({
  bookTitle,
  card,
  displayIndex,
  totalCount,
  fontSize,
  isHighlighted,
  skipTarget,
  onSelectReflection,
  onToggleHighlight,
  onJumpTo,
  onOpenJump,
}: BookCardProps) {
  const [copied, setCopied] = useState(false);
  const estSeconds = Math.max(5, Math.round(card.wordCount / 3.2));
  const folio = formatFolio(displayIndex, totalCount);

  const handleCopyQuote = async () => {
    const formatted = `"${card.text}" — ${bookTitle}`;
    try {
      await navigator.clipboard.writeText(formatted);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard denials silently on restricted contexts.
    }
  };

  if (card.type === 'milestone') {
    return (
      <article className="mx-auto w-full max-w-[38rem]">
        <div
          className="rounded-xl border p-5 sm:p-6"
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
            <button
              type="button"
              onClick={onOpenJump}
              className="folio-mono hover:underline"
              aria-label="Open section jump menu"
            >
              {folio}
            </button>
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
          className="rounded-xl border p-5 sm:p-6"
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
            className="mt-6 flex items-center justify-between gap-3 border-t pt-4 text-xs"
            style={{
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-muted)',
            }}
          >
            <span className="truncate">{card.chapterTitle}</span>
            <button
              type="button"
              onClick={onOpenJump}
              className="folio-mono shrink-0 hover:underline"
              aria-label="Open section jump menu"
            >
              {folio}
            </button>
          </div>
        </div>
      </article>
    );
  }

  return (
    <article className="mx-auto w-full max-w-[38rem]">
      <div className="mb-4 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onOpenJump}
          className="min-w-0 truncate text-left text-[13px] font-medium transition-opacity active:opacity-75"
          style={{ color: 'var(--text-muted)' }}
          aria-label={`Section ${card.chapterTitle}. Tap to jump sections`}
        >
          {card.chapterTitle}
        </button>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => void handleCopyQuote()}
            className="inline-flex h-7 items-center gap-1 rounded-md border px-2 text-xs font-medium transition-[background-color,color,transform] duration-150 ease-out active:scale-[0.98]"
            style={{
              borderColor: 'var(--border-subtle)',
              color: copied ? 'var(--accent)' : 'var(--text-muted)',
            }}
            aria-label="Copy quote to clipboard"
          >
            {copied ? (
              <Check className="h-3.5 w-3.5" strokeWidth={1.5} />
            ) : (
              <Copy className="h-3.5 w-3.5" strokeWidth={1.5} />
            )}
            <span>{copied ? 'Copied' : 'Copy'}</span>
          </button>

          {isHighlighted ? (
            <button
              type="button"
              onClick={() => onToggleHighlight(card)}
              className="inline-flex h-7 items-center gap-1 rounded-md px-2 text-xs font-medium transition-[opacity,transform] duration-150 ease-out active:scale-[0.98]"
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
      </div>

      <p
        className={`reading-serif whitespace-pre-line font-normal select-text ${FONT_SIZE_CLASS[fontSize]}`}
      >
        {card.text}
      </p>

      {skipTarget && onJumpTo ? (
        <div className="mt-5">
          <button
            type="button"
            onClick={() => onJumpTo(skipTarget.index)}
            className="inline-flex h-9 max-w-full items-center gap-2 rounded-lg border px-3 text-xs font-medium transition-[background-color,transform] duration-150 ease-out active:scale-[0.98]"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          >
            <span className="truncate">Skip front matter → {skipTarget.label}</span>
            <ArrowRight
              className="h-3.5 w-3.5 shrink-0"
              strokeWidth={1.5}
              style={{ color: 'var(--accent)' }}
            />
          </button>
        </div>
      ) : null}

      <footer
        className="mt-6 flex items-center justify-between gap-3 border-t pt-4 text-xs"
        style={{
          borderColor: 'var(--border-subtle)',
          color: 'var(--text-muted)',
        }}
      >
        <button
          type="button"
          onClick={onOpenJump}
          className="folio-mono flex items-center gap-2.5 text-left transition-opacity active:opacity-75"
          aria-label="Jump to card or chapter"
        >
          <span>{folio}</span>
          <span aria-hidden="true">·</span>
          <span>{card.wordCount} words</span>
          <span aria-hidden="true">·</span>
          <span>{estSeconds}s</span>
        </button>

        {displayIndex === 0 ? (
          <span className="inline-flex shrink-0 items-center gap-1">
            Swipe up
            <ChevronDown className="h-4 w-4" strokeWidth={1.5} />
          </span>
        ) : null}
      </footer>
    </article>
  );
}
