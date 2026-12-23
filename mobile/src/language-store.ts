// Langue choisie, mémorisée d'un lancement à l'autre comme sur le web
// (ADR-0020). Préférence d'interface seulement : aucune donnée métier (ADR-0031).
import { isLanguage, type Language } from '@app/shared';
import { File, Paths } from 'expo-file-system';

const FILE_NAME = 'langue.txt';

/** Langue mémorisée ; null si aucune, ou illisible. Lue avant le premier rendu. */
export function readStoredLanguage(): Language | null {
  try {
    const file = new File(Paths.document, FILE_NAME);
    if (!file.exists) return null;
    const stored = file.textSync().trim();
    return isLanguage(stored) ? stored : null;
  } catch {
    return null;
  }
}

export function storeLanguage(language: Language): void {
  try {
    const file = new File(Paths.document, FILE_NAME);
    file.create({ overwrite: true });
    file.write(language).catch(() => undefined);
  } catch {
    // Stockage indisponible : le choix vaut jusqu'à la fermeture de l'application.
  }
}
