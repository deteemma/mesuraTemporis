// Traduction maison (ADR-0020), commune au web et au mobile : une seule source
// des textes de l'interface, dans les quatre langues de la source.
import { de, deErrors } from './de.js';
import { en, enErrors } from './en.js';
import { fr, frErrors } from './fr.js';
import { it, itErrors } from './it.js';

export type Language = 'fr' | 'en' | 'de' | 'it';

export interface AvailableLanguage {
  code: Language;
  /** Jamais traduit : « English » reste « English » quelle que soit la langue active. */
  nativeName: string;
}

export const LANGUAGES: readonly AvailableLanguage[] = [
  { code: 'fr', nativeName: 'Français' },
  { code: 'en', nativeName: 'English' },
  { code: 'de', nativeName: 'Deutsch' },
  { code: 'it', nativeName: 'Italiano' },
];

export const DEFAULT_LANGUAGE: Language = 'fr';

export function isLanguage(value: string | null | undefined): value is Language {
  return LANGUAGES.some((language) => language.code === value);
}

/**
 * Langue de l'interface d'après celle du navigateur ou du téléphone (ex.
 * « de-CH ») : la langue si elle est proposée, quel que soit le pays, sinon le
 * français.
 */
export function pickLanguage(tag: string | null | undefined): Language {
  const language = (tag ?? '').slice(0, 2).toLowerCase();
  return isLanguage(language) ? language : DEFAULT_LANGUAGE;
}

export type Translate =(key: string, params?: Record<string, string>) => string;

const DICTIONARIES: Record<Language, Record<string, string>> = {
  fr: { ...fr, ...frErrors },
  en: { ...en, ...enErrors },
  de: { ...de, ...deErrors },
  it: { ...it, ...itErrors },
};

/**
 * Texte de `key` dans `language`, repli sur le français, puis sur la clé.
 * Chaque `{nom}` du texte est remplacé par `params.nom`.
 */
export function translate(language: Language, key: string, params?: Record<string, string>): string {
  const raw = DICTIONARIES[language][key] ?? DICTIONARIES[DEFAULT_LANGUAGE][key] ?? key;
  if (!params) return raw;
  return Object.entries(params).reduce((text, [name, value]) => text.replaceAll(`{${name}}`, value), raw);
}
