import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { TRANSLATIONS, type Language, type Translations } from './translations';

interface LanguageContextValue {
  lang: Language;
  setLang: (lang: Language) => void;
  t: Translations;
}

const STORAGE_KEY = 'accordcover_lang';

export function resolveInitialLanguage(options: {
  search?: string;
  saved?: string | null;
  navigatorLanguages?: readonly string[];
}): Language {
  if (options.search) {
    const param = new URLSearchParams(options.search).get('lang')?.toLowerCase();
    if (param === 'uk' || param === 'en') {
      return param;
    }
  }
  if (options.saved === 'uk' || options.saved === 'en') {
    return options.saved;
  }
  const langs = options.navigatorLanguages ?? [];
  if (langs.some((code) => code.toLowerCase().startsWith('uk'))) {
    return 'uk';
  }
  return 'en';
}

function getInitialLanguage(): Language {
  let saved: string | null = null;
  try {
    saved = localStorage.getItem(STORAGE_KEY);
  } catch {
    // Ignore storage access errors
  }
  const search = typeof window !== 'undefined' ? window.location.search : '';
  const navLangs =
    typeof navigator !== 'undefined'
      ? navigator.languages?.length
        ? navigator.languages
        : navigator.language
          ? [navigator.language]
          : []
      : [];

  return resolveInitialLanguage({
    search,
    saved,
    navigatorLanguages: navLangs,
  });
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Language>(getInitialLanguage);

  const setLang = (next: Language) => {
    setLangState(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Ignore storage access errors
    }
  };

  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = TRANSLATIONS[lang].metaTitle;
  }, [lang]);

  return (
    <LanguageContext.Provider value={{ lang, setLang, t: TRANSLATIONS[lang] }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return ctx;
}
