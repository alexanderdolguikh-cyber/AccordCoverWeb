import { useEffect, useState } from 'react';
import { Loader2, Search, X } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import {
  buildCoverImageProxyUrl,
  searchCoverCandidates,
  type CoverSearchCandidate,
} from '../lib/coverSearch';

interface CoverPickerPanelProps {
  initialArtist: string;
  initialTitle: string;
  initialAlbum: string;
  candidates: CoverSearchCandidate[];
  selectedCandidateId: string | null;
  onSelectCandidate: (candidate: CoverSearchCandidate, allCandidates: CoverSearchCandidate[]) => void;
  onClose: () => void;
}

export function CoverPickerPanel({
  initialArtist,
  initialTitle,
  initialAlbum,
  candidates,
  selectedCandidateId,
  onSelectCandidate,
  onClose,
}: CoverPickerPanelProps) {
  const { t } = useLanguage();
  const [artistQuery, setArtistQuery] = useState(initialArtist);
  const [titleQuery, setTitleQuery] = useState(initialTitle);
  const [results, setResults] = useState<CoverSearchCandidate[]>(candidates);
  const [isSearching, setIsSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setArtistQuery(initialArtist);
    setTitleQuery(initialTitle);
  }, [initialArtist, initialTitle]);

  async function executeSearch(artist: string, title: string) {
    if (!artist.trim() && !title.trim()) return;
    setIsSearching(true);
    setError(null);
    try {
      const found = await searchCoverCandidates({
        artist: artist.trim(),
        title: title.trim(),
        album: initialAlbum,
      });
      setResults(found);
      if (found.length === 0) {
        setError(t.picker.nothingFound);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : t.picker.searchErrorFallback);
    } finally {
      setIsSearching(false);
    }
  }

  useEffect(() => {
    if (candidates.length === 0 && (initialArtist.trim() || initialTitle.trim())) {
      void executeSearch(initialArtist, initialTitle);
    }
    // Intentionally triggers once on panel open when there are no cached candidates yet
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function runCustomSearch(e: React.FormEvent) {
    e.preventDefault();
    void executeSearch(artistQuery, titleQuery);
  }

  return (
    <div className="mt-3 rounded-xl border border-slate-700/80 bg-slate-950/90 p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-slate-200">{t.picker.title}</span>
        <button
          type="button"
          onClick={onClose}
          className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
          title={t.picker.closeTooltip}
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <form onSubmit={runCustomSearch} className="mt-2 flex flex-wrap gap-2">
        <input
          type="text"
          value={artistQuery}
          onChange={(e) => setArtistQuery(e.target.value)}
          placeholder={t.picker.artistPlaceholder}
          className="min-w-[140px] flex-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
        />
        <input
          type="text"
          value={titleQuery}
          onChange={(e) => setTitleQuery(e.target.value)}
          placeholder={t.picker.titlePlaceholder}
          className="min-w-[160px] flex-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
        />
        <button
          type="submit"
          disabled={isSearching}
          className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500/20 px-3 py-1.5 text-xs font-medium text-sky-300 ring-1 ring-sky-500/40 hover:bg-sky-500/30 disabled:opacity-50"
        >
          {isSearching ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Search className="h-3.5 w-3.5" />
          )}
          <span>{t.picker.searchBtn}</span>
        </button>
      </form>

      {error && <p className="mt-2 text-xs text-rose-400">{error}</p>}

      {results.length > 0 && (
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-6">
          {results.map((item) => {
            const active = item.id === selectedCandidateId;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectCandidate(item, results)}
                className={`group rounded-lg border p-1.5 text-left transition ${
                  active
                    ? 'border-sky-400 bg-sky-500/15 ring-1 ring-sky-400/50'
                    : 'border-slate-800 bg-slate-900 hover:border-slate-600'
                }`}
              >
                <img
                  src={buildCoverImageProxyUrl(item.previewUrl)}
                  alt={`${item.artist} - ${item.album || item.title}`}
                  className="aspect-square w-full rounded object-cover"
                  loading="lazy"
                />
                <div className="mt-1 truncate text-[11px] font-medium text-slate-200" title={item.album}>
                  {item.album || item.title}
                </div>
                <div className="flex items-center justify-between text-[10px] text-slate-400">
                  <span className="uppercase text-sky-400">{item.source}</span>
                  {item.year && <span>{item.year}</span>}
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
