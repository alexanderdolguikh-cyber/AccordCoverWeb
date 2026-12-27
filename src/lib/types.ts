export type CoverSource = 'embedded' | 'internet' | 'custom' | 'default' | 'none';

export interface ParsedTrackInfo {
  title: string;
  artist: string;
  album: string;
  year?: number;
  trackNumber?: string;
  genre?: string;
  durationSec?: number;
  bitrateKbps?: number;
  existingCoverBytes: Uint8Array | null;
  existingCoverMime: string | null;
  existingTagTypes: string[];
  cleanedSpamFields: string[];
}

export interface JpegInspection {
  isValidJpeg: boolean;
  isBaselineSof0: boolean;
  isProgressiveSof2: boolean;
  sofMarker: string | null;
  width: number;
  height: number;
  components: number;
  hasApp0Jfif: boolean;
  hasApp1Exif: boolean;
  hasApp2Icc: boolean;
  byteLength: number;
}

export interface ProcessedCover {
  jpegBytes: Uint8Array;
  inspection: JpegInspection;
  qualityUsed: number;
}

export interface TrackTagPayload {
  title: string;
  artist: string;
  album: string;
  year?: number;
  trackNumber?: string;
  genre?: string;
}

export interface ExtractedZipMp3 {
  relativePath: string;
  filename: string;
  bytes: Uint8Array;
}

export interface ZipExtractResult {
  mp3Files: ExtractedZipMp3[];
  skippedFilesCount: number;
}
