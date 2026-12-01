import { describe, expect, it } from 'vitest';
import type { ScrollCard } from '../../types';
import {
  extractChaptersIndex,
  findMainContentCardIndex,
  looksLikeTocOrIndexCard,
} from '../chapters';

function makeCard(index: number, chapterTitle: string, text = 'Sample reading text.'): ScrollCard {
  return {
    id: `c-${index}`,
    bookId: 'b1',
    index,
    type: 'paragraph',
    chapterTitle,
    text,
    wordCount: 3,
  };
}

describe('chapters engine', () => {
  it('groups sequential cards into chapter entries and flags front matter', () => {
    const cards = [
      makeCard(0, 'Table of Contents'),
      makeCard(1, 'Objectives'),
      makeCard(2, 'Objectives'),
      makeCard(3, 'Chapter 1: Foundations'),
      makeCard(4, 'Chapter 1: Foundations'),
    ];

    const index = extractChaptersIndex(cards);
    expect(index).toHaveLength(3);
    expect(index[0]).toMatchObject({ title: 'Table of Contents', startIndex: 0, isFrontMatter: true });
    expect(index[1]).toMatchObject({ title: 'Objectives', startIndex: 1, cardCount: 2, isFrontMatter: true });
    expect(index[2]).toMatchObject({
      title: 'Chapter 1: Foundations',
      startIndex: 3,
      cardCount: 2,
      isFrontMatter: false,
    });
  });

  it('finds main content card index past index, preface, and objectives', () => {
    const cards = [
      makeCard(0, 'Copyright'),
      makeCard(1, 'Table of Contents'),
      makeCard(2, 'Learning Objectives'),
      makeCard(3, 'Preface'),
      makeCard(4, 'Chapter 1: Deep Focus'),
      makeCard(5, 'Chapter 1: Deep Focus'),
    ];

    expect(findMainContentCardIndex(cards)).toBe(4);
  });

  it('detects TOC dot-leader cards even in single-section books', () => {
    expect(looksLikeTocOrIndexCard('Chapter 1 .......... 12\nChapter 2 .......... 34')).toBe(true);
    expect(looksLikeTocOrIndexCard('This is normal prose inside a book.')).toBe(false);

    const cards = [
      makeCard(0, 'Pages 1-5', 'Preface ........ 3\nChapter 1 ...... 11\nChapter 2 ...... 29'),
      makeCard(1, 'Pages 1-5', 'Introduction 5\nObjectives 7\nSummary 9'),
      makeCard(2, 'Pages 1-5', 'Actual story prose starts right here in full sentences.'),
    ];
    expect(findMainContentCardIndex(cards)).toBe(2);
  });
});
