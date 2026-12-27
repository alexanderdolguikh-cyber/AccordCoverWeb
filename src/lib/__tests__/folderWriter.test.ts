import { describe, expect, it, vi } from 'vitest';
import { writeTracksToDirectoryHandle } from '../folderWriter';

function createMockDirectoryTree(rootName: string) {
  const writtenFiles = new Map<string, Uint8Array>();

  function makeDirHandle(name: string, prefix: string): FileSystemDirectoryHandle {
    const subDirs = new Map<string, FileSystemDirectoryHandle>();
    return {
      kind: 'directory',
      name,
      getDirectoryHandle: vi.fn(async (seg: string) => {
        const key = prefix ? `${prefix}/${seg}` : seg;
        let existing = subDirs.get(seg);
        if (!existing) {
          existing = makeDirHandle(seg, key);
          subDirs.set(seg, existing);
        }
        return existing;
      }),
      getFileHandle: vi.fn(async (fileName: string) => {
        const fullPath = prefix ? `${prefix}/${fileName}` : fileName;
        return {
          kind: 'file',
          name: fileName,
          createWritable: vi.fn(async () => ({
            write: vi.fn(async (data: ArrayBuffer) => {
              writtenFiles.set(fullPath, new Uint8Array(data));
            }),
            close: vi.fn(async () => undefined),
            abort: vi.fn(async () => undefined),
          })),
        } as unknown as FileSystemFileHandle;
      }),
    } as unknown as FileSystemDirectoryHandle;
  }

  return {
    rootHandle: makeDirHandle(rootName, ''),
    writtenFiles,
  };
}

describe('folderWriter', () => {
  it('writes files into nested subdirectories when saving to a new destination folder', async () => {
    const { rootHandle, writtenFiles } = createMockDirectoryTree('Accord9_Ready');
    const mp3 = new Uint8Array([1, 2, 3, 4]);

    const res = await writeTracksToDirectoryHandle(rootHandle, [
      { relativePath: 'MyMusic/Rock/01.mp3', bytes: mp3 },
      { relativePath: 'MyMusic/Pop/02.mp3', bytes: mp3 },
    ]);

    expect(res.writtenCount).toBe(2);
    expect(res.folderName).toBe('Accord9_Ready');
    expect(Array.from(writtenFiles.keys())).toEqual([
      'MyMusic/Rock/01.mp3',
      'MyMusic/Pop/02.mp3',
    ]);
    expect(writtenFiles.get('MyMusic/Rock/01.mp3')).toEqual(mp3);
  });

  it('avoids double-nesting when overwriting the original folder in place', async () => {
    const { rootHandle, writtenFiles } = createMockDirectoryTree('MyMusic');
    const mp3 = new Uint8Array([9, 8, 7]);

    await writeTracksToDirectoryHandle(rootHandle, [
      { relativePath: 'MyMusic/Rock/01.mp3', bytes: mp3 },
    ]);

    expect(Array.from(writtenFiles.keys())).toEqual(['Rock/01.mp3']);
  });
});
