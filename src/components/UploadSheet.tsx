import { useState } from 'react';
import { FileText, Loader2, Upload } from 'lucide-react';
import { buildBookCards } from '../engine/chunker';
import { parseBookFile, parsePastedBook } from '../parsers';
import { saveBookWithCards } from '../storage/db';
import type { Book, ParsedBook, ScrollCard } from '../types';
import { BottomSheet } from './BottomSheet';

interface UploadSheetProps {
  open: boolean;
  onClose: () => void;
  onBookCreated: (book: Book, cards: ScrollCard[]) => void;
}

export function UploadSheet({ open, onClose, onBookCreated }: UploadSheetProps) {
  const [tab, setTab] = useState<'file' | 'paste'>('file');
  const [pasteTitle, setPasteTitle] = useState('');
  const [pasteText, setPasteText] = useState('');
  const [isParsing, setIsParsing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const finalizeBook = async (parsed: ParsedBook) => {
    const bookId =
      typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : `book-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

    const cards = buildBookCards(bookId, parsed.chapters);
    if (cards.length === 0) {
      throw new Error('Could not generate reading cards from this content.');
    }

    const now = Date.now();
    const book: Book = {
      id: bookId,
      title: parsed.title,
      author: parsed.author,
      sourceType: parsed.sourceType,
      totalCards: cards.length,
      currentCardIndex: 0,
      createdAt: now,
      lastReadAt: now,
    };

    await saveBookWithCards(book, cards);
    onBookCreated(book, cards);
    setPasteTitle('');
    setPasteText('');
    setProgress(0);
    onClose();
  };

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setError(null);
    setIsParsing(true);
    setProgress(5);

    try {
      const parsed = await parseBookFile(file, (pct) => setProgress(pct));
      await finalizeBook(parsed);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to import book.');
    } finally {
      setIsParsing(false);
    }
  };

  const handlePasteSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setIsParsing(true);
    setProgress(50);

    try {
      const parsed = parsePastedBook({
        title: pasteTitle,
        text: pasteText,
      });
      await finalizeBook(parsed);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to process pasted text.');
    } finally {
      setIsParsing(false);
    }
  };

  return (
    <BottomSheet open={open} title="Add Book" onClose={onClose}>
      <div className="mb-4 grid grid-cols-2 gap-2 rounded-2xl border p-1" style={{ borderColor: 'var(--border-subtle)' }}>
        <button
          type="button"
          onClick={() => {
            setTab('file');
            setError(null);
          }}
          className="min-h-10 rounded-xl text-xs font-semibold transition-colors"
          style={{
            backgroundColor: tab === 'file' ? 'var(--accent)' : 'transparent',
            color: tab === 'file' ? 'var(--accent-contrast)' : 'var(--text-muted)',
          }}
        >
          Phone File (PDF/EPUB/TXT)
        </button>
        <button
          type="button"
          onClick={() => {
            setTab('paste');
            setError(null);
          }}
          className="min-h-10 rounded-xl text-xs font-semibold transition-colors"
          style={{
            backgroundColor: tab === 'paste' ? 'var(--accent)' : 'transparent',
            color: tab === 'paste' ? 'var(--accent-contrast)' : 'var(--text-muted)',
          }}
        >
          Paste Text / Article
        </button>
      </div>

      {error ? (
        <div
          role="alert"
          className="mb-4 rounded-2xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs text-red-400"
        >
          {error}
        </div>
      ) : null}

      {isParsing ? (
        <div className="flex flex-col items-center justify-center gap-3 py-10 text-center">
          <Loader2 className="h-7 w-7 animate-spin" style={{ color: 'var(--accent)' }} />
          <p className="text-sm font-medium">Turning book into scroll cards... {progress}%</p>
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
            Everything stays local on your device.
          </p>
        </div>
      ) : tab === 'file' ? (
        <label
          className="flex cursor-pointer flex-col items-center justify-center gap-3 rounded-3xl border-2 border-dashed px-6 py-10 text-center transition-opacity active:opacity-80"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <span
            className="flex h-12 w-12 items-center justify-center rounded-full"
            style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
          >
            <Upload className="h-5 w-5" />
          </span>
          <div>
            <p className="text-sm font-semibold">Tap to choose a book from your phone</p>
            <p className="mt-1 text-xs" style={{ color: 'var(--text-muted)' }}>
              Supports .pdf, .epub, .txt, and .md — parsed offline
            </p>
          </div>
          <input
            type="file"
            accept=".pdf,.epub,.txt,.md,.markdown,application/pdf,application/epub+zip,text/plain,text/markdown"
            onChange={handleFileChange}
            className="sr-only"
          />
        </label>
      ) : (
        <form onSubmit={handlePasteSubmit} className="flex flex-col gap-3">
          <div>
            <label className="mb-1 block text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
              Title (optional)
            </label>
            <input
              type="text"
              value={pasteTitle}
              onChange={(e) => setPasteTitle(e.target.value)}
              placeholder="e.g. Paul Graham Essay or Book Chapter"
              className="w-full rounded-2xl border bg-transparent px-4 py-3 text-sm focus:outline-none"
              style={{ borderColor: 'var(--border-subtle)' }}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
              Text / Markdown
            </label>
            <textarea
              rows={6}
              required
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
              placeholder="Paste chapters, notes, or an article here..."
              className="w-full rounded-2xl border bg-transparent px-4 py-3 text-sm focus:outline-none"
              style={{ borderColor: 'var(--border-subtle)' }}
            />
          </div>
          <button
            type="submit"
            className="mt-1 inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl px-4 text-sm font-semibold transition-transform active:scale-[0.98]"
            style={{
              backgroundColor: 'var(--accent)',
              color: 'var(--accent-contrast)',
            }}
          >
            <FileText className="h-4 w-4" />
            <span>Convert to Scroll Cards</span>
          </button>
        </form>
      )}
    </BottomSheet>
  );
}
