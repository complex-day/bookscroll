import type { ParsedBook } from '../types';
import { parseEpubFile } from './epubParser';
import { parsePdfFile } from './pdfParser';
import { parsePlainText } from './txtParser';

export async function parseBookFile(
  file: File,
  onProgress?: (percent: number) => void,
): Promise<ParsedBook> {
  const lower = file.name.toLowerCase();

  if (lower.endsWith('.pdf')) {
    return parsePdfFile(file, onProgress);
  }

  if (lower.endsWith('.epub')) {
    return parseEpubFile(file, onProgress);
  }

  if (lower.endsWith('.md') || lower.endsWith('.markdown')) {
    onProgress?.(40);
    const text = await file.text();
    const parsed = parsePlainText(text, {
      title: file.name.replace(/\.(md|markdown)$/i, ''),
      author: 'Markdown Upload',
      sourceType: 'md',
    });
    onProgress?.(100);
    return parsed;
  }

  if (lower.endsWith('.txt') || file.type.startsWith('text/')) {
    onProgress?.(40);
    const text = await file.text();
    const parsed = parsePlainText(text, {
      title: file.name.replace(/\.txt$/i, ''),
      author: 'Text Upload',
      sourceType: 'txt',
    });
    onProgress?.(100);
    return parsed;
  }

  throw new Error('Unsupported file format. Please choose a .pdf, .epub, .txt, or .md file.');
}

export function parsePastedBook(input: {
  title: string;
  author?: string;
  text: string;
}): ParsedBook {
  const parsed = parsePlainText(input.text, {
    title: input.title || 'Pasted Reading',
    author: input.author || 'Pasted Text',
    sourceType: 'paste',
  });
  if (parsed.chapters.length === 0) {
    throw new Error('Please paste at least one paragraph of text.');
  }
  return parsed;
}
