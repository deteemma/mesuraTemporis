# ADR-0031 — Application mobile Android, en ligne, distribuée par APK

- **Statut** : accepté (validé par la responsable fonctionnelle le 2026-12-23)
- **Date** : 2026-12-23
- **Complète** : ADR-0001 (mobile installé), ADR-0005 (client `mobile`), ADR-0030 (numéro de version)
- **Reprend** : le principe de l'application acta (son ADR-0031)

## Contexte

La phase mobile s'ouvre. `CONTEXT.md` la prévoyait en ligne d'abord, le hors
ligne venant ensuite. Le dossier `mobile/` contient encore le modèle du socle.

La responsable fonctionnelle veut une application Android reliée au serveur de
production, sans passer par les services en ligne d'Expo (EAS, compte Expo),
jugés trop compliqués, et diffusée comme celle d'acta : un APK téléchargé.

Options envisagées pour la diffusion :
- Google Play Store : compte développeur, fiche, revue de Google ;
- EAS Build (service en ligne d'Expo) : compte Expo ;
- APK construit et signé sur le poste, déposé sur le serveur : retenu.

Options envisagées pour le numéro de version :
- comparer au numéro du serveur : annonces erronées quand une version ne
  touche pas le mobile ;
- construire un APK à chaque déploiement : réinstallation inutile ;
- comparer au numéro du dernier APK publié : retenu.

## Décision

**Périmètre**
- Android seulement. Aucune version iPhone n'est construite ni testée.
- En ligne seulement : sans réseau, un message indique que la connexion est
  requise. Aucune donnée métier n'est gardée sur le téléphone.
- Trois écrans, en onglets en bas : Saisie (Chronomètre, Saisie manuelle,
  création et renommage d'Activité par un Affecté), Historique (Édition à la
  volée, Relancer, Scission) et Mes projets. Les règles sont exactement celles
  du web ; seule la mise en page change.
- L'administration (Utilisateurs, Demandes d'accès, Connexions, Projets,
  Activités) et le Rapport restent sur le web. Un Administrateur a sur mobile
  les écrans d'un Utilisateur.
- Pas de notification Android du Chronomètre en cours.
- Nom « Mesura Temporis », icône tirée du logo (ADR-0026), sans vidéo de
  présentation. Mêmes langues et mêmes textes que le web.

**Connexion**
- Mêmes moyens que le web, dans le navigateur du téléphone : Login et mot de
  passe, Google et Microsoft selon leur activation (ADR-0029). Mêmes pages
  « demande en attente » et « demande refusée » (ADR-0028).
- L'Utilisateur reste connecté d'un lancement à l'autre : une session Keycloak
  « hors connexion », propre au mobile, expire après 30 jours sans utilisation.
  La suppression ou la désactivation du compte la coupe. Le web garde sa
  session de 8 heures.

**Construction et diffusion**
- L'APK est construit et signé sur le poste de développement, sans compte
  Expo. Il vise le seul serveur de production
  (`https://mesuratemporis.socle-eagtasq.fr`), sans écran pour en choisir un
  autre. Il est essayé sur l'émulateur avant d'être remis.
- La clé de signature est propre à l'application, gardée hors du dépôt et
  sauvegardée. Elle ne change jamais : sans elle, un nouvel APK ne s'installe
  plus par-dessus l'ancien.
- L'APK se télécharge sans connexion à l'adresse fixe
  `https://mesuratemporis.socle-eagtasq.fr/mobile/mesuratemporis.apk`. Le web
  n'y fait aucun lien : la responsable fonctionnelle transmet l'adresse.
- Deux applications cohabitent sur un téléphone : « Mesura Temporis » (l'APK)
  et « Mesura Temporis dev » (essais avec le code du poste).

**Numéro de version**
- L'APK porte le numéro de la version `deployer.sh` avec laquelle il a été
  construit. Il n'est reconstruit que si le mobile a changé : son numéro peut
  être inférieur à celui du web.
- « version x » s'affiche en haut à droite, comme sur le web (ADR-0030) ;
  « version local » dans « Mesura Temporis dev ».
- Le serveur expose le numéro du dernier APK publié. Avec du réseau, si ce
  numéro est plus élevé que le sien, le mobile affiche « Une nouvelle version
  de Mesura Temporis est disponible ({v}). » et un lien « Télécharger ». Rien
  n'est bloqué ; une ancienne version n'est jamais refusée.
- Pas de comparaison en « version local », ni tant qu'aucun APK n'est publié.

## Conséquences

- Une version qui change le mobile ajoute deux étapes au déploiement :
  construire l'APK, puis le déposer sur le serveur (`INSTALL.md`).
- L'installation demande d'autoriser les « sources inconnues » sur le
  téléphone.
- La perte de la clé de signature oblige chaque Utilisateur à désinstaller puis
  réinstaller l'application.
- Le Play Store reste possible plus tard, avec un nouvel ADR.
- Le hors ligne fera l'objet d'une phase et d'un ADR distincts (ADR-0004).

> Rappel : un ADR accepté n'est jamais modifié de sa propre initiative. Pour le
> faire évoluer, on propose un nouvel ADR et on attend une validation explicite.
