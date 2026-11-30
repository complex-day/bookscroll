import { describe, expect, it } from 'vitest';
import { validateBackupPayload } from '../backup';

describe('backup validation', () => {
  it('accepts a valid bookscroll-backup-v1 payload', () => {
    const valid = {
      schema: 'bookscroll-backup-v1',
      exportedAt: 1700000000000,
      prefs: {
        theme: 'dark',
        fontSize: 'lg',
        readingMode: 'flow',
        activeBookId: 'b1',
      },
      stats: {
        totalCardsRead: 12,
        sprintsCompleted: 2,
        currentStreakDays: 3,
        lastActiveDate: '2026-11-30',
        estimatedMinutesSaved: 4.2,
      },
      books: [
        {
          id: 'b1',
          title: 'Test Book',
          author: 'Author',
          sourceType: 'txt',
          totalCards: 1,
          currentCardIndex: 0,
          createdAt: 1,
          lastReadAt: 1,
        },
      ],
      cards: [
        {
          id: 'b1-card-0',
          bookId: 'b1',
          index: 0,
          type: 'paragraph',
          chapterTitle: 'Ch 1',
          text: 'Hello world.',
          wordCount: 2,
        },
      ],
      highlights: [],
    };

    const parsed = validateBackupPayload(valid);
    expect(parsed.books).toHaveLength(1);
    expect(parsed.prefs.readingMode).toBe('flow');
    expect(parsed.stats.totalCardsRead).toBe(12);
  });

  it('rejects unrecognized schema payloads', () => {
    expect(() => validateBackupPayload({ schema: 'other-v1' })).toThrow();
    expect(() => validateBackupPayload(null)).toThrow();
  });
});
