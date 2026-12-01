import { useMemo, useState } from 'react';
import {
  BookOpen,
  Check,
  Copy,
  Download,
  PenLine,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import { exportLibraryBackup, importLibraryBackup } from '../storage/backup';
import type { Book, Highlight, ReadingStats, UserPrefs } from '../types';
import { FONT_SIZE_LABEL, THEME_LABEL } from '../utils/themeTokens';
import { BottomSheet } from './BottomSheet';

const SAMPLE_CATALOG: Array<{
  id: string;
  title: string;
  author: string;
  tagline: string;
}> = [
  {
    id: 'sample-meditations',
    title: 'Meditations (Selections)',
    author: 'Marcus Aurelius',
    tagline: 'Stoic notes on clarity, patience, and self-command',
  },
  {
    id: 'sample-art-of-war',
    title: 'The Art of War (Selections)',
    author: 'Sun Tzu',
    tagline: 'Timeless strategy on preparation, timing, and leverage',
  },
  {
    id: 'sample-as-a-man-thinketh',
    title: 'As a Man Thinketh (Selections)',
    author: 'James Allen',
    tagline: 'Short reflections on how attention shapes character',
  },
];

interface LibrarySheetProps {
  open: boolean;
  books: Book[];
  activeBookId: string | null;
  highlights: Highlight[];
  stats: ReadingStats;
  prefs: UserPrefs;
  onClose: () => void;
  onSelectBook: (bookId: string) => void;
  onAddSampleBook: (sampleId: string) => Promise<void>;
  onDeleteBook: (bookId: string) => void;
  onRemoveHighlight: (highlight: Highlight) => void;
  onUpdateHighlightNote: (highlightId: string, note: string) => Promise<void>;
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
  onAddSampleBook,
  onDeleteBook,
  onRemoveHighlight,
  onUpdateHighlightNote,
  onOpenUpload,
  onUpdatePrefs,
  onBackupRestored,
}: LibrarySheetProps) {
  const [tab, setTab] = useState<'books' | 'highlights' | 'settings'>('books');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [addingSampleId, setAddingSampleId] = useState<string | null>(null);
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState('');
  const [copiedAll, setCopiedAll] = useState(false);
  const [copiedHighlightId, setCopiedHighlightId] = useState<string | null>(null);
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
      const base = `- **${title}**: "${h.text}"`;
      return h.note ? `${base}\n  - Note: ${h.note}` : base;
    });
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopiedAll(true);
      setTimeout(() => setCopiedAll(false), 2000);
    } catch {
      setBackupError('Clipboard permission denied');
    }
  };

  const handleCopySingleHighlight = async (hl: Highlight) => {
    const title = bookMap.get(hl.bookId)?.title ?? 'Bookscroll';
    const text = hl.note
      ? `"${hl.text}" — ${title}\nNote: ${hl.note}`
      : `"${hl.text}" — ${title}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedHighlightId(hl.id);
      setTimeout(() => setCopiedHighlightId(null), 1800);
    } catch {
      // Ignore clipboard denials silently.
    }
  };

  const handleSaveNote = async (highlightId: string) => {
    await onUpdateHighlightNote(highlightId, noteDraft);
    setEditingNoteId(null);
    setNoteDraft('');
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
      setBackupStatus('Backup saved');
    } catch (err) {
      setBackupError(err instanceof Error ? err.message : 'Failed to export backup');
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
        `Restored ${restored.books.length} book(s) and ${restored.highlights.length} highlight(s)`,
      );
    } catch (err) {
      setBackupError(err instanceof Error ? err.message : 'Invalid backup JSON file');
    }
  };

  return (
    <BottomSheet open={open} title="Library & settings" onClose={onClose}>
      <div
        className="mb-4 grid grid-cols-3 gap-1 rounded-xl border p-1"
        style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-canvas)' }}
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
              setEditingNoteId(null);
            }}
            className="h-9 rounded-lg text-[13px] font-medium transition-[background-color,color] duration-150 ease-out"
            style={{
              backgroundColor: tab === id ? 'var(--bg-raised)' : 'transparent',
              color: tab === id ? 'var(--text-primary)' : 'var(--text-muted)',
            }}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'books' ? (
        <div className="flex flex-col gap-5">
          <div className="flex flex-col gap-3">
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenUpload();
              }}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-lg px-4 text-sm font-medium transition-[opacity,transform] duration-150 ease-out active:scale-[0.98]"
              style={{
                backgroundColor: 'var(--accent)',
                color: 'var(--accent-contrast)',
              }}
            >
              <Plus className="h-4 w-4" strokeWidth={1.5} />
              <span>Add book</span>
            </button>

            <div className="flex flex-col gap-2">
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
                    className="flex items-center justify-between gap-3 rounded-xl border p-4"
                    style={{
                      borderColor: isActive ? 'var(--accent)' : 'var(--border-subtle)',
                      backgroundColor: isActive ? 'var(--bg-raised)' : 'transparent',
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
                        <BookOpen
                          className="h-4 w-4 shrink-0"
                          strokeWidth={1.5}
                          style={{ color: isActive ? 'var(--accent)' : 'var(--text-muted)' }}
                        />
                        <span className="truncate text-sm font-medium">{book.title}</span>
                      </div>
                      <div
                        className="folio-mono mt-1 flex items-center gap-2 text-xs"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        <span>{book.sourceType.toUpperCase()}</span>
                        <span aria-hidden="true">·</span>
                        <span>{pct}%</span>
                        <span aria-hidden="true">·</span>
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
                          className="h-9 shrink-0 rounded-lg bg-red-600 px-3 text-xs font-medium text-white"
                        >
                          Delete
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(book.id)}
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border"
                          style={{
                            borderColor: 'var(--border-subtle)',
                            color: 'var(--text-muted)',
                          }}
                          aria-label={`Delete ${book.title}`}
                        >
                          <Trash2 className="h-4 w-4" strokeWidth={1.5} />
                        </button>
                      )
                    ) : null}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Built-in Public-Domain Sample Classics */}
          <div className="border-t pt-4" style={{ borderColor: 'var(--border-subtle)' }}>
            <div className="mb-2 text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
              Sample classics (public domain)
            </div>
            <div className="flex flex-col gap-2">
              {SAMPLE_CATALOG.map((sample) => {
                const alreadyAdded = bookMap.has(sample.id);
                const isAdding = addingSampleId === sample.id;

                return (
                  <div
                    key={sample.id}
                    className="flex items-center justify-between gap-3 rounded-xl border p-3.5"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-medium">{sample.title}</div>
                      <div className="truncate text-xs" style={{ color: 'var(--text-muted)' }}>
                        {sample.author} · {sample.tagline}
                      </div>
                    </div>

                    {alreadyAdded ? (
                      <button
                        type="button"
                        onClick={() => {
                          onSelectBook(sample.id);
                          onClose();
                        }}
                        className="h-9 shrink-0 rounded-lg border px-3 text-xs font-medium"
                        style={{
                          borderColor: 'var(--border-subtle)',
                          color: 'var(--text-primary)',
                        }}
                      >
                        Read
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={isAdding}
                        onClick={async () => {
                          setAddingSampleId(sample.id);
                          try {
                            await onAddSampleBook(sample.id);
                            onClose();
                          } finally {
                            setAddingSampleId(null);
                          }
                        }}
                        className="h-9 shrink-0 rounded-lg border px-3 text-xs font-medium transition-[background-color,transform] duration-150 ease-out active:scale-[0.98] disabled:opacity-50"
                        style={{
                          backgroundColor: 'var(--bg-raised)',
                          borderColor: 'var(--border-subtle)',
                          color: 'var(--text-primary)',
                        }}
                      >
                        {isAdding ? 'Adding…' : 'Add sample'}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      ) : null}

      {tab === 'highlights' ? (
        <div className="flex flex-col gap-3">
          {highlights.length > 0 ? (
            <button
              type="button"
              onClick={() => void handleCopyMarkdown()}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border px-4 text-xs font-medium"
              style={{
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            >
              {copiedAll ? (
                <Check className="h-4 w-4" strokeWidth={1.5} />
              ) : (
                <Copy className="h-4 w-4" strokeWidth={1.5} />
              )}
              <span>{copiedAll ? 'Copied as Markdown' : 'Copy all as Markdown'}</span>
            </button>
          ) : null}

          {highlights.length === 0 ? (
            <p className="py-8 text-center text-sm" style={{ color: 'var(--text-muted)' }}>
              No saved passages yet
            </p>
          ) : (
            highlights.map((hl) => {
              const isEditing = editingNoteId === hl.id;
              const isCopied = copiedHighlightId === hl.id;

              return (
                <div
                  key={hl.id}
                  className="rounded-xl border p-4"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <span
                      className="truncate text-xs font-medium"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      {bookMap.get(hl.bookId)?.title ?? 'Saved passage'}
                    </span>

                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => void handleCopySingleHighlight(hl)}
                        className="flex h-8 w-8 items-center justify-center rounded-lg"
                        style={{ color: isCopied ? 'var(--accent)' : 'var(--text-muted)' }}
                        aria-label="Copy quote"
                        title="Copy quote"
                      >
                        {isCopied ? (
                          <Check className="h-4 w-4" strokeWidth={1.5} />
                        ) : (
                          <Copy className="h-4 w-4" strokeWidth={1.5} />
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          if (isEditing) {
                            setEditingNoteId(null);
                            setNoteDraft('');
                          } else {
                            setEditingNoteId(hl.id);
                            setNoteDraft(hl.note ?? '');
                          }
                        }}
                        className="flex h-8 w-8 items-center justify-center rounded-lg"
                        style={{
                          color: hl.note || isEditing ? 'var(--accent)' : 'var(--text-muted)',
                        }}
                        aria-label={hl.note ? 'Edit note' : 'Add note'}
                        title={hl.note ? 'Edit note' : 'Add note'}
                      >
                        <PenLine className="h-4 w-4" strokeWidth={1.5} />
                      </button>

                      <button
                        type="button"
                        onClick={() => onRemoveHighlight(hl)}
                        className="flex h-8 w-8 items-center justify-center rounded-lg"
                        style={{ color: 'var(--text-muted)' }}
                        aria-label="Remove highlight"
                      >
                        <Trash2 className="h-4 w-4" strokeWidth={1.5} />
                      </button>
                    </div>
                  </div>

                  <p className="reading-serif text-[15px] leading-relaxed">{hl.text}</p>

                  {hl.note && !isEditing ? (
                    <p
                      className="mt-3 border-l-2 pl-3 text-xs leading-relaxed"
                      style={{
                        borderColor: 'var(--accent)',
                        color: 'var(--text-secondary)',
                      }}
                    >
                      {hl.note}
                    </p>
                  ) : null}

                  {isEditing ? (
                    <div className="mt-3 flex flex-col gap-2">
                      <textarea
                        rows={2}
                        value={noteDraft}
                        onChange={(e) => setNoteDraft(e.target.value)}
                        placeholder="Quick note or takeaway"
                        className="w-full rounded-lg border bg-transparent px-3 py-2 text-xs focus:outline-none"
                        style={{ borderColor: 'var(--border-subtle)' }}
                      />
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingNoteId(null);
                            setNoteDraft('');
                          }}
                          className="h-8 rounded-lg border px-3 text-xs font-medium"
                          style={{
                            borderColor: 'var(--border-subtle)',
                            color: 'var(--text-secondary)',
                          }}
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleSaveNote(hl.id)}
                          className="h-8 rounded-lg px-3 text-xs font-medium"
                          style={{
                            backgroundColor: 'var(--accent)',
                            color: 'var(--accent-contrast)',
                          }}
                        >
                          Save note
                        </button>
                      </div>
                    </div>
                  ) : null}
                </div>
              );
            })
          )}
        </div>
      ) : null}

      {tab === 'settings' ? (
        <div className="flex flex-col gap-4">
          {/* Reading stats */}
          <div
            className="grid grid-cols-3 gap-2 rounded-xl border p-4 text-center"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <div>
              <div className="folio-mono text-2xl font-medium">{stats.totalCardsRead}</div>
              <div className="mt-1 text-xs" style={{ color: 'var(--text-muted)' }}>
                Cards read
              </div>
            </div>
            <div>
              <div className="folio-mono text-2xl font-medium">{stats.currentStreakDays}d</div>
              <div className="mt-1 text-xs" style={{ color: 'var(--text-muted)' }}>
                Streak
              </div>
            </div>
            <div>
              <div className="folio-mono text-2xl font-medium">
                {stats.estimatedMinutesSaved}m
              </div>
              <div className="mt-1 text-xs" style={{ color: 'var(--text-muted)' }}>
                Reclaimed
              </div>
            </div>
          </div>

          {/* Reading Mode */}
          <div
            className="rounded-xl border p-4"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <div className="mb-3 text-[13px] font-medium">Reading mode</div>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  ['flow', 'Flow', 'Milestones only'],
                  ['study', 'Study', 'Includes reflections'],
                ] as const
              ).map(([mode, title, sub]) => {
                const active = prefs.readingMode === mode;
                return (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => onUpdatePrefs((p) => ({ ...p, readingMode: mode }))}
                    className="rounded-lg border p-3 text-left transition-[border-color,background-color] duration-150 ease-out"
                    style={{
                      borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                      backgroundColor: active ? 'var(--bg-raised)' : 'transparent',
                    }}
                  >
                    <div className="text-[13px] font-medium">{title}</div>
                    <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
                      {sub}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Theme & Font Size */}
          <div
            className="grid grid-cols-2 gap-3 rounded-xl border p-4"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <div>
              <div className="mb-2 text-[13px] font-medium">Theme</div>
              <div className="flex flex-wrap gap-1.5">
                {(['system', 'dark', 'paper'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => onUpdatePrefs((p) => ({ ...p, theme: t }))}
                    className="h-9 rounded-lg border px-2.5 text-xs font-medium"
                    style={{
                      borderColor: prefs.theme === t ? 'var(--accent)' : 'var(--border-subtle)',
                      backgroundColor: prefs.theme === t ? 'var(--bg-raised)' : 'transparent',
                    }}
                  >
                    {THEME_LABEL[t]}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <div className="mb-2 text-[13px] font-medium">Text size</div>
              <div className="flex gap-1.5">
                {(['sm', 'md', 'lg'] as const).map((size) => (
                  <button
                    key={size}
                    type="button"
                    onClick={() => onUpdatePrefs((p) => ({ ...p, fontSize: size }))}
                    className="folio-mono h-9 min-w-9 rounded-lg border px-2.5 text-xs font-medium"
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

          {/* Cross-Device JSON Export / Import */}
          <div
            className="rounded-xl border p-4"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <div className="text-[13px] font-medium">Library backup</div>
            <p className="mt-1 text-xs" style={{ color: 'var(--text-muted)' }}>
              Export or import books, progress, and highlights between devices
            </p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => void handleExportJson()}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border px-3 text-xs font-medium"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                <Download className="h-4 w-4" strokeWidth={1.5} />
                <span>Export JSON</span>
              </button>
              <label
                className="inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-lg border px-3 text-xs font-medium"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                <Upload className="h-4 w-4" strokeWidth={1.5} />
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
              <p className="mt-2 text-xs" style={{ color: 'var(--accent)' }} role="alert">
                {backupError}
              </p>
            ) : null}
          </div>
        </div>
      ) : null}
    </BottomSheet>
  );
}
