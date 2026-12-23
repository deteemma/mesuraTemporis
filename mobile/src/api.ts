// Appels à l'API de l'application, avec le jeton d'accès de la connexion en cours.
import type { AdmissionDto } from '@app/shared';
import { ApiError } from './api-error';
import { API_URL } from './config';
import { getAccessToken, renewAccessToken } from './session';

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const send = (token: string) =>
    fetch(`${API_URL}/api${path}`, {
      ...init,
      headers: {
        // Fastify refuse un corps JSON vide (ex. DELETE) : en-tête seulement si corps.
        ...(init.body ? { 'Content-Type': 'application/json' } : {}),
        Authorization: `Bearer ${token}`,
      },
    });
  let response = await send(await getAccessToken());
  // Jeton refusé avant son expiration (compte supprimé, rôle retiré) : une seule
  // nouvelle tentative ; si Keycloak a coupé la session, le renouvellement la ferme.
  if (response.status === 401) response = await send(await renewAccessToken());
  if (!response.ok) throw new ApiError(response.status, await response.text());
  return (response.status === 204 ? undefined : await response.json()) as T;
}

export const api = {
  /** Admission de la personne connectée : admise, ou Demande d'accès en attente ou refusée (ADR-0028). */
  admission: () => request<AdmissionDto>('/admission'),
};
