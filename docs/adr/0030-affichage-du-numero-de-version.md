# ADR-0030 — Affichage du numéro de version installé

- **Statut** : accepté
- **Date** : 2026-11-29
- **S'écarte de** : la source (conversion à l'identique, ADR-0020), qui n'affiche aucun numéro de version

## Contexte

La responsable fonctionnelle souhaite voir, dans la fenêtre de l'application, quelle version est installée. Le seul numéro de version fiable est l'étiquette de publication (`v1.2.0`, ADR-0009), qui nomme l'image déployée par `deployer.sh`. Une application construite sur un poste de développement n'a pas de numéro : sa version est « local ».

## Décision

- **Emplacement** : en haut à droite de l'application, sur tous les écrans et toutes les tailles d'écran (téléphone compris).
- **Libellé** : « version x », où x est le numéro complet de l'étiquette sans le « v » (ex. « version 1.2.0 »). Le mot « version » est traduit dans la langue choisie.
- **Version construite sur le poste** : « version local ».
- **Qui le voit** : tout Utilisateur connecté. La page de connexion (Keycloak) n'est pas concernée.
- **Aspect** : petit texte gris discret, non cliquable.
- **Source du numéro** : gravé dans l'image au moment de sa construction depuis l'étiquette, de sorte que le numéro affiché est toujours celui de l'image qui tourne.

## Conséquences

- L'application n'est plus identique à la source sur ce point.
- Le numéro affiché ne peut pas diverger de l'image réellement déployée.
- L'application mobile n'est pas concernée.

> Rappel : un ADR accepté n'est jamais modifié de sa propre initiative. Pour le
> faire évoluer, on propose un nouvel ADR et on attend une validation explicite.
