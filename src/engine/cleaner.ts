/**
 * Pure text normalization and PDF/EPUB artifact cleanup utilities.
 */

const STANDALONE_PAGE_NUMBER_RE =
  /^\s*(?:[-–—•|]*\s*(?:page|p\.?|pg\.?)?\s*\d{1,5}(?:\s*(?:of|\/)\s*\d{1,5})?\s*[-–—•|]*)\s*$/i;

/**
 * Normalizes line breaks, soft hyphens, and hyphenated word wraps inside raw text.
 */
export function normalizeText(raw: string): string {
  return raw
    .replace(/\r\n?/g, '\n')
    .replace(/\u00ad/g, '')
    .replace(/([A-Za-z])-\n([a-z])/g, '$1$2')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * Checks whether a single line looks like a standalone page number artifact.
 */
export function isStandalonePageNumber(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed) return false;
  return STANDALONE_PAGE_NUMBER_RE.test(trimmed);
}

/**
 * Cleans multi-page extracted text (especially from PDFs) by stripping:
 * - standalone page numbers
 * - repeating short headers/footers across pages
 */
export function cleanExtractedPages(
  pages: string[],
  preserveEmptyPages = false,
): string[] {
  if (pages.length === 0) return [];

  const firstLines = new Map<string, number>();
  const lastLines = new Map<string, number>();

  for (const page of pages) {
    const lines = normalizeText(page)
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length < 2) continue;

    const first = lines[0];
    const last = lines[lines.length - 1];
    if (first && first.length <= 80 && !/[.!?]["'”’]?$/.test(first)) {
      firstLines.set(first, (firstLines.get(first) ?? 0) + 1);
    }
    if (last && last.length <= 80 && !/[.!?]["'”’]?$/.test(last)) {
      lastLines.set(last, (lastLines.get(last) ?? 0) + 1);
    }
  }

  const repeatThreshold = Math.max(3, Math.ceil(pages.length * 0.25));

  const cleaned = pages.map((page) => {
      const lines = normalizeText(page).split('\n');
      const nonEmptyIndices: number[] = [];
      lines.forEach((line, idx) => {
        if (line.trim()) nonEmptyIndices.push(idx);
      });
      const firstIdx = nonEmptyIndices[0];
      const lastIdx = nonEmptyIndices[nonEmptyIndices.length - 1];

      const cleanedLines = lines.filter((line, idx) => {
        const trimmed = line.trim();
        if (!trimmed) return true;
        if (isStandalonePageNumber(trimmed)) return false;
        if (idx === firstIdx && (firstLines.get(trimmed) ?? 0) >= repeatThreshold) {
          return false;
        }
        if (idx === lastIdx && (lastLines.get(trimmed) ?? 0) >= repeatThreshold) {
          return false;
        }
        return true;
      });

      return cleanedLines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
    });

  return preserveEmptyPages ? cleaned : cleaned.filter(Boolean);
}

/**
 * Splits normalized chapter text into clean paragraphs while preserving
 * single-line dialogue boundaries so rapid dialogue can be grouped smartly.
 */
export function splitIntoParagraphs(text: string): string[] {
  const normalized = normalizeText(text);
  if (!normalized) return [];

  const rawBlocks = normalized.split(/\n{2,}/);
  const paragraphs: string[] = [];

  for (const block of rawBlocks) {
    const lines = block
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l.length > 0 && !isStandalonePageNumber(l));

    if (lines.length === 0) continue;

    // If lines inside a block look like separate dialogue turns, keep each turn separate
    // so the chunker can group rapid exchanges intentionally.
    const dialogueLineCount = lines.filter((l) => isDialogueLine(l)).length;
    if (lines.length > 1 && dialogueLineCount >= Math.ceil(lines.length * 0.5)) {
      paragraphs.push(...lines);
    } else {
      paragraphs.push(lines.join(' ').replace(/\s{2,}/g, ' ').trim());
    }
  }

  return paragraphs.filter(Boolean);
}

/**
 * Heuristic detector for short dialogue turns (quoted speech, em-dash dialogue, or `Name: ...`).
 */
export function isDialogueLine(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed) return false;
  if (/^["“‘'—–-]/.test(trimmed)) return true;
  if (/^[A-Z][A-Za-z0-9_ ]{1,20}:\s+\S/.test(trimmed)) return true;
  return false;
}
