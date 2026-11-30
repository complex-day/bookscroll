import { describe, expect, it } from 'vitest';
import { buildBookCards, chunkChaptersToTextUnits, countWords } from '../chunker';

describe('smart chunker', () => {
  it('never breaks a single sentence mid-way even when it exceeds 95 words', () => {
    const words = Array.from({ length: 112 }, (_, i) => `word${i + 1}`);
    const giantSentence = `${words.join(' ')}.`;

    const chunks = chunkChaptersToTextUnits([
      {
        title: 'Long Sentence Test',
        paragraphs: [giantSentence],
      },
    ]);

    expect(chunks).toHaveLength(1);
    expect(chunks[0]?.text).toBe(giantSentence);
    expect(chunks[0]?.wordCount).toBe(112);
  });

  it('groups rapid short dialogue exchanges onto a single card instead of 3-word screens', () => {
    const chunks = chunkChaptersToTextUnits([
      {
        title: 'Dialogue',
        paragraphs: [
          '“Wait here.”',
          '“For how long?”',
          '“Five minutes.”',
          '“And then?”',
          '“Then we ship it.”',
        ],
      },
    ]);

    expect(chunks).toHaveLength(1);
    expect(chunks[0]?.text.split('\n')).toHaveLength(5);
    expect(chunks[0]?.wordCount).toBe(13);
  });

  it('splits long multi-sentence paragraphs near the 40-80 word soft target at sentence boundaries', () => {
    const makeSentence = (n: number) =>
      Array.from({ length: n - 1 }, (_, i) => `term${i}`).join(' ') + ' end.';
    const longParagraph = [
      makeSentence(25),
      makeSentence(25),
      makeSentence(25),
      makeSentence(25),
      makeSentence(25),
    ].join(' ');

    const chunks = chunkChaptersToTextUnits([
      { title: 'Prose', paragraphs: [longParagraph] },
    ]);

    expect(chunks.length).toBeGreaterThanOrEqual(2);
    for (const chunk of chunks) {
      expect(chunk.text.endsWith('.')).toBe(true);
      expect(countWords(chunk.text)).toBeLessThanOrEqual(80);
    }
  });

  it('injects milestone cards between chapters and reflection cards periodically', () => {
    const paras = Array.from({ length: 6 }, (_, i) =>
      `Sentence one of paragraph ${i + 1} has enough words to stand comfortably on a reading card. Sentence two adds a bit more context and detail so the reader enjoys steady flow.`,
    );

    const cards = buildBookCards(
      'book-1',
      [
        { title: 'Chapter 1', paragraphs: paras.slice(0, 3) },
        { title: 'Chapter 2', paragraphs: paras.slice(3, 6) },
      ],
      { reflectionInterval: 3 },
    );

    expect(cards.some((c) => c.type === 'milestone' && c.chapterTitle === 'Chapter 2')).toBe(
      true,
    );
    expect(cards.some((c) => c.type === 'reflection')).toBe(true);
    expect(cards.every((c, index) => c.index === index)).toBe(true);
  });
});
