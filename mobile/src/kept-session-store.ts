// Connexion gardée sur le téléphone d'un lancement à l'autre (ADR-0031) : le
// jeton hors connexion de Keycloak, dans expo-secure-store (Keystore d'Android).
// Aucune donnée métier n'y est gardée.
import * as SecureStore from 'expo-secure-store';

const KEY = 'mesuratemporis.session';

export interface KeptSession {
  /** Jeton hors connexion (`offline_access`) : renouvelle le jeton d'accès. */
  refreshToken: string;
  /** Dernier jeton d'identité reçu : désigne la session à fermer à la déconnexion. */
  idToken: string | null;
  /** Adresse où renouveler, gardée pour ne pas relire la configuration de Keycloak. */
  tokenEndpoint: string;
}

/** Connexion gardée ; null si rien n'est gardé, ou si elle est illisible. */
export async function loadKeptSession(): Promise<KeptSession | null> {
  try {
    return readKeptSession(await SecureStore.getItemAsync(KEY));
  } catch {
    return null;
  }
}

export function storeKeptSession(kept: KeptSession): Promise<void> {
  return SecureStore.setItemAsync(KEY, JSON.stringify(kept));
}

export function eraseKeptSession(): Promise<void> {
  return SecureStore.deleteItemAsync(KEY);
}

function readKeptSession(raw: string | null): KeptSession | null {
  if (!raw) return null;
  const value = JSON.parse(raw) as Partial<KeptSession> | null;
  if (typeof value?.refreshToken !== 'string' || typeof value.tokenEndpoint !== 'string') return null;
  return {
    refreshToken: value.refreshToken,
    idToken: typeof value.idToken === 'string' ? value.idToken : null,
    tokenEndpoint: value.tokenEndpoint,
  };
}
