#!/usr/bin/env bash
# Essai d'un APK sur l'émulateur Android du poste, avant de le remettre à la
# responsable fonctionnelle : il s'installe, s'ouvre et reste ouvert, sans erreur JavaScript.
# Lancé par construire-apk.sh ; utilisable seul.
#
# Usage : bash scripts/essayer-apk-emulateur.sh <apk> <identifiant du paquet>
# Émulateur : $MESURATEMPORIS_AVD (par défaut acta-essai, créé une fois, voir mobile/AGENTS.md).
# Capture de l'écran d'accueil : à côté de l'APK, ecran-accueil.png.
set -euo pipefail

[ $# -eq 2 ] || { sed -n '2,9p' "$0" | sed 's/^# \{0,1\}//'; exit 1; }
APK="$1"
PAQUET="$2"
AVD="${MESURATEMPORIS_AVD:-acta-essai}"
RACINE="$(cd "$(dirname "$0")/.." && pwd)"
# shellcheck source=apk-identite.sh
. "$RACINE/scripts/apk-identite.sh"
[ -f "$APK" ] || { echo "APK introuvable : $APK" >&2; exit 1; }
APK="$(cd "$(dirname "$APK")" && pwd)/$(basename "$APK")"

# adb et l'émulateur gardent leur dossier de départ ouvert : jamais mobile/android,
# que la construction suivante doit pouvoir effacer.
cd "$RACINE"
SDK="${ANDROID_HOME:?ANDROID_HOME absent (mobile/AGENTS.md)}"
if command -v cygpath > /dev/null; then SDK="$(cygpath -u "$SDK")"; fi
EMULATEUR="$SDK/emulator/emulator.exe"
[ -f "$EMULATEUR" ] || EMULATEUR="$SDK/emulator/emulator"

attendre() { # <secondes> <commande…> : vrai dès que la commande réussit
  local limite=$(( SECONDS + $1 )); shift
  until "$@" > /dev/null 2>&1; do
    [ $SECONDS -lt $limite ] || return 1
    sleep 3
  done
}
demarre() { [ "$(adb -e shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" = 1 ]; }

echo "== Essai sur l'émulateur $AVD"
LANCE_ICI=non
if ! adb devices 2>/dev/null | grep -q '^emulator-'; then
  LANCE_ICI=oui
  "$EMULATEUR" -list-avds | tr -d '\r' | grep -qx "$AVD" ||
    { echo "Émulateur $AVD absent : le créer (mobile/AGENTS.md, « Essayer un APK »)." >&2; exit 1; }
  nohup "$EMULATEUR" -avd "$AVD" -no-snapshot -no-audio -no-boot-anim -gpu swiftshader_indirect > /dev/null 2>&1 &
fi
attendre 300 demarre || { echo "L'émulateur n'a pas démarré en 5 minutes." >&2; exit 1; }

adb -e install -r "$(chemin_natif "$APK")" > /dev/null
adb -e shell am force-stop "$PAQUET" || true
adb -e logcat -c
# Un lancement refusé se voit plus bas : l'application ne tourne pas.
adb -e shell monkey -p "$PAQUET" -c android.intent.category.LAUNCHER 1 > /dev/null 2>&1 || true
# Le temps de charger le code et d'afficher l'écran d'accueil.
sleep 20
JOURNAL="$(adb -e logcat -d -v brief 2>/dev/null | tr -d '\r')"
ERREURS="$(grep -E 'FATAL EXCEPTION|E/ReactNativeJS' <<< "$JOURNAL" || true)"
if [ -n "$ERREURS" ] || ! adb -e shell pidof "$PAQUET" > /dev/null 2>&1; then
  echo "L'APK s'arrête ou signale une erreur au démarrage :" >&2
  echo "${ERREURS:-(application fermée, sans message)}" | head -20 >&2
  exit 1
fi
ECRAN="$(dirname "$APK")/ecran-accueil.png"
adb -e exec-out screencap -p > "$ECRAN"
echo "• L'APK démarre et reste ouvert. Écran d'accueil : $ECRAN"
# L'émulateur garde plusieurs Go de mémoire : laissé ouvert, il a fait échouer
# le lint du commit suivant (constaté sur l’application acta). Ouvert
# après un échec, il reste disponible pour lire son journal.
if [ "$LANCE_ICI" = oui ]; then
  adb -e emu kill > /dev/null 2>&1 || true
  echo "• Émulateur arrêté."
fi
