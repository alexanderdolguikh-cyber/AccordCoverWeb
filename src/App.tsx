import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileArchive,
  FolderOutput,
  Loader2,
  Play,
  Trash2,
} from 'lucide-react';
import { ACCORD_PRESETS, type AccordProfilePreset } from './config/appConfig';
import { FestiveOverlay } from './components/FestiveOverlay';
import { HeaderBar } from './components/HeaderBar';
import { TrackRow } from './components/TrackRow';
import { UploadDropzone } from './components/UploadDropzone';
import { UsbGuideCard } from './components/UsbGuideCard';
import { useLanguage } from './i18n/LanguageContext';
import {
  fetchCoverImageBytes,
  fetchDefaultCoverBytes,
  runWithConcurrency,
  searchCoverWithFallback,
  type CoverSearchCandidate,
} from './lib/coverSearch';
import {
  buildRecommendedFilename,
  isGarbageTagValue,
  resolveUniqueZipPath,
  sanitizeFilenameForAccord,
} from './lib/filenameParser';
import type { CollectedInputBatch, InputSourceMode } from './lib/folderReader';
import {
  pickWritableDirectory,
  supportsDirectoryWrite,
  writeTracksToDirectoryHandle,
} from './lib/folderWriter';
import { analyzeMp3Entry, formatTrackForAccord } from './lib/trackPipeline';
import { createZipFromMp3s, extractMp3sFromZip } from './lib/zipHandler';
import type { BatchProgress, TrackItem } from './types/workspace';

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

function revokeTrackUrls(track: TrackItem): void {
  if (track.embeddedPreviewUrl) URL.revokeObjectURL(track.embeddedPreviewUrl);
  if (track.customPreviewUrl) URL.revokeObjectURL(track.customPreviewUrl);
}

function applySearchMatchToTrack(
  row: TrackItem,
  candidates: CoverSearchCandidate[],
  autoFillAlbum: boolean,
  useDefaultCoverFallback: boolean,
): TrackItem {
  const best = candidates[0] ?? null;
  const shouldFillAlbum =
    autoFillAlbum &&
    !row.albumManuallyEdited &&
    isGarbageTagValue(row.album) &&
    best?.album &&
    !isGarbageTagValue(best.album);

  return {
    ...row,
    candidates,
    selectedCandidate: best,
    coverSource: best ? 'internet' : useDefaultCoverFallback ? 'default' : 'none',
    album: shouldFillAlbum ? best.album : row.album,
    year: !row.year && best?.year ? String(best.year) : row.year,
    searchStatus: best ? 'found' : 'not_found',
    searchError: null,
    processStatus: 'pending',
    exportedBytes: null,
  };
}

export function App() {
  const { t } = useLanguage();
  const [festiveEnabled, setFestiveEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem('accordcover-festive') !== 'false';
    } catch {
      return true;
    }
  });
  const [presetId, setPresetId] = useState<AccordProfilePreset['id']>('accord-2013-verified');
  const [safeFilenames, setSafeFilenames] = useState(true);
  const [autoFillAlbum, setAutoFillAlbum] = useState(true);
  const [useDefaultCoverFallback, setUseDefaultCoverFallback] = useState(true);
  const useDefaultCoverFallbackRef = useRef(useDefaultCoverFallback);
  useDefaultCoverFallbackRef.current = useDefaultCoverFallback;
  const [tracks, setTracks] = useState<TrackItem[]>([]);
  const [skippedZipFiles, setSkippedZipFiles] = useState(0);
  const [sourceZipName, setSourceZipName] = useState<string | null>(null);
  const [sourceMode, setSourceMode] = useState<InputSourceMode>('single_mp3');
  const [savedFolderNotice, setSavedFolderNotice] = useState<string | null>(null);
  const [progress, setProgress] = useState<BatchProgress | null>(null);
  const [globalError, setGlobalError] = useState<string | null>(null);
  const [zipBlob, setZipBlob] = useState<Blob | null>(null);

  const canSaveToFolder = supportsDirectoryWrite();

  const preset = ACCORD_PRESETS[presetId];
  const presetDisplayLabel = t.dropzone.presets[presetId].label;
  const tracksRef = useRef<TrackItem[]>(tracks);
  tracksRef.current = tracks;

  useEffect(() => {
    const preventWindowDrop = (e: DragEvent) => {
      e.preventDefault();
    };
    window.addEventListener('dragover', preventWindowDrop);
    window.addEventListener('drop', preventWindowDrop);
    return () => {
      window.removeEventListener('dragover', preventWindowDrop);
      window.removeEventListener('drop', preventWindowDrop);
      tracksRef.current.forEach(revokeTrackUrls);
    };
  }, []);

  const stats = useMemo(() => {
    const total = tracks.length;
    const withCover = tracks.filter((tr) => tr.coverSource !== 'none').length;
    const missingCover = total - withCover;
    const done = tracks.filter((tr) => tr.processStatus === 'done').length;
    const errors = tracks.filter((tr) => tr.processStatus === 'error').length;
    return { total, withCover, missingCover, done, errors };
  }, [tracks]);

  const isBusy = progress !== null;

  async function handleBatchSelected(batch: CollectedInputBatch) {
    setGlobalError(null);
    setSavedFolderNotice(null);
    setZipBlob(null);
    const activePreset = ACCORD_PRESETS[presetId];

    const entries: Array<{ relativePath: string; bytes: Uint8Array }> = [];
    let skipped = batch.skippedNonMediaCount;
    let detectedBatchName: string | null = batch.batchName;

    setProgress({
      phase: 'analyzing',
      current: 0,
      total: batch.items.length,
      label: t.progress.readingFiles,
    });

    try {
      for (let i = 0; i < batch.items.length; i++) {
        const { file, relativePath } = batch.items[i];
        const lower = file.name.toLowerCase();
        if (!lower.endsWith('.zip') && !lower.endsWith('.mp3')) {
          skipped += 1;
          continue;
        }
        setProgress({
          phase: 'analyzing',
          current: i + 1,
          total: batch.items.length,
          label: t.progress.readingItem(relativePath),
        });

        const bytes = new Uint8Array(await file.arrayBuffer());
        if (lower.endsWith('.zip')) {
          detectedBatchName = detectedBatchName ?? file.name.replace(/\.zip$/i, '');
          const zipRes = await extractMp3sFromZip(bytes);
          skipped += zipRes.skippedFilesCount;
          const parentFolder = relativePath.includes('/')
            ? relativePath.slice(0, relativePath.lastIndexOf('/') + 1)
            : '';
          for (const entry of zipRes.mp3Files) {
            entries.push({
              relativePath: `${parentFolder}${entry.relativePath}`,
              bytes: entry.bytes,
            });
          }
        } else {
          entries.push({ relativePath, bytes });
        }
      }

      if (entries.length === 0) {
        setGlobalError(t.notices.noMp3Found);
        setProgress(null);
        return;
      }

      const analyzedItems: TrackItem[] = [];
      for (let i = 0; i < entries.length; i++) {
        const entry = entries[i];
        setProgress({
          phase: 'analyzing',
          current: i + 1,
          total: entries.length,
          label: t.progress.analyzingItem(entry.relativePath),
        });

        const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${i}`;
        const analyzed = await analyzeMp3Entry(id, entry.relativePath, entry.bytes, activePreset);

        let embeddedPreviewUrl: string | null = null;
        if (analyzed.parsed.existingCoverBytes) {
          const copy = new Uint8Array(analyzed.parsed.existingCoverBytes.byteLength);
          copy.set(analyzed.parsed.existingCoverBytes);
          embeddedPreviewUrl = URL.createObjectURL(
            new Blob([copy], { type: analyzed.parsed.existingCoverMime || 'image/jpeg' }),
          );
        }

        analyzedItems.push({
          id,
          originalFilename: analyzed.originalFilename,
          relativePath: analyzed.relativePath,
          originalBytes: analyzed.originalBytes,
          parsed: analyzed.parsed,
          title: analyzed.parsed.title,
          artist: analyzed.parsed.artist,
          album: analyzed.parsed.album,
          year: analyzed.parsed.year ? String(analyzed.parsed.year) : '',
          albumManuallyEdited: false,
          coverSource: analyzed.parsed.existingCoverBytes ? 'embedded' : 'none',
          embeddedPreviewUrl,
          existingCoverInspection: analyzed.existingCoverInspection,
          candidates: [],
          selectedCandidate: null,
          customCoverBytes: null,
          customCoverMime: null,
          customPreviewUrl: null,
          searchStatus: analyzed.needsInternetCover ? 'searching' : 'idle',
          searchError: null,
          processStatus: 'pending',
          processError: null,
          exportedBytes: null,
          exportedFilename: analyzed.recommendedFilename,
          exportedRelativePath: analyzed.relativePath,
          exportedCoverInspection: null,
        });
      }

      const prevCount = tracksRef.current.length;
      if (prevCount === 0) {
        setSourceMode(batch.sourceMode);
      } else if (batch.sourceMode === 'folder' || batch.sourceMode === 'zip') {
        setSourceMode(batch.sourceMode);
      } else if (prevCount + analyzedItems.length > 1 && sourceMode === 'single_mp3') {
        setSourceMode('multi_mp3');
      }

      setTracks((prev) => [...prev, ...analyzedItems]);
      setSkippedZipFiles((prev) => prev + skipped);
      if (detectedBatchName) {
        setSourceZipName((prev) => prev ?? detectedBatchName);
      }

      const needSearch = analyzedItems.filter((item) => item.coverSource === 'none');
      if (needSearch.length > 0) {
        let completedSearches = 0;
        setProgress({
          phase: 'searching',
          current: 0,
          total: needSearch.length,
          label: t.progress.searchingMissing,
        });

        await runWithConcurrency(needSearch, 3, async (target) => {
          try {
            const { candidates } = await searchCoverWithFallback({
              artist: target.artist,
              title: target.title,
              album: target.album,
              originalFilename: target.originalFilename,
            });
            setTracks((prev) =>
              prev.map((row) =>
                row.id === target.id
                  ? applySearchMatchToTrack(
                      row,
                      candidates,
                      autoFillAlbum,
                      useDefaultCoverFallbackRef.current,
                    )
                  : row,
              ),
            );
          } catch (err) {
            setTracks((prev) =>
              prev.map((row) =>
                row.id === target.id
                  ? {
                      ...row,
                      coverSource: useDefaultCoverFallbackRef.current ? 'default' : 'none',
                      searchStatus: 'error',
                      searchError: err instanceof Error ? err.message : t.picker.searchErrorFallback,
                    }
                  : row,
              ),
            );
          } finally {
            completedSearches += 1;
            setProgress({
              phase: 'searching',
              current: completedSearches,
              total: needSearch.length,
              label: t.progress.searchingItem(completedSearches, needSearch.length, target.title),
            });
          }
        });
      }
    } catch (err) {
      setGlobalError(err instanceof Error ? err.message : t.notices.folderReadFailed());
    } finally {
      setProgress(null);
    }
  }

  function handleUpdateField(
    id: string,
    field: 'title' | 'artist' | 'album' | 'year',
    value: string,
  ) {
    setZipBlob(null);
    setTracks((prev) =>
      prev.map((row) => {
        if (row.id !== id) return row;
        return {
          ...row,
          [field]: value,
          albumManuallyEdited: field === 'album' ? true : row.albumManuallyEdited,
          processStatus: 'pending',
          exportedBytes: null,
        };
      }),
    );
  }

  async function handleRetrySearch(id: string) {
    const target = tracksRef.current.find((row) => row.id === id);
    if (!target) return;

    setZipBlob(null);
    setTracks((prev) =>
      prev.map((row) =>
        row.id === id ? { ...row, searchStatus: 'searching', searchError: null } : row,
      ),
    );

    try {
      const { candidates } = await searchCoverWithFallback({
        artist: target.artist,
        title: target.title,
        album: target.album,
        originalFilename: target.originalFilename,
      });
      setTracks((prev) =>
        prev.map((row) =>
          row.id === id
            ? applySearchMatchToTrack(
                row,
                candidates,
                autoFillAlbum,
                useDefaultCoverFallbackRef.current,
              )
            : row,
        ),
      );
    } catch (err) {
      setTracks((prev) =>
        prev.map((row) =>
          row.id === id
            ? {
                ...row,
                coverSource: useDefaultCoverFallbackRef.current ? 'default' : 'none',
                searchStatus: 'error',
                searchError: err instanceof Error ? err.message : t.picker.searchErrorFallback,
              }
            : row,
        ),
      );
    }
  }

  function handleSelectCandidate(
    id: string,
    candidate: CoverSearchCandidate,
    allCandidates: CoverSearchCandidate[],
  ) {
    setZipBlob(null);
    setTracks((prev) =>
      prev.map((row) => {
        if (row.id !== id) return row;
        const shouldFillAlbum =
          autoFillAlbum &&
          !row.albumManuallyEdited &&
          isGarbageTagValue(row.album) &&
          candidate.album &&
          !isGarbageTagValue(candidate.album);

        return {
          ...row,
          candidates: allCandidates,
          selectedCandidate: candidate,
          coverSource: 'internet',
          searchStatus: 'found',
          album: shouldFillAlbum ? candidate.album : row.album,
          year: !row.year && candidate.year ? String(candidate.year) : row.year,
          processStatus: 'pending',
          exportedBytes: null,
        };
      }),
    );
  }

  async function handleUploadCustomCover(id: string, file: File) {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const copy = new Uint8Array(bytes.byteLength);
    copy.set(bytes);
    const previewUrl = URL.createObjectURL(new Blob([copy], { type: file.type || 'image/jpeg' }));

    setZipBlob(null);
    setTracks((prev) =>
      prev.map((row) => {
        if (row.id !== id) return row;
        if (row.customPreviewUrl) URL.revokeObjectURL(row.customPreviewUrl);
        return {
          ...row,
          coverSource: 'custom',
          customCoverBytes: bytes,
          customCoverMime: file.type || 'image/jpeg',
          customPreviewUrl: previewUrl,
          processStatus: 'pending',
          exportedBytes: null,
        };
      }),
    );
  }

  function handleRemoveTrack(id: string) {
    setZipBlob(null);
    setTracks((prev) => {
      const target = prev.find((tr) => tr.id === id);
      if (target) revokeTrackUrls(target);
      return prev.filter((tr) => tr.id !== id);
    });
  }

  function handleClearAll() {
    tracks.forEach(revokeTrackUrls);
    setTracks([]);
    setSkippedZipFiles(0);
    setSourceZipName(null);
    setSourceMode('single_mp3');
    setSavedFolderNotice(null);
    setZipBlob(null);
    setGlobalError(null);
  }

  async function handleProcessAll() {
    if (tracks.length === 0) return;
    setGlobalError(null);
    setSavedFolderNotice(null);
    setZipBlob(null);

    const activePreset = ACCORD_PRESETS[presetId];
    const usedZipPaths = new Set<string>();
    const packedOutputs: Array<{ relativePath: string; bytes: Uint8Array }> = [];

    for (let i = 0; i < tracks.length; i++) {
      const item = tracks[i];
      setProgress({
        phase: 'processing',
        current: i + 1,
        total: tracks.length,
        label: t.progress.processingItem(i + 1, tracks.length, item.title || item.originalFilename),
      });

      setTracks((prev) =>
        prev.map((row) => (row.id === item.id ? { ...row, processStatus: 'processing' } : row)),
      );

      try {
        let coverBytes: Uint8Array | null = null;
        let coverMime: string | null = null;

        if (item.coverSource === 'custom' && item.customCoverBytes) {
          coverBytes = item.customCoverBytes;
          coverMime = item.customCoverMime || 'image/jpeg';
        } else if (item.coverSource === 'internet' && item.selectedCandidate) {
          const downloaded = await fetchCoverImageBytes(item.selectedCandidate.imageUrl);
          coverBytes = downloaded.bytes;
          coverMime = downloaded.mimeType;
        } else if (item.coverSource === 'default') {
          const fallbackImg = await fetchDefaultCoverBytes();
          coverBytes = fallbackImg.bytes;
          coverMime = fallbackImg.mimeType;
        } else if (item.coverSource === 'embedded' && item.parsed.existingCoverBytes) {
          coverBytes = item.parsed.existingCoverBytes;
          coverMime = item.parsed.existingCoverMime || 'image/jpeg';
        }

        const desiredFilename = safeFilenames
          ? buildRecommendedFilename(
              item.artist,
              item.title,
              item.originalFilename,
              activePreset.maxFilenameLength,
            )
          : sanitizeFilenameForAccord(item.originalFilename, 240);

        const uniqueRelPath = resolveUniqueZipPath(
          item.relativePath,
          desiredFilename,
          usedZipPaths,
          safeFilenames ? activePreset.maxFilenameLength : 240,
        );
        const uniqueFilename = uniqueRelPath.split('/').pop() ?? desiredFilename;

        const yearNum = item.year.trim() ? Number(item.year.trim()) : undefined;
        const result = await formatTrackForAccord({
          originalBytes: item.originalBytes,
          tags: {
            title: item.title,
            artist: item.artist,
            album: item.album,
            year: yearNum && !Number.isNaN(yearNum) ? yearNum : undefined,
            trackNumber: item.parsed.trackNumber,
            genre: item.parsed.genre,
          },
          coverBytes,
          coverMime,
          coverSource: item.coverSource,
          targetFilename: uniqueFilename,
          targetRelativePath: uniqueRelPath,
          preset: activePreset,
        });

        packedOutputs.push({
          relativePath: result.relativePath,
          bytes: result.mp3Bytes,
        });

        setTracks((prev) =>
          prev.map((row) =>
            row.id === item.id
              ? {
                  ...row,
                  processStatus: 'done',
                  processError: null,
                  exportedBytes: result.mp3Bytes,
                  exportedFilename: result.filename,
                  exportedRelativePath: result.relativePath,
                  exportedCoverInspection: result.coverInspection,
                }
              : row,
          ),
        );
      } catch (err) {
        const message = err instanceof Error ? err.message : t.track.writeErrorFallback;
        setTracks((prev) =>
          prev.map((row) =>
            row.id === item.id
              ? {
                  ...row,
                  processStatus: 'error',
                  processError: message,
                }
              : row,
          ),
        );
      }
    }

    if (packedOutputs.length > 0) {
      setProgress({
        phase: 'zipping',
        current: packedOutputs.length,
        total: packedOutputs.length,
        label: t.progress.zipping,
      });
      try {
        const zippedBytes = await createZipFromMp3s(packedOutputs);
        const safeCopy = new Uint8Array(zippedBytes.byteLength);
        safeCopy.set(zippedBytes);
        setZipBlob(new Blob([safeCopy], { type: 'application/zip' }));
      } catch (err) {
        setGlobalError(err instanceof Error ? err.message : t.notices.zipCreateFailed);
      }
    }

    setProgress(null);
  }

  function handleDownloadSingle(track: TrackItem) {
    if (!track.exportedBytes) return;
    const copy = new Uint8Array(track.exportedBytes.byteLength);
    copy.set(track.exportedBytes);
    triggerBlobDownload(new Blob([copy], { type: 'audio/mpeg' }), track.exportedFilename);
  }

  function handleDownloadZip() {
    if (!zipBlob) return;
    const zipFilename = `${sourceZipName ? `${sourceZipName}_Accord9` : 'Accord9_Music'}.zip`;
    triggerBlobDownload(zipBlob, zipFilename);
  }

  async function handleSaveToFolder() {
    const readyTracks = tracks.filter(
      (item): item is TrackItem & { exportedBytes: Uint8Array } =>
        item.processStatus === 'done' && item.exportedBytes !== null,
    );
    if (readyTracks.length === 0) return;

    setGlobalError(null);
    setSavedFolderNotice(null);

    try {
      const dirHandle = await pickWritableDirectory();
      setProgress({
        phase: 'saving',
        current: 0,
        total: readyTracks.length,
        label: t.progress.savingFolder(0, readyTracks.length, dirHandle.name),
      });

      const result = await writeTracksToDirectoryHandle(
        dirHandle,
        readyTracks.map((item) => ({
          relativePath: item.exportedRelativePath,
          bytes: item.exportedBytes,
        })),
        (written, total, relPath) => {
          setProgress({
            phase: 'saving',
            current: written,
            total,
            label: t.progress.savingFolder(written, total, relPath),
          });
        },
      );

      setSavedFolderNotice(t.workspace.savedToFolderSuccess(result.writtenCount, result.folderName));
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return;
      }
      setGlobalError(
        t.workspace.saveToFolderError(err instanceof Error ? err.message : undefined),
      );
    } finally {
      setProgress(null);
    }
  }

  function resetProcessedOutputs() {
    setZipBlob(null);
    setSavedFolderNotice(null);
    setTracks((prev) =>
      prev.map((row) =>
        row.processStatus === 'pending'
          ? row
          : {
              ...row,
              processStatus: 'pending',
              processError: null,
              exportedBytes: null,
              exportedCoverInspection: null,
            },
      ),
    );
  }

  function handleToggleDefaultCoverFallback(enabled: boolean) {
    setUseDefaultCoverFallback(enabled);
    setZipBlob(null);
    setSavedFolderNotice(null);
    setTracks((prev) =>
      prev.map((row) => {
        if (enabled && row.coverSource === 'none' && row.searchStatus !== 'searching') {
          return {
            ...row,
            coverSource: 'default',
            processStatus: 'pending',
            processError: null,
            exportedBytes: null,
            exportedCoverInspection: null,
          };
        }
        if (!enabled && row.coverSource === 'default') {
          return {
            ...row,
            coverSource: 'none',
            processStatus: 'pending',
            processError: null,
            exportedBytes: null,
            exportedCoverInspection: null,
          };
        }
        return row;
      }),
    );
  }

  function handleToggleFestive() {
    setFestiveEnabled((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('accordcover-festive', String(next));
      } catch {
        // Ignore storage write restriction
      }
      return next;
    });
  }

  return (
    <div className="relative min-h-screen bg-gradient-to-b from-slate-950 via-slate-900 to-slate-950 text-slate-100">
      <FestiveOverlay enabled={festiveEnabled} />
      <HeaderBar festiveEnabled={festiveEnabled} onToggleFestive={handleToggleFestive} />

      <main className="relative z-10 mx-auto max-w-6xl px-4 py-6 sm:py-8">
          <UploadDropzone
            presetId={presetId}
            onChangePreset={(id) => {
              setPresetId(id);
              resetProcessedOutputs();
            }}
            safeFilenames={safeFilenames}
            onToggleSafeFilenames={(val) => {
              setSafeFilenames(val);
              resetProcessedOutputs();
            }}
            autoFillAlbum={autoFillAlbum}
            onToggleAutoFillAlbum={setAutoFillAlbum}
            useDefaultCoverFallback={useDefaultCoverFallback}
            onToggleDefaultCoverFallback={handleToggleDefaultCoverFallback}
            disabled={isBusy}
            compact={tracks.length > 0}
            onBatchSelected={(batch) => void handleBatchSelected(batch)}
            onDropNotice={(msg) => setGlobalError(msg)}
          />

          {globalError && (
            <div className="mt-4 rounded-xl border border-rose-500/30 bg-rose-500/15 px-4 py-3 text-xs text-rose-200 backdrop-blur-md">
              {globalError}
            </div>
          )}

          {progress && (
            <div className="mt-4 rounded-xl border border-sky-500/30 bg-sky-500/15 p-4 backdrop-blur-md">
              <div className="flex items-center justify-between gap-3 text-xs text-sky-200">
                <span className="flex items-center gap-2 font-medium">
                  <Loader2 className="h-4 w-4 animate-spin text-sky-400" />
                  <span>{progress.label}</span>
                </span>
                <span className="tabular-nums text-sky-300">
                  {progress.current}/{progress.total}
                </span>
              </div>
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full rounded-full bg-sky-400 transition-all"
                  style={{
                    width: `${progress.total > 0 ? Math.round((progress.current / progress.total) * 100) : 100}%`,
                  }}
                />
              </div>
            </div>
          )}

          {tracks.length > 0 && (
            <section className="mt-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800/90 bg-slate-900/75 p-4 backdrop-blur-md">
                <div className="flex flex-wrap items-center gap-3 text-xs text-slate-300">
                  <span>
                    {t.workspace.tracksCount} <strong className="text-white">{stats.total}</strong>
                  </span>
                  <span>•</span>
                  <span className="text-emerald-300">
                    {t.workspace.withCover} <strong>{stats.withCover}</strong>
                  </span>
                  {stats.missingCover > 0 && (
                    <>
                      <span>•</span>
                      <span className="text-amber-300">
                        {t.workspace.missingCover} <strong>{stats.missingCover}</strong>
                      </span>
                    </>
                  )}
                  {skippedZipFiles > 0 && (
                    <>
                      <span>•</span>
                      <span className="text-slate-400">
                        {t.workspace.skippedNonMp3} {skippedZipFiles}
                      </span>
                    </>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={handleClearAll}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-950/60 px-3 py-2 text-xs font-medium text-slate-300 transition hover:border-rose-500/40 hover:text-rose-300 disabled:opacity-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>{t.workspace.clear}</span>
                  </button>

                  <button
                    type="button"
                    disabled={isBusy || tracks.length === 0}
                    onClick={() => void handleProcessAll()}
                    className="inline-flex items-center gap-2 rounded-xl bg-sky-500 px-4 py-2 text-xs font-semibold text-slate-950 shadow-lg shadow-sky-500/20 transition hover:bg-sky-400 disabled:opacity-50"
                  >
                    {isBusy ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Play className="h-4 w-4 fill-current" />
                    )}
                    <span>{t.workspace.processAll(tracks.length)}</span>
                  </button>
                </div>
              </div>

              {zipBlob && (
                <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-emerald-500/40 bg-emerald-500/15 p-4 backdrop-blur-md">
                  <div className="flex items-start gap-3">
                    <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
                    <div>
                      <div className="text-sm font-semibold text-white">
                        {t.workspace.doneSummary(stats.done, stats.total, stats.errors)}
                      </div>
                      <p className="mt-0.5 text-xs text-emerald-200/80">
                        {t.workspace.doneSubtitle(presetDisplayLabel)}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {tracks.length === 1 && tracks[0].exportedBytes && (
                      <button
                        type="button"
                        onClick={() => handleDownloadSingle(tracks[0])}
                        className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition ${
                          sourceMode === 'single_mp3'
                            ? 'bg-emerald-400 text-slate-950 shadow-lg shadow-emerald-500/20 hover:bg-emerald-300'
                            : 'border border-emerald-400/40 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25'
                        }`}
                      >
                        <Download className="h-4 w-4" />
                        <span>{t.workspace.downloadSingleMp3}</span>
                      </button>
                    )}

                    {canSaveToFolder && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleSaveToFolder()}
                        className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition disabled:opacity-50 ${
                          sourceMode === 'folder'
                            ? 'bg-emerald-400 text-slate-950 shadow-lg shadow-emerald-500/20 hover:bg-emerald-300'
                            : 'border border-emerald-400/40 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25'
                        }`}
                      >
                        <FolderOutput className="h-4 w-4" />
                        <span>{t.workspace.saveToFolder}</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={handleDownloadZip}
                      className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition ${
                        sourceMode === 'zip' ||
                        sourceMode === 'multi_mp3' ||
                        (sourceMode === 'folder' && !canSaveToFolder)
                          ? 'bg-emerald-400 text-slate-950 shadow-lg shadow-emerald-500/20 hover:bg-emerald-300'
                          : 'border border-emerald-400/40 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25'
                      }`}
                    >
                      <FileArchive className="h-4 w-4" />
                      <span>{t.workspace.downloadZip((zipBlob.size / (1024 * 1024)).toFixed(1))}</span>
                    </button>
                  </div>
                </div>
              )}

              {savedFolderNotice && (
                <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-200">
                  {savedFolderNotice}
                </div>
              )}

              <div className="space-y-3">
                {tracks.map((track) => (
                  <TrackRow
                    key={track.id}
                    track={track}
                    preset={preset}
                    safeFilenames={safeFilenames}
                    disabled={isBusy}
                    onUpdateField={handleUpdateField}
                    onSelectCandidate={handleSelectCandidate}
                    onRetrySearch={(id) => void handleRetrySearch(id)}
                    onUploadCustomCover={(id, file) => void handleUploadCustomCover(id, file)}
                    onDownloadSingle={handleDownloadSingle}
                    onRemove={handleRemoveTrack}
                  />
                ))}
              </div>
            </section>
          )}

        <UsbGuideCard />
      </main>
    </div>
  );
}

export default App;
