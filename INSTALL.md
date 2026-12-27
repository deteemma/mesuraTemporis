# Installation de l'application (paquet complet)

Ce document installe **cette application** sur un serveur où le **socle** est déjà
installé (voir le `INSTALL.md` du dépôt `socle`). Dans les exemples, l'application
s'appelle `monappli` et le domaine est `exemple.ch` : remplacez-les par les vôtres.

## 1. Récupérer les fichiers de déploiement

Sur le serveur :

```bash
sudo mkdir -p /opt/applications && sudo chown "$USER" /opt/applications
cd /opt/applications
git clone https://github.com/<propriétaire>/<dépôt>.git monappli
```

Le dépôt est privé : utilisez un jeton GitHub (*fine-grained token*, lecture seule
sur ce dépôt) comme mot de passe lors du `git clone`.

## 2. Autoriser le téléchargement des images (GHCR)

Créez sur GitHub un jeton classique (*Settings › Developer settings › Personal
access tokens › Tokens (classic)*) avec la seule permission `read:packages`, puis :

```bash
docker login ghcr.io -u <votre-compte-github>
# mot de passe : le jeton
```

## 3. Enregistrer l'application dans le socle

```bash
cd /opt/socle
bash scripts/ajouter-application.sh monappli /opt/applications/monappli
# ajouter --hors-ligne si l'application a un mobile hors ligne
# NE PAS utiliser --comptes-test en production
```

Le script crée la base et ses comptes, la route `https://monappli.exemple.ch`,
le realm Keycloak, et remplit `/opt/applications/monappli/.env`.

Deux variables de ce `.env` peuvent rester vides. Elles servent à l'API pour
gérer les comptes dans Keycloak (écran Utilisateurs) :

| Variable | Vide = valeur par défaut |
|---|---|
| `KEYCLOAK_ADMIN_URL` | adresse déduite de `OIDC_JWKS_URL` : `<keycloak>/admin/realms/<realm>` |
| `KEYCLOAK_ADMIN_CLIENT_ID` | `api-admin`, le compte de service déclaré dans le realm |

Renseignez-les seulement si le socle publie l'administration de Keycloak à une
autre adresse, ou sous un autre compte de service.

## 4. Déployer une version

```bash
cd /opt/applications/monappli
APPLICATIONS_DIR=/opt/applications ./deployer.sh monappli 1.0.0
```

Le script sauvegarde la base, applique les migrations, démarre les conteneurs et
attend que l'API réponde.

## 5. Compte initial

À la création du realm (étape 3), le script crée le **Compte initial** `admin`,
Administrateur, avec un mot de passe temporaire tiré au hasard, affiché une seule
fois à la fin du script (ADR-0032). Notez-le ; il est à changer à la première
connexion. S'il est perdu, redéfinissez-le dans la console Keycloak.
Il est déclaré à part, dans `keycloak/compte-initial.json`, et n'est appliqué
qu'à la création du realm.

Une fois un autre Administrateur en place, le Compte initial peut perdre son rôle
ou être supprimé depuis l'écran Utilisateurs, comme tout autre Administrateur
(ADR-0025). Les mises à jour ne le recréent pas et ne lui rendent pas son rôle.

Un Administrateur ne peut ni se supprimer ni se retirer son rôle. S'il ne reste
plus aucun Administrateur (deux Administrateurs qui se suppriment l'un l'autre au
même instant), recréez-en un dans la console Keycloak (`https://auth.exemple.ch`,
compte `admin` du socle) : realm `monappli` › *Users* › *Add user*, onglet
*Credentials* › *Set password*, onglet *Role mapping* › *Assign role* ›
`administrateur`.

## 6. Connexion avec Google ou Microsoft (facultatif)

Chaque fournisseur demande de créer une « application OAuth ». Adresse de retour
à déclarer :

| Fournisseur | Adresse de retour (*redirect URI*) |
|---|---|
| Google | `https://auth.exemple.ch/realms/monappli/broker/google/endpoint` |
| Microsoft | `https://auth.exemple.ch/realms/monappli/broker/microsoft/endpoint` |

### 6.1 Google

1. Ouvrez https://console.cloud.google.com et connectez-vous avec un compte Google.
2. En haut, sélecteur de projet › **Nouveau projet** › nom `monappli` › **Créer**, puis sélectionnez-le.
3. Menu › **API et services** › **Écran de consentement OAuth** (ou *Google Auth Platform*) › **Commencer** :
   - nom de l'application, e-mail d'assistance ;
   - audience : **Externe** ;
   - coordonnées du développeur : votre e-mail › **Créer**.
4. **Accès aux données** › **Ajouter des champs d'application** : cochez `openid`, `.../auth/userinfo.email`, `.../auth/userinfo.profile` › **Mettre à jour** › **Enregistrer**.
5. **Clients** › **Créer un client** :
   - type : **Application Web** ;
   - nom : `Keycloak monappli` ;
   - **URI de redirection autorisés** › ajoutez l'adresse de retour Google ci-dessus › **Créer**.
6. Copiez l'**ID client** et le **Code secret du client**.
7. **Audience** › **Publier l'application** : sans cette étape, seuls les comptes déclarés comme testeurs peuvent se connecter.

### 6.2 Microsoft

1. Ouvrez https://portal.azure.com et connectez-vous (un compte Microsoft gratuit suffit).
2. Recherchez **Microsoft Entra ID** › **Inscriptions d'applications** › **Nouvelle inscription** :
   - nom : `Keycloak monappli` ;
   - types de comptes : **Comptes dans un annuaire organisationnel et comptes Microsoft personnels** ;
   - URI de redirection : plateforme **Web**, adresse de retour Microsoft ci-dessus › **S'inscrire**.
3. Sur la page de l'application, copiez l'**ID d'application (client)**.
4. **Certificats et secrets** › **Nouveau secret client** › description `keycloak`, expiration 24 mois › **Ajouter**.
5. Copiez immédiatement la colonne **Valeur** (pas « ID du secret ») : elle ne sera plus affichée.
6. Notez la date d'expiration dans votre agenda : il faudra créer un nouveau secret avant cette date.

### 6.3 Activer les boutons

Dans `/opt/applications/monappli/.env`, renseignez les identifiants du ou des
fournisseurs retenus :

```
GOOGLE_CLIENT_ID=...
GOOGLE_CLIENT_SECRET=...
MICROSOFT_CLIENT_ID=...
MICROSOFT_CLIENT_SECRET=...
```

puis réappliquez le realm et redémarrez l'API, qui lit ces identifiants à son
démarrage :

```bash
bash /opt/socle/scripts/appliquer-realm.sh monappli /opt/applications/monappli/.env
cd /opt/applications/monappli && docker compose up -d api
```

Les boutons « Google » et « Microsoft » s'ajoutent à la page de connexion.
Le bouton d'un fournisseur n'apparaît que si son identifiant est renseigné.

Un Administrateur active ou désactive ensuite chaque fournisseur depuis l'écran
**Connexions** de l'application (ADR-0029). Un fournisseur sans identifiant y
est affiché « non configuré ». Le choix est gardé par l'application et
réappliqué à Keycloak à chaque démarrage de l'API : un changement fait dans la
console Keycloak est écrasé.

La première connexion Google ou Microsoft d'une personne inconnue crée une
Demande d'accès en attente, sans page de profil (Login = Email). Un
Administrateur l'accepte ou la refuse depuis l'écran Utilisateurs. Pour une
demande Microsoft, un avertissement rappelle que l'adresse n'est pas garantie :
vérifiez l'identité de la personne avant d'accepter.

La connexion est refusée avec le message standard de Keycloak (« Nom
d'utilisateur ou mot de passe invalide ») dans les cas suivants :

- l'Email est déjà celui, ou le Login, d'un Utilisateur ;
- l'Email est réservé par une Demande d'accès ;
- l'email d'un compte Google n'est pas vérifié ;
- un compte Microsoft ne transmet pas d'email.

Un compte créé par un Administrateur se connecte uniquement par Login et mot de
passe. Ces réglages (ADR-0024, ADR-0028) sont livrés dans le realm : rien à
configurer dans Keycloak.

## 7. APK du mobile (Android)

Les Utilisateurs installent Mesura Temporis sur Android à partir d'un APK. Cet
APK ne parle qu'au serveur de production
`https://mesuratemporis.socle-eagtasq.fr` (ADR-0031). Il se construit sur le
poste de développement Windows, sans compte Expo ni EAS. Outils du poste :
`mobile/AGENTS.md`.

**À faire seulement pour une version qui change le mobile** (code de `mobile/`,
ou de `shared/` qu'il utilise). L'APK porte le numéro de la version déployée
par `deployer.sh` : son numéro peut donc être inférieur à celui du web. Les
Utilisateurs le téléchargent à l'adresse publique fixe
`https://mesuratemporis.socle-eagtasq.fr/mobile/mesuratemporis.apk`, que la
responsable fonctionnelle leur transmet (le web n'y fait aucun lien). Le mobile
annonce une nouvelle version quand le Dernier APK publié a un numéro plus élevé
que le sien (ADR-0031).

### 7.1 Construire et déposer l'APK

Sur le poste de développement, dans Git Bash, une fois la version validée :

1. Construire l'APK avec le numéro de la version à déployer, sans le « v »
   (environ un quart d'heure) :

   ```bash
   bash scripts/construire-apk.sh 1.4.0
   ```

   Le script signe l'APK avec la clé de signature (7.2) et y grave le numéro.
   Il s'arrête si la clé manque, si le numéro n'est pas de la forme `X.Y.Z`
   (Y et Z sous 100), si l'identifiant obtenu n'est pas
   `fr.socle_eagtasq.mesuratemporis`, si la signature n'est pas celle de la
   clé, ou si l'APK ne démarre pas sur l'émulateur Android du poste. L'APK sort
   dans `mobile/android/app/build/outputs/apk/release/app-release.apk`, avec à
   côté une capture de son écran d'accueil (`ecran-accueil.png`).
2. La responsable fonctionnelle installe cet APK sur un téléphone Android et le
   valide avant le déploiement. Copie sur le téléphone branché en USB, en mode
   « Transfert de fichiers » (outil PowerShell) :
   `& scripts\copier-apk-telephone.ps1 -Apk mobile\android\app\build\outputs\apk\release\app-release.apk -Name mesuratemporis.apk`.
   Sur le téléphone : « Gestionnaire de fichiers » > Download >
   `mesuratemporis.apk`, autoriser l'installation depuis cette source, installer.
3. Déployer la version (§ 4), puis déposer l'APK et son numéro sur le serveur,
   avec le client OpenSSH de Windows (celui de Git Bash est refusé par le
   serveur) :

   ```bash
   SSH=/c/Windows/System32/OpenSSH/ssh.exe bash scripts/publier-apk.sh <hôte ssh> monappli 1.4.0
   ```

   Le script relit dans l'APK son identifiant et son numéro, et s'arrête s'ils
   ne sont pas `fr.socle_eagtasq.mesuratemporis` et le numéro donné. Il dépose
   ensuite dans `/opt/applications/monappli/apk/` l'APK
   (`mesuratemporis.apk`), puis son numéro (`version.txt`), et vérifie que
   l'APK n'a pas été altéré pendant le transfert. Ce dossier est hors de l'image
   et n'appartient pas au dépôt Git : il est conservé d'un déploiement à
   l'autre. L'API le lit à chaque demande, sans redémarrage.
4. Vérifier : `https://mesuratemporis.socle-eagtasq.fr/mobile/mesuratemporis.apk`
   se télécharge sans connexion, et
   `https://mesuratemporis.socle-eagtasq.fr/api/config` donne
   `"latestApkVersion":"1.4.0"`. Tant qu'aucun APK n'est déposé, l'adresse de
   l'APK répond « Aucun APK publié. » (erreur 404) et le mobile n'annonce rien.

Après une construction de l'APK, `mobile/android/` est celui de l'APK. Pour
revenir à l'application de développement « Mesura Temporis dev » :
`cd mobile && pnpm exec expo prebuild --platform android --clean`.

Redéployer une version plus ancienne du serveur ne touche pas à l'APK publié.
Un APK défectueux se corrige par un nouvel APK, avec un numéro plus élevé.

### 7.2 Clé de signature

Android n'installe une nouvelle version par-dessus l'ancienne que si elle est
signée par **la même clé**. Cette clé est propre à Mesura Temporis. Elle est
créée une seule fois, sur le poste de développement, hors du dépôt :

```bash
bash scripts/construire-apk.sh --creer-cle
```

Elle est rangée dans `%USERPROFILE%\.mesuratemporis-mobile\` (ou dans
`$MESURATEMPORIS_CLE_DIR`, jamais dans le dépôt : le script le refuse) :
- `mesuratemporis-release.p12` : la clé ;
- `signature.properties` : son mot de passe et son alias.

**Sauvegarde, par la responsable fonctionnelle**, aussitôt après la création :
dans son gestionnaire de mots de passe, une entrée « Clé de signature Mesura
Temporis mobile » qui contient le mot de passe (ligne `storePassword` de
`signature.properties`), l'alias (`mesuratemporis`) et le fichier
`mesuratemporis-release.p12` en pièce jointe. Pour un nouveau poste, recopier
les deux fichiers dans `%USERPROFILE%\.mesuratemporis-mobile\`.

Ne jamais relancer `--creer-cle` si la clé existe (le script refuse de la
remplacer). **Une clé perdue** empêche de mettre à jour l'application : chaque
Utilisateur devrait désinstaller Mesura Temporis avant d'installer la nouvelle
version.

## Mettre à jour

Pour chaque nouvelle version : `APPLICATIONS_DIR=/opt/applications ./deployer.sh monappli <version>`.
Si la version change le mobile, construire l'APK avant le déploiement, puis le
déposer sur le serveur après (§ 7.1).
Si `keycloak/realm.json` a changé dans la version, recopiez-le dans le socle et
réappliquez-le. Le realm existe déjà : le Compte initial n'est pas réappliqué,
qu'il ait été supprimé ou non.

```bash
cp /opt/applications/monappli/keycloak/realm.json /opt/socle/keycloak/realms/monappli.json
bash /opt/socle/scripts/appliquer-realm.sh monappli /opt/applications/monappli/.env
cd /opt/applications/monappli && docker compose restart api
```

La réapplication du realm remet Google et Microsoft dans l'état de `.env` ; le
redémarrage de l'API y réapplique aussitôt les choix faits à l'écran
Connexions (ADR-0029).
