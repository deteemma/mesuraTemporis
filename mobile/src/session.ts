// Connexion en cours, partagée par l'API et les écrans (ADR-0031) : la
// connexion gardée sur le téléphone et le jeton d'accès (5 min), renouvelé par
// le jeton hors connexion. Keycloak coupe la session hors connexion après 30
// jours sans utilisation, ou à la suppression ou la désactivation du compte :
// le renouvellement est alors refusé et la connexion gardée est effacée.
import { refreshAsync, TokenError, type TokenResponse } from 'expo-auth-session';
import { eraseKeptSession, type KeptSession, loadKeptSession, storeKeptSession } from './kept-session-store';

/** Marge avant l'expiration du jeton d'accès : en deçà, il est renouvelé avant l'appel. */
const MARGIN_MS = 30_000;

/** Connexion gardée ; undefined tant qu'elle n'est pas relue sur le téléphone. */
type Snapshot = KeptSession | null | undefined;

let clientId = '';
let kept: Snapshot;
let access: { token: string; expiresAt: number } | null = null;
let renewing: Promise<string> | null = null;
const listeners = new Set<() => void>();

function setKept(next: KeptSession | null) {
  kept = next;
  for (const listener of listeners) listener();
}

export function subscribeSession(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const getKeptSession = (): Snapshot => kept;

const expiresAt = (token: Pick<TokenResponse, 'expiresIn'>) => Date.now() + (token.expiresIn ?? 300) * 1000;

/** Relit la connexion gardée, une fois à l'ouverture de l'application. */
export async function loadSession(mobileClientId: string): Promise<void> {
  clientId = mobileClientId;
  if (kept !== undefined) return;
  setKept(await loadKeptSession());
}

/** Connexion réussie : elle est gardée sur le téléphone. */
export async function startSession(next: KeptSession, token: TokenResponse): Promise<void> {
  await storeKeptSession(next);
  access = { token: token.accessToken, expiresAt: expiresAt(token) };
  setKept(next);
}

/** Déconnexion, ou session coupée par Keycloak : la connexion gardée est effacée. */
export async function endSession(): Promise<void> {
  access = null;
  // Un renouvellement en vol appartient à la session close : la suivante n'en hérite pas.
  renewing = null;
  setKept(null);
  await eraseKeptSession();
}

/** Appel fait sans session valable : coupée par Keycloak, ou déconnexion. */
export class SessionExpiredError extends Error {
  constructor() {
    super('session expirée');
  }
}

/** Jeton d'accès valable, renouvelé s'il a expiré. */
export async function getAccessToken(): Promise<string> {
  if (access && access.expiresAt - MARGIN_MS > Date.now()) return access.token;
  return renewAccessToken();
}

/**
 * Renouvelle le jeton d'accès par le jeton hors connexion. Refus de Keycloak
 * (`invalid_grant`) : la session est coupée, la connexion gardée est effacée et
 * l'application revient à l'écran de connexion. Sans réseau, l'échec remonte
 * comme celui d'un appel, sans rien effacer.
 */
export function renewAccessToken(): Promise<string> {
  if (renewing) return renewing;
  const current: Promise<string> = renew().finally(() => {
    // Une déconnexion a pu lancer un autre renouvellement entre-temps : il reste en place.
    if (renewing === current) renewing = null;
  });
  renewing = current;
  return current;
}

async function renew(): Promise<string> {
  const current = kept;
  if (!current) throw new SessionExpiredError();
  // Déconnexion ou autre connexion pendant le renouvellement : sa réponse ne sert plus.
  const sameSession = () => kept?.refreshToken === current.refreshToken;
  try {
    const token = await refreshAsync(
      { clientId, refreshToken: current.refreshToken },
      { tokenEndpoint: current.tokenEndpoint },
    );
    if (!sameSession()) throw new SessionExpiredError();
    access = { token: token.accessToken, expiresAt: expiresAt(token) };
    const next: KeptSession = {
      ...current,
      refreshToken: token.refreshToken ?? current.refreshToken,
      idToken: token.idToken ?? current.idToken,
    };
    if (next.refreshToken !== current.refreshToken || next.idToken !== current.idToken) {
      await storeKeptSession(next);
      setKept(next);
    }
    return access.token;
  } catch (e) {
    if (!sameSession()) throw new SessionExpiredError();
    if (e instanceof TokenError && e.code === 'invalid_grant') {
      await endSession().catch(() => undefined);
      throw new SessionExpiredError();
    }
    throw e;
  }
}
