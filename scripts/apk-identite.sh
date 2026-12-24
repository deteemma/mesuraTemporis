# Fonctions communes aux scripts de l'APK du mobile (à inclure par « . »).

# Identifiant définitif de l'APK « Mesura Temporis » (ADR-0031, mobile/app.config.ts) ;
# « Mesura Temporis dev » finit par « .dev ».
PACKAGE_APK='fr.socle_eagtasq.mesuratemporis'

# Chemin Windows pour les outils Java et Android, chemin inchangé ailleurs.
chemin_natif() { if command -v cygpath > /dev/null; then cygpath -w "$1"; else echo "$1"; fi; }

# Outil des « build-tools » Android les plus récents (aapt2, apksigner…).
outil_android() {
  local dossier candidat sdk="${ANDROID_HOME:?ANDROID_HOME absent (mobile/AGENTS.md)}"
  if command -v cygpath > /dev/null; then sdk="$(cygpath -u "$sdk")"; fi
  dossier="$(ls -d "$sdk"/build-tools/*/ | sort -V | tail -n1)"
  for candidat in "$dossier$1.exe" "$dossier$1.bat" "$dossier$1"; do
    [ -f "$candidat" ] && { echo "$candidat"; return; }
  done
  echo "Outil Android introuvable : $1" >&2
  return 1
}

# « <identifiant> <numéro de version> » relus dans un APK.
identite_apk() {
  "$(outil_android aapt2)" dump badging "$(chemin_natif "$1")" |
    sed -n "s/^package: name='\([^']*\)'.* versionName='\([^']*\)'.*/\1 \2/p" | tr -d '\r'
}
