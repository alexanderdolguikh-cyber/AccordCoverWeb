import { Coffee, HeartHandshake, Usb } from 'lucide-react';
import { getDonateUrl } from '../config/appConfig';
import { useLanguage } from '../i18n/LanguageContext';

export function UsbGuideCard() {
  const { lang, t } = useLanguage();
  const donateUrl = getDonateUrl(lang);
  const DonateIcon = lang === 'uk' ? Coffee : HeartHandshake;

  return (
    <div className={`mt-8 grid gap-4 ${donateUrl ? 'sm:grid-cols-3' : ''}`}>
      <div
        className={`rounded-2xl border border-slate-800/90 bg-slate-900/65 p-5 backdrop-blur-md ${
          donateUrl ? 'sm:col-span-2' : ''
        }`}
      >
        <div className="flex items-center gap-2 text-sm font-semibold text-white">
          <Usb className="h-4 w-4 text-sky-400" />
          <span>{t.guide.title}</span>
        </div>
        <ul className="mt-3 space-y-1.5 text-xs leading-relaxed text-slate-300">
          <li>
            • <strong>{t.guide.fat32BulletTitle}</strong> {t.guide.fat32BulletBody}
          </li>
          <li>
            • <strong>{t.guide.techBulletTitle}</strong> {t.guide.techBulletBody}
          </li>
          <li>
            • <strong>{t.guide.limitsBulletTitle}</strong> {t.guide.limitsBulletBody}
          </li>
        </ul>
      </div>

      {donateUrl && (
        <div className="flex flex-col justify-between rounded-2xl border border-amber-400/25 bg-gradient-to-br from-amber-500/15 via-slate-900/80 to-slate-900/90 p-5 backdrop-blur-md">
          <div>
            <div className="flex items-center gap-2 text-sm font-semibold text-amber-300">
              <DonateIcon className="h-4 w-4" />
              <span>{t.guide.donateTitle}</span>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-300">{t.guide.donateBody}</p>
          </div>

          <a
            href={donateUrl}
            target="_blank"
            rel="noreferrer"
            className="mt-4 inline-flex items-center justify-center gap-2 rounded-xl bg-amber-400/20 px-4 py-2 text-xs font-semibold text-amber-200 ring-1 ring-amber-400/40 transition hover:bg-amber-400/30"
          >
            <DonateIcon className="h-4 w-4" />
            <span>{t.guide.donateBtn}</span>
          </a>
        </div>
      )}
    </div>
  );
}
