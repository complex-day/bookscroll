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
      currentLine = currentLine && str && !currentLine.endsWith(' ') && !str.startsWith(' ')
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

    const cleanedPages = cleanExtractedPages(rawPages);
    const chapters: ParsedChapter[] = [];
    const pagesPerSection = 15;

    for (let i = 0; i < cleanedPages.length; i += pagesPerSection) {
      const slice = cleanedPages.slice(i, i + pagesPerSection).join('\n\n');
      const paragraphs = splitIntoParagraphs(slice);
      if (paragraphs.length > 0) {
        const startPage = i + 1;
        const endPage = Math.min(i + pagesPerSection, cleanedPages.length);
        chapters.push({
          title:
            cleanedPages.length <= pagesPerSection
              ? 'Reading'
              : `Pages ${startPage}–${endPage}`,
          paragraphs,
        });
      }
    }

    if (chapters.length === 0) {
      throw new Error(
        'No extractable text found in this PDF (it may be a scanned image-only PDF).',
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
    const message = err instanceof Error ? err.message : 'Failed to parse PDF file.';
    self.postMessage({ type: 'error', message });
  }
};
