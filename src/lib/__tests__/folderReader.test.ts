import { describe, expect, it } from 'vitest';
import {
  collectFilesFromDataTransfer,
  collectFilesFromDirectoryHandle,
  collectFilesFromList,
} from '../folderReader';

describe('folderReader', () => {
  it('filters OS junk and non-media files while preserving subfolder paths from FileList', () => {
    const file1 = new File(['a'], '01.mp3', { type: 'audio/mpeg' });
    Object.defineProperty(file1, 'webkitRelativePath', {
      value: 'MyCarMusic/Rock/01.mp3',
    });

    const image = new File(['img'], 'cover.jpg', { type: 'image/jpeg' });
    Object.defineProperty(image, 'webkitRelativePath', {
      value: 'MyCarMusic/Rock/cover.jpg',
    });

    const junk = new File(['b'], '.DS_Store');
    Object.defineProperty(junk, 'webkitRelativePath', {
      value: 'MyCarMusic/.DS_Store',
    });

    const batch = collectFilesFromList([file1, image, junk]);
    expect(batch.batchName).toBe('MyCarMusic');
    expect(batch.sourceMode).toBe('folder');
    expect(batch.items).toHaveLength(1);
    expect(batch.items[0].relativePath).toBe('MyCarMusic/Rock/01.mp3');
    expect(batch.skippedNonMediaCount).toBe(1);
  });

  it('detects single_mp3 and zip source modes', () => {
    const single = collectFilesFromList([new File(['a'], 'song.mp3', { type: 'audio/mpeg' })]);
    expect(single.sourceMode).toBe('single_mp3');

    const archive = collectFilesFromList([new File(['z'], 'music.zip', { type: 'application/zip' })]);
    expect(archive.sourceMode).toBe('zip');
  });

  it('reads all directory chunks when a folder contains more than 100 entries', async () => {
    const mockFileEntries = Array.from({ length: 120 }, (_, i) => ({
      isFile: true,
      isDirectory: false,
      name: `track-${i}.mp3`,
      file: (cb: (f: File) => void) => cb(new File(['x'], `track-${i}.mp3`, { type: 'audio/mpeg' })),
    }));

    let readCall = 0;
    const mockDirEntry = {
      isFile: false,
      isDirectory: true,
      name: 'BigFolder',
      createReader: () => ({
        readEntries: (cb: (entries: unknown[]) => void) => {
          readCall += 1;
          if (readCall === 1) cb(mockFileEntries.slice(0, 100));
          else if (readCall === 2) cb(mockFileEntries.slice(100));
          else cb([]);
        },
      }),
    };

    const mockDataTransfer = {
      items: [{ webkitGetAsEntry: () => mockDirEntry }],
      files: [],
    } as unknown as DataTransfer;

    const batch = await collectFilesFromDataTransfer(mockDataTransfer);
    expect(batch.batchName).toBe('BigFolder');
    expect(batch.items).toHaveLength(120);
    expect(batch.items[0].relativePath).toBe('BigFolder/track-0.mp3');
    expect(batch.items[119].relativePath).toBe('BigFolder/track-119.mp3');
  });

  it('recursively collects MP3s from a FileSystemDirectoryHandle', async () => {
    const mp3File = new File(['mp3'], 'song.mp3', { type: 'audio/mpeg' });
    const subDirHandle = {
      kind: 'directory',
      name: 'Albums',
      values: async function* () {
        yield {
          kind: 'file',
          name: 'song.mp3',
          getFile: async () => mp3File,
        };
      },
    };
    const rootHandle = {
      kind: 'directory',
      name: 'USB_Music',
      values: async function* () {
        yield subDirHandle;
      },
    } as unknown as FileSystemDirectoryHandle;

    const batch = await collectFilesFromDirectoryHandle(rootHandle);
    expect(batch.batchName).toBe('USB_Music');
    expect(batch.items).toHaveLength(1);
    expect(batch.items[0].relativePath).toBe('USB_Music/Albums/song.mp3');
  });
});
