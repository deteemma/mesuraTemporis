import { ApiError } from './api-error';
import { API_URL } from './config';

export { ApiError };

/** Appels à l'API au nom de l'Utilisateur connecté ; les routes arrivent avec les onglets. */
export function createApi(getToken: () => string) {
  async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const response = await fetch(`${API_URL}/api${path}`, {
      ...init,
      headers: {
        // Fastify refuse un corps JSON vide (ex. DELETE) : en-tête seulement si corps.
        ...(init.body ? { 'Content-Type': 'application/json' } : {}),
        Authorization: `Bearer ${getToken()}`,
      },
    });
    if (!response.ok) throw new ApiError(response.status, await response.text());
    return (response.status === 204 ? undefined : await response.json()) as T;
  }

  return { request };
}

export type Api = ReturnType<typeof createApi>;
