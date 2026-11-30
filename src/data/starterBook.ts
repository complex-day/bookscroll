import { buildBookCards } from '../engine/chunker';
import type { Book, ParsedChapter, ScrollCard } from '../types';

export const STARTER_BOOK_ID = 'demo-anti-doomscroll-guide';

const STARTER_CHAPTERS: ParsedChapter[] = [
  {
    title: '1. The 90-Second Trap',
    paragraphs: [
      'You kick off a coding agent, watch the spinner start turning, and tell yourself you will check your phone for just ten seconds. Twenty minutes later, your agent finished long ago, yet your thumb is still flicking through strangers arguing in short-form video feeds.',
      'The problem is rarely laziness. Your brain simply dislikes idle waiting, so it reaches for the lowest-friction dopamine loop within arm’s reach. Replacing a habit works far better than trying to suppress it with willpower alone.',
      'Imagine if that exact muscle memory—unlock, open app, swipe up—dropped you straight into a book you already wanted to finish. No table of contents wall, no tiny serif page shrinking to fit a phone screen, just one crisp idea per swipe.',
    ],
  },
  {
    title: '2. Why Small Cards Win',
    paragraphs: [
      '“Why not just open a normal e-reader app?”',
      '“Because a full page of 350 words feels like homework when you only have two minutes.”',
      '“And a 50-word card?”',
      '“You read one without thinking, swipe once, and suddenly you are six chapters deep by Friday.”',
      'Momentum is built out of embarrassingly small completions. When every swipe delivers a complete thought—and never slices a sentence awkwardly in half—reading stops feeling like an obligation and starts feeling effortless.',
      'Even better, pausing every dozen cards to tap a quick reflection or save a sharp sentence turns passive skimming into real retention. One saved insight from a two-minute build wait beats a hundred forgotten Reels.',
    ],
  },
  {
    title: '3. Your Own Books, Local & Light',
    paragraphs: [
      'Upload any EPUB, PDF, Markdown, or plain text file straight from your phone. Bookscroll cleans up noisy PDF page numbers, splits long chapters into calm reading cards, and keeps your place locally in your browser.',
      'When your next build starts, open Bookscroll, start a two-minute sprint, and claim back your waiting time—one swipe at a time.',
    ],
  },
];

export function createStarterBook(): { book: Book; cards: ScrollCard[] } {
  const now = Date.now();
  const cards = buildBookCards(STARTER_BOOK_ID, STARTER_CHAPTERS, {
    reflectionInterval: 4,
  });

  const book: Book = {
    id: STARTER_BOOK_ID,
    title: 'The Anti-Doomscroll Field Guide',
    author: 'Bookscroll Starter',
    sourceType: 'demo',
    totalCards: cards.length,
    currentCardIndex: 0,
    createdAt: now,
    lastReadAt: now,
  };

  return { book, cards };
}
