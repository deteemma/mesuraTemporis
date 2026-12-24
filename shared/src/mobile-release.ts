/** Adresse publique fixe du Dernier APK publié (ADR-0031, « Construction et diffusion »). */
export const LATEST_APK_PATH = '/mobile/mesuratemporis.apk';

/**
 * Numéro du Dernier APK publié, lu dans le fichier déposé à côté de l'APK :
 * celui d'une version de `deployer.sh`, sans le « v ». Null si le fichier ne
 * porte pas un tel numéro : le mobile ne compare alors rien, comme sans APK publié.
 */
export function parseApkVersion(content: string): string | null {
  const version = content.trim();
  return /^\d+\.\d+\.\d+$/.test(version) ? version : null;
}

/**
 * Numéro de la nouvelle version à annoncer sur le mobile (ADR-0031, « Numéro de
 * version »), ou null. Seulement avec du réseau, hors « version local », et si
 * le Dernier APK publié a un numéro plus élevé que celui de l'application.
 *
 * @param installed numéro gravé dans l'application, ou « local »
 * @param latest numéro du Dernier APK publié, lu au serveur ; null si aucun,
 *   undefined pour un serveur antérieur au champ `latestApkVersion`
 * @param online réseau présent ; null tant qu'il n'est pas connu
 */
export function newMobileVersion({
  installed,
  latest,
  online,
}: {
  installed: string;
  latest: string | null | undefined;
  online: boolean | null;
}): string | null {
  if (online !== true || typeof latest !== 'string') return null;
  const mine = versionParts(installed);
  const published = versionParts(latest);
  if (!mine || !published) return null;
  const differs = published.findIndex((part, i) => part !== mine[i]);
  return differs >= 0 && published[differs]! > mine[differs]! ? latest : null;
}

/** [majeur, mineur, correctif] d'un numéro X.Y.Z ; null pour « local » ou un numéro illisible. */
function versionParts(version: string): number[] | null {
  const parsed = parseApkVersion(version);
  return parsed === null ? null : parsed.split('.').map(Number);
}
