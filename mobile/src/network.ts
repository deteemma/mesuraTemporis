// Réseau du téléphone : l'application ne fonctionne qu'en ligne (ADR-0031).
import { useNetworkState } from 'expo-network';

/** true : réseau présent ; false : absent ; null : pas encore connu (premier instant). */
export function useOnline(): boolean | null {
  const { isConnected, isInternetReachable } = useNetworkState();
  if (isConnected === undefined) return null;
  return isConnected && isInternetReachable !== false;
}
