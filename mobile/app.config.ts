// Deux applications Android distinctes, qui cohabitent sur un même téléphone
// (ADR-0031, « Construction et diffusion ») :
// - par défaut, « Mesura Temporis dev », fr.socle_eagtasq.mesuratemporis.dev :
//   elle charge le code du poste et affiche « version local » ;
// - avec APP_VARIANT=production, « Mesura Temporis », fr.socle_eagtasq.mesuratemporis :
//   l'APK diffusé. Identifiant validé par la responsable fonctionnelle le
//   2026-12-23 ; il ne change jamais : un APK d'un autre
//   identifiant ne s'installerait pas par-dessus.
// Les deux répondent au schéma mesuratemporis:// attendu par keycloak/realm.json.
import type { ConfigContext, ExpoConfig } from 'expo/config';

const PACKAGE = 'fr.socle_eagtasq.mesuratemporis';

export default ({ config }: ConfigContext): ExpoConfig => {
  const production = process.env.APP_VARIANT === 'production';
  return {
    ...config,
    name: production ? 'Mesura Temporis' : 'Mesura Temporis dev',
    slug: config.slug ?? 'mesuratemporis',
    android: {
      ...config.android,
      package: production ? PACKAGE : `${PACKAGE}.dev`,
    },
  };
};
