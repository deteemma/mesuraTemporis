# ADR-0032 — Mot de passe temporaire saisi par l'Administrateur, 8 caractères au moins

- **Statut** : accepté (validé par la responsable fonctionnelle le 2026-12-27)
- **Date** : 2026-12-27
- **Modifie** : ADR-0018 (points « Compte initial » et « Création »), ADR-0025 (dernier point de la décision)

## Contexte

L'audit du socle du 27.12.2026 a conduit la responsable fonctionnelle à demander
une longueur minimale de 8 caractères pour les mots de passe. Or l'ADR-0018 donne
au nouveau compte un mot de passe temporaire égal à son Login, et `admin` au
Compte initial. Ces valeurs peuvent être trop courtes, et elles se devinent.

Options envisagées : garder la règle de l'ADR-0018 sans longueur minimale, ou
faire saisir le mot de passe temporaire par l'Administrateur, comme dans ACTA.
La responsable fonctionnelle a retenu la seconde le 27.12.2026.

## Décision

- **Longueur** : tout nouveau mot de passe fait au moins 8 caractères. Ceux déjà
  choisis restent valables.
- **Création d'un Utilisateur** : l'Administrateur saisit le mot de passe
  temporaire, obligatoire, dans l'écran Utilisateurs. Il le communique à la
  personne, qui le change à sa première connexion.
- **Refus** : un mot de passe temporaire absent ou trop court est refusé avec le
  Code d'erreur `MOT_DE_PASSE_TEMPORAIRE_INVALIDE`, traduit dans les quatre langues.
- **Compte initial** : à l'installation, le script du socle génère un mot de passe
  temporaire au hasard et l'affiche une seule fois. Il n'est enregistré nulle part
  en clair.

## Conséquences

- Le mot de passe du Compte initial n'est plus connu de tous avant la première
  connexion.
- S'il n'a pas été noté, il se redéfinit dans la console d'administration de
  Keycloak.
- Une installation existante n'est pas touchée : le Compte initial n'est créé
  qu'avec le realm (ADR-0025).
- Le socle doit être à jour avant d'installer cette version de l'application.

> Rappel : un ADR accepté n'est jamais modifié de sa propre initiative. Pour le
> faire évoluer, on propose un nouvel ADR et on attend une validation explicite.
