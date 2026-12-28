import type { Language } from '../i18n/translations';

export interface AccordProfilePreset {
  id: 'accord-2013-verified' | 'accord-2016-display';
  label: string;
  subtitle: string;
  description: string;
  coverSizePx: 300 | 500;
  maxCoverBytes: number;
  initialJpegQuality: number;
  apicPictureType: 2 | 3;
  maxFilenameLength: number;
}

export const ACCORD_PRESETS: Record<AccordProfilePreset['id'], AccordProfilePreset> = {
  'accord-2013-verified': {
    id: 'accord-2013-verified',
    label: 'Accord 9 Verified (300×300)',
    subtitle: '2013–2015 (8" i-MID)',
    description:
      'Еталон для Honda Accord 2013–2015 (8" i-MID): ID3v2.3, Baseline JPEG 300×300 px до 100 КБ, без ID3v1.',
    coverSizePx: 300,
    maxCoverBytes: 100 * 1024,
    initialJpegQuality: 0.9,
    apicPictureType: 2,
    maxFilenameLength: 60,
  },
  'accord-2016-display': {
    id: 'accord-2016-display',
    label: 'Accord 9 Display Audio (500×500)',
    subtitle: '2016–2017 (7" i-MID)',
    description:
      'Для Honda Accord 2016–2017 (7" i-MID): ID3v2.3, Baseline JPEG 500×500 px до 120 КБ.',
    coverSizePx: 500,
    maxCoverBytes: 120 * 1024,
    initialJpegQuality: 0.88,
    apicPictureType: 3,
    maxFilenameLength: 60,
  },
};

export const DEFAULT_DONATE_URLS: Partial<Record<Language, string>> = {
  uk: 'https://www.privat24.ua/send/ldgw9',
  en: 'https://send.monobank.ua/jar/hRNDeP61a?a=45',
};

export function resolveDonateUrl(
  lang: Language,
  env: {
    VITE_DONATE_URL_UK?: string;
    VITE_DONATE_URL_EN?: string;
    VITE_DONATE_URL?: string;
  } = import.meta.env,
): string | null {
  const specificRaw = lang === 'uk' ? env.VITE_DONATE_URL_UK : env.VITE_DONATE_URL_EN;
  if (specificRaw !== undefined) {
    const trimmed = specificRaw.trim();
    return trimmed.length > 0 ? trimmed : null;
  }

  const fallbackRaw = env.VITE_DONATE_URL;
  if (fallbackRaw !== undefined) {
    const trimmed = fallbackRaw.trim();
    if (trimmed.length > 0) return trimmed;
  }

  return DEFAULT_DONATE_URLS[lang] ?? null;
}

export function getDonateUrl(lang: Language): string | null {
  return resolveDonateUrl(lang);
}
