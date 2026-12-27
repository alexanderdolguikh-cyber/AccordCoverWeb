import type { AccordProfilePreset } from '../config/appConfig';
import { convertImageToAccordJpeg } from './coverProcessor';
import { buildRecommendedFilename } from './filenameParser';
import { inspectJpeg, isAccordCompatibleJpeg } from './jpegValidator';
import { buildAccordMp3, inspectMp3File } from './mp3Processor';
import type { CoverSource, JpegInspection, ParsedTrackInfo, TrackTagPayload } from './types';

export interface AnalyzedTrack {
  id: string;
  originalFilename: string;
  relativePath: string;
  originalBytes: Uint8Array;
  parsed: ParsedTrackInfo;
  recommendedFilename: string;
  existingCoverInspection: JpegInspection | null;
  needsInternetCover: boolean;
}

export interface ExportedTrackResult {
  filename: string;
  relativePath: string;
  mp3Bytes: Uint8Array;
  coverSource: CoverSource;
  coverInspection: JpegInspection | null;
}

export async function analyzeMp3Entry(
  id: string,
  relativePath: string,
  originalBytes: Uint8Array,
  preset: AccordProfilePreset,
): Promise<AnalyzedTrack> {
  const originalFilename = relativePath.split('/').pop() ?? relativePath;
  const parsed = await inspectMp3File(originalBytes, originalFilename);
  const existingCoverInspection = parsed.existingCoverBytes
    ? inspectJpeg(parsed.existingCoverBytes)
    : null;

  return {
    id,
    originalFilename,
    relativePath,
    originalBytes,
    parsed,
    recommendedFilename: buildRecommendedFilename(
      parsed.artist,
      parsed.title,
      originalFilename,
      preset.maxFilenameLength,
    ),
    existingCoverInspection,
    needsInternetCover: !parsed.existingCoverBytes,
  };
}

/**
 * Formats a track for Honda Accord 9:
 * - Reuses existing embedded cover if it already strictly satisfies Accord JPEG rules;
 * - Otherwise converts existing/fetched/custom cover to 1:1 Baseline JPEG (SOF0) <= maxBytes;
 * - Strips old ID3v1/ID3v2/APEv2 tags and writes clean ID3v2.3.0.
 */
export async function formatTrackForAccord(params: {
  originalBytes: Uint8Array;
  tags: TrackTagPayload;
  coverBytes: Uint8Array | null;
  coverMime: string | null;
  coverSource: CoverSource;
  targetFilename: string;
  targetRelativePath: string;
  preset: AccordProfilePreset;
}): Promise<ExportedTrackResult> {
  const {
    originalBytes,
    tags,
    coverBytes,
    coverMime,
    coverSource,
    targetFilename,
    targetRelativePath,
    preset,
  } = params;

  let finalCoverJpeg: Uint8Array | null = null;
  let finalInspection: JpegInspection | null = null;

  if (coverBytes && coverBytes.byteLength > 0) {
    const existingInfo = inspectJpeg(coverBytes);
    if (isAccordCompatibleJpeg(existingInfo, preset.coverSizePx, preset.maxCoverBytes)) {
      finalCoverJpeg = coverBytes;
      finalInspection = existingInfo;
    } else {
      const processed = await convertImageToAccordJpeg(
        coverBytes,
        coverMime || 'image/jpeg',
        preset,
      );
      finalCoverJpeg = processed.jpegBytes;
      finalInspection = processed.inspection;
    }
  }

  const mp3Bytes = buildAccordMp3(originalBytes, tags, finalCoverJpeg, preset);

  return {
    filename: targetFilename,
    relativePath: targetRelativePath,
    mp3Bytes,
    coverSource,
    coverInspection: finalInspection,
  };
}
