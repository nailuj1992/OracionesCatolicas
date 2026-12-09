/**
 * User settings — replaces Android SharedPreferences + `SettingsActivity`.
 * Language: 'system' follows the browser, like Android's "Default (System setting)".
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { createI18n, type I18n, type Locale } from '../core/i18n';

export type LanguagePref = 'system' | Locale;
/** Order matches `settings_language_values` (Android `locales` array). */
export const LANGUAGE_PREFS: LanguagePref[] = ['system', 'en', 'es'];

const STORAGE_KEY = 'pref_key_language';

function loadPref(): LanguagePref {
  try {
    const v = localStorage.getItem(STORAGE_KEY);
    return LANGUAGE_PREFS.includes(v as LanguagePref) ? (v as LanguagePref) : 'system';
  } catch {
    return 'system';
  }
}

interface Settings {
  language: LanguagePref;
  setLanguage(pref: LanguagePref): void;
  i18n: I18n;
}

const SettingsContext = createContext<Settings | null>(null);

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<LanguagePref>(loadPref);

  const setLanguage = useCallback((pref: LanguagePref) => {
    setLanguageState(pref);
    try {
      localStorage.setItem(STORAGE_KEY, pref);
    } catch {
      /* private mode: keep in memory only */
    }
  }, []);

  const i18n = useMemo(() => createI18n(language === 'system' ? navigator.language : language), [language]);

  useEffect(() => {
    document.documentElement.lang = i18n.locale;
    document.title = i18n.t('app_name');
  }, [i18n]);

  const value = useMemo(() => ({ language, setLanguage, i18n }), [language, setLanguage, i18n]);
  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings(): Settings {
  const s = useContext(SettingsContext);
  if (!s) throw new Error('useSettings must be used inside <SettingsProvider>');
  return s;
}

export const useI18n = (): I18n => useSettings().i18n;
