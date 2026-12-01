import { describe, expect, it } from 'vitest';
import type { ScrollCard } from '../../types';
import {
  extractChaptersIndex,
  findMainContentCardIndex,
  isFrontMatterTitle,
  looksLikeFrontMatterContent,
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
  it('recognizes all standard publishing front-matter headings', () => {
    const headings = [
      'Half-Title Page',
      'Frontispiece',
      'Title Page',
      'Copyright Page',
      'Dedication',
      'Epigraph',
      'Table of Contents',
      'Index',
      'Foreword',
      'Preface',
      'Acknowledgments',
      'Introduction',
      'Prologue',
      'Learning Objectives',
    ];
    for (const h of headings) {
      expect(isFrontMatterTitle(h)).toBe(true);
    }
    expect(isFrontMatterTitle('Chapter 1: Foundations')).toBe(false);
  });

  it('groups sequential cards into chapter entries and flags front matter', () => {
    const cards = [
      makeCard(0, 'Half-Title Page'),
      makeCard(1, 'Table of Contents'),
      makeCard(2, 'Preface'),
      makeCard(3, 'Introduction'),
      makeCard(4, 'Chapter 1: Foundations'),
      makeCard(5, 'Chapter 1: Foundations'),
    ];

    const index = extractChaptersIndex(cards);
    expect(index).toHaveLength(5);
    expect(index[0]?.isFrontMatter).toBe(true);
    expect(index[3]?.isFrontMatter).toBe(true);
    expect(index[4]).toMatchObject({
      title: 'Chapter 1: Foundations',
      startIndex: 4,
      cardCount: 2,
      isFrontMatter: false,
    });
  });

  it('finds main content card index past all 11 front-matter types', () => {
    const cards = [
      makeCard(0, 'Half-Title Page'),
      makeCard(1, 'Frontispiece'),
      makeCard(2, 'Title Page'),
      makeCard(3, 'Copyright Page'),
      makeCard(4, 'Dedication'),
      makeCard(5, 'Epigraph'),
      makeCard(6, 'Table of Contents'),
      makeCard(7, 'Foreword'),
      makeCard(8, 'Preface'),
      makeCard(9, 'Acknowledgments'),
      makeCard(10, 'Prologue'),
      makeCard(11, 'Chapter 1: Deep Focus'),
    ];

    expect(findMainContentCardIndex(cards)).toBe(11);
  });

  it('detects copyright, dedication, and TOC dot-leader cards even in single-section books', () => {
    expect(looksLikeTocOrIndexCard('Chapter 1 .......... 12\nChapter 2 .......... 34')).toBe(true);
    expect(looksLikeFrontMatterContent('Copyright © 2024. All rights reserved. ISBN 978-0-123456-78-9')).toBe(true);
    expect(looksLikeFrontMatterContent('Dedicated to my parents and mentors.')).toBe(true);
    expect(looksLikeFrontMatterContent('This is normal prose inside a book.')).toBe(false);

    const cards = [
      makeCard(0, 'Pages 1-5', 'Copyright © 2024. All rights reserved. ISBN 978-0-123456-78-9'),
      makeCard(1, 'Pages 1-5', 'Preface ........ 3\nChapter 1 ...... 11\nChapter 2 ...... 29'),
      makeCard(2, 'Pages 1-5', 'Actual story prose starts right here in full sentences.'),
    ];
    expect(findMainContentCardIndex(cards)).toBe(2);
  });
});
