import { ID3Writer } from 'browser-id3-writer';
import { getCover, parseBuffer } from 'music-metadata';
import type { AccordProfilePreset } from '../config/appConfig';
import {
  cleanMetadataString,
  isGarbageTagValue,
  parseArtistAndTitleFromFilename,
  stripEmbeddedSpamDomains,
  stripLeadingDuplicateArtist,
} from './filenameParser';
import { stripAllId3AndApeTags } from './tagStripper';
import type { ParsedTrackInfo, TrackTagPayload } from './types';

function readUint8Copy(data: Uint8Array): Uint8Array {
  const copy = new Uint8Array(data.byteLength);
  copy.set(data);
  return copy;
}

function resolveTagField(
  rawValue: string | undefined | null,
  fallbackValue: string,
  fieldName: string,
  cleanedSpamFields: string[],
): string {
  const decoded = cleanMetadataString(rawValue);
  if (!decoded) return fallbackValue;

  const { value: withoutInlineSpam, hadSpam } = stripEmbeddedSpamDomains(decoded);
  if (hadSpam) cleanedSpamFields.push(fieldName);

  if (isGarbageTagValue(withoutInlineSpam)) {
    if (!hadSpam) cleanedSpamFields.push(fieldName);
    return fallbackValue;
  }

  return withoutInlineSpam;
}

/**
 * Parses an MP3 buffer, extracts existing cover art and metadata, flags URL/spam
 * placeholders, and falls back to filename parsing when tags are missing or dirty.
 */
export async function inspectMp3File(
  mp3Bytes: Uint8Array,
  filename: string,
): Promise<ParsedTrackInfo> {
  const metadata = await parseBuffer(mp3Bytes, {
    mimeType: 'audio/mpeg',
    size: mp3Bytes.byteLength,
  });

  const fromFilename = parseArtistAndTitleFromFilename(filename);
  const cleanedSpamFields: string[] = [];

  let title = resolveTagField(metadata.common.title, fromFilename.title, 'title', cleanedSpamFields);
  let artist = resolveTagField(
    metadata.common.artist || metadata.common.artists?.join(', '),
    fromFilename.artist,
    'artist',
    cleanedSpamFields,
  );

  // Some MP3 download sites swap TIT2 and TPE1 while keeping "Artist - Title.mp3" as filename
  if (
    fromFilename.artist &&
    fromFilename.title &&
    title.toLowerCase() === fromFilename.artist.toLowerCase() &&
    artist.toLowerCase() === fromFilename.title.toLowerCase()
  ) {
    artist = fromFilename.artist;
    title = fromFilename.title;
  }

  title = stripLeadingDuplicateArtist(artist, title);
  const album = resolveTagField(metadata.common.album, '', 'album', cleanedSpamFields);

  const cover = getCover(metadata);
  const existingCoverBytes = cover?.data ? readUint8Copy(cover.data) : null;
  const existingCoverMime = cover?.format || null;

  const trackNo = metadata.common.trackNumber;
  const trackTotal = metadata.common.trackTotal;
  const trackNumber =
    trackNo && trackTotal
      ? `${trackNo}/${trackTotal}`
      : trackNo
        ? String(trackNo)
        : undefined;

  return {
    title,
    artist,
    album,
    year: metadata.common.year,
    trackNumber,
    genre: metadata.common.genres?.[0],
    durationSec: metadata.format.duration,
    bitrateKbps: metadata.format.bitrate ? Math.round(metadata.format.bitrate / 1000) : undefined,
    existingCoverBytes,
    existingCoverMime,
    existingTagTypes: metadata.format.tagTypes ?? [],
    cleanedSpamFields,
  };
}

/**
 * Strips all existing ID3v1/ID3v2/APEv2 tags from an MP3 file and writes a clean
 * ID3v2.3.0 header (flags=0x00, no unsynchronisation, UTF-16LE text frames, single
 * JPEG APIC cover frame). Audio MPEG frames are preserved bit-for-bit.
 */
export function buildAccordMp3(
  originalMp3Bytes: Uint8Array,
  tags: TrackTagPayload,
  coverJpegBytes: Uint8Array | null,
  preset: AccordProfilePreset,
): Uint8Array {
  const { audioBytes } = stripAllId3AndApeTags(originalMp3Bytes);
  const cleanBuffer = new ArrayBuffer(audioBytes.byteLength);
  new Uint8Array(cleanBuffer).set(audioBytes);

  const writer = new ID3Writer(cleanBuffer);
  // Keep modest padding similar to clean hardware-friendly ID3v2.3 tags
  (writer as unknown as { padding: number }).padding = 256;

  const title = cleanMetadataString(tags.title);
  const artist = cleanMetadataString(tags.artist);
  const album = cleanMetadataString(tags.album);
  const genre = cleanMetadataString(tags.genre);

  if (title) writer.setFrame('TIT2', title);
  if (artist) writer.setFrame('TPE1', [artist]);
  if (album) writer.setFrame('TALB', album);
  if (tags.year && tags.year >= 1900 && tags.year <= 2100) {
    writer.setFrame('TYER', tags.year);
  }
  if (tags.trackNumber) {
    writer.setFrame('TRCK', tags.trackNumber);
  }
  if (genre) {
    writer.setFrame('TCON', [genre]);
  }

  if (coverJpegBytes && coverJpegBytes.byteLength > 0) {
    const imgBuffer = new ArrayBuffer(coverJpegBytes.byteLength);
    new Uint8Array(imgBuffer).set(coverJpegBytes);
    writer.setFrame('APIC', {
      type: preset.apicPictureType,
      data: imgBuffer,
      description: 'cover',
      useUnicodeEncoding: false,
    });
  }

  const taggedBuffer = writer.addTag();
  return new Uint8Array(taggedBuffer);
}
