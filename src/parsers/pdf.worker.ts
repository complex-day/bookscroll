import * as pdfjsLib from 'pdfjs-dist';
import * as pdfjsWorker from 'pdfjs-dist/build/pdf.worker.mjs';
import { cleanExtractedPages, splitIntoParagraphs } from '../engine/cleaner';
import type { ParsedBook, ParsedChapter } from '../types';

(globalThis as Record<string, unknown>).pdfjsWorker = pdfjsWorker;

interface PdfWorkerRequest {
  buffer: ArrayBuffer;
  fileName: string;
}

interface TextContentItem {
  str?: string;
  hasEOL?: boolean;
  transform?: number[];
}

const PDF_HEADING_RE =
  /^(?:(?:half[\s-]*title(?:\s+page)?|frontispiece|title\s*page|table\s+of\s+contents|contents|index|preface|foreword|acknowledg?ments?|objectives?|learning\s+objectives?|copyright(?:\s+page)?|dedication(?:\s+page)?|epigraph|introduction|prologue|epilogue|appendix|bibliography|glossary)|(?:chapter|part|book|unit|module|section|lesson)\s+(?:\d+|[ivxlcdm]+)\b.*)$/i;

function reconstructPageLines(items: unknown[]): string {
  const lines: string[] = [];
  let currentLine = '';
  let lastY: number | null = null;

  for (const rawItem of items) {
    if (!rawItem || typeof rawItem !== 'object') continue;
    const item = rawItem as TextContentItem;
    const str = item.str ?? '';
    const y = Array.isArray(item.transform) ? item.transform[5] : undefined;

    if (lastY !== null && typeof y === 'number' && Math.abs(y - lastY) > 4) {
      if (currentLine.trim()) lines.push(currentLine.trim());
      currentLine = str;
    } else {
      currentLine =
        currentLine && str && !currentLine.endsWith(' ') && !str.startsWith(' ')
          ? `${currentLine} ${str}`
          : `${currentLine}${str}`;
    }

    if (typeof y === 'number') {
      lastY = y;
    }

    if (item.hasEOL) {
      if (currentLine.trim()) lines.push(currentLine.trim());
      currentLine = '';
      lastY = null;
    }
  }

  if (currentLine.trim()) {
    lines.push(currentLine.trim());
  }

  return lines.join('\n');
}

async function resolveOutlineMap(
  pdf: pdfjsLib.PDFDocumentProxy,
): Promise<Map<number, string>> {
  const pageTitles = new Map<number, string>();
  try {
    const outline = await pdf.getOutline();
    if (!outline || outline.length === 0) return pageTitles;

    for (const item of outline) {
      const title = item.title?.trim();
      if (!title) continue;
      let destArray: unknown[] | null = null;
      if (typeof item.dest === 'string') {
        destArray = (await pdf.getDestination(item.dest)) as unknown[] | null;
      } else if (Array.isArray(item.dest)) {
        destArray = item.dest as unknown[];
      }

      const ref = destArray?.[0];
      if (ref && typeof ref === 'object') {
        try {
          const pageIndex = await pdf.getPageIndex(ref as never);
          if (!pageTitles.has(pageIndex)) {
            pageTitles.set(pageIndex, title.slice(0, 80));
          }
        } catch {
          // Ignore malformed bookmark reference.
        }
      }
    }
  } catch {
    // Outline extraction is optional.
  }
  return pageTitles;
}

function detectPageHeading(cleanedPageText: string): string | null {
  const firstLines = cleanedPageText
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, 3);

  for (const line of firstLines) {
    if (line.length <= 75 && PDF_HEADING_RE.test(line)) {
      return line;
    }
  }
  return null;
}

self.onmessage = async (event: MessageEvent<PdfWorkerRequest>) => {
  try {
    const { buffer, fileName } = event.data;
    const loadingTask = pdfjsLib.getDocument({
      data: new Uint8Array(buffer),
      useSystemFonts: true,
    });

    const pdf = await loadingTask.promise;
    const numPages = pdf.numPages;
    const rawPages: string[] = [];

    for (let pageNum = 1; pageNum <= numPages; pageNum++) {
      const page = await pdf.getPage(pageNum);
      const textContent = await page.getTextContent();
      rawPages.push(reconstructPageLines(textContent.items));

      if (pageNum === numPages || pageNum % 5 === 0) {
        self.postMessage({
          type: 'progress',
          percent: Math.round((pageNum / Math.max(1, numPages)) * 85),
        });
      }
    }

    const outlineMap = await resolveOutlineMap(pdf);
    const cleanedPages = cleanExtractedPages(rawPages, true);
    const chapters: ParsedChapter[] = [];

    if (outlineMap.size >= 2) {
      let currentTitle = 'Front Matter';
      let currentParas: string[] = [];

      for (let i = 0; i < cleanedPages.length; i++) {
        const outlineTitle = outlineMap.get(i);
        if (outlineTitle) {
          if (currentParas.length > 0) {
            chapters.push({ title: currentTitle, paragraphs: currentParas });
            currentParas = [];
          }
          currentTitle = outlineTitle;
        }
        const pageText = cleanedPages[i];
        if (pageText) {
          currentParas.push(...splitIntoParagraphs(pageText));
        }
      }

      if (currentParas.length > 0) {
        chapters.push({ title: currentTitle, paragraphs: currentParas });
      }
    } else {
      let currentTitle = numPages <= 8 ? 'Reading' : 'Pages 1–5';
      let currentParas: string[] = [];
      let blockStartPage = 1;

      for (let i = 0; i < cleanedPages.length; i++) {
        const pageText = cleanedPages[i];
        if (!pageText) continue;

        const detectedHeading = detectPageHeading(pageText);
        if (detectedHeading) {
          if (currentParas.length > 0) {
            chapters.push({ title: currentTitle, paragraphs: currentParas });
            currentParas = [];
          }
          currentTitle = detectedHeading;
          blockStartPage = i + 1;
        } else if (i > 0 && i % 5 === 0 && !PDF_HEADING_RE.test(currentTitle)) {
          if (currentParas.length > 0) {
            chapters.push({ title: currentTitle, paragraphs: currentParas });
            currentParas = [];
          }
          blockStartPage = i + 1;
          const endPage = Math.min(blockStartPage + 4, numPages);
          currentTitle = `Pages ${blockStartPage}–${endPage}`;
        }

        currentParas.push(...splitIntoParagraphs(pageText));
      }

      if (currentParas.length > 0) {
        chapters.push({ title: currentTitle, paragraphs: currentParas });
      }
    }

    if (chapters.length === 0) {
      throw new Error(
        'No extractable text found in this PDF (it may be a scanned image-only PDF)',
      );
    }

    let title = fileName.replace(/\.pdf$/i, '').trim() || 'PDF Book';
    let author = 'PDF Upload';

    try {
      const meta = await pdf.getMetadata();
      const info = meta.info as Record<string, unknown> | undefined;
      if (typeof info?.Title === 'string' && info.Title.trim()) {
        title = info.Title.trim();
      }
      if (typeof info?.Author === 'string' && info.Author.trim()) {
        author = info.Author.trim();
      }
    } catch {
      // Metadata lookup is optional.
    }

    const book: ParsedBook = {
      title,
      author,
      sourceType: 'pdf',
      chapters,
    };

    self.postMessage({ type: 'progress', percent: 100 });
    self.postMessage({ type: 'done', book });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to parse PDF file';
    self.postMessage({ type: 'error', message });
  }
};
