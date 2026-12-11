import { usePiWebUiStore } from "../store";
import { dictionaryFor, type Strings } from "./dictionary.ts";

export type { Language, LanguagePreference, Strings } from "./dictionary.ts";
export { dictionaries, en, resolveLanguage, zh } from "./dictionary.ts";
export { readStoredLanguage, setLanguagePreference, strings } from "./language.ts";

/** Strings for the language selected in settings, re-rendering when it changes. */
export function useStrings(): Strings {
  const language = usePiWebUiStore((state) => state.language);
  return dictionaryFor(language);
}
