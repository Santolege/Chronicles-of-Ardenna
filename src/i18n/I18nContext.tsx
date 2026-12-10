import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  loadSavedLocale,
  localizeText,
  saveLocale,
  t as translateKey,
  type Locale,
  type UiKey,
} from '../game/i18n';

interface I18nContextValue {
  locale: Locale;
  setLocale: (next: Locale) => void;
  t: (key: UiKey, vars?: Record<string, string | number>) => string;
  tx: (text: string | undefined | null) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(() => loadSavedLocale());

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next);
    saveLocale(next);
  }, []);

  useEffect(() => {
    document.documentElement.lang = locale;
    document.title = translateKey(locale, 'docTitle');
  }, [locale]);

  const t = useCallback(
    (key: UiKey, vars?: Record<string, string | number>) => translateKey(locale, key, vars),
    [locale],
  );

  const tx = useCallback(
    (text: string | undefined | null) => localizeText(text, locale),
    [locale],
  );

  const value = useMemo(
    () => ({ locale, setLocale, t, tx }),
    [locale, setLocale, t, tx],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error('useI18n must be used within I18nProvider');
  }
  return ctx;
}
