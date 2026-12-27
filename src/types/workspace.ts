import type { CoverSearchCandidate } from '../lib/coverSearch';
import type { CoverSource, JpegInspection, ParsedTrackInfo } from '../lib/types';

export type TrackSearchStatus = 'idle' | 'searching' | 'found' | 'not_found' | 'error';
export type TrackProcessStatus = 'pending' | 'processing' | 'done' | 'error';

export interface TrackItem {
  id: string;
  originalFilename: string;
  relativePath: string;
  originalBytes: Uint8Array;
  parsed: ParsedTrackInfo;

  // Editable ID3 fields
  title: string;
  artist: string;
  album: string;
  year: string;
  albumManuallyEdited: boolean;

  // Cover state
  coverSource: CoverSource;
  embeddedPreviewUrl: string | null;
  existingCoverInspection: JpegInspection | null;
  candidates: CoverSearchCandidate[];
  selectedCandidate: CoverSearchCandidate | null;
  customCoverBytes: Uint8Array | null;
  customCoverMime: string | null;
  customPreviewUrl: string | null;
  searchStatus: TrackSearchStatus;
  searchError: string | null;

  // Export result state
  processStatus: TrackProcessStatus;
  processError: string | null;
  exportedBytes: Uint8Array | null;
  exportedFilename: string;
  exportedRelativePath: string;
  exportedCoverInspection: JpegInspection | null;
}

export interface BatchProgress {
  phase: 'analyzing' | 'searching' | 'processing' | 'zipping' | 'saving';
  current: number;
  total: number;
  label: string;
}
