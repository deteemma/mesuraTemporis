// Connexion OIDC (code + PKCE) dans le navigateur du téléphone (ADR-0005,
// ADR-0031) : mêmes moyens que le web (Login et mot de passe, Google et
// Microsoft selon leur activation). Un jeton hors connexion de Keycloak, propre
// au client mobile, garde l'Utilisateur connecté d'un lancement à l'autre.
import type { Language } from '@app/shared';
import {
  type DiscoveryDocument,
  exchangeCodeAsync,
  fetchDiscoveryAsync,
  makeRedirectUri,
  revokeAsync,
  TokenTypeHint,
  useAuthRequest,
} from 'expo-auth-session';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { endSession, getKeptSession, loadSession, startSession, subscribeSession } from './session';

WebBrowser.maybeCompleteAuthSession();

/** Portée qui demande à Keycloak un jeton hors connexion, permise au seul client mobile. */
const OFFLINE_ACCESS = 'offline_access';

/** Délai avant de relire la configuration de Keycloak après un échec. */
const DISCOVERY_RETRY_MS = 5_000;

/**
 * @param language langue de l'application : la page de connexion s'affiche dans la même langue, comme sur le web
 */
export function useLogin(issuer: string, clientId: string, language: Language) {
  const kept = useSyncExternalStore(subscribeSession, getKeptSession);
  useEffect(() => {
    void loadSession(clientId);
  }, [clientId]);

  // Configuration de Keycloak, relue tant qu'elle manque (Keycloak injoignable un instant).
  const [discovery, setDiscovery] = useState<DiscoveryDocument | null>(null);
  useEffect(() => {
    if (discovery) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const load = () =>
      fetchDiscoveryAsync(issuer).then(
        (d) => !cancelled && setDiscovery(d),
        () => {
          if (!cancelled) timer = setTimeout(load, DISCOVERY_RETRY_MS);
        },
      );
    void load();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [issuer, discovery]);

  // Schéma lu dans app.json (« scheme ») : mesuratemporis://auth.
  const redirectUri = makeRedirectUri({ path: 'auth' });
  const [request, response, promptAsync] = useAuthRequest(
    {
      clientId,
      redirectUri,
      scopes: ['openid', 'profile', 'email', OFFLINE_ACCESS],
      usePKCE: true,
      extraParams: { ui_locales: language },
    },
    discovery,
  );
  const [failed, setFailed] = useState(false);
  // Un code ne s'échange qu'une fois : changer de langue recrée la requête sans nouvelle réponse.
  const exchanged = useRef<unknown>(null);

  useEffect(() => {
    if (response?.type !== 'success' || !discovery?.tokenEndpoint || !request?.codeVerifier) return;
    if (exchanged.current === response) return;
    exchanged.current = response;
    const tokenEndpoint = discovery.tokenEndpoint;
    exchangeCodeAsync(
      {
        clientId,
        redirectUri,
        code: response.params.code ?? '',
        extraParams: { code_verifier: request.codeVerifier },
      },
      discovery,
    )
      .then(async (token) => {
        const refreshToken = token.refreshToken;
        // Sans jeton hors connexion, la connexion ne survivrait pas à la relance.
        if (!refreshToken || !token.scope?.split(' ').includes(OFFLINE_ACCESS)) {
          if (refreshToken) revoke(clientId, refreshToken, discovery);
          throw new Error('jeton hors connexion absent');
        }
        await startSession({ refreshToken, idToken: token.idToken ?? null, tokenEndpoint }, token).catch(
          (e: unknown) => {
            // Connexion impossible à garder : la session ouverte est aussitôt fermée.
            revoke(clientId, refreshToken, discovery);
            throw e;
          },
        );
      })
      .catch(() => setFailed(true));
  }, [response, discovery, request, clientId, redirectUri]);

  return {
    /** Connexion gardée pas encore relue sur le téléphone. */
    loading: kept === undefined,
    signedIn: !!kept,
    ready: !!request,
    failed,
    login: () => {
      setFailed(false);
      return promptAsync();
    },
    /**
     * « Se déconnecter » : la connexion gardée est effacée, la session hors
     * connexion révoquée, et la session Keycloak du navigateur fermée, comme sur
     * le web : la connexion suivante redemande de s'identifier.
     */
    logout: async () => {
      const current = getKeptSession();
      await endSession();
      if (!current) return;
      const config = discovery ?? (await fetchDiscoveryAsync(issuer).catch(() => null));
      if (!config) return;
      revoke(clientId, current.refreshToken, config);
      await closeBrowserSession(clientId, current.idToken, config).catch(() => undefined);
    },
  };
}

/** Révocation du jeton hors connexion : Keycloak ferme la session hors connexion. */
function revoke(clientId: string, token: string, discovery: DiscoveryDocument) {
  if (!discovery.revocationEndpoint) return;
  revokeAsync({ clientId, token, tokenTypeHint: TokenTypeHint.RefreshToken }, discovery).catch(() => undefined);
}

/**
 * Ferme la session Keycloak gardée par le navigateur du téléphone, puis revient
 * à l'application. Keycloak accepte un jeton d'identité expiré (vérifié le
 * 2026-12-23) ; avec lui, il ferme la session sans demander de confirmation.
 */
async function closeBrowserSession(clientId: string, idToken: string | null, discovery: DiscoveryDocument) {
  if (!discovery.endSessionEndpoint) return;
  const returnUri = makeRedirectUri({ path: 'logout' });
  const params = new URLSearchParams({ client_id: clientId, post_logout_redirect_uri: returnUri });
  if (idToken) params.set('id_token_hint', idToken);
  await WebBrowser.openAuthSessionAsync(`${discovery.endSessionEndpoint}?${params.toString()}`, returnUri);
}
