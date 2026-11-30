import { describe, expect, it } from 'vitest';
import { parsePlainText } from '../txtParser';

describe('parsePlainText', () => {
  it('splits markdown headings into separate chapters', () => {
    const md = [
      '# Chapter 1: Focus',
      'First paragraph about focus and deep work.',
      '## Chapter 2: Habits',
      'Second paragraph about replacing doomscrolling.',
    ].join('\n\n');

    const book = parsePlainText(md, { title: 'My Notes', sourceType: 'md' });
    expect(book.title).toBe('My Notes');
    expect(book.chapters).toHaveLength(2);
    expect(book.chapters[0]?.title).toBe('Chapter 1: Focus');
    expect(book.chapters[1]?.title).toBe('Chapter 2: Habits');
  });

  it('handles plain text without headings as a single reading chapter', () => {
    const txt = 'Paragraph one.\n\nParagraph two.';
    const book = parsePlainText(txt, { title: 'Plain', sourceType: 'txt' });
    expect(book.chapters).toHaveLength(1);
    expect(book.chapters[0]?.paragraphs).toEqual(['Paragraph one.', 'Paragraph two.']);
  });
});
