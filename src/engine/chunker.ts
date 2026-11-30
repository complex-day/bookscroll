import type { ParsedChapter, ScrollCard } from '../types';
import { isDialogueLine } from './cleaner';

export interface ChunkerOptions {
  softMinWords?: number;
  softMaxWords?: number;
  reflectionInterval?: number;
}

const DEFAULT_OPTIONS: Required<ChunkerOptions> = {
  softMinWords: 40,
  softMaxWords: 80,
  reflectionInterval: 10,
};

const REFLECTION_PROMPTS: Array<{ text: string; options: string[] }> = [
  {
    text: 'Quick pause — anything from the last few cards worth keeping?',
    options: ['Save Key Idea', 'Makes Sense', 'Skip'],
  },
  {
    text: 'How does this section connect to what you are working on right now?',
    options: ['Directly Useful', 'Interesting Angle', 'Keep Flowing'],
  },
  {
    text: 'Mental check-in: ready for the next batch of ideas?',
    options: ['Aha Moment', 'Lock In', 'Skip'],
  },
];

export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

/**
 * Splits a block into complete sentences without ever breaking a single sentence mid-way.
 * Handles common abbreviations (`Mr.`, `Dr.`, `e.g.`, `i.e.`) conservatively.
 */
export function splitIntoSentences(text: string): string[] {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (!cleaned) return [];

  // Protect common abbreviations before splitting on terminal punctuation.
  const placeholder = '\u0000';
  const protectedText = cleaned.replace(
    /\b(Mr|Mrs|Ms|Dr|Prof|Sr|Jr|St|vs|etc|e\.g|i\.e)\./gi,
    (match) => match.slice(0, -1) + placeholder,
  );

  const rawParts = protectedText.match(/[^.!?]+(?:[.!?]+["'”’)\]]*|$)/g);
  if (!rawParts) return [cleaned];

  return rawParts
    .map((part) => part.replaceAll(placeholder, '.').trim())
    .filter(Boolean);
}

interface RawChunk {
  chapterTitle: string;
  text: string;
  wordCount: number;
}

function isShortDialogueTurn(paragraph: string): boolean {
  const words = countWords(paragraph);
  return words > 0 && words <= 28 && isDialogueLine(paragraph);
}

/**
 * Chunks chapter paragraphs into bite-sized text units:
 * - Soft target: 40-80 words
 * - Never splits a single sentence mid-way (even if > 95 words)
 * - Groups rapid consecutive dialogue turns onto one card
 */
export function chunkChaptersToTextUnits(
  chapters: ParsedChapter[],
  options?: ChunkerOptions,
): RawChunk[] {
  const opts = { ...DEFAULT_OPTIONS, ...options };
  const units: RawChunk[] = [];

  for (const chapter of chapters) {
    const chapterTitle = chapter.title.trim() || 'Reading';
    const paragraphs = chapter.paragraphs.map((p) => p.trim()).filter(Boolean);

    let i = 0;
    let pendingText = '';
    let pendingWords = 0;

    const flushPending = () => {
      if (!pendingText.trim()) return;
      units.push({
        chapterTitle,
        text: pendingText.trim(),
        wordCount: pendingWords,
      });
      pendingText = '';
      pendingWords = 0;
    };

    while (i < paragraphs.length) {
      const para = paragraphs[i]!;

      // Group rapid consecutive short dialogue turns onto a single card.
      if (isShortDialogueTurn(para)) {
        flushPending();
        const dialogueLines: string[] = [];
        let dialogueWords = 0;

        while (i < paragraphs.length && isShortDialogueTurn(paragraphs[i]!)) {
          const turn = paragraphs[i]!;
          const turnWords = countWords(turn);
          if (dialogueLines.length > 0 && dialogueWords + turnWords > opts.softMaxWords) {
            break;
          }
          dialogueLines.push(turn);
          dialogueWords += turnWords;
          i++;
        }

        units.push({
          chapterTitle,
          text: dialogueLines.join('\n'),
          wordCount: dialogueWords,
        });
        continue;
      }

      const paraWords = countWords(para);

      // If this paragraph fits alongside pending short text without exceeding softMaxWords, merge them.
      if (pendingWords > 0 && pendingWords + paraWords <= opts.softMaxWords) {
        pendingText = `${pendingText}\n\n${para}`;
        pendingWords += paraWords;
        i++;
        continue;
      }

      // If paragraph itself fits nicely within softMaxWords, flush pending (if full enough) and buffer or emit.
      if (paraWords <= opts.softMaxWords) {
        if (pendingWords >= opts.softMinWords) {
          flushPending();
        }
        if (pendingWords === 0) {
          pendingText = para;
          pendingWords = paraWords;
          if (pendingWords >= opts.softMinWords) {
            flushPending();
          }
        } else {
          flushPending();
          pendingText = para;
          pendingWords = paraWords;
        }
        i++;
        continue;
      }

      // Paragraph exceeds softMaxWords -> split strictly at complete sentence boundaries.
      flushPending();
      const sentences = splitIntoSentences(para);
      let sentenceBuffer = '';
      let bufferWords = 0;

      for (const sentence of sentences) {
        const sWords = countWords(sentence);
        if (bufferWords === 0) {
          // Even if a single sentence is > 95 words, keep it whole (never split mid-sentence).
          sentenceBuffer = sentence;
          bufferWords = sWords;
          if (bufferWords >= opts.softMaxWords) {
            units.push({
              chapterTitle,
              text: sentenceBuffer,
              wordCount: bufferWords,
            });
            sentenceBuffer = '';
            bufferWords = 0;
          }
        } else if (bufferWords + sWords <= opts.softMaxWords) {
          sentenceBuffer = `${sentenceBuffer} ${sentence}`;
          bufferWords += sWords;
        } else {
          units.push({
            chapterTitle,
            text: sentenceBuffer,
            wordCount: bufferWords,
          });
          sentenceBuffer = sentence;
          bufferWords = sWords;
          if (bufferWords >= opts.softMaxWords) {
            units.push({
              chapterTitle,
              text: sentenceBuffer,
              wordCount: bufferWords,
            });
            sentenceBuffer = '';
            bufferWords = 0;
          }
        }
      }

      if (sentenceBuffer) {
        if (bufferWords < opts.softMinWords) {
          pendingText = sentenceBuffer;
          pendingWords = bufferWords;
        } else {
          units.push({
            chapterTitle,
            text: sentenceBuffer,
            wordCount: bufferWords,
          });
        }
      }

      i++;
    }

    flushPending();
  }

  return units;
}

/**
 * Builds the final sequence of `ScrollCard` items for a book, injecting
 * non-intrusive chapter/progress milestone cards and study-mode reflection cards.
 */
export function buildBookCards(
  bookId: string,
  chapters: ParsedChapter[],
  options?: ChunkerOptions,
): ScrollCard[] {
  const opts = { ...DEFAULT_OPTIONS, ...options };
  const textUnits = chunkChaptersToTextUnits(chapters, opts);
  const cards: ScrollCard[] = [];

  let paragraphCounter = 0;
  let reflectionCounter = 0;
  let lastChapter = textUnits[0]?.chapterTitle ?? '';

  const totalParagraphs = textUnits.length;
  const quarterMarks =
    totalParagraphs >= 12
      ? new Set([
          Math.floor(totalParagraphs * 0.25),
          Math.floor(totalParagraphs * 0.5),
          Math.floor(totalParagraphs * 0.75),
        ])
      : new Set<number>();

  for (let idx = 0; idx < textUnits.length; idx++) {
    const unit = textUnits[idx]!;

    // Insert a milestone card when transitioning to a new chapter.
    if (idx > 0 && unit.chapterTitle !== lastChapter) {
      cards.push({
        id: `${bookId}-card-${cards.length}`,
        bookId,
        index: cards.length,
        type: 'milestone',
        chapterTitle: unit.chapterTitle,
        text: `Up next: ${unit.chapterTitle}. ${paragraphCounter} cards read so far — keep the momentum going.`,
        wordCount: 14,
      });
      lastChapter = unit.chapterTitle;
    }

    cards.push({
      id: `${bookId}-card-${cards.length}`,
      bookId,
      index: cards.length,
      type: 'paragraph',
      chapterTitle: unit.chapterTitle,
      text: unit.text,
      wordCount: unit.wordCount,
    });
    paragraphCounter++;

    // Insert a non-blocking quarter-progress milestone for single-chapter or long books.
    if (quarterMarks.has(idx + 1) && chapters.length === 1) {
      const pct = Math.round(((idx + 1) / totalParagraphs) * 100);
      cards.push({
        id: `${bookId}-card-${cards.length}`,
        bookId,
        index: cards.length,
        type: 'milestone',
        chapterTitle: unit.chapterTitle,
        text: `${pct}% complete • ${paragraphCounter} bite-sized cards read instead of doom-scrolling.`,
        wordCount: 12,
      });
    }

    // Insert a lightweight reflection card periodically (hidden automatically in Flow Mode).
    if (
      opts.reflectionInterval > 0 &&
      paragraphCounter % opts.reflectionInterval === 0 &&
      idx < textUnits.length - 1
    ) {
      const prompt = REFLECTION_PROMPTS[reflectionCounter % REFLECTION_PROMPTS.length]!;
      reflectionCounter++;
      cards.push({
        id: `${bookId}-card-${cards.length}`,
        bookId,
        index: cards.length,
        type: 'reflection',
        chapterTitle: unit.chapterTitle,
        text: prompt.text,
        promptOptions: prompt.options,
        wordCount: countWords(prompt.text),
      });
    }
  }

  return cards;
}
