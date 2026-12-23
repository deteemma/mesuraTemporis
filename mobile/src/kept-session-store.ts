// Connexion gardée sur le téléphone d'un lancement à l'autre (ADR-0031) : le
// jeton hors connexion de Keycloak, dans expo-secure-store (Keystore d'Android).
// Aucune donnée métier n'y est gardée. Le jeton d'identité a sa propre clé :
// expo-secure-store peut refuser une valeur de plus de 2 Ko.
import * as SecureStore from 'expo-secure-store';

const KEY = 'mesuratemporis.session';
const ID_TOKEN_KEY = 'mesuratemporis.idToken';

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
    const value = JSON.parse((await SecureStore.getItemAsync(KEY)) ?? 'null') as Partial<KeptSession> | null;
    if (typeof value?.refreshToken !== 'string' || typeof value.tokenEndpoint !== 'string') return null;
    const idToken = await SecureStore.getItemAsync(ID_TOKEN_KEY).catch(() => null);
    return { refreshToken: value.refreshToken, idToken, tokenEndpoint: value.tokenEndpoint };
  } catch {
    return null;
  }
}

export async function storeKeptSession({ idToken, ...kept }: KeptSession): Promise<void> {
  await SecureStore.setItemAsync(KEY, JSON.stringify(kept));
  // Sans jeton d'identité, la déconnexion fait seulement confirmer par Keycloak.
  // Celui d'une session précédente ne doit pas rester à la place du nouveau.
  const stored = idToken ? await SecureStore.setItemAsync(ID_TOKEN_KEY, idToken).then(() => true, () => false) : false;
  if (!stored) await SecureStore.deleteItemAsync(ID_TOKEN_KEY).catch(() => undefined);
}

export async function eraseKeptSession(): Promise<void> {
  await SecureStore.deleteItemAsync(ID_TOKEN_KEY).catch(() => undefined);
  await SecureStore.deleteItemAsync(KEY);
}
