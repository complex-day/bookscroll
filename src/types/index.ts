export type BookSourceType = 'demo' | 'txt' | 'md' | 'epub' | 'pdf' | 'paste';

export type CardType = 'paragraph' | 'milestone' | 'reflection';

export type ThemeChoice = 'system' | 'dark' | 'paper';

export type FontSize = 'sm' | 'md' | 'lg';

export type ReadingMode = 'flow' | 'study';

export interface Book {
  id: string;
  title: string;
  author: string;
  sourceType: BookSourceType;
  totalCards: number;
  currentCardIndex: number;
  createdAt: number;
  lastReadAt: number;
}

export interface ScrollCard {
  id: string;
  bookId: string;
  index: number;
  type: CardType;
  chapterTitle: string;
  text: string;
  promptOptions?: string[];
  selectedOption?: string;
  wordCount: number;
}

export interface Highlight {
  id: string;
  bookId: string;
  cardId: string;
  text: string;
  note?: string;
  createdAt: number;
}

export interface ReadingStats {
  totalCardsRead: number;
  sprintsCompleted: number;
  currentStreakDays: number;
  lastActiveDate: string; // YYYY-MM-DD
  estimatedMinutesSaved: number;
}

export interface UserPrefs {
  theme: ThemeChoice;
  fontSize: FontSize;
  readingMode: ReadingMode;
  activeBookId: string | null;
}

export interface ParsedChapter {
  title: string;
  paragraphs: string[];
}

export interface ParsedBook {
  title: string;
  author: string;
  sourceType: BookSourceType;
  chapters: ParsedChapter[];
}
