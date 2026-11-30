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
      throw new Error('Could not generate reading cards from this content');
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
      setError(err instanceof Error ? err.message : 'Failed to import book');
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
      setError(err instanceof Error ? err.message : 'Failed to process pasted text');
    } finally {
      setIsParsing(false);
    }
  };

  return (
    <BottomSheet open={open} title="Add book" onClose={onClose}>
      <div
        className="mb-4 grid grid-cols-2 gap-1 rounded-xl border p-1"
        style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-canvas)' }}
      >
        <button
          type="button"
          onClick={() => {
            setTab('file');
            setError(null);
          }}
          className="h-9 rounded-lg text-[13px] font-medium transition-[background-color,color] duration-150 ease-out"
          style={{
            backgroundColor: tab === 'file' ? 'var(--bg-raised)' : 'transparent',
            color: tab === 'file' ? 'var(--text-primary)' : 'var(--text-muted)',
          }}
        >
          File upload
        </button>
        <button
          type="button"
          onClick={() => {
            setTab('paste');
            setError(null);
          }}
          className="h-9 rounded-lg text-[13px] font-medium transition-[background-color,color] duration-150 ease-out"
          style={{
            backgroundColor: tab === 'paste' ? 'var(--bg-raised)' : 'transparent',
            color: tab === 'paste' ? 'var(--text-primary)' : 'var(--text-muted)',
          }}
        >
          Paste text
        </button>
      </div>

      {error ? (
        <div
          role="alert"
          className="mb-4 rounded-lg border px-4 py-3 text-xs"
          style={{
            borderColor: 'var(--accent)',
            backgroundColor: 'var(--accent-soft)',
            color: 'var(--text-primary)',
          }}
        >
          {error}
        </div>
      ) : null}

      {isParsing ? (
        <div className="flex flex-col items-center justify-center gap-3 py-10 text-center">
          <Loader2
            className="h-6 w-6 animate-spin"
            strokeWidth={1.5}
            style={{ color: 'var(--accent)' }}
          />
          <p className="folio-mono text-sm font-medium">Preparing cards — {progress}%</p>
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
            Stored locally on your device
          </p>
        </div>
      ) : tab === 'file' ? (
        <label
          className="flex cursor-pointer flex-col items-center justify-center gap-3 rounded-xl border border-dashed px-6 py-10 text-center transition-[background-color] duration-150 ease-out"
          style={{
            borderColor: 'var(--border-subtle)',
            backgroundColor: 'var(--bg-canvas)',
          }}
        >
          <span
            className="flex h-10 w-10 items-center justify-center rounded-lg border"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-secondary)',
            }}
          >
            <Upload className="h-4 w-4" strokeWidth={1.5} />
          </span>
          <div>
            <p className="text-sm font-medium">Choose PDF, EPUB, TXT, or Markdown</p>
            <p className="mt-1 text-xs" style={{ color: 'var(--text-muted)' }}>
              Parsed offline in your browser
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
            <label
              className="mb-1.5 block text-xs font-medium"
              style={{ color: 'var(--text-secondary)' }}
            >
              Title
            </label>
            <input
              type="text"
              value={pasteTitle}
              onChange={(e) => setPasteTitle(e.target.value)}
              placeholder="Essay or chapter title"
              className="w-full rounded-lg border bg-transparent px-3.5 py-2.5 text-sm focus:outline-none"
              style={{ borderColor: 'var(--border-subtle)' }}
            />
          </div>
          <div>
            <label
              className="mb-1.5 block text-xs font-medium"
              style={{ color: 'var(--text-secondary)' }}
            >
              Text or Markdown
            </label>
            <textarea
              rows={6}
              required
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
              placeholder="Paste chapters, notes, or an article"
              className="w-full rounded-lg border bg-transparent px-3.5 py-2.5 text-sm focus:outline-none"
              style={{ borderColor: 'var(--border-subtle)' }}
            />
          </div>
          <button
            type="submit"
            className="mt-1 inline-flex h-11 items-center justify-center gap-2 rounded-lg px-4 text-sm font-medium transition-[opacity,transform] duration-150 ease-out active:scale-[0.98]"
            style={{
              backgroundColor: 'var(--accent)',
              color: 'var(--accent-contrast)',
            }}
          >
            <FileText className="h-4 w-4" strokeWidth={1.5} />
            <span>Convert to cards</span>
          </button>
        </form>
      )}
    </BottomSheet>
  );
}
