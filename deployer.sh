#!/usr/bin/env bash
# Déploiement manuel d'une version (ADR-0009) :
#   1. sauvegarde de la base, 2. migrations, 3. démarrage des conteneurs.
# Fichier identique dans acta, mesuraTemporis et modele-application, vérifié par
# scripts/verifier-copies.sh du socle : reporter toute modification dans les trois.
#
# Usage : ./deployer.sh <application> <version>
#   <application> : dossier de l'application dans $APPLICATIONS_DIR
#                   (par défaut /opt/applications), contenant compose.yaml et .env
#   <version>     : version publiée sur GHCR (ex. 1.2.0), ou « local » pour
#                   l'image construite sur ce poste.
#
# Prérequis (une fois) : docker login ghcr.io (jeton GitHub « read:packages »).
set -euo pipefail
export MSYS_NO_PATHCONV=1

[ $# -eq 2 ] || { sed -n '2,13p' "$0" | sed 's/^# \{0,1\}//'; exit 1; }
APPLICATION="$1"
VERSION="$2"
DOSSIER="${APPLICATIONS_DIR:-/opt/applications}/$APPLICATION"

if ! [[ "$VERSION" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ || "$VERSION" == "local" ]]; then
  echo "Version invalide : attendu X.Y.Z (ex. 1.2.0) ou « local »." >&2
  exit 1
fi
[ -f "$DOSSIER/compose.yaml" ] && [ -f "$DOSSIER/.env" ] || {
  echo "Introuvable : $DOSSIER/compose.yaml et $DOSSIER/.env" >&2
  exit 1
}
cd "$DOSSIER"

lire_var() { grep -E "^$1=" .env | tail -n1 | cut -d= -f2- || true; }
etape() { echo; echo "== $*"; }

profil_actif() { [[ ",$(lire_var COMPOSE_PROFILES)," == *",$1,"* ]]; }
# Vide pour une application sans assistant (pas de dossier hermes).
empreinte_hermes() { sha256sum hermes/config.yaml 2>/dev/null | cut -d' ' -f1 || true; }
HERMES_AVANT="$(empreinte_hermes)"

# Fichiers de déploiement (compose.yaml, realm, powersync, hermes) alignés sur la version.
if [ "$VERSION" != "local" ] && [ -d .git ]; then
  etape "Alignement des fichiers sur l'étiquette v$VERSION"
  git fetch --tags --quiet
  git checkout --quiet "v$VERSION"
fi

etape "Version $VERSION"
if grep -qE '^VERSION=' .env; then
  sed -i "s|^VERSION=.*|VERSION=$VERSION|" .env
else
  echo "VERSION=$VERSION" >> .env
fi
if [ "$VERSION" != "local" ]; then
  docker compose pull migrations api
fi

etape "1/3 Sauvegarde de la base avant déploiement"
mkdir -p sauvegardes
FICHIER="sauvegardes/$(lire_var APP_NAME)-avant-$VERSION-$(date +%Y%m%d-%H%M%S).dump"
# Client PostgreSQL éphémère sur le réseau du socle, avec le compte propriétaire.
docker run --rm --network socle -e URL="$(lire_var MIGRATIONS_DATABASE_URL)" \
  postgres:18.7-alpine sh -c 'pg_dump --format=custom "$URL"' > "$FICHIER"
[ -s "$FICHIER" ] || { echo "Sauvegarde vide : déploiement interrompu." >&2; exit 1; }
echo "• $FICHIER ($(du -h "$FICHIER" | cut -f1))"

etape "2/3 Migrations"
if ! docker compose run --rm migrations; then
  echo "Échec des migrations : rien n'a été redémarré." >&2
  echo "Sauvegarde disponible : $FICHIER (README.md, « Restaurer la sauvegarde d'avant déploiement »)." >&2
  exit 1
fi

etape "3/3 Démarrage"
# Dossier du dernier APK publié, jamais touché ici : créé par l'utilisateur du
# déploiement pour que la publication d'un APK puisse y écrire (Docker le créerait en root).
mkdir -p apk
docker compose up -d --remove-orphans
for _ in $(seq 1 30); do
  ETAT="$(docker inspect --format '{{.State.Health.Status}}' "$(docker compose ps -q api)" 2>/dev/null || true)"
  [ "$ETAT" = "healthy" ] && break
  sleep 2
done
if [ "$ETAT" != "healthy" ]; then
  echo "L'API ne répond pas (état : ${ETAT:-inconnu}). Journal : docker compose logs api" >&2
  exit 1
fi
echo "• $(lire_var PUBLIC_URL) — version $VERSION en service"

# Assistant (ADR-0022, ADR-0023) : Hermes lit sa configuration au démarrage ;
# il ne redémarre que si elle a changé, car un redémarrage efface ses travaux.
if profil_actif assistant; then
  if [ "$(empreinte_hermes)" != "$HERMES_AVANT" ]; then
    echo "• Configuration de Hermes modifiée : redémarrage de l'assistant"
    docker compose restart assistant
  fi
  for _ in $(seq 1 60); do
    ETAT="$(docker inspect --format '{{.State.Health.Status}}' "$(docker compose ps -q assistant)" 2>/dev/null || true)"
    [ "$ETAT" = "healthy" ] && break
    sleep 3
  done
  if [ "$ETAT" != "healthy" ]; then
    echo "L'assistant ne répond pas (état : ${ETAT:-inconnu}). Journal : docker compose logs assistant" >&2
    exit 1
  fi
  echo "• Assistant en service"
fi
