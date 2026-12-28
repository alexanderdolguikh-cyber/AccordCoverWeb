import { Coffee, Disc3, Globe, HeartHandshake } from 'lucide-react';
import { getDonateUrl } from '../config/appConfig';
import { useLanguage } from '../i18n/LanguageContext';

export function HeaderBar() {
  const { lang, setLang, t } = useLanguage();
  const donateUrl = getDonateUrl(lang);
  const DonateIcon = lang === 'uk' ? Coffee : HeartHandshake;

  return (
    <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-slate-950/75 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3.5">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-500/15 text-sky-400 ring-1 ring-sky-500/30">
            <Disc3 className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="text-base font-semibold tracking-tight text-white sm:text-lg">
                AccordCover
              </h1>
              <span className="hidden rounded-md border border-sky-500/30 bg-sky-500/10 px-1.5 py-0.5 text-[10px] font-medium text-sky-300 sm:inline-block">
                Honda Accord 9
              </span>
            </div>
            <p className="truncate text-xs text-slate-400">{t.header.subtitle}</p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <div
            className="inline-flex items-center rounded-lg border border-slate-700/80 bg-slate-900/80 p-0.5"
            role="group"
            aria-label="Language switcher"
          >
            <Globe className="mx-1.5 hidden h-3.5 w-3.5 text-slate-400 sm:block" />
            <button
              type="button"
              onClick={() => setLang('uk')}
              className={`rounded-md px-2 py-1 text-[11px] font-semibold transition ${
                lang === 'uk'
                  ? 'bg-sky-500 text-slate-950 shadow-sm'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              UA
            </button>
            <button
              type="button"
              onClick={() => setLang('en')}
              className={`rounded-md px-2 py-1 text-[11px] font-semibold transition ${
                lang === 'en'
                  ? 'bg-sky-500 text-slate-950 shadow-sm'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              EN
            </button>
          </div>

          {donateUrl && (
            <a
              href={donateUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-amber-400/30 bg-amber-400/10 px-3 py-1.5 text-xs font-medium text-amber-300 transition hover:bg-amber-400/20"
            >
              <DonateIcon className="h-4 w-4" />
              <span className="hidden sm:inline">{t.header.donateLabel}</span>
              <span className="sm:hidden">{t.header.donateShortLabel}</span>
            </a>
          )}
        </div>
      </div>
    </header>
  );
}
