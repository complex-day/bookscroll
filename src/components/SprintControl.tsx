import { useEffect, useState } from 'react';
import { CheckCircle2, Flame, X } from 'lucide-react';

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
      <div className="pointer-events-auto mx-auto mt-2 flex max-w-xl items-center justify-between gap-2 rounded-2xl border px-3.5 py-2 text-xs backdrop-blur-md"
        style={{
          backgroundColor: 'var(--bg-elevated)',
          borderColor: 'var(--accent)',
        }}
      >
        <div className="flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 shrink-0" style={{ color: 'var(--accent)' }} />
          <span className="font-medium">{completedMessage}</span>
        </div>
        <button
          type="button"
          onClick={onDismissBanner}
          className="flex h-7 w-7 items-center justify-center rounded-full"
          aria-label="Dismiss sprint notification"
        >
          <X className="h-3.5 w-3.5" />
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
      className="pointer-events-auto mx-auto mt-2 flex max-w-max items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium backdrop-blur-md"
      style={{
        backgroundColor: 'var(--bg-elevated)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      <Flame className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
      <span className="tabular-nums">Agent Sprint {formatted}</span>
      <button
        type="button"
        onClick={onStop}
        className="ml-1 rounded-full p-0.5 opacity-70 hover:opacity-100"
        aria-label="Cancel sprint timer"
      >
        <X className="h-3.5 w-3.5" />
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
        `Sprint complete • ${readInSprint} card${readInSprint === 1 ? '' : 's'} read while waiting!`,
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
      className="safe-bottom fixed right-18 bottom-4 z-30 flex items-center gap-1.5 rounded-full border p-1.5 shadow-xl backdrop-blur-md"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-subtle)',
      }}
      role="region"
      aria-label="Start agent-wait sprint"
    >
      {[2, 5, 10].map((mins) => (
        <button
          key={mins}
          type="button"
          onClick={() => {
            onSelectMinutes(mins);
            onClose();
          }}
          className="min-h-10 rounded-full px-3.5 text-xs font-semibold transition-transform active:scale-95"
          style={{
            backgroundColor: 'var(--accent)',
            color: 'var(--accent-contrast)',
          }}
        >
          {mins}m
        </button>
      ))}
      <button
        type="button"
        onClick={onClose}
        className="flex h-10 w-10 items-center justify-center rounded-full"
        aria-label="Close sprint selector"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
