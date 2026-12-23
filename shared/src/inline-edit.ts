// Édition à la volée (ADR-0013) : l'heure murale saisie devient l'instant envoyé
// à l'API. Écrit une seule fois ici, pour le web et le mobile : ils envoient le
// même instant, donc le serveur décide la même Scission.
import { dayOf, zurichInstant } from './day.js';
import type { TimeInput } from './time-input.js';

/** Bornes lues d'une Imputation ; `endedAt` vide : c'est le Chronomètre. */
export interface EditableEntry {
  startedAt: string;
  endedAt: string | null;
}

/**
 * Instant ISO de l'heure saisie, placée sur la Journée Europe/Zurich (ADR-0012)
 * de la valeur éditée (du début si la fin manque).
 */
export function inlineEditInstant(entry: EditableEntry, field: 'startedAt' | 'endedAt', time: TimeInput): string {
  const reference = entry[field] ?? entry.startedAt;
  return zurichInstant(dayOf(reference), time.hours, time.minutes).toISOString();
}
