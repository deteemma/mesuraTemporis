import { type ErrorCode, readRefusal } from '@app/shared';
import { SessionExpiredError } from './session';

/** Refus ou panne du serveur : son statut HTTP et, s'il y en a un, son Code d'erreur (ADR-0021). */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: ErrorCode | null,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

/** Refus lu dans la réponse du serveur : corps `{ code, message }`, ou le statut seul. */
export async function readApiError(response: Response): Promise<ApiError> {
  let body: unknown = null;
  try {
    body = await response.json();
  } catch {
    // Corps absent ou non JSON : seul le statut est connu.
  }
  const { code, message } = readRefusal(response.status, body);
  return new ApiError(response.status, code, message);
}

/** Session coupée : l'écran de connexion revient de lui-même, rien à afficher. */
export function isSessionEnded(error: unknown): boolean {
  return error instanceof SessionExpiredError || (error instanceof ApiError && error.status === 401);
}
