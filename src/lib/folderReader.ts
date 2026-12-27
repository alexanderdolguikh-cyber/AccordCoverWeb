export type InputSourceMode = 'single_mp3' | 'multi_mp3' | 'zip' | 'folder';

export interface SelectedInputFile {
  file: File;
  relativePath: string;
}

export interface CollectedInputBatch {
  items: SelectedInputFile[];
  batchName: string | null;
  skippedNonMediaCount: number;
  sourceMode: InputSourceMode;
}

const IGNORED_FILENAMES = new Set(['.ds_store', 'thumbs.db', 'desktop.ini']);

function isIgnoredSystemFile(path: string): boolean {
  const normalized = path.replace(/\\/g, '/');
  if (normalized.startsWith('__MACOSX/') || normalized.includes('/__MACOSX/')) return true;
  const base = (normalized.split('/').pop() ?? '').toLowerCase();
  if (!base || base.startsWith('._') || IGNORED_FILENAMES.has(base)) return true;
  return false;
}

function isSupportedAudioOrArchive(name: string): boolean {
  const lower = name.toLowerCase();
  return lower.endsWith('.mp3') || lower.endsWith('.zip');
}

function readAllDirectoryEntries(
  reader: FileSystemDirectoryReader,
): Promise<FileSystemEntry[]> {
  return new Promise((resolve, reject) => {
    const all: FileSystemEntry[] = [];
    const readBatch = () => {
      reader.readEntries(
        (batch) => {
          // Browsers (e.g. Chrome) cap each readEntries call at ~100 items,
          // so we keep reading until an empty batch signals the end.
          if (batch.length === 0) {
            resolve(all);
            return;
          }
          all.push(...batch);
          readBatch();
        },
        (err) => reject(err),
      );
    };
    readBatch();
  });
}

function readFileEntry(entry: FileSystemFileEntry): Promise<File> {
  return new Promise((resolve, reject) => {
    entry.file(resolve, reject);
  });
}

async function traverseEntry(
  entry: FileSystemEntry,
  parentPath: string,
  out: SelectedInputFile[],
  counters: { skipped: number },
): Promise<void> {
  const currentPath = parentPath ? `${parentPath}/${entry.name}` : entry.name;

  if (entry.isFile) {
    if (isIgnoredSystemFile(currentPath)) return;
    if (!isSupportedAudioOrArchive(entry.name)) {
      counters.skipped += 1;
      return;
    }
    try {
      const file = await readFileEntry(entry as FileSystemFileEntry);
      out.push({ file, relativePath: currentPath });
    } catch {
      counters.skipped += 1;
    }
    return;
  }

  if (entry.isDirectory) {
    if (entry.name === '__MACOSX') return;
    try {
      const dirEntry = entry as FileSystemDirectoryEntry;
      const children = await readAllDirectoryEntries(dirEntry.createReader());
      for (const child of children) {
        await traverseEntry(child, currentPath, out, counters);
      }
    } catch {
      // Continue traversing sibling directories even if one subfolder is unreadable
    }
  }
}

interface HandleLikeItem {
  getAsFileSystemHandle?: () => Promise<FileSystemHandle | null>;
}

async function traverseFileSystemHandle(
  handle: FileSystemHandle,
  parentPath: string,
  out: SelectedInputFile[],
  counters: { skipped: number },
): Promise<void> {
  const currentPath = parentPath ? `${parentPath}/${handle.name}` : handle.name;
  if (handle.kind === 'file') {
    if (isIgnoredSystemFile(currentPath)) return;
    if (!isSupportedAudioOrArchive(handle.name)) {
      counters.skipped += 1;
      return;
    }
    try {
      const file = await (handle as FileSystemFileHandle).getFile();
      out.push({ file, relativePath: currentPath });
    } catch {
      counters.skipped += 1;
    }
    return;
  }

  if (handle.kind === 'directory') {
    if (handle.name === '__MACOSX') return;
    const dirHandle = handle as unknown as {
      values: () => AsyncIterable<FileSystemHandle>;
    };
    for await (const child of dirHandle.values()) {
      await traverseFileSystemHandle(child, currentPath, out, counters);
    }
  }
}

export async function collectFilesFromDirectoryHandle(
  dirHandle: FileSystemDirectoryHandle,
): Promise<CollectedInputBatch> {
  const collected: SelectedInputFile[] = [];
  const counters = { skipped: 0 };
  await traverseFileSystemHandle(dirHandle, '', collected, counters);
  return {
    items: collected,
    batchName: dirHandle.name || null,
    skippedNonMediaCount: counters.skipped,
    sourceMode: 'folder',
  };
}

export async function collectFilesFromDataTransfer(
  dataTransfer: DataTransfer,
): Promise<CollectedInputBatch> {
  const rawItems = Array.from(dataTransfer.items ?? []);

  // Must capture FileSystemEntry / FileSystemHandle references synchronously before any await
  const entries = rawItems
    .map((item) => item.webkitGetAsEntry?.() ?? null)
    .filter((entry): entry is FileSystemEntry => entry !== null);

  if (entries.length > 0) {
    const collected: SelectedInputFile[] = [];
    const counters = { skipped: 0 };
    const dirEntries = entries.filter((e) => e.isDirectory);
    const batchName = dirEntries.length === 1 && entries.length === 1 ? dirEntries[0].name : null;

    for (const entry of entries) {
      await traverseEntry(entry, '', collected, counters);
    }

    return {
      items: collected,
      batchName,
      skippedNonMediaCount: counters.skipped,
      sourceMode: detectSourceMode(collected, dirEntries.length > 0),
    };
  }

  // Fallback for browsers exposing File System Access handles when webkitGetAsEntry is absent
  const handlePromises = rawItems
    .map((item) => (item as unknown as HandleLikeItem).getAsFileSystemHandle?.() ?? null)
    .filter((p): p is Promise<FileSystemHandle | null> => p !== null);

  if (handlePromises.length > 0) {
    const handles = (await Promise.all(handlePromises)).filter(
      (h): h is FileSystemHandle => h !== null,
    );
    if (handles.length > 0) {
      const collected: SelectedInputFile[] = [];
      const counters = { skipped: 0 };
      const dirs = handles.filter((h) => h.kind === 'directory');
      const batchName = dirs.length === 1 && handles.length === 1 ? dirs[0].name : null;

      for (const handle of handles) {
        await traverseFileSystemHandle(handle, '', collected, counters);
      }

      return {
        items: collected,
        batchName,
        skippedNonMediaCount: counters.skipped,
        sourceMode: detectSourceMode(collected, dirs.length > 0),
      };
    }
  }

  return collectFilesFromList(dataTransfer.files);
}

function detectSourceMode(
  items: readonly SelectedInputFile[],
  hasDirectory: boolean,
): InputSourceMode {
  if (hasDirectory || items.some((i) => i.relativePath.includes('/'))) {
    return 'folder';
  }
  if (items.length === 1 && items[0].file.name.toLowerCase().endsWith('.zip')) {
    return 'zip';
  }
  if (items.some((i) => i.file.name.toLowerCase().endsWith('.zip'))) {
    return 'zip';
  }
  return items.length === 1 ? 'single_mp3' : 'multi_mp3';
}

export function collectFilesFromList(fileList: FileList | File[]): CollectedInputBatch {
  const files = Array.from(fileList);
  const items: SelectedInputFile[] = [];
  const topDirs = new Set<string>();
  let skippedNonMediaCount = 0;

  for (const file of files) {
    const rel = (file.webkitRelativePath || file.name).replace(/\\/g, '/').replace(/^\/+/, '');
    if (isIgnoredSystemFile(rel)) continue;
    if (rel.includes('/')) {
      topDirs.add(rel.split('/')[0]);
    }
    if (!isSupportedAudioOrArchive(file.name)) {
      // Ignore 0-byte directory placeholder entries if any
      if (file.size > 0 || file.type !== '') {
        skippedNonMediaCount += 1;
      }
      continue;
    }
    items.push({ file, relativePath: rel });
  }

  return {
    items,
    batchName: topDirs.size === 1 ? Array.from(topDirs)[0] : null,
    skippedNonMediaCount,
    sourceMode: detectSourceMode(items, topDirs.size > 0),
  };
}
