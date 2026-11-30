import { describe, expect, it } from 'vitest';
import {
  cleanExtractedPages,
  isStandalonePageNumber,
  normalizeText,
  splitIntoParagraphs,
} from '../cleaner';

describe('cleaner', () => {
  it('fixes hyphenated line wraps and excess blank lines', () => {
    const raw = 'This is an extra-\nordinary idea.\r\n\r\n\r\nNext para.';
    expect(normalizeText(raw)).toBe('This is an extraordinary idea.\n\nNext para.');
  });

  it('identifies standalone page numbers', () => {
    expect(isStandalonePageNumber('42')).toBe(true);
    expect(isStandalonePageNumber('Page 12 of 240')).toBe(true);
    expect(isStandalonePageNumber('- 7 -')).toBe(true);
    expect(isStandalonePageNumber('Chapter 4: Deep Work')).toBe(false);
    expect(isStandalonePageNumber('He had 42 apples in the basket.')).toBe(false);
  });

  it('strips repeating headers, footers, and page numbers from multi-page extractions', () => {
    const pages = [
      'THE BOOK TITLE\nFirst paragraph on page one.\n1',
      'THE BOOK TITLE\nSecond paragraph on page two.\n2',
      'THE BOOK TITLE\nThird paragraph on page three.\n3',
      'THE BOOK TITLE\nFourth paragraph on page four.\n4',
    ];
    const cleaned = cleanExtractedPages(pages);
    expect(cleaned).toEqual([
      'First paragraph on page one.',
      'Second paragraph on page two.',
      'Third paragraph on page three.',
      'Fourth paragraph on page four.',
    ]);
  });

  it('keeps rapid dialogue turns separated as individual lines for grouping', () => {
    const text = '“Are we ready?”\n“Yes, let us go.”\n“Right now?”';
    expect(splitIntoParagraphs(text)).toEqual([
      '“Are we ready?”',
      '“Yes, let us go.”',
      '“Right now?”',
    ]);
  });
});
