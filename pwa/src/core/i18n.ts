/**
 * Minimal i18n — replaces Android string resources + `LocaleHelper`.
 * Dictionaries come from `src/i18n/*.json`; placeholders are positional: `{0}`, `{1}`.
 */
import en from '../i18n/en.json';
import es from '../i18n/es.json';
// Strings that exist only in the web app (install / update prompts). Not generated from Android.
import web from '../i18n/web.json';

export const LOCALES = {
  en: { ...en, ...web.en },
  es: { ...es, ...web.es },
} as const;
export type Locale = keyof typeof LOCALES;
export type MessageKey = keyof typeof en;

/** Mirrors Android: `values/` (English) is the fallback when the system language is unsupported. */
export const DEFAULT_LOCALE: Locale = 'en';

/** Picks a supported locale from a BCP 47 tag such as `es-CO` or `en-US`. */
export function resolveLocale(tag: string | null | undefined): Locale {
  const lang = (tag ?? '').toLowerCase().split(/[-_]/)[0];
  return lang && lang in LOCALES ? (lang as Locale) : DEFAULT_LOCALE;
}

export function format(template: string, ...args: Array<string | number>): string {
  return template.replace(/\{(\d+)\}/g, (match, i: string) => {
    const value = args[Number(i)];
    return value === undefined ? match : String(value);
  });
}

export interface I18n {
  locale: Locale;
  /** Translates a key. Unknown keys return the key itself so gaps are visible, not fatal. */
  t(key: string, ...args: Array<string | number>): string;
  /** Translates a string-array key (e.g. `settings_language_values`). */
  list(key: string): string[];
}

export function createI18n(localeOrTag: string | null | undefined): I18n {
  const locale = resolveLocale(localeOrTag);
  const dict = LOCALES[locale] as Record<string, string | string[]>;
  return {
    locale,
    t(key, ...args) {
      const value = dict[key];
      return typeof value === 'string' ? format(value, ...args) : key;
    },
    list(key) {
      const value = dict[key];
      return Array.isArray(value) ? value : [];
    },
  };
}
