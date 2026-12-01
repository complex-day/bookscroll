import type { ScrollCard } from '../types';

export interface ChapterEntry {
  title: string;
  startIndex: number;
  cardCount: number;
  isFrontMatter: boolean;
}

const FRONT_MATTER_TITLE_RE =
  /^(?:cover|title\s*page|half\s*title|copyright|colophon|dedication|epigraph|table\s+of\s+contents|contents|toc|index|preface|foreword|acknowledg?ments?|about\s+(?:this\s+book|the\s+author)|how\s+to\s+use\s+this\s+book|learning\s+objectives?|objectives?|course\s+objectives?|syllabus|abstract|front\s*matter|editorial\s+note|glossary)\b/i;

const MAIN_CHAPTER_TITLE_RE =
  /^(?:chapter\s+(?:\d+|[ivxlcdm]+|one|two|three)\b|part\s+(?:\d+|[ivxlcdm]+|one)\b|unit\s+\d+\b|module\s+\d+\b|lesson\s+\d+\b|1[.)]\s+\S)/i;

/**
 * Checks whether a card looks like a Table of Contents / Index listing
 * (e.g. dotted leaders `..... 14` or multiple lines ending in page numbers).
 */
export function looksLikeTocOrIndexCard(text: string): boolean {
  const lines = text
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return false;

  if (/\.{3,}\s*\d+/.test(text)) return true;

  const pageRefLines = lines.filter((l) => /\s\d{1,4}$/.test(l)).length;
  return lines.length >= 3 && pageRefLines >= Math.ceil(lines.length * 0.6);
}

export function isFrontMatterTitle(title: string): boolean {
  return FRONT_MATTER_TITLE_RE.test(title.trim());
}

/**
 * Groups sequential visible cards into distinct chapters/sections for quick navigation.
 */
export function extractChaptersIndex(cards: ScrollCard[]): ChapterEntry[] {
  if (cards.length === 0) return [];

  const entries: ChapterEntry[] = [];

  for (let i = 0; i < cards.length; i++) {
    const card = cards[i]!;
    const title = card.chapterTitle.trim() || 'Reading';
    const last = entries[entries.length - 1];

    if (!last || last.title !== title) {
      entries.push({
        title,
        startIndex: i,
        cardCount: 1,
        isFrontMatter: isFrontMatterTitle(title),
      });
    } else {
      last.cardCount++;
    }
  }

  return entries;
}

/**
 * Finds the best card index to jump to when skipping front matter (index, preface, objectives, etc.).
 * Returns `null` if no skippable front matter precedes a main chapter.
 */
export function findMainContentCardIndex(cards: ScrollCard[]): number | null {
  if (cards.length < 3) return null;

  const chapters = extractChaptersIndex(cards);
  if (chapters.length >= 2) {
    // Prefer the first explicit "Chapter 1 / Part 1 / 1. ..." when earlier sections are front matter.
    const explicitMainIdx = chapters.findIndex(
      (ch, idx) => idx > 0 && MAIN_CHAPTER_TITLE_RE.test(ch.title),
    );
    if (explicitMainIdx > 0) {
      const target = chapters[explicitMainIdx]!;
      const precedesFrontMatter = chapters
        .slice(0, explicitMainIdx)
        .some((ch) => ch.isFrontMatter || looksLikeTocOrIndexCard(cards[ch.startIndex]?.text ?? ''));
      if (precedesFrontMatter || target.startIndex <= Math.floor(cards.length * 0.45)) {
        return target.startIndex;
      }
    }

    // Otherwise skip leading front-matter sections to the first non-front-matter chapter.
    if (chapters[0]?.isFrontMatter) {
      const firstReal = chapters.find((ch) => !ch.isFrontMatter);
      if (firstReal && firstReal.startIndex > 0) {
        return firstReal.startIndex;
      }
    }
  }

  // Fallback for single-section PDFs whose opening cards are TOC/index pages.
  let tocEnd = 0;
  const maxScan = Math.min(cards.length - 1, Math.ceil(cards.length * 0.35));
  while (tocEnd < maxScan) {
    const card = cards[tocEnd]!;
    if (isFrontMatterTitle(card.chapterTitle) || looksLikeTocOrIndexCard(card.text)) {
      tocEnd++;
    } else {
      break;
    }
  }

  return tocEnd > 0 && tocEnd < cards.length ? tocEnd : null;
}
