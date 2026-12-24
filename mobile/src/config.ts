import { LATEST_APK_PATH, type PublicConfigDto } from '@app/shared';
import { readApiError } from './api-error';

export const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? 'https://mesura-temporis.localhost').replace(/\/$/, '');

/**
 * Numéro affiché en haut à droite (ADR-0030, ADR-0031) : gravé dans l'APK à sa
 * construction ; « local » dans « Mesura Temporis dev », construite sans lui.
 */
export const APP_VERSION = process.env.EXPO_PUBLIC_APP_VERSION || 'local';

/** Adresse publique fixe du Dernier APK publié (ADR-0031) : ouverte dans le navigateur du téléphone. */
export const APK_URL = `${API_URL}${LATEST_APK_PATH}`;

/** Configuration publique de l'installation, lue au serveur à chaque ouverture. */
export async function fetchPublicConfig(): Promise<PublicConfigDto> {
  const response = await fetch(`${API_URL}/api/config`);
  if (!response.ok) throw await readApiError(response);
  return (await response.json()) as PublicConfigDto;
}
