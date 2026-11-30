import type { Book, Highlight, ReadingStats, ScrollCard, UserPrefs } from '../types';
import {
  createDefaultStats,
  getAllBooks,
  getAllCardsRaw,
  getAllHighlights,
  getReadingStats,
  restoreFullBackup,
} from './db';
import { loadPrefs, savePrefs } from './prefs';

export interface BookscrollBackup {
  schema: 'bookscroll-backup-v1';
  exportedAt: number;
  prefs: UserPrefs;
  stats: ReadingStats;
  books: Book[];
  cards: ScrollCard[];
  highlights: Highlight[];
}

export function validateBackupPayload(raw: unknown): BookscrollBackup {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Invalid backup file: expected a JSON object.');
  }
  const obj = raw as Record<string, unknown>;
  if (obj.schema !== 'bookscroll-backup-v1') {
    throw new Error('Unsupported backup version or unrecognized JSON file.');
  }
  if (!Array.isArray(obj.books) || !Array.isArray(obj.cards) || !Array.isArray(obj.highlights)) {
    throw new Error('Backup file is missing books, cards, or highlights arrays.');
  }

  for (const book of obj.books) {
    if (!book || typeof book !== 'object' || typeof (book as Book).id !== 'string') {
      throw new Error('Backup file contains an invalid book entry.');
    }
  }
  for (const card of obj.cards) {
    if (
      !card ||
      typeof card !== 'object' ||
      typeof (card as ScrollCard).id !== 'string' ||
      typeof (card as ScrollCard).bookId !== 'string'
    ) {
      throw new Error('Backup file contains an invalid card entry.');
    }
  }

  const statsRaw = obj.stats as Partial<ReadingStats> | undefined;
  const stats: ReadingStats = {
    ...createDefaultStats(),
    ...(statsRaw && typeof statsRaw === 'object' ? statsRaw : {}),
  };

  const prefsRaw = obj.prefs as Partial<UserPrefs> | undefined;
  const currentPrefs = loadPrefs();
  const prefs: UserPrefs = {
    theme:
      prefsRaw?.theme === 'dark' || prefsRaw?.theme === 'paper' || prefsRaw?.theme === 'system'
        ? prefsRaw.theme
        : currentPrefs.theme,
    fontSize:
      prefsRaw?.fontSize === 'sm' || prefsRaw?.fontSize === 'md' || prefsRaw?.fontSize === 'lg'
        ? prefsRaw.fontSize
        : currentPrefs.fontSize,
    readingMode:
      prefsRaw?.readingMode === 'flow' || prefsRaw?.readingMode === 'study'
        ? prefsRaw.readingMode
        : currentPrefs.readingMode,
    activeBookId: typeof prefsRaw?.activeBookId === 'string' ? prefsRaw.activeBookId : null,
  };

  return {
    schema: 'bookscroll-backup-v1',
    exportedAt: typeof obj.exportedAt === 'number' ? obj.exportedAt : Date.now(),
    prefs,
    stats,
    books: obj.books as Book[],
    cards: obj.cards as ScrollCard[],
    highlights: obj.highlights as Highlight[],
  };
}

export async function exportLibraryBackup(): Promise<string> {
  const [books, cards, highlights, stats] = await Promise.all([
    getAllBooks(),
    getAllCardsRaw(),
    getAllHighlights(),
    getReadingStats(),
  ]);

  const payload: BookscrollBackup = {
    schema: 'bookscroll-backup-v1',
    exportedAt: Date.now(),
    prefs: loadPrefs(),
    stats,
    books,
    cards,
    highlights,
  };

  return JSON.stringify(payload, null, 2);
}

export async function importLibraryBackup(jsonString: string): Promise<BookscrollBackup> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonString);
  } catch {
    throw new Error('Could not parse JSON backup file.');
  }

  const validated = validateBackupPayload(parsed);
  await restoreFullBackup({
    books: validated.books,
    cards: validated.cards,
    highlights: validated.highlights,
    stats: validated.stats,
  });
  savePrefs(validated.prefs);
  return validated;
}
