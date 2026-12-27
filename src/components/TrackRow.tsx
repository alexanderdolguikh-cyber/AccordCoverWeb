import { useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  ImagePlus,
  Loader2,
  Music2,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type { AccordProfilePreset } from '../config/appConfig';
import { useLanguage } from '../i18n/LanguageContext';
import {
  buildCoverImageProxyUrl,
  DEFAULT_COVER_PATH,
  type CoverSearchCandidate,
} from '../lib/coverSearch';
import { buildRecommendedFilename, sanitizeFilenameForAccord } from '../lib/filenameParser';
import { isAccordCompatibleJpeg } from '../lib/jpegValidator';
import type { TrackItem } from '../types/workspace';
import { CoverPickerPanel } from './CoverPickerPanel';

interface TrackRowProps {
  track: TrackItem;
  preset: AccordProfilePreset;
  safeFilenames: boolean;
  disabled: boolean;
  onUpdateField: (id: string, field: 'title' | 'artist' | 'album' | 'year', value: string) => void;
  onSelectCandidate: (
    id: string,
    candidate: CoverSearchCandidate,
    allCandidates: CoverSearchCandidate[],
  ) => void;
  onRetrySearch: (id: string) => void;
  onUploadCustomCover: (id: string, file: File) => void;
  onDownloadSingle: (track: TrackItem) => void;
  onRemove: (id: string) => void;
}

export function TrackRow({
  track,
  preset,
  safeFilenames,
  disabled,
  onUpdateField,
  onSelectCandidate,
  onRetrySearch,
  onUploadCustomCover,
  onDownloadSingle,
  onRemove,
}: TrackRowProps) {
  const { t } = useLanguage();
  const [pickerOpen, setPickerOpen] = useState(false);
  const customImageInputRef = useRef<HTMLInputElement>(null);

  const activePreviewUrl =
    track.coverSource === 'custom'
      ? track.customPreviewUrl
      : track.coverSource === 'internet' && track.selectedCandidate
        ? buildCoverImageProxyUrl(track.selectedCandidate.previewUrl)
        : track.coverSource === 'default'
          ? DEFAULT_COVER_PATH
          : track.coverSource === 'embedded'
            ? track.embeddedPreviewUrl
            : null;

  const targetFilename = safeFilenames
    ? buildRecommendedFilename(
        track.artist,
        track.title,
        track.originalFilename,
        preset.maxFilenameLength,
      )
    : sanitizeFilenameForAccord(track.originalFilename, 240);

  const embeddedReadyAsIs =
    track.coverSource === 'embedded' &&
    track.existingCoverInspection !== null &&
    isAccordCompatibleJpeg(
      track.existingCoverInspection,
      preset.coverSizePx,
      preset.maxCoverBytes,
    );

  return (
    <div className="rounded-2xl border border-slate-800/90 bg-slate-900/75 p-4 backdrop-blur-md transition hover:border-slate-700">
      <div className="flex flex-col gap-4 sm:flex-row">
        {/* Cover preview + status */}
        <div className="flex shrink-0 flex-row items-center gap-3 sm:w-28 sm:flex-col sm:items-stretch">
          <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-xl border border-slate-700 bg-slate-950 sm:h-28 sm:w-28">
            {activePreviewUrl ? (
              <img
                src={activePreviewUrl}
                alt={track.title || track.originalFilename}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center text-slate-600">
                {track.searchStatus === 'searching' ? (
                  <Loader2 className="h-6 w-6 animate-spin text-sky-400" />
                ) : (
                  <Music2 className="h-7 w-7" />
                )}
              </div>
            )}

            {track.processStatus === 'processing' && (
              <div className="absolute inset-0 flex items-center justify-center bg-slate-950/75">
                <Loader2 className="h-6 w-6 animate-spin text-sky-400" />
              </div>
            )}
          </div>

          <div className="flex flex-col gap-1 text-[11px]">
            {track.coverSource === 'embedded' && track.existingCoverInspection && (
              <span
                className={`inline-flex items-center justify-center rounded-md px-2 py-0.5 text-center font-medium ${
                  embeddedReadyAsIs
                    ? 'bg-emerald-500/15 text-emerald-300'
                    : 'bg-sky-500/15 text-sky-300'
                }`}
              >
                {embeddedReadyAsIs
                  ? t.track.embeddedOk(
                      track.existingCoverInspection.width,
                      track.existingCoverInspection.height,
                    )
                  : t.track.embeddedConvert(preset.coverSizePx)}
              </span>
            )}
            {track.coverSource === 'internet' && track.selectedCandidate && (
              <span className="inline-flex items-center justify-center rounded-md bg-sky-500/15 px-2 py-0.5 text-center font-medium uppercase text-sky-300">
                {track.selectedCandidate.source}
              </span>
            )}
            {track.coverSource === 'custom' && (
              <span className="inline-flex items-center justify-center rounded-md bg-violet-500/15 px-2 py-0.5 text-center font-medium text-violet-300">
                {t.track.customCover}
              </span>
            )}
            {track.coverSource === 'default' && (
              <span className="inline-flex items-center justify-center rounded-md bg-amber-500/15 px-2 py-0.5 text-center font-medium text-amber-300">
                {t.track.defaultCover}
              </span>
            )}
            {track.coverSource === 'none' && (
              <span
                className={`inline-flex items-center justify-center rounded-md px-2 py-0.5 text-center font-medium ${
                  track.searchStatus === 'error'
                    ? 'bg-rose-500/15 text-rose-300'
                    : 'bg-amber-500/15 text-amber-300'
                }`}
              >
                {track.searchStatus === 'searching'
                  ? t.track.searching
                  : track.searchStatus === 'not_found'
                    ? t.track.notFound
                    : track.searchStatus === 'error'
                      ? t.track.searchError
                      : t.track.noCover}
              </span>
            )}
          </div>
        </div>

        {/* Tag fields & controls */}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="truncate text-xs text-slate-400" title={track.relativePath}>
                {t.track.fileLabel} <span className="text-slate-300">{track.relativePath}</span>
                {track.parsed.bitrateKbps ? ` • ${track.parsed.bitrateKbps} kbps` : ''}
              </div>
              <div className="mt-0.5 truncate text-[11px] text-sky-400/90" title={targetFilename}>
                {t.track.outputLabel} {targetFilename} ({targetFilename.length}/
                {preset.maxFilenameLength} {t.track.charsSuffix})
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              {track.parsed.cleanedSpamFields.length > 0 && (
                <span className="inline-flex items-center gap-1 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[11px] text-emerald-300">
                  <Sparkles className="h-3 w-3" />
                  <span>{t.track.spamCleaned}</span>
                </span>
              )}
              <button
                type="button"
                disabled={disabled}
                onClick={() => onRemove(track.id)}
                className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-800 hover:text-rose-400 disabled:opacity-40"
                title={t.track.removeTooltip}
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="mt-3 grid gap-2 sm:grid-cols-12">
            <div className="sm:col-span-4">
              <label className="mb-1 block text-[10px] uppercase tracking-wider text-slate-400">
                {t.track.artistLabel}
              </label>
              <input
                type="text"
                value={track.artist}
                disabled={disabled}
                onChange={(e) => onUpdateField(track.id, 'artist', e.target.value)}
                placeholder={t.track.artistPlaceholder}
                className="w-full rounded-lg border border-slate-700 bg-slate-950/80 px-2.5 py-1.5 text-xs text-white focus:border-sky-500 focus:outline-none disabled:opacity-60"
              />
            </div>

            <div className="sm:col-span-4">
              <label className="mb-1 block text-[10px] uppercase tracking-wider text-slate-400">
                {t.track.titleLabel}
              </label>
              <input
                type="text"
                value={track.title}
                disabled={disabled}
                onChange={(e) => onUpdateField(track.id, 'title', e.target.value)}
                placeholder={t.track.titlePlaceholder}
                className="w-full rounded-lg border border-slate-700 bg-slate-950/80 px-2.5 py-1.5 text-xs text-white focus:border-sky-500 focus:outline-none disabled:opacity-60"
              />
            </div>

            <div className="sm:col-span-3">
              <label className="mb-1 block text-[10px] uppercase tracking-wider text-slate-400">
                {t.track.albumLabel}
              </label>
              <input
                type="text"
                value={track.album}
                disabled={disabled}
                onChange={(e) => onUpdateField(track.id, 'album', e.target.value)}
                placeholder={t.track.albumPlaceholder}
                className="w-full rounded-lg border border-slate-700 bg-slate-950/80 px-2.5 py-1.5 text-xs text-white focus:border-sky-500 focus:outline-none disabled:opacity-60"
              />
            </div>

            <div className="sm:col-span-1">
              <label className="mb-1 block text-[10px] uppercase tracking-wider text-slate-400">
                {t.track.yearLabel}
              </label>
              <input
                type="text"
                inputMode="numeric"
                maxLength={4}
                value={track.year}
                disabled={disabled}
                onChange={(e) => onUpdateField(track.id, 'year', e.target.value)}
                placeholder="2024"
                className="w-full rounded-lg border border-slate-700 bg-slate-950/80 px-2 py-1.5 text-xs text-white focus:border-sky-500 focus:outline-none disabled:opacity-60"
              />
            </div>
          </div>

          {/* Action toolbar */}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={disabled}
                onClick={() => setPickerOpen((prev) => !prev)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-950/80 px-2.5 py-1 text-xs font-medium text-slate-200 transition hover:border-sky-500/50 hover:text-sky-300 disabled:opacity-50"
              >
                <Search className="h-3.5 w-3.5" />
                <span>{pickerOpen ? t.track.hideSearch : t.track.findOnline}</span>
              </button>

              {track.coverSource !== 'embedded' &&
                track.coverSource !== 'custom' &&
                (track.searchStatus === 'not_found' || track.searchStatus === 'error') && (
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => onRetrySearch(track.id)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 px-2.5 py-1 text-xs font-medium text-amber-200 transition hover:bg-amber-500/20 disabled:opacity-50"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span>{t.track.retrySearch}</span>
                  </button>
                )}

              <button
                type="button"
                disabled={disabled}
                onClick={() => customImageInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-950/80 px-2.5 py-1 text-xs font-medium text-slate-200 transition hover:border-violet-500/50 hover:text-violet-300 disabled:opacity-50"
              >
                <ImagePlus className="h-3.5 w-3.5" />
                <span>{t.track.customImageBtn}</span>
              </button>
              <input
                ref={customImageInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) onUploadCustomCover(track.id, file);
                  e.target.value = '';
                }}
              />
            </div>

            {track.processStatus === 'done' && track.exportedBytes && (
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 text-xs text-emerald-300">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>
                    ID3v2.3
                    {track.exportedCoverInspection
                      ? ` • ${track.exportedCoverInspection.width}×${track.exportedCoverInspection.height} SOF0 • ${(
                          track.exportedCoverInspection.byteLength / 1024
                        ).toFixed(1)} KB`
                      : ` • ${t.track.noCoverResult}`}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => onDownloadSingle(track)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500/20 px-2.5 py-1 text-xs font-medium text-emerald-300 ring-1 ring-emerald-500/40 transition hover:bg-emerald-500/30"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>{t.track.downloadMp3}</span>
                </button>
              </div>
            )}

            {track.processStatus === 'error' && track.processError && (
              <span className="inline-flex items-center gap-1 text-xs text-rose-400">
                <AlertTriangle className="h-3.5 w-3.5" />
                <span>{track.processError}</span>
              </span>
            )}
          </div>

          {(track.coverSource === 'none' || track.coverSource === 'default') &&
            (track.searchStatus === 'not_found' || track.searchStatus === 'error') && (
              <p className="mt-2 text-[11px] text-amber-300/85">
                {track.searchError ||
                  (track.coverSource === 'default'
                    ? t.track.defaultCoverHint
                    : t.track.notFoundHint)}
              </p>
            )}

          {pickerOpen && (
            <CoverPickerPanel
              initialArtist={track.artist}
              initialTitle={track.title}
              initialAlbum={track.album}
              candidates={track.candidates}
              selectedCandidateId={track.selectedCandidate?.id ?? null}
              onSelectCandidate={(candidate, allCandidates) => {
                onSelectCandidate(track.id, candidate, allCandidates);
                setPickerOpen(false);
              }}
              onClose={() => setPickerOpen(false)}
            />
          )}
        </div>
      </div>
    </div>
  );
}
