import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { ID3Writer } from 'browser-id3-writer';
import { zipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { ACCORD_PRESETS } from '../../config/appConfig';
import {
  buildRecommendedFilename,
  cleanMetadataString,
  isGarbageTagValue,
  parseArtistAndTitleFromFilename,
  resolveUniqueZipPath,
  sanitizeFilenameForAccord,
} from '../filenameParser';
import { inspectJpeg, isAccordCompatibleJpeg } from '../jpegValidator';
import { buildAccordMp3, inspectMp3File } from '../mp3Processor';
import { stripAllId3AndApeTags } from '../tagStripper';
import { createZipFromMp3s, extractMp3sFromZip } from '../zipHandler';

function makeMinimalJpeg(sofMarkerByte: number, width: number, height: number): Uint8Array {
  return new Uint8Array([
    0xff, 0xd8, // SOI
    0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01, 0x01, 0x00, 0x60, 0x00, 0x60,
    0x00, 0x00, // APP0 JFIF
    0xff, sofMarkerByte, 0x00, 0x11, 0x08, (height >> 8) & 0xff, height & 0xff,
    (width >> 8) & 0xff, width & 0xff, 0x03, 0x01, 0x11, 0x00, 0x02, 0x11, 0x00, 0x03, 0x11, 0x00,
    0xff, 0xda, 0x00, 0x0c, 0x03, 0x01, 0x00, 0x02, 0x11, 0x03, 0x11, 0x00, 0x3f, 0x00, // SOS
    0xaa, 0xbb, // dummy scan
    0xff, 0xd9, // EOI
  ]);
}

function makeFakeMp3AudioFrames(): Uint8Array {
  // Valid-looking MPEG-1 Layer 3 128kbps 44.1kHz frame header (417 bytes per frame)
  const frame = new Uint8Array(417);
  frame[0] = 0xff;
  frame[1] = 0xfb;
  frame[2] = 0x90;
  frame[3] = 0x00;
  const twoFrames = new Uint8Array(frame.length * 2);
  twoFrames.set(frame, 0);
  twoFrames.set(frame, frame.length);
  return twoFrames;
}

describe('filenameParser', () => {
  it('parses noisy MP3 filenames cleanly', () => {
    const parsed = parseArtistAndTitleFromFilename(
      '04. Океан Ельзи - Обійми (Official Video) [320kbps].mp3',
    );
    expect(parsed).toEqual({
      artist: 'Океан Ельзи',
      title: 'Обійми',
    });
  });

  it('flags spam URLs and generic tags as garbage', () => {
    expect(isGarbageTagValue('https://miyzvuk.net/')).toBe(true);
    expect(isGarbageTagValue('zaycev.net')).toBe(true);
    expect(isGarbageTagValue('Unknown Album')).toBe(true);
    expect(isGarbageTagValue('Stranger Things 3')).toBe(false);
  });

  it('caps filename length under Accord 64-char limit and avoids collisions', () => {
    const longName = buildRecommendedFilename(
      'Very Long Artist Name Featuring Multiple Performers',
      'Super Long Track Title That Exceeds Sixty Four Characters Easily',
      'fallback.mp3',
      60,
    );
    expect(longName.length).toBeLessThanOrEqual(60);
    expect(longName.endsWith('.mp3')).toBe(true);

    const used = new Set<string>();
    const p1 = resolveUniqueZipPath('Folder/song.mp3', longName, used, 60);
    const p2 = resolveUniqueZipPath('Folder/song2.mp3', longName, used, 60);
    expect(p1).not.toBe(p2);
    expect(p2.split('/').pop()!.length).toBeLessThanOrEqual(60);
    expect(sanitizeFilenameForAccord('Bad:Name*File?.mp3')).toBe('Bad Name File.mp3');
    expect(
      sanitizeFilenameForAccord(
        'Journey & Steve Perry - Separate Ways [Bryce Miller/Alloy].mp3',
        60,
      ),
    ).toBe('Journey & Steve Perry - Separate Ways [Bryce Miller Allo.mp3');
  });

  it('unescapes PHP-style backslash quotes and recovers swapped Artist/Title tags', async () => {
    const audio = makeFakeMp3AudioFrames();
    const cover = makeMinimalJpeg(0xc0, 300, 300);
    const preset = ACCORD_PRESETS['accord-2013-verified'];

    // Simulate miyzvuk.net broken tags: TIT2 and TPE1 swapped + backslash before apostrophe
    const broken = buildAccordMp3(
      audio,
      {
        title: 'Bee Gees',
        artist: "Stayin\\' Alive",
        album: 'https://miyzvuk.net/',
      },
      cover,
      preset,
    );

    const parsed = await inspectMp3File(broken, "Bee Gees - Stayin' Alive.mp3");
    expect(parsed.artist).toBe('Bee Gees');
    expect(parsed.title).toBe("Stayin' Alive");
    expect(parsed.album).toBe('');
    expect(
      buildRecommendedFilename(parsed.artist, parsed.title, "Bee Gees - Stayin' Alive.mp3", 60),
    ).toBe("Bee Gees - Stayin' Alive.mp3");
  });

  it('decodes HTML entities, strips inline domain spam, and deduplicates artist prefix in title', async () => {
    expect(cleanMetadataString('Cryin&#039;')).toBe("Cryin'");
    expect(cleanMetadataString('Guns N&#x27; Roses &amp; Friends &amp;#039;Live&apos;')).toBe(
      "Guns N' Roses & Friends 'Live'",
    );

    const audio = makeFakeMp3AudioFrames();
    const audioBuf = new ArrayBuffer(audio.byteLength);
    new Uint8Array(audioBuf).set(audio);
    const rawWriter = new ID3Writer(audioBuf);
    rawWriter.setFrame('TPE1', ['Aerosmith']);
    rawWriter.setFrame('TIT2', ['Aerosmith - Cryin&#039; [miyzvuk.net]']);
    const dirtyMp3 = new Uint8Array(rawWriter.addTag());

    const parsed = await inspectMp3File(dirtyMp3, 'The Road MixTape/aerosmith-cryin.mp3');
    expect(parsed.artist).toBe('Aerosmith');
    expect(parsed.title).toBe("Cryin'");
    expect(parsed.cleanedSpamFields).toContain('title');
    expect(buildRecommendedFilename(parsed.artist, parsed.title, 'aerosmith-cryin.mp3', 60)).toBe(
      "Aerosmith - Cryin'.mp3",
    );
  });
});

describe('tagStripper', () => {
  it('strips ID3v2.4 (with footer), ID3v1, and APEv2 while keeping audio intact', () => {
    const audio = makeFakeMp3AudioFrames();

    // ID3v2.4 header (10 bytes, flags=0x10 footer) + 0 body + 10-byte footer
    const id3v24 = new Uint8Array(20);
    id3v24.set([0x49, 0x44, 0x33, 0x04, 0x00, 0x10, 0x00, 0x00, 0x00, 0x00], 0);
    id3v24.set([0x33, 0x44, 0x49, 0x04, 0x00, 0x10, 0x00, 0x00, 0x00, 0x00], 10);

    // 32-byte APEv2 footer only (tag size = 32, flags = 0)
    const ape = new Uint8Array(32);
    ape.set([0x41, 0x50, 0x45, 0x54, 0x41, 0x47, 0x45, 0x58], 0); // APETAGEX
    ape[12] = 32; // LE size = 32

    // 128-byte ID3v1 tail
    const id3v1 = new Uint8Array(128);
    id3v1.set([0x54, 0x41, 0x47], 0); // TAG

    const combined = new Uint8Array(id3v24.length + audio.length + ape.length + id3v1.length);
    combined.set(id3v24, 0);
    combined.set(audio, id3v24.length);
    combined.set(ape, id3v24.length + audio.length);
    combined.set(id3v1, id3v24.length + audio.length + ape.length);

    const { audioBytes, strippedInfo } = stripAllId3AndApeTags(combined);
    expect(strippedInfo.id3v2Count).toBe(1);
    expect(strippedInfo.id3v1Stripped).toBe(true);
    expect(strippedInfo.apeStripped).toBe(true);
    expect(audioBytes).toEqual(audio);
  });
});

describe('jpegValidator', () => {
  it('distinguishes Baseline SOF0 from Progressive SOF2', () => {
    const baseline = inspectJpeg(makeMinimalJpeg(0xc0, 300, 300));
    expect(baseline.isValidJpeg).toBe(true);
    expect(baseline.isBaselineSof0).toBe(true);
    expect(baseline.isProgressiveSof2).toBe(false);
    expect(baseline.hasApp0Jfif).toBe(true);
    expect(isAccordCompatibleJpeg(baseline, 300, 100 * 1024)).toBe(true);

    const progressive = inspectJpeg(makeMinimalJpeg(0xc2, 300, 300));
    expect(progressive.isValidJpeg).toBe(true);
    expect(progressive.isBaselineSof0).toBe(false);
    expect(progressive.isProgressiveSof2).toBe(true);
    expect(isAccordCompatibleJpeg(progressive, 300, 100 * 1024)).toBe(false);
  });
});

describe('mp3Processor & zipHandler', () => {
  it('writes clean ID3v2.3.0 with Cyrillic UTF-16 tags and APIC, then round-trips through ZIP', async () => {
    const audio = makeFakeMp3AudioFrames();
    const cover = makeMinimalJpeg(0xc0, 300, 300);
    const preset = ACCORD_PRESETS['accord-2013-verified'];

    const tagged = buildAccordMp3(
      audio,
      {
        title: 'Обійми',
        artist: 'Океан Ельзи',
        album: 'Земля',
        year: 2013,
        trackNumber: '4',
      },
      cover,
      preset,
    );

    // Check raw ID3v2.3 header bytes ("ID3\x03\x00\x00")
    expect(tagged[0]).toBe(0x49);
    expect(tagged[1]).toBe(0x44);
    expect(tagged[2]).toBe(0x33);
    expect(tagged[3]).toBe(0x03);
    expect(tagged[4]).toBe(0x00);
    expect(tagged[5]).toBe(0x00);

    // Verify no ID3v1 tail
    const tail = new TextDecoder().decode(tagged.slice(-128, -125));
    expect(tail).not.toBe('TAG');

    // Verify audio payload preserved identically
    const { audioBytes } = stripAllId3AndApeTags(tagged);
    expect(audioBytes).toEqual(audio);

    // Verify music-metadata reads back Cyrillic + embedded cover cleanly
    const parsed = await inspectMp3File(tagged, '04. Океан Ельзи - Обійми.mp3');
    expect(parsed.title).toBe('Обійми');
    expect(parsed.artist).toBe('Океан Ельзи');
    expect(parsed.album).toBe('Земля');
    expect(parsed.year).toBe(2013);
    expect(parsed.existingCoverBytes).not.toBeNull();
    expect(parsed.existingCoverBytes).toEqual(cover);

    // ZIP round-trip filtering out macOS junk and non-MP3s
    const inputZip = zipSync({
      '__MACOSX/._song.mp3': new Uint8Array([1, 2, 3]),
      'Accord/readme.txt': new Uint8Array([65, 66]),
      'Accord/Океан Ельзи - Обійми.mp3': tagged,
    });
    const extracted = await extractMp3sFromZip(inputZip);
    expect(extracted.mp3Files).toHaveLength(1);
    expect(extracted.skippedFilesCount).toBe(1);
    expect(extracted.mp3Files[0].relativePath).toBe('Accord/Океан Ельзи - Обійми.mp3');

    const outputZip = await createZipFromMp3s(extracted.mp3Files);
    const reExtracted = await extractMp3sFromZip(outputZip);
    expect(reExtracted.mp3Files).toHaveLength(1);
    expect(reExtracted.mp3Files[0].bytes).toEqual(tagged);
  });

  it('audits and rebuilds the real Accord 2013 reference MP3 if present locally', async () => {
    const samplePath = resolve(
      process.cwd(),
      'Gaten Matarazzo & Gabriella Pizzolo - Never Ending Story.mp3',
    );
    if (!existsSync(samplePath)) {
      return;
    }

    const originalBytes = new Uint8Array(readFileSync(samplePath));
    const parsed = await inspectMp3File(
      originalBytes,
      'Gaten Matarazzo & Gabriella Pizzolo - Never Ending Story.mp3',
    );

    expect(parsed.title).toBe('Never Ending Story');
    expect(parsed.artist).toBe('Gaten Matarazzo & Gabriella Pizzolo');
    expect(parsed.cleanedSpamFields).toContain('album');
    expect(parsed.album).toBe('');
    expect(parsed.existingCoverBytes).not.toBeNull();

    const jpegInfo = inspectJpeg(parsed.existingCoverBytes!);
    expect(jpegInfo.isValidJpeg).toBe(true);
    expect(jpegInfo.isBaselineSof0).toBe(true);
    expect(jpegInfo.width).toBe(300);
    expect(jpegInfo.height).toBe(300);
    expect(jpegInfo.hasApp0Jfif).toBe(true);
    expect(jpegInfo.hasApp1Exif).toBe(false);
    expect(isAccordCompatibleJpeg(jpegInfo, 300, 100 * 1024)).toBe(true);

    const rebuilt = buildAccordMp3(
      originalBytes,
      {
        title: parsed.title,
        artist: parsed.artist,
        album: 'Stranger Things 3',
      },
      parsed.existingCoverBytes,
      ACCORD_PRESETS['accord-2013-verified'],
    );

    // Ensure audio payload bytes are 100% preserved
    expect(stripAllId3AndApeTags(rebuilt).audioBytes).toEqual(
      stripAllId3AndApeTags(originalBytes).audioBytes,
    );

    const reparsed = await inspectMp3File(rebuilt, 'Never Ending Story.mp3');
    expect(reparsed.album).toBe('Stranger Things 3');
    expect(reparsed.cleanedSpamFields).toEqual([]);
    expect(reparsed.existingCoverBytes).toEqual(parsed.existingCoverBytes);
  });
});
