export interface FolderWriteItem {
  relativePath: string;
  bytes: Uint8Array;
}

export interface FolderWriteResult {
  writtenCount: number;
  folderName: string;
}

export function supportsDirectoryWrite(): boolean {
  if (typeof window === 'undefined') return false;
  const win = window as unknown as { showDirectoryPicker?: unknown };
  return typeof win.showDirectoryPicker === 'function';
}

export async function pickWritableDirectory(): Promise<FileSystemDirectoryHandle> {
  const win = window as unknown as {
    showDirectoryPicker?: (options?: {
      mode?: 'read' | 'readwrite';
    }) => Promise<FileSystemDirectoryHandle>;
  };
  if (typeof win.showDirectoryPicker !== 'function') {
    throw new Error('Ваш браузер не підтримує пряме збереження у папку.');
  }
  return win.showDirectoryPicker({ mode: 'readwrite' });
}

function stripMatchingRootFolder(relativePath: string, destinationFolderName: string): string {
  const clean = relativePath.replace(/\\/g, '/').replace(/^\/+/, '');
  const slashIdx = clean.indexOf('/');
  if (slashIdx > 0) {
    const firstSegment = clean.slice(0, slashIdx);
    if (firstSegment.toLowerCase() === destinationFolderName.toLowerCase()) {
      return clean.slice(slashIdx + 1);
    }
  }
  return clean;
}

/**
 * Writes formatted MP3 files directly into a user-selected directory (or USB drive),
 * creating any needed subfolders and avoiding duplicate root folder nesting when
 * overwriting the original folder in place.
 */
export async function writeTracksToDirectoryHandle(
  rootHandle: FileSystemDirectoryHandle,
  tracks: readonly FolderWriteItem[],
  onProgress?: (written: number, total: number, relativePath: string) => void,
): Promise<FolderWriteResult> {
  const dirCache = new Map<string, FileSystemDirectoryHandle>();
  dirCache.set('', rootHandle);

  async function ensureDirectory(segments: string[]): Promise<FileSystemDirectoryHandle> {
    let currentKey = '';
    let currentHandle = rootHandle;
    for (const seg of segments) {
      if (!seg) continue;
      const nextKey = currentKey ? `${currentKey}/${seg}` : seg;
      const cached = dirCache.get(nextKey);
      if (cached) {
        currentHandle = cached;
      } else {
        currentHandle = await currentHandle.getDirectoryHandle(seg, { create: true });
        dirCache.set(nextKey, currentHandle);
      }
      currentKey = nextKey;
    }
    return currentHandle;
  }

  let writtenCount = 0;

  for (let i = 0; i < tracks.length; i++) {
    const item = tracks[i];
    const targetRelPath = stripMatchingRootFolder(item.relativePath, rootHandle.name);
    const parts = targetRelPath.split('/').filter(Boolean);
    const fileName = parts.pop() || `track-${i + 1}.mp3`;

    const targetDir = await ensureDirectory(parts);
    const fileHandle = await targetDir.getFileHandle(fileName, { create: true });
    const writable = await fileHandle.createWritable();

    try {
      const safeBuffer = new ArrayBuffer(item.bytes.byteLength);
      new Uint8Array(safeBuffer).set(item.bytes);
      await writable.write(safeBuffer);
      await writable.close();
    } catch (err) {
      await writable.abort().catch(() => undefined);
      throw err;
    }

    writtenCount += 1;
    onProgress?.(writtenCount, tracks.length, targetRelPath);
  }

  return {
    writtenCount,
    folderName: rootHandle.name,
  };
}
