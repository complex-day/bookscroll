import { useMemo, useState } from 'react';
import {
  BookOpen,
  Check,
  Copy,
  Download,
  Flame,
  Plus,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { exportLibraryBackup, importLibraryBackup } from '../storage/backup';
import type { Book, Highlight, ReadingStats, UserPrefs } from '../types';
import { FONT_SIZE_LABEL, THEME_LABEL } from '../utils/themeTokens';
import { BottomSheet } from './BottomSheet';

interface LibrarySheetProps {
  open: boolean;
  books: Book[];
  activeBookId: string | null;
  highlights: Highlight[];
  stats: ReadingStats;
  prefs: UserPrefs;
  onClose: () => void;
  onSelectBook: (bookId: string) => void;
  onDeleteBook: (bookId: string) => void;
  onRemoveHighlight: (highlight: Highlight) => void;
  onOpenUpload: () => void;
  onUpdatePrefs: (updater: (prev: UserPrefs) => UserPrefs) => void;
  onBackupRestored: () => Promise<void>;
}

export function LibrarySheet({
  open,
  books,
  activeBookId,
  highlights,
  stats,
  prefs,
  onClose,
  onSelectBook,
  onDeleteBook,
  onRemoveHighlight,
  onOpenUpload,
  onUpdatePrefs,
  onBackupRestored,
}: LibrarySheetProps) {
  const [tab, setTab] = useState<'books' | 'highlights' | 'settings'>('books');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [copiedAll, setCopiedAll] = useState(false);
  const [backupStatus, setBackupStatus] = useState<string | null>(null);
  const [backupError, setBackupError] = useState<string | null>(null);

  const bookMap = useMemo(() => {
    const map = new Map<string, Book>();
    for (const b of books) map.set(b.id, b);
    return map;
  }, [books]);

  const handleCopyMarkdown = async () => {
    if (highlights.length === 0) return;
    const lines = highlights.map((h) => {
      const title = bookMap.get(h.bookId)?.title ?? 'Bookscroll';
      return `- **${title}**: "${h.text}"`;
    });
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopiedAll(true);
      setTimeout(() => setCopiedAll(false), 2000);
    } catch {
      setBackupError('Clipboard permission denied on this browser.');
    }
  };

  const handleExportJson = async () => {
    setBackupError(null);
    setBackupStatus(null);
    try {
      const json = await exportLibraryBackup();
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `bookscroll-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setBackupStatus('Backup JSON downloaded.');
    } catch (err) {
      setBackupError(err instanceof Error ? err.message : 'Failed to export backup.');
    }
  };

  const handleImportJson = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setBackupError(null);
    setBackupStatus(null);
    try {
      const text = await file.text();
      const restored = await importLibraryBackup(text);
      await onBackupRestored();
      setBackupStatus(
        `Restored ${restored.books.length} book(s) & ${restored.highlights.length} highlight(s).`,
      );
    } catch (err) {
      setBackupError(err instanceof Error ? err.message : 'Invalid backup JSON file.');
    }
  };

  return (
    <BottomSheet open={open} title="Library & Settings" onClose={onClose}>
      {/* Tabs */}
      <div
        className="mb-4 grid grid-cols-3 gap-1.5 rounded-2xl border p-1"
        style={{ borderColor: 'var(--border-subtle)' }}
      >
        {(
          [
            ['books', `Books (${books.length})`],
            ['highlights', `Saved (${highlights.length})`],
            ['settings', 'Settings'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => {
              setTab(id);
              setConfirmDeleteId(null);
            }}
            className="min-h-10 rounded-xl text-xs font-semibold transition-colors"
            style={{
              backgroundColor: tab === id ? 'var(--accent)' : 'transparent',
              color: tab === id ? 'var(--accent-contrast)' : 'var(--text-muted)',
            }}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'books' ? (
        <div className="flex flex-col gap-3">
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenUpload();
            }}
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl px-4 text-sm font-semibold transition-transform active:scale-[0.98]"
            style={{
              backgroundColor: 'var(--accent)',
              color: 'var(--accent-contrast)',
            }}
          >
            <Plus className="h-4 w-4" />
            <span>Upload Book from Phone (.pdf / .epub / .txt)</span>
          </button>

          {books.map((book) => {
            const isActive = book.id === activeBookId;
            const pct =
              book.totalCards > 0
                ? Math.min(
                    100,
                    Math.round(((book.currentCardIndex + 1) / book.totalCards) * 100),
                  )
                : 0;
            const confirming = confirmDeleteId === book.id;

            return (
              <div
                key={book.id}
                className="flex items-center justify-between gap-3 rounded-2xl border p-3.5"
                style={{
                  borderColor: isActive ? 'var(--accent)' : 'var(--border-subtle)',
                  backgroundColor: isActive ? 'var(--accent-soft)' : 'transparent',
                }}
              >
                <button
                  type="button"
                  onClick={() => {
                    onSelectBook(book.id);
                    onClose();
                  }}
                  className="flex min-w-0 flex-1 flex-col items-start text-left"
                >
                  <div className="flex w-full items-center gap-2">
                    <BookOpen className="h-4 w-4 shrink-0" style={{ color: 'var(--accent)' }} />
                    <span className="truncate text-sm font-semibold">{book.title}</span>
                  </div>
                  <div
                    className="mt-1 flex items-center gap-2 text-xs"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    <span className="uppercase">{book.sourceType}</span>
                    <span>•</span>
                    <span>{pct}% read</span>
                    <span>•</span>
                    <span>{book.totalCards} cards</span>
                  </div>
                </button>

                {books.length > 1 ? (
                  confirming ? (
                    <button
                      type="button"
                      onClick={() => {
                        onDeleteBook(book.id);
                        setConfirmDeleteId(null);
                      }}
                      className="min-h-10 shrink-0 rounded-xl bg-red-600 px-3 text-xs font-semibold text-white"
                    >
                      Confirm
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(book.id)}
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border"
                      style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
                      aria-label={`Delete ${book.title}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )
                ) : null}
              </div>
            );
          })}
        </div>
      ) : null}

      {tab === 'highlights' ? (
        <div className="flex flex-col gap-3">
          {highlights.length > 0 ? (
            <button
              type="button"
              onClick={() => void handleCopyMarkdown()}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-2xl border px-4 text-xs font-semibold"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              {copiedAll ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              <span>{copiedAll ? 'Copied as Markdown!' : 'Copy All Highlights (Markdown)'}</span>
            </button>
          ) : null}

          {highlights.length === 0 ? (
            <p className="py-8 text-center text-sm" style={{ color: 'var(--text-muted)' }}>
              No saved highlights yet. Tap Save on any reading card to collect insights here.
            </p>
          ) : (
            highlights.map((hl) => (
              <div
                key={hl.id}
                className="rounded-2xl border p-4"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span
                    className="truncate text-[11px] font-semibold uppercase"
                    style={{ color: 'var(--accent)' }}
                  >
                    {bookMap.get(hl.bookId)?.title ?? 'Saved Card'}
                  </span>
                  <button
                    type="button"
                    onClick={() => onRemoveHighlight(hl)}
                    className="flex h-8 w-8 items-center justify-center rounded-lg"
                    style={{ color: 'var(--text-muted)' }}
                    aria-label="Remove highlight"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                <p className="reading-serif text-sm leading-relaxed">{hl.text}</p>
              </div>
            ))
          )}
        </div>
      ) : null}

      {tab === 'settings' ? (
        <div className="flex flex-col gap-4">
          {/* Anti-doomscroll stats */}
          <div
            className="grid grid-cols-3 gap-2 rounded-2xl border p-3.5 text-center"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <div>
              <div className="text-lg font-bold">{stats.totalCardsRead}</div>
              <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                Cards Read
              </div>
            </div>
            <div>
              <div className="flex items-center justify-center gap-1 text-lg font-bold">
                <Flame className="h-4 w-4" style={{ color: 'var(--accent)' }} />
                <span>{stats.currentStreakDays}d</span>
              </div>
              <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                Streak
              </div>
            </div>
            <div>
              <div className="text-lg font-bold">{stats.estimatedMinutesSaved}m</div>
              <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                Reclaimed
              </div>
            </div>
          </div>

          {/* Reading Mode */}
          <div
            className="rounded-2xl border p-4"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider">
              <Sparkles className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
              <span>Interactive Cards Mode</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  ['flow', 'Flow Mode', 'Milestones only'],
                  ['study', 'Active Study', 'Includes reflections'],
                ] as const
              ).map(([mode, title, sub]) => {
                const active = prefs.readingMode === mode;
                return (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => onUpdatePrefs((p) => ({ ...p, readingMode: mode }))}
                    className="rounded-xl border p-3 text-left transition-colors"
                    style={{
                      borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                      backgroundColor: active ? 'var(--accent-soft)' : 'transparent',
                    }}
                  >
                    <div className="text-xs font-semibold">{title}</div>
                    <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                      {sub}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Theme & Font Size */}
          <div
            className="grid grid-cols-2 gap-3 rounded-2xl border p-4"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <div>
              <div className="mb-2 text-xs font-semibold">Theme</div>
              <div className="flex flex-wrap gap-1.5">
                {(['system', 'dark', 'paper'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => onUpdatePrefs((p) => ({ ...p, theme: t }))}
                    className="min-h-9 rounded-xl border px-2.5 text-xs font-medium"
                    style={{
                      borderColor: prefs.theme === t ? 'var(--accent)' : 'var(--border-subtle)',
                      backgroundColor: prefs.theme === t ? 'var(--accent-soft)' : 'transparent',
                    }}
                  >
                    {THEME_LABEL[t]}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <div className="mb-2 text-xs font-semibold">Text Size</div>
              <div className="flex gap-1.5">
                {(['sm', 'md', 'lg'] as const).map((size) => (
                  <button
                    key={size}
                    type="button"
                    onClick={() => onUpdatePrefs((p) => ({ ...p, fontSize: size }))}
                    className="min-h-9 min-w-10 rounded-xl border px-2.5 text-xs font-medium"
                    style={{
                      borderColor:
                        prefs.fontSize === size ? 'var(--accent)' : 'var(--border-subtle)',
                      backgroundColor:
                        prefs.fontSize === size ? 'var(--accent-soft)' : 'transparent',
                    }}
                  >
                    {FONT_SIZE_LABEL[size]}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Cross-Device JSON Export / Import */}
          <div
            className="rounded-2xl border p-4"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <div className="text-xs font-semibold uppercase tracking-wider">
              Cross-Device Backup (JSON)
            </div>
            <p className="mt-1 text-xs" style={{ color: 'var(--text-muted)' }}>
              Export or import your entire library, progress, and highlights between phone and PC.
            </p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => void handleExportJson()}
                className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-semibold"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                <Download className="h-3.5 w-3.5" />
                <span>Export JSON</span>
              </button>
              <label
                className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-semibold"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                <Upload className="h-3.5 w-3.5" />
                <span>Import JSON</span>
                <input
                  type="file"
                  accept="application/json,.json"
                  onChange={handleImportJson}
                  className="sr-only"
                />
              </label>
            </div>
            {backupStatus ? (
              <p className="mt-2 text-xs font-medium" style={{ color: 'var(--accent)' }}>
                {backupStatus}
              </p>
            ) : null}
            {backupError ? (
              <p className="mt-2 text-xs text-red-400" role="alert">
                {backupError}
              </p>
            ) : null}
          </div>
        </div>
      ) : null}
    </BottomSheet>
  );
}
