#!/usr/bin/env bash
# Construit l'APK « Mesura Temporis », signé, sur le poste Windows, sans compte
# Expo ni EAS (ADR-0031, « Construction et diffusion »). Voir INSTALL.md, « APK du mobile ».
#
# Usage :
#   bash scripts/construire-apk.sh --creer-cle   une seule fois : crée la clé de signature
#   bash scripts/construire-apk.sh <version>     construit l'APK X.Y.Z (numéro de deployer.sh)
#
# Clé de signature hors du dépôt : $MESURATEMPORIS_CLE_DIR (par défaut ~/.mesuratemporis-mobile),
# fichiers mesuratemporis-release.p12 et signature.properties (mot de passe et alias).
# Serveur visé : le serveur de production seul.
# L'APK sort dans mobile/android/app/build/outputs/apk/release/app-release.apk,
# puis s'essaie sur l'émulateur du poste (scripts/essayer-apk-emulateur.sh).
set -euo pipefail

# Le seul serveur que vise l'APK (ADR-0031).
API_URL='https://mesuratemporis.socle-eagtasq.fr'
CLE_DIR="${MESURATEMPORIS_CLE_DIR:-$HOME/.mesuratemporis-mobile}"
CLE="$CLE_DIR/mesuratemporis-release.p12"
PROPRIETES="$CLE_DIR/signature.properties"
RACINE="$(cd "$(dirname "$0")/.." && pwd)"
# shellcheck source=apk-identite.sh
. "$RACINE/scripts/apk-identite.sh"

[ $# -eq 1 ] || { sed -n '2,13p' "$0" | sed 's/^# \{0,1\}//'; exit 1; }

outil_java() { echo "${JAVA_HOME:?JAVA_HOME absent (mobile/AGENTS.md)}/bin/$1"; }

# Chemin absolu, même pour un dossier pas encore créé : résolu depuis son plus
# proche parent existant, en minuscules (Windows ignore la casse).
chemin_absolu() {
  local dossier="$1" suite=""
  until [ -d "$dossier" ]; do suite="/$(basename "$dossier")$suite"; dossier="$(dirname "$dossier")"; done
  echo "$(cd "$dossier" && pwd)$suite" | tr 'A-Z' 'a-z'
}
# Jamais de clé dans le dépôt : il serait publié avec elle.
case "$(chemin_absolu "$CLE_DIR")/" in
  "$(chemin_absolu "$RACINE")"/*) echo "La clé doit rester hors du dépôt ($CLE_DIR est dans $RACINE)." >&2; exit 1 ;;
esac

if [ "$1" = "--creer-cle" ]; then
  for FICHIER in "$CLE" "$PROPRIETES"; do
    [ ! -e "$FICHIER" ] || { echo "La clé existe déjà : $FICHIER. Ne jamais la remplacer (INSTALL.md)." >&2; exit 1; }
  done
  mkdir -p "$CLE_DIR"
  MOT_DE_PASSE="$(openssl rand -base64 24 | tr -d '/+=')"
  # PKCS12 : un seul mot de passe pour le magasin et la clé. 10 000 jours, soit plus de 27 ans.
  "$(outil_java keytool)" -genkeypair -noprompt -storetype PKCS12 \
    -keystore "$(chemin_natif "$CLE")" -storepass "$MOT_DE_PASSE" \
    -alias mesuratemporis -keyalg RSA -keysize 4096 -validity 10000 \
    -dname "CN=Mesura Temporis, O=socle-eagtasq.fr"
  printf 'storePassword=%s\nkeyAlias=mesuratemporis\n' "$MOT_DE_PASSE" > "$PROPRIETES"
  chmod 600 "$CLE" "$PROPRIETES"
  echo "Clé créée : $CLE"
  echo "Mot de passe et alias : $PROPRIETES"
  echo "À sauvegarder aussitôt dans le gestionnaire de mots de passe (INSTALL.md, « Clé de signature »)."
  exit 0
fi

VERSION="$1"
# Y et Z sous 100 : le code de version Android vaut X×10000 + Y×100 + Z (mobile/app.config.ts).
[[ "$VERSION" =~ ^[0-9]+\.[0-9]{1,2}\.[0-9]{1,2}$ ]] ||
  { echo "Version invalide : attendu X.Y.Z, Y et Z sous 100 (ex. 1.4.0)." >&2; exit 1; }
[ -f "$CLE" ] && [ -f "$PROPRIETES" ] || {
  echo "Clé de signature introuvable dans $CLE_DIR : la restaurer depuis la sauvegarde (INSTALL.md)." >&2
  exit 1
}
propriete() {
  grep -E "^$1=" "$PROPRIETES" | cut -d= -f2- | tr -d '\r' | grep . ||
    { echo "$1 manque dans $PROPRIETES : le restaurer depuis la sauvegarde (INSTALL.md)." >&2; return 1; }
}
MOT_DE_PASSE="$(propriete storePassword)"
ALIAS="$(propriete keyAlias)"

# Ces variables l'emportent sur mobile/.env, qui sert aux essais de « Mesura Temporis dev ».
export APP_VARIANT=production EXPO_PUBLIC_APP_VERSION="$VERSION" EXPO_PUBLIC_API_URL="$API_URL"

echo "== Projet Android de l'APK $VERSION (serveur $API_URL)"
# Un serveur adb lancé depuis mobile/android verrouille ce dossier, que prebuild efface.
adb kill-server > /dev/null 2>&1 || true
cd "$RACINE/mobile"
# npx échoue dans ce dépôt pnpm : passer par pnpm exec.
CI=1 pnpm exec expo prebuild --platform android --clean --no-install

# L'identifiant de l'APK est définitif : jamais celui de « Mesura Temporis dev ».
IDENTIFIANT="$(sed -n "s/^ *applicationId ['\"]\(.*\)['\"]/\1/p" android/app/build.gradle)"
if [ "$IDENTIFIANT" != "$PACKAGE_APK" ]; then
  echo "Identifiant obtenu « $IDENTIFIANT » au lieu de « $PACKAGE_APK » : construction arrêtée." >&2
  exit 1
fi

echo "== Construction signée (plusieurs minutes)"
cd android
./gradlew assembleRelease --console=plain \
  -Pandroid.injected.signing.store.file="$(chemin_natif "$CLE")" \
  -Pandroid.injected.signing.store.password="$MOT_DE_PASSE" \
  -Pandroid.injected.signing.key.alias="$ALIAS" \
  -Pandroid.injected.signing.key.password="$MOT_DE_PASSE"
# Le démon Gradle garde sa mémoire après la construction (voir essayer-apk-emulateur.sh).
./gradlew --stop --console=plain > /dev/null 2>&1 || true

APK="$RACINE/mobile/android/app/build/outputs/apk/release/app-release.apk"
[ -f "$APK" ] || { echo "APK introuvable : $APK" >&2; exit 1; }

echo "== Vérification de l'identifiant, du numéro et de la signature"
IDENTITE="$(identite_apk "$APK")"
[ "$IDENTITE" = "$PACKAGE_APK $VERSION" ] || { echo "APK « $IDENTITE » au lieu de « $PACKAGE_APK $VERSION »." >&2; exit 1; }
EMPREINTE_APK="$("$(outil_android apksigner)" verify --print-certs "$(chemin_natif "$APK")" |
  sed -n 's/.*certificate SHA-256 digest: //p' | head -n1 | tr -d '\r')"
EMPREINTE_CLE="$("$(outil_java keytool)" -list -v -storetype PKCS12 -keystore "$(chemin_natif "$CLE")" \
  -storepass "$MOT_DE_PASSE" -alias "$ALIAS" | sed -n 's/^.*SHA256: //p' | tr -d ':\r' | tr 'A-F' 'a-f')"
if [ -z "$EMPREINTE_APK" ] || [ "$EMPREINTE_APK" != "$EMPREINTE_CLE" ]; then
  echo "L'APK n'est pas signé par la clé de Mesura Temporis ($EMPREINTE_APK / $EMPREINTE_CLE)." >&2
  exit 1
fi

echo "• APK $VERSION signé, $PACKAGE_APK : $APK"

# Jamais d'APK remis sans l'avoir vu démarrer.
bash "$RACINE/scripts/essayer-apk-emulateur.sh" "$APK" "$PACKAGE_APK"
echo "• Pour revenir à « Mesura Temporis dev » : cd mobile && pnpm exec expo prebuild --platform android --clean (mobile/AGENTS.md)"
