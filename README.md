# Modèle d'application

Dépôt modèle (*GitHub template repository*) de la famille d'applications. Chaque
nouvelle application est créée à partir de lui (bouton « Use this template »),
puis démarrée avec le skill personnel `/nouvelle-application`.

Il contient le squelette conforme aux décisions d'architecture
[ADR-0001 à ADR-0011](docs/adr/), une entité partagée d'exemple (`project`)
fonctionnelle de bout en bout, et les skills de Matt Pocock (`.claude/skills/`),
hérités par chaque application.

## Contenu

| Dossier | Rôle |
|---|---|
| `shared/` | rôles, règles métier, schémas de validation (écrits une seule fois) |
| `api/` | NestJS + Fastify : jetons OIDC, guards de rôles, RLS, migrations SQL ; sert aussi le web |
| `web/` | React + Vite, connexion Keycloak |
| `mobile/` | Expo ; mode hors ligne PowerSync en option |
| `keycloak/` | realm de l'application (`realm.json`), Compte initial (`compte-initial.json`) et comptes de test locaux |
| `powersync/` | configuration PowerSync (profil `mobile-hors-ligne`) |
| `scripts/` | test de bout en bout des permissions |
| `deployer.sh` | déploiement : sauvegarde, migrations, démarrage |

## Démarrer en local (PC, Docker Desktop)

Prérequis : le [socle](../socle) démarré, Node 24, pnpm et Git for Windows.

> **Sous Windows, lancer les scripts `.sh` depuis Git Bash.** Dans PowerShell,
> la commande `bash` lance le Linux de WSL et non Git Bash ; les scripts du socle
> échouent alors avec « openssl : commande introuvable ». Ouvrir un terminal
> « Git Bash » (menu Démarrer ou liste des terminaux de VS Code), ou depuis
> PowerShell : `& "C:\Program Files\Git\bin\bash.exe" scripts/<script>.sh`.

```bash
# 1. Enregistrer l'application dans le socle (base, route, realm, .env)
cd ../socle
bash scripts/ajouter-application.sh modele ../modele-application --comptes-test
#    ajouter --hors-ligne pour le mobile hors ligne (PowerSync)

# 2. Construire et démarrer
cd ../modele-application
docker compose up -d --build

# 3. Vérifier les permissions (API + RLS)
bash scripts/tester-roles.sh
```

Ouvrir https://modele.localhost et se connecter avec `alice` / `Test1234!`
(autres comptes de test : `bruno`, `chloe`, et `diane`, Administrateur).
Le Compte initial `admin` (mot de passe temporaire affiché par le script du socle, à changer à la première
connexion) est créé avec le realm (`keycloak/compte-initial.json`), sur le poste
comme en production. `scripts/tester-roles.sh` le supprime puis le remet dans
cet état d'installation, avec le mot de passe temporaire `Initial1234!`.

## Développement

```bash
pnpm install
pnpm --filter @app/shared build
pnpm lint && pnpm typecheck
pnpm dev:web      # http://localhost:5173, /api relayé vers https://modele.localhost
pnpm dev:mobile   # Expo
```

### Mobile

Application Android en ligne seulement (ADR-0031) ; lire `mobile/AGENTS.md`.

- Copier `mobile/.env.example` en `mobile/.env`. `EXPO_PUBLIC_API_URL` choisit le
  serveur : `*.localhost` n'est joignable que depuis le PC, donc le téléphone ou
  l'émulateur vise un serveur réel (la production, par exemple).
- Deux applications cohabitent sur un téléphone (`mobile/app.config.ts`) :
  « Mesura Temporis dev » (par défaut, `fr.socle_eagtasq.mesuratemporis.dev`),
  qui charge le code du poste et affiche « version local », et « Mesura
  Temporis » (`APP_VARIANT=production`, `fr.socle_eagtasq.mesuratemporis`),
  l'APK diffusé.
- « Mesura Temporis dev » est un *development build* : `pnpm --filter mobile
  android` (`expo run:android`) la construit et l'installe, puis
  `pnpm dev:mobile` sert le code.

## Publier et déployer

1. Étiqueter une version : `git tag v1.0.0 && git push --tags`. GitHub Actions
   vérifie le code, puis publie l'image `ghcr.io/<propriétaire>/<dépôt>:1.0.0`.
2. Sur le serveur : `./deployer.sh <application> 1.0.0` (voir [INSTALL.md](INSTALL.md)).

## Restaurer la sauvegarde d'avant déploiement

`deployer.sh` sauvegarde la base dans `sauvegardes/` avant les migrations. Pour
revenir à cet état (en cas de migration défaillante) :

```bash
docker compose stop api
docker run --rm -i --network socle -e URL="<MIGRATIONS_DATABASE_URL du .env>" \
  postgres:18.7-alpine sh -c 'pg_restore --clean --if-exists --no-owner -d "$URL"' \
  < sauvegardes/<fichier>.dump
./deployer.sh <application> <version précédente>
```

Le serveur supprime ces fichiers après 7 jours. Pour revenir à une sauvegarde de la
nuit, ou remettre en service un serveur perdu : `RESTORE.md` du dépôt du socle.
