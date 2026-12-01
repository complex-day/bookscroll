import { normalizeText, splitIntoParagraphs } from '../engine/cleaner';
import type { BookSourceType, ParsedBook, ParsedChapter } from '../types';

const HEADING_RE =
  /^(?:#{1,3}\s+(.+)|((?:half[\s-]*title(?:\s+page)?|frontispiece|title\s*page|copyright(?:\s+page)?|dedication(?:\s+page)?|epigraph|table\s+of\s+contents|contents|index|foreword|preface|acknowledg?ments?|introduction|prologue|objectives?|learning\s+objectives?)|(?:chapter|part|book|unit|module|section|lesson)\s+(?:\d+|[ivxlcdm]+)\b[^.\n]*))$/i;

export function parsePlainText(
  rawText: string,
  options: {
    title: string;
    author?: string;
    sourceType: BookSourceType;
  },
): ParsedBook {
  const normalized = normalizeText(rawText);
  const lines = normalized.split('\n');

  const chapters: ParsedChapter[] = [];
  let currentTitle = 'Chapter 1';
  let buffer: string[] = [];

  const flushChapter = () => {
    const joined = buffer.join('\n').trim();
    if (!joined) {
      buffer = [];
      return;
    }
    const paragraphs = splitIntoParagraphs(joined);
    if (paragraphs.length > 0) {
      chapters.push({ title: currentTitle, paragraphs });
    }
    buffer = [];
  };

  for (const line of lines) {
    const trimmed = line.trim();
    const match = trimmed.match(HEADING_RE);
    if (match && trimmed.length <= 90) {
      flushChapter();
      currentTitle = (match[1] ?? match[2] ?? trimmed).trim();
      continue;
    }
    buffer.push(line);
  }

  flushChapter();

  if (chapters.length === 0) {
    const fallbackParas = splitIntoParagraphs(normalized);
    if (fallbackParas.length > 0) {
      chapters.push({ title: 'Reading', paragraphs: fallbackParas });
    }
  }

  return {
    title: options.title.trim() || 'Untitled Book',
    author: options.author?.trim() || 'Uploaded',
    sourceType: options.sourceType,
    chapters,
  };
}
