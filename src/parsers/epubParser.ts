import { splitIntoParagraphs } from '../engine/cleaner';
import type { ParsedBook, ParsedChapter } from '../types';

function resolveRelativePath(basePath: string, relativePath: string): string {
  const cleanRel = decodeURIComponent(relativePath.split('#')[0] ?? relativePath);
  if (!basePath.includes('/')) return cleanRel.replace(/^\/+/, '');
  const baseParts = basePath.split('/').slice(0, -1);
  for (const seg of cleanRel.split('/')) {
    if (!seg || seg === '.') continue;
    if (seg === '..') baseParts.pop();
    else baseParts.push(seg);
  }
  return baseParts.join('/');
}

function extractParagraphsFromHtml(html: string): { title?: string; paragraphs: string[] } {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  doc.querySelectorAll('script, style, noscript, svg').forEach((el) => el.remove());

  const heading = doc.querySelector('h1, h2, h3')?.textContent?.trim();
  const blocks: string[] = [];

  const blockEls = doc.querySelectorAll('p, blockquote, li');
  if (blockEls.length > 0) {
    blockEls.forEach((el) => {
      const txt = el.textContent?.replace(/\s+/g, ' ').trim();
      if (txt) blocks.push(txt);
    });
  } else {
    const bodyText = doc.body?.textContent ?? '';
    blocks.push(...splitIntoParagraphs(bodyText));
  }

  const paragraphs = blocks.flatMap((block) => splitIntoParagraphs(block));
  return {
    title: heading && heading.length <= 90 ? heading : undefined,
    paragraphs,
  };
}

/**
 * Dynamically imports JSZip only when an EPUB file is uploaded so initial load remains light.
 */
export async function parseEpubFile(
  file: File,
  onProgress?: (percent: number) => void,
): Promise<ParsedBook> {
  const { default: JSZip } = await import('jszip');
  onProgress?.(10);

  const buffer = await file.arrayBuffer();
  const zip = await JSZip.loadAsync(buffer);
  onProgress?.(25);

  const containerXml = await zip.file('META-INF/container.xml')?.async('string');
  const containerDoc = containerXml
    ? new DOMParser().parseFromString(containerXml, 'application/xml')
    : null;
  const opfPath =
    containerDoc?.querySelector('rootfile')?.getAttribute('full-path') ??
    Object.keys(zip.files).find((name) => name.toLowerCase().endsWith('.opf'));

  if (!opfPath) {
    throw new Error('Could not locate OPF package metadata inside EPUB.');
  }

  const opfXml = await zip.file(opfPath)?.async('string');
  if (!opfXml) {
    throw new Error('Could not read EPUB package manifest.');
  }

  const opfDoc = new DOMParser().parseFromString(opfXml, 'application/xml');
  const metaTitle =
    opfDoc.querySelector('metadata title, dc\\:title')?.textContent?.trim() ||
    file.name.replace(/\.epub$/i, '');
  const metaAuthor =
    opfDoc.querySelector('metadata creator, dc\\:creator')?.textContent?.trim() || 'EPUB Book';

  const manifestMap = new Map<string, string>();
  opfDoc.querySelectorAll('manifest > item').forEach((item) => {
    const id = item.getAttribute('id');
    const href = item.getAttribute('href');
    const mediaType = item.getAttribute('media-type') ?? '';
    if (id && href && (mediaType.includes('html') || /\.(x?html?|htm)$/i.test(href))) {
      manifestMap.set(id, resolveRelativePath(opfPath, href));
    }
  });

  const spineHrefs: string[] = [];
  opfDoc.querySelectorAll('spine > itemref').forEach((ref) => {
    const idref = ref.getAttribute('idref');
    if (!idref) return;
    const href = manifestMap.get(idref);
    if (href) spineHrefs.push(href);
  });

  const targets =
    spineHrefs.length > 0 ? spineHrefs : Array.from(new Set(manifestMap.values()));

  const chapters: ParsedChapter[] = [];
  for (let i = 0; i < targets.length; i++) {
    const targetPath = targets[i]!;
    const zipFile =
      zip.file(targetPath) ??
      zip.file(decodeURIComponent(targetPath)) ??
      Object.values(zip.files).find((f) => f.name.endsWith(targetPath));

    if (!zipFile) continue;
    const html = await zipFile.async('string');
    const extracted = extractParagraphsFromHtml(html);
    if (extracted.paragraphs.length > 0) {
      chapters.push({
        title: extracted.title ?? `Section ${chapters.length + 1}`,
        paragraphs: extracted.paragraphs,
      });
    }
    onProgress?.(30 + Math.round(((i + 1) / Math.max(1, targets.length)) * 65));
  }

  if (chapters.length === 0) {
    throw new Error('No readable text found inside this EPUB.');
  }

  onProgress?.(100);
  return {
    title: metaTitle,
    author: metaAuthor,
    sourceType: 'epub',
    chapters,
  };
}
