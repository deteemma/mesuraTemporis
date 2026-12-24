// Deux applications Android distinctes, qui cohabitent sur un même téléphone
// (ADR-0031, « Construction et diffusion ») :
// - par défaut, « Mesura Temporis dev », fr.socle_eagtasq.mesuratemporis.dev :
//   elle charge le code du poste et affiche « version local » ;
// - avec APP_VARIANT=production, « Mesura Temporis », fr.socle_eagtasq.mesuratemporis :
//   l'APK diffusé, construit par scripts/construire-apk.sh. Identifiant validé
//   par la responsable fonctionnelle le 2026-12-23 ; il ne change jamais : un
//   APK d'un autre identifiant ne s'installerait pas par-dessus.
// Les deux répondent au schéma mesuratemporis:// attendu par keycloak/realm.json.
import type { ConfigContext, ExpoConfig } from 'expo/config';

const PACKAGE = 'fr.socle_eagtasq.mesuratemporis';

export default ({ config }: ConfigContext): ExpoConfig => {
  const production = process.env.APP_VARIANT === 'production';
  const release = production ? releaseVersion() : null;
  return {
    ...config,
    name: production ? 'Mesura Temporis' : 'Mesura Temporis dev',
    slug: config.slug ?? 'mesuratemporis',
    ...(release && { version: release.name }),
    android: {
      ...config.android,
      package: production ? PACKAGE : `${PACKAGE}.dev`,
      ...(release && { versionCode: release.code }),
    },
  };
};

/**
 * Numéro gravé dans l'APK (ADR-0031, « Numéro de version ») : celui de la
 * version `deployer.sh`, sans le « v », passé dans EXPO_PUBLIC_APP_VERSION ;
 * l'APK vise le serveur de production, passé dans EXPO_PUBLIC_API_URL.
 * Android exige un code de version entier, croissant d'un APK à l'autre :
 * X.Y.Z donne X×10000 + Y×100 + Z (Y et Z restent sous 100), comme pour acta.
 */
function releaseVersion(): { name: string; code: number } {
  const name = process.env.EXPO_PUBLIC_APP_VERSION ?? '';
  const match = /^(\d+)\.(\d+)\.(\d+)$/.exec(name);
  if (!match) throw new Error(`APK : EXPO_PUBLIC_APP_VERSION doit valoir X.Y.Z (reçu « ${name} »).`);
  const [major, minor, patch] = match.slice(1).map(Number) as [number, number, number];
  if (minor >= 100 || patch >= 100) throw new Error(`APK : numéro ${name} hors des limites du code de version.`);
  if (!process.env.EXPO_PUBLIC_API_URL?.startsWith('https://')) {
    throw new Error('APK : EXPO_PUBLIC_API_URL doit donner l’adresse https du serveur de production.');
  }
  return { name, code: major * 10000 + minor * 100 + patch };
}
