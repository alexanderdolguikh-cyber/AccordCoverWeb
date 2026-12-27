import { unzip, zip, type Zippable } from 'fflate';
import type { ExtractedZipMp3, ZipExtractResult } from './types';

function shouldIgnoreZipEntry(path: string): boolean {
  const normalized = path.replace(/\\/g, '/');
  if (!normalized || normalized.endsWith('/')) return true;
  if (normalized.startsWith('__MACOSX/') || normalized.includes('/__MACOSX/')) return true;
  const filename = normalized.split('/').pop() ?? '';
  if (filename.startsWith('._') || filename === '.DS_Store' || filename === 'Thumbs.db') {
    return true;
  }
  return false;
}

export function extractMp3sFromZip(zipBytes: Uint8Array): Promise<ZipExtractResult> {
  return new Promise((resolve, reject) => {
    unzip(zipBytes, (err, entries) => {
      if (err) {
        reject(new Error(`Не вдалося розпакувати ZIP-архів: ${err.message}`));
        return;
      }

      const mp3Files: ExtractedZipMp3[] = [];
      let skippedFilesCount = 0;

      for (const [entryPath, data] of Object.entries(entries)) {
        if (shouldIgnoreZipEntry(entryPath)) continue;

        if (!entryPath.toLowerCase().endsWith('.mp3')) {
          skippedFilesCount += 1;
          continue;
        }

        const normalizedPath = entryPath.replace(/\\/g, '/').replace(/^\/+/, '');
        const filename = normalizedPath.split('/').pop() ?? normalizedPath;
        mp3Files.push({
          relativePath: normalizedPath,
          filename,
          bytes: data,
        });
      }

      mp3Files.sort((a, b) => a.relativePath.localeCompare(b.relativePath, 'uk'));
      resolve({ mp3Files, skippedFilesCount });
    });
  });
}

/**
 * Packs MP3 files into a ZIP archive with compression level 0 (STORE), because
 * MP3 audio is already compressed — this runs almost instantaneously in the browser.
 */
export function createZipFromMp3s(
  files: ReadonlyArray<{ relativePath: string; bytes: Uint8Array }>,
): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    const zippable: Zippable = {};
    for (const file of files) {
      const cleanPath = file.relativePath.replace(/\\/g, '/').replace(/^\/+/, '');
      zippable[cleanPath] = [file.bytes, { level: 0 }];
    }

    zip(zippable, { level: 0 }, (err, outBytes) => {
      if (err) {
        reject(new Error(`Не вдалося створити ZIP-архів: ${err.message}`));
        return;
      }
      resolve(outBytes);
    });
  });
}
