import { useEffect, useRef, useState } from 'react';
import { FileArchive, FolderOpen, Music, ShieldCheck, Upload } from 'lucide-react';
import { ACCORD_PRESETS, type AccordProfilePreset } from '../config/appConfig';
import { useLanguage } from '../i18n/LanguageContext';
import { DEFAULT_COVER_PATH } from '../lib/coverSearch';
import {
  collectFilesFromDataTransfer,
  collectFilesFromDirectoryHandle,
  collectFilesFromList,
  type CollectedInputBatch,
} from '../lib/folderReader';

interface UploadDropzoneProps {
  presetId: AccordProfilePreset['id'];
  onChangePreset: (id: AccordProfilePreset['id']) => void;
  safeFilenames: boolean;
  onToggleSafeFilenames: (value: boolean) => void;
  autoFillAlbum: boolean;
  onToggleAutoFillAlbum: (value: boolean) => void;
  useDefaultCoverFallback: boolean;
  onToggleDefaultCoverFallback: (value: boolean) => void;
  disabled: boolean;
  compact?: boolean;
  onBatchSelected: (batch: CollectedInputBatch) => void;
  onDropNotice?: (message: string) => void;
}

interface DirectoryPickerWindow {
  showDirectoryPicker?: (options?: {
    mode?: 'read' | 'readwrite';
  }) => Promise<FileSystemDirectoryHandle>;
}

export function UploadDropzone({
  presetId,
  onChangePreset,
  safeFilenames,
  onToggleSafeFilenames,
  autoFillAlbum,
  onToggleAutoFillAlbum,
  useDefaultCoverFallback,
  onToggleDefaultCoverFallback,
  disabled,
  compact = false,
  onBatchSelected,
  onDropNotice,
}: UploadDropzoneProps) {
  const { t } = useLanguage();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  // Set webkitdirectory imperatively so React 19 boolean property coercion cannot turn "" into false
  useEffect(() => {
    const input = folderInputRef.current;
    if (!input) return;
    input.webkitdirectory = true;
    input.setAttribute('webkitdirectory', '');
  }, []);

  function handleInputFiles(fileList: FileList | null) {
    if (!fileList || fileList.length === 0) return;
    const batch = collectFilesFromList(fileList);
    if (batch.items.length === 0) {
      onDropNotice?.(t.notices.emptyFolderOrFiles);
    } else {
      onBatchSelected(batch);
    }
    if (fileInputRef.current) fileInputRef.current.value = '';
    if (folderInputRef.current) folderInputRef.current.value = '';
  }

  async function handlePickFolderClick(e: React.MouseEvent<HTMLButtonElement>) {
    e.stopPropagation();
    if (disabled) return;

    const pickerWin = window as unknown as DirectoryPickerWindow;
    if (typeof pickerWin.showDirectoryPicker === 'function') {
      try {
        const dirHandle = await pickerWin.showDirectoryPicker({ mode: 'read' });
        const batch = await collectFilesFromDirectoryHandle(dirHandle);
        if (batch.items.length === 0) {
          onDropNotice?.(t.notices.emptyFolderOrFiles);
          return;
        }
        onBatchSelected(batch);
        return;
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
      }
    }

    folderInputRef.current?.click();
  }

  async function handleDrop(e: React.DragEvent<HTMLDivElement>) {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (disabled) return;
    try {
      const batch = await collectFilesFromDataTransfer(e.dataTransfer);
      if (batch.items.length === 0) {
        onDropNotice?.(t.notices.emptyDroppedFolder);
        return;
      }
      onBatchSelected(batch);
    } catch (err) {
      onDropNotice?.(t.notices.folderReadFailed(err instanceof Error ? err.message : undefined));
    }
  }

  return (
    <div className="space-y-4">
      <div
        onDragEnter={(e) => {
          e.preventDefault();
          e.stopPropagation();
          if (!disabled) setIsDragging(true);
        }}
        onDragOver={(e) => {
          e.preventDefault();
          e.stopPropagation();
          e.dataTransfer.dropEffect = 'copy';
          if (!disabled) setIsDragging(true);
        }}
        onDragLeave={(e) => {
          if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
          setIsDragging(false);
        }}
        onDrop={(e) => void handleDrop(e)}
        onClick={() => !disabled && fileInputRef.current?.click()}
        className={`group relative cursor-pointer rounded-2xl border-2 border-dashed backdrop-blur-md transition ${
          isDragging
            ? 'border-sky-400 bg-sky-500/15'
            : 'border-slate-700/80 bg-slate-900/55 hover:border-sky-500/60 hover:bg-slate-900/80'
        } ${disabled ? 'pointer-events-none opacity-60' : ''} ${compact ? 'p-5' : 'p-7 sm:p-10'}`}
      >
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept=".mp3,.zip,audio/mpeg,application/zip"
          className="hidden"
          onChange={(e) => handleInputFiles(e.target.files)}
        />
        <input
          ref={folderInputRef}
          type="file"
          multiple
          className="hidden"
          onChange={(e) => handleInputFiles(e.target.files)}
        />

        <div className="flex flex-col items-center text-center">
          <div className="flex items-center gap-2 rounded-2xl bg-sky-500/15 p-3 text-sky-400 ring-1 ring-sky-500/30 transition group-hover:scale-105">
            <Upload className="h-6 w-6" />
          </div>

          <h2 className="mt-4 text-lg font-semibold text-white sm:text-xl">{t.dropzone.title}</h2>
          <p className="mt-1.5 max-w-xl text-xs leading-relaxed text-slate-300 sm:text-sm">
            {t.dropzone.subtitlePrefix} <code className="text-sky-200">.zip</code>{' '}
            {t.dropzone.subtitleSuffix}
          </p>

          <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              disabled={disabled}
              onClick={(e) => {
                e.stopPropagation();
                fileInputRef.current?.click();
              }}
              className="inline-flex items-center gap-2 rounded-xl bg-sky-500/20 px-3.5 py-2 text-xs font-medium text-sky-200 ring-1 ring-sky-500/40 transition hover:bg-sky-500/30"
            >
              <Music className="h-3.5 w-3.5 text-sky-400" />
              <span>{t.dropzone.chooseFiles}</span>
            </button>

            <button
              type="button"
              disabled={disabled}
              onClick={(e) => void handlePickFolderClick(e)}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-950/80 px-3.5 py-2 text-xs font-medium text-slate-200 transition hover:border-sky-500/50 hover:text-sky-300"
            >
              <FolderOpen className="h-3.5 w-3.5 text-sky-400" />
              <span>{t.dropzone.chooseFolder}</span>
            </button>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-center gap-2 text-xs text-slate-300">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-700/80 bg-slate-950/65 px-3 py-1">
              <FolderOpen className="h-3.5 w-3.5 text-sky-400" />
              <span>{t.dropzone.badgeFolders}</span>
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-700/80 bg-slate-950/65 px-3 py-1">
              <FileArchive className="h-3.5 w-3.5 text-sky-400" />
              <span>{t.dropzone.badgeZip}</span>
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-emerald-300">
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>{t.dropzone.badgeLocal}</span>
            </span>
          </div>
        </div>
      </div>

      <div className="grid gap-3 rounded-2xl border border-slate-800/90 bg-slate-900/65 p-4 backdrop-blur-md sm:grid-cols-2">
        <div>
          <div className="text-xs font-medium uppercase tracking-wider text-slate-400">
            {t.dropzone.profileHeading}
          </div>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            {Object.values(ACCORD_PRESETS).map((preset) => {
              const active = preset.id === presetId;
              const localized = t.dropzone.presets[preset.id];
              return (
                <button
                  key={preset.id}
                  type="button"
                  disabled={disabled}
                  onClick={() => onChangePreset(preset.id)}
                  className={`rounded-xl border p-2.5 text-left transition ${
                    active
                      ? 'border-sky-500/60 bg-sky-500/15 text-white'
                      : 'border-slate-800 bg-slate-950/60 text-slate-300 hover:border-slate-700'
                  }`}
                >
                  <div className="text-xs font-semibold">{localized.label}</div>
                  <div className="mt-0.5 text-[11px] font-medium text-sky-300">
                    {localized.subtitle}
                  </div>
                  <div className="mt-0.5 text-[11px] leading-snug text-slate-400">
                    {t.dropzone.sizeRule(preset.coverSizePx, Math.round(preset.maxCoverBytes / 1024))}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col justify-center gap-2.5 border-t border-slate-800 pt-3 sm:border-l sm:border-t-0 sm:pl-4 sm:pt-0">
          <label className="flex cursor-pointer items-start gap-2.5 text-xs text-slate-300">
            <input
              type="checkbox"
              checked={safeFilenames}
              disabled={disabled}
              onChange={(e) => onToggleSafeFilenames(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-slate-600 bg-slate-950 text-sky-500 focus:ring-sky-500"
            />
            <span>
              <strong className="font-medium text-white">{t.dropzone.safeFilenamesTitle}</strong>
              <span className="block text-[11px] text-slate-400">{t.dropzone.safeFilenamesDesc}</span>
            </span>
          </label>

          <label className="flex cursor-pointer items-start gap-2.5 text-xs text-slate-300">
            <input
              type="checkbox"
              checked={autoFillAlbum}
              disabled={disabled}
              onChange={(e) => onToggleAutoFillAlbum(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-slate-600 bg-slate-950 text-sky-500 focus:ring-sky-500"
            />
            <span>
              <strong className="font-medium text-white">{t.dropzone.autoFillAlbumTitle}</strong>
              <span className="block text-[11px] text-slate-400">{t.dropzone.autoFillAlbumDesc}</span>
            </span>
          </label>

          <label className="flex cursor-pointer items-start gap-2.5 text-xs text-slate-300">
            <input
              type="checkbox"
              checked={useDefaultCoverFallback}
              disabled={disabled}
              onChange={(e) => onToggleDefaultCoverFallback(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-slate-600 bg-slate-950 text-sky-500 focus:ring-sky-500"
            />
            <img
              src={DEFAULT_COVER_PATH}
              alt=""
              className="mt-0.5 h-7 w-7 shrink-0 rounded-md border border-amber-500/30 object-cover"
            />
            <span>
              <strong className="font-medium text-white">
                {t.dropzone.defaultCoverFallbackTitle}
              </strong>
              <span className="block text-[11px] text-slate-400">
                {t.dropzone.defaultCoverFallbackDesc}
              </span>
            </span>
          </label>
        </div>
      </div>
    </div>
  );
}
