import { type LanguagePreference, type Strings, dictionaryFor, resolveLanguage } from "./dictionary.ts";

const STORAGE_KEY = "pi-web-ui-language";

/** First-run language. Users can switch in Settings → Language and go back to "system". */
const DEFAULT_LANGUAGE: LanguagePreference = "zh";

const VALID = new Set<LanguagePreference>(["system", "en", "zh"]);

/** `?lang=en` pins one page (E2E runs, screenshots) without touching the stored choice. */
function queryLanguage(): LanguagePreference | null {
  if (typeof window === "undefined") return null;
  const value = new URLSearchParams(window.location.search).get("lang");
  return value && VALID.has(value as LanguagePreference) ? (value as LanguagePreference) : null;
}

export function readStoredLanguage(): LanguagePreference {
  const fromQuery = queryLanguage();
  if (fromQuery) return fromQuery;
  const stored = typeof localStorage === "undefined" ? null : localStorage.getItem(STORAGE_KEY);
  return stored && VALID.has(stored as LanguagePreference) ? (stored as LanguagePreference) : DEFAULT_LANGUAGE;
}

let preference: LanguagePreference = readStoredLanguage();
let active: Strings = dictionaryFor(preference);

/**
 * Strings for the active language. Use this from non-React helpers; React components
 * should call `useStrings` so they re-render when the language changes.
 */
export function strings(): Strings {
  return active;
}

/** Switch the active language and persist the preference. */
export function setLanguagePreference(next: LanguagePreference) {
  preference = next;
  active = dictionaryFor(next);
  if (typeof localStorage !== "undefined") localStorage.setItem(STORAGE_KEY, next);
  if (typeof document !== "undefined") document.documentElement.lang = resolveLanguage(next);
}

if (typeof document !== "undefined") document.documentElement.lang = resolveLanguage(preference);
