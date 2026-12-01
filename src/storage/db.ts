import type { Book, Highlight, ReadingStats, ScrollCard } from '../types';

const DB_NAME = 'bookscroll-db';
const DB_VERSION = 1;

const STORE_BOOKS = 'books';
const STORE_CARDS = 'cards';
const STORE_HIGHLIGHTS = 'highlights';
const STORE_STATS = 'stats';

const STATS_KEY = 'default';

function todayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

export function createDefaultStats(): ReadingStats {
  return {
    totalCardsRead: 0,
    sprintsCompleted: 0,
    currentStreakDays: 0,
    lastActiveDate: '',
    estimatedMinutesSaved: 0,
  };
}

/**
 * Requests persistent storage so iOS Safari / WebKit does not auto-evict
 * IndexedDB data after 7 days of inactivity.
 */
export async function ensurePersistentStorage(): Promise<boolean> {
  if (typeof navigator === 'undefined' || !navigator.storage?.persist) {
    return false;
  }
  try {
    const already = navigator.storage.persisted ? await navigator.storage.persisted() : false;
    if (already) return true;
    return await navigator.storage.persist();
  } catch {
    return false;
  }
}

let dbPromise: Promise<IDBDatabase> | null = null;

function openDB(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;

      if (!db.objectStoreNames.contains(STORE_BOOKS)) {
        db.createObjectStore(STORE_BOOKS, { keyPath: 'id' });
      }

      if (!db.objectStoreNames.contains(STORE_CARDS)) {
        const cardStore = db.createObjectStore(STORE_CARDS, { keyPath: 'id' });
        cardStore.createIndex('byBookId', 'bookId', { unique: false });
        cardStore.createIndex('byBookAndIndex', ['bookId', 'index'], { unique: true });
      }

      if (!db.objectStoreNames.contains(STORE_HIGHLIGHTS)) {
        const hlStore = db.createObjectStore(STORE_HIGHLIGHTS, { keyPath: 'id' });
        hlStore.createIndex('byBookId', 'bookId', { unique: false });
      }

      if (!db.objectStoreNames.contains(STORE_STATS)) {
        db.createObjectStore(STORE_STATS, { keyPath: 'id' });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => {
      dbPromise = null;
      reject(request.error ?? new Error('Failed to open IndexedDB'));
    };
  });

  return dbPromise;
}

function reqToPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('IndexedDB request failed'));
  });
}

function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('IndexedDB transaction failed'));
    tx.onabort = () => reject(tx.error ?? new Error('IndexedDB transaction aborted'));
  });
}

export async function saveBookWithCards(book: Book, cards: ScrollCard[]): Promise<void> {
  const db = await openDB();
  const tx = db.transaction([STORE_BOOKS, STORE_CARDS], 'readwrite');
  const bookStore = tx.objectStore(STORE_BOOKS);
  const cardStore = tx.objectStore(STORE_CARDS);

  bookStore.put(book);
  for (const card of cards) {
    cardStore.put(card);
  }
  await txDone(tx);
}

export async function getAllBooks(): Promise<Book[]> {
  const db = await openDB();
  const tx = db.transaction(STORE_BOOKS, 'readonly');
  const books = await reqToPromise(tx.objectStore(STORE_BOOKS).getAll());
  return (books as Book[]).sort((a, b) => b.lastReadAt - a.lastReadAt);
}

export async function getBook(bookId: string): Promise<Book | undefined> {
  const db = await openDB();
  const tx = db.transaction(STORE_BOOKS, 'readonly');
  return (await reqToPromise(tx.objectStore(STORE_BOOKS).get(bookId))) as Book | undefined;
}

export async function getBookCards(bookId: string): Promise<ScrollCard[]> {
  const db = await openDB();
  const tx = db.transaction(STORE_CARDS, 'readonly');
  const index = tx.objectStore(STORE_CARDS).index('byBookAndIndex');
  const range = IDBKeyRange.bound([bookId, 0], [bookId, Number.MAX_SAFE_INTEGER]);
  const cards = (await reqToPromise(index.getAll(range))) as ScrollCard[];
  return cards.sort((a, b) => a.index - b.index);
}

export async function updateBookProgress(
  bookId: string,
  currentCardIndex: number,
): Promise<void> {
  const db = await openDB();
  const tx = db.transaction(STORE_BOOKS, 'readwrite');
  const store = tx.objectStore(STORE_BOOKS);
  const existing = (await reqToPromise(store.get(bookId))) as Book | undefined;
  if (existing) {
    existing.currentCardIndex = currentCardIndex;
    existing.lastReadAt = Date.now();
    store.put(existing);
  }
  await txDone(tx);
}

export async function updateCardSelection(
  cardId: string,
  selectedOption: string,
): Promise<void> {
  const db = await openDB();
  const tx = db.transaction(STORE_CARDS, 'readwrite');
  const store = tx.objectStore(STORE_CARDS);
  const card = (await reqToPromise(store.get(cardId))) as ScrollCard | undefined;
  if (card) {
    card.selectedOption = selectedOption;
    store.put(card);
  }
  await txDone(tx);
}

export async function deleteBook(bookId: string): Promise<void> {
  const db = await openDB();
  const tx = db.transaction([STORE_BOOKS, STORE_CARDS, STORE_HIGHLIGHTS], 'readwrite');
  tx.objectStore(STORE_BOOKS).delete(bookId);

  const cardIndex = tx.objectStore(STORE_CARDS).index('byBookId');
  const cardKeys = await reqToPromise(cardIndex.getAllKeys(bookId));
  for (const key of cardKeys) {
    tx.objectStore(STORE_CARDS).delete(key);
  }

  const hlIndex = tx.objectStore(STORE_HIGHLIGHTS).index('byBookId');
  const hlKeys = await reqToPromise(hlIndex.getAllKeys(bookId));
  for (const key of hlKeys) {
    tx.objectStore(STORE_HIGHLIGHTS).delete(key);
  }

  await txDone(tx);
}

export async function getAllHighlights(): Promise<Highlight[]> {
  const db = await openDB();
  const tx = db.transaction(STORE_HIGHLIGHTS, 'readonly');
  const items = (await reqToPromise(tx.objectStore(STORE_HIGHLIGHTS).getAll())) as Highlight[];
  return items.sort((a, b) => b.createdAt - a.createdAt);
}

export async function toggleHighlight(highlight: Highlight): Promise<boolean> {
  const db = await openDB();
  const tx = db.transaction(STORE_HIGHLIGHTS, 'readwrite');
  const store = tx.objectStore(STORE_HIGHLIGHTS);
  const existing = (await reqToPromise(store.get(highlight.id))) as Highlight | undefined;
  if (existing) {
    store.delete(highlight.id);
    await txDone(tx);
    return false;
  }
  store.put(highlight);
  await txDone(tx);
  return true;
}

export async function updateHighlightNote(
  highlightId: string,
  note: string,
): Promise<void> {
  const db = await openDB();
  const tx = db.transaction(STORE_HIGHLIGHTS, 'readwrite');
  const store = tx.objectStore(STORE_HIGHLIGHTS);
  const existing = (await reqToPromise(store.get(highlightId))) as Highlight | undefined;
  if (existing) {
    const trimmed = note.trim();
    if (trimmed) {
      existing.note = trimmed;
    } else {
      delete existing.note;
    }
    store.put(existing);
  }
  await txDone(tx);
}

export async function getReadingStats(): Promise<ReadingStats> {
  const db = await openDB();
  const tx = db.transaction(STORE_STATS, 'readonly');
  const record = (await reqToPromise(tx.objectStore(STORE_STATS).get(STATS_KEY))) as
    | (ReadingStats & { id: string })
    | undefined;
  if (!record) return createDefaultStats();
  const { id: _id, ...stats } = record;
  return stats;
}

function updateStreak(stats: ReadingStats, today: string): number {
  if (!stats.lastActiveDate) return 1;
  if (stats.lastActiveDate === today) return Math.max(1, stats.currentStreakDays);

  const prev = new Date(`${stats.lastActiveDate}T00:00:00Z`).getTime();
  const curr = new Date(`${today}T00:00:00Z`).getTime();
  const diffDays = Math.round((curr - prev) / 86_400_000);
  if (diffDays === 1) return stats.currentStreakDays + 1;
  return 1;
}

export async function recordCardRead(): Promise<ReadingStats> {
  const db = await openDB();
  const tx = db.transaction(STORE_STATS, 'readwrite');
  const store = tx.objectStore(STORE_STATS);
  const existing = (await reqToPromise(store.get(STATS_KEY))) as
    | (ReadingStats & { id: string })
    | undefined;

  const base: ReadingStats = existing ? { ...existing } : createDefaultStats();
  const today = todayKey();
  const next: ReadingStats = {
    totalCardsRead: base.totalCardsRead + 1,
    sprintsCompleted: base.sprintsCompleted,
    currentStreakDays: updateStreak(base, today),
    lastActiveDate: today,
    estimatedMinutesSaved: Number(((base.totalCardsRead + 1) * 0.35).toFixed(1)),
  };

  store.put({ id: STATS_KEY, ...next });
  await txDone(tx);
  return next;
}

export async function recordSprintComplete(): Promise<ReadingStats> {
  const db = await openDB();
  const tx = db.transaction(STORE_STATS, 'readwrite');
  const store = tx.objectStore(STORE_STATS);
  const existing = (await reqToPromise(store.get(STATS_KEY))) as
    | (ReadingStats & { id: string })
    | undefined;

  const base: ReadingStats = existing ? { ...existing } : createDefaultStats();
  const today = todayKey();
  const next: ReadingStats = {
    ...base,
    sprintsCompleted: base.sprintsCompleted + 1,
    currentStreakDays: updateStreak(base, today),
    lastActiveDate: today,
  };

  store.put({ id: STATS_KEY, ...next });
  await txDone(tx);
  return next;
}

export async function getAllCardsRaw(): Promise<ScrollCard[]> {
  const db = await openDB();
  const tx = db.transaction(STORE_CARDS, 'readonly');
  return (await reqToPromise(tx.objectStore(STORE_CARDS).getAll())) as ScrollCard[];
}

export async function restoreFullBackup(payload: {
  books: Book[];
  cards: ScrollCard[];
  highlights: Highlight[];
  stats: ReadingStats;
}): Promise<void> {
  const db = await openDB();
  const tx = db.transaction(
    [STORE_BOOKS, STORE_CARDS, STORE_HIGHLIGHTS, STORE_STATS],
    'readwrite',
  );

  const bookStore = tx.objectStore(STORE_BOOKS);
  const cardStore = tx.objectStore(STORE_CARDS);
  const hlStore = tx.objectStore(STORE_HIGHLIGHTS);
  const statsStore = tx.objectStore(STORE_STATS);

  bookStore.clear();
  cardStore.clear();
  hlStore.clear();

  for (const book of payload.books) bookStore.put(book);
  for (const card of payload.cards) cardStore.put(card);
  for (const hl of payload.highlights) hlStore.put(hl);
  statsStore.put({ id: STATS_KEY, ...payload.stats });

  await txDone(tx);
}
