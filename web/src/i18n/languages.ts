// Langues de l'interface (ADR-0020). Sans React : la connexion Keycloak lit
// aussi la langue courante, avant le premier rendu. Les langues et leurs textes
// viennent de @app/shared, communs au web et au mobile ; le web y ajoute les
// drapeaux et la mémorisation dans le navigateur.
import { type AvailableLanguage, isLanguage, type Language, LANGUAGES as SHARED_LANGUAGES, pickLanguage } from '@app/shared';

export type { Language };

export interface WebLanguage extends AvailableLanguage {
  /** Drapeau en SVG plutôt qu'en emoji : Android n'a pas les glyphes de drapeaux. */
  flagUrl: string;
}

const FLAG_URLS: Record<Language, string> = {
  fr: '/flags/fr.svg',
  en: '/flags/gb.svg',
  de: '/flags/de.svg',
  it: '/flags/it.svg',
};

export const LANGUAGES: WebLanguage[] = SHARED_LANGUAGES.map((language) => ({
  ...language,
  flagUrl: FLAG_URLS[language.code],
}));

const STORAGE_KEY = 'mesuratemporis.langue';

/** Langue mémorisée, sinon celle du navigateur si elle est proposée, sinon le français. */
export function initialLanguage(): Language {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (isLanguage(stored)) return stored;
  } catch {
    // Stockage indisponible (navigation privée stricte) : on se rabat sur le navigateur.
  }
  return pickLanguage(navigator.language);
}

export function storeLanguage(language: Language): void {
  try {
    localStorage.setItem(STORAGE_KEY, language);
  } catch {
    // Stockage indisponible : le choix vaut pour cette visite seulement.
  }
}
