import { useEffect, useState } from 'react';
import { Check, Timer, X } from 'lucide-react';

interface SprintDurationMenuProps {
  open: boolean;
  onSelectMinutes: (minutes: number) => void;
  onClose: () => void;
}

export function SprintBanner({
  secondsLeft,
  completedMessage,
  onStop,
  onDismissBanner,
}: {
  secondsLeft: number | null;
  completedMessage: string | null;
  onStop: () => void;
  onDismissBanner: () => void;
}) {
  if (completedMessage) {
    return (
      <div
        className="pointer-events-auto mx-auto mt-2 flex max-w-[38rem] items-center justify-between gap-3 rounded-lg border px-3 py-2 text-xs"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--accent)',
        }}
      >
        <div className="flex items-center gap-2">
          <Check
            className="h-4 w-4 shrink-0"
            strokeWidth={1.5}
            style={{ color: 'var(--accent)' }}
          />
          <span className="font-medium">{completedMessage}</span>
        </div>
        <button
          type="button"
          onClick={onDismissBanner}
          className="flex h-7 w-7 items-center justify-center rounded-md"
          style={{ color: 'var(--text-muted)' }}
          aria-label="Dismiss sprint notification"
        >
          <X className="h-4 w-4" strokeWidth={1.5} />
        </button>
      </div>
    );
  }

  if (secondsLeft === null) return null;

  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;
  const formatted = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

  return (
    <div
      className="pointer-events-auto mx-auto mt-2 flex max-w-max items-center gap-2 rounded-lg border px-3 py-1.5 text-xs"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-subtle)',
        color: 'var(--text-secondary)',
      }}
    >
      <Timer
        className="h-4 w-4 shrink-0"
        strokeWidth={1.5}
        style={{ color: 'var(--accent)' }}
      />
      <span className="folio-mono font-medium">Sprint {formatted}</span>
      <button
        type="button"
        onClick={onStop}
        className="flex h-6 w-6 items-center justify-center rounded-md"
        style={{ color: 'var(--text-muted)' }}
        aria-label="Cancel sprint timer"
      >
        <X className="h-3.5 w-3.5" strokeWidth={1.5} />
      </button>
    </div>
  );
}

export function useAgentSprint({
  cardsReadCount,
  onSprintCompleted,
}: {
  cardsReadCount: number;
  onSprintCompleted: () => void;
}) {
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const [startCardsCount, setStartCardsCount] = useState(0);
  const [completedMessage, setCompletedMessage] = useState<string | null>(null);

  useEffect(() => {
    if (secondsLeft === null) return;
    if (secondsLeft <= 0) {
      const readInSprint = Math.max(0, cardsReadCount - startCardsCount);
      setSecondsLeft(null);
      setCompletedMessage(
        `Sprint complete — ${readInSprint} card${readInSprint === 1 ? '' : 's'} read`,
      );
      onSprintCompleted();
      return;
    }

    const id = window.setTimeout(() => {
      setSecondsLeft((prev) => (prev !== null ? prev - 1 : null));
    }, 1000);
    return () => window.clearTimeout(id);
  }, [cardsReadCount, onSprintCompleted, secondsLeft, startCardsCount]);

  const startSprint = (minutes: number) => {
    setCompletedMessage(null);
    setStartCardsCount(cardsReadCount);
    setSecondsLeft(minutes * 60);
  };

  const stopSprint = () => {
    setSecondsLeft(null);
  };

  const dismissBanner = () => {
    setCompletedMessage(null);
  };

  return {
    secondsLeft,
    completedMessage,
    startSprint,
    stopSprint,
    dismissBanner,
  };
}

export function SprintDurationMenu({
  open,
  onSelectMinutes,
  onClose,
}: SprintDurationMenuProps) {
  if (!open) return null;

  return (
    <div
      className="mx-auto flex w-full max-w-[38rem] items-center justify-between gap-3 rounded-xl border px-4 py-2.5 shadow-lg"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-subtle)',
      }}
      role="region"
      aria-label="Start reading sprint"
    >
      <span className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
        Start wait sprint
      </span>
      <div className="flex items-center gap-2">
        {[2, 5, 10].map((mins) => (
          <button
            key={mins}
            type="button"
            onClick={() => {
              onSelectMinutes(mins);
              onClose();
            }}
            className="folio-mono h-9 rounded-lg border px-3 text-xs font-medium transition-[background-color,transform] duration-150 ease-out active:scale-[0.98]"
            style={{
              backgroundColor: 'var(--bg-raised)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          >
            {mins}m
          </button>
        ))}
        <button
          type="button"
          onClick={onClose}
          className="flex h-9 w-9 items-center justify-center rounded-lg"
          style={{ color: 'var(--text-muted)' }}
          aria-label="Close sprint selector"
        >
          <X className="h-4 w-4" strokeWidth={1.5} />
        </button>
      </div>
    </div>
  );
}
