import type { ScrollCard } from '../types';

export interface ChapterEntry {
  title: string;
  startIndex: number;
  cardCount: number;
  isFrontMatter: boolean;
}

const FRONT_MATTER_TITLE_RE =
  /^(?:half[\s-]*title(?:\s+page)?|frontispiece|title\s*page|copyright(?:\s+page)?|colophon|imprint|dedication(?:\s+page)?|epigraph|table\s+of\s+contents|contents|toc|index|foreword|preface|acknowledg?ments?|about\s+(?:this\s+book|the\s+author)|how\s+to\s+use\s+this\s+book|learning\s+objectives?|objectives?|course\s+objectives?|syllabus|abstract|front\s*matter|editorial\s+note|introduction|prologue|glossary)\b/i;

const MAIN_CHAPTER_TITLE_RE =
  /^(?:chapter\s+(?:\d+|[ivxlcdm]+|one|two|three)\b|part\s+(?:\d+|[ivxlcdm]+|one)\b|book\s+(?:\d+|[ivxlcdm]+|one)\b|unit\s+\d+\b|module\s+\d+\b|lesson\s+\d+\b|section\s+(?:\d+|[ivxlcdm]+)\b|1[.)]\s+\S)/i;

const COPYRIGHT_BODY_RE =
  /\b(?:all\s+rights\s+reserved|isbn[\s:-]*(?:97[89][\d-\s]+|\d{9}[\dxX])|copyright\s*©|©\s*\d{4}|library\s+of\s+congress|printed\s+in\s+|first\s+(?:edition|printing|published))\b/i;

const DEDICATION_BODY_RE = /^(?:dedicated\s+to|to\s+my\s+(?:parents|mother|father|wife|husband|family|friends|mentor)|for\s+(?:my|all)\b)/i;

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

/**
 * Checks whether a card's body looks like publishing/intro front matter
 * (copyright/ISBN notice, dedication note, TOC/index, or half-title/title page).
 */
export function looksLikeFrontMatterContent(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed) return false;
  if (looksLikeTocOrIndexCard(trimmed)) return true;
  if (COPYRIGHT_BODY_RE.test(trimmed)) return true;
  if (trimmed.length <= 220 && DEDICATION_BODY_RE.test(trimmed)) return true;
  return false;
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
        isFrontMatter:
          isFrontMatterTitle(title) || looksLikeFrontMatterContent(card.text),
      });
    } else {
      last.cardCount++;
    }
  }

  return entries;
}

/**
 * Finds the best card index to jump to when skipping all front matter
 * (Half-Title, Frontispiece, Title, Copyright, Dedication, Epigraph, TOC/Index,
 * Foreword, Preface, Acknowledgments, Introduction/Prologue).
 * Returns `null` if no skippable front matter precedes a main chapter.
 */
export function findMainContentCardIndex(cards: ScrollCard[]): number | null {
  if (cards.length < 3) return null;

  const chapters = extractChaptersIndex(cards);
  if (chapters.length >= 2) {
    // Prefer the first explicit "Chapter 1 / Part 1 / Book I / 1. ..." when preceded by front matter.
    const explicitMainIdx = chapters.findIndex(
      (ch, idx) => idx > 0 && MAIN_CHAPTER_TITLE_RE.test(ch.title),
    );
    if (explicitMainIdx > 0) {
      const target = chapters[explicitMainIdx]!;
      const precedesFrontMatter = chapters
        .slice(0, explicitMainIdx)
        .some((ch) => ch.isFrontMatter || looksLikeFrontMatterContent(cards[ch.startIndex]?.text ?? ''));
      if (precedesFrontMatter || target.startIndex <= Math.floor(cards.length * 0.45)) {
        return target.startIndex;
      }
    }

    // Otherwise skip all leading front-matter sections to the first main chapter.
    if (chapters[0]?.isFrontMatter) {
      const firstReal = chapters.find((ch) => !ch.isFrontMatter);
      if (firstReal && firstReal.startIndex > 0) {
        return firstReal.startIndex;
      }
    }
  }

  // Fallback for single-section PDFs whose opening cards are copyright/TOC/index/front-matter pages.
  let frontEnd = 0;
  const maxScan = Math.min(cards.length - 1, Math.ceil(cards.length * 0.4));
  while (frontEnd < maxScan) {
    const card = cards[frontEnd]!;
    if (
      isFrontMatterTitle(card.chapterTitle) ||
      looksLikeFrontMatterContent(card.text)
    ) {
      frontEnd++;
    } else {
      break;
    }
  }

  return frontEnd > 0 && frontEnd < cards.length ? frontEnd : null;
}
