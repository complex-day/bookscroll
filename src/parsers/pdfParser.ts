import type { ParsedBook } from '../types';

type WorkerResponse =
  | { type: 'progress'; percent: number }
  | { type: 'done'; book: ParsedBook }
  | { type: 'error'; message: string };

/**
 * Offloads heavy PDF extraction (`pdfjs-dist`) to a dedicated Web Worker
 * so the mobile UI thread stays responsive on 200+ page books.
 */
export async function parsePdfFile(
  file: File,
  onProgress?: (percent: number) => void,
): Promise<ParsedBook> {
  const buffer = await file.arrayBuffer();

  return new Promise<ParsedBook>((resolve, reject) => {
    const worker = new Worker(new URL('./pdf.worker.ts', import.meta.url), {
      type: 'module',
    });

    worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
      const msg = event.data;
      if (msg.type === 'progress') {
        onProgress?.(msg.percent);
      } else if (msg.type === 'done') {
        worker.terminate();
        resolve(msg.book);
      } else if (msg.type === 'error') {
        worker.terminate();
        reject(new Error(msg.message));
      }
    };

    worker.onerror = (event) => {
      worker.terminate();
      reject(new Error(event.message || 'PDF worker crashed while reading file.'));
    };

    worker.postMessage({ buffer, fileName: file.name }, [buffer]);
  });
}
