# Carnet Feelgood
Carnet de charges des cours WOD et HYROX : https://pierrofil.github.io/carnet-feelgood/ (publié depuis `main`).
Une page web installable, sans compte ni serveur : les données restent sur le téléphone.

## Fichiers
- `index.html` : styles et structure. `appli.js` : écrans, saisie, trophées, sauvegarde. `lecture.js` : lit le texte du coach et en tire charges, répétitions et score.
- `programme.json` : la semaine en ligne et la précédente. Les suivantes n'y sont jamais.
- `sw.js` : fonctionnement sans connexion. `outils/version.py` y change le nom du cache.
- `outils/verifier.js LUNDI` : contrôle le programme avant mise en ligne.
- `outils/excel_vers_programme.py classeur.xlsx programme.json AAAA-MM-JJ` : prépare la semaine depuis un fichier Excel.
- `outils/tests/lecture.js` : vérifie la lecture des séances.
- `outils/tests/essai.py` : rejoue un mois d'utilisation, avec un programme inventé.

## Changer l'appli
1. Modifier, ajouter un test pour chaque nouveauté, lancer `node outils/tests/lecture.js` et `python3 outils/tests/essai.py` et regarder les captures.
2. Lancer `python3 outils/version.py`, compléter `JOURNAL.md`.

## Règles
- Une séance n'apparaît que le jour même. Les jours passés de la semaine et de la précédente restent accessibles pour noter ses charges.
- Une séance en % prend le record noté dans « Mes records », ou le dernier test s'il est plus récent (moyenne Epley / Brzycki, au kilo près, avec un arrondi à 2,5 kg proposé).
- Deux valeurs (22/15, 15/12 Cal, 60/50cm) : toujours hommes / femmes.
- Simple avant tout : toucher la séance du jour, la lire, noter ses charges, gagner son trophée. Aucune étape en plus, pas d'explications sur le RPE ni de sources dans l'appli.
- Données : clé `carnet-feelgood` du stockage local. Toujours relire les anciennes ; un champ nouveau peut manquer. Un trophée gagné ne se perd pas. `histo` garde la date de chaque changement de « Mes records ».
- Aucun trophée ni rappel ne pousse à s'entraîner tous les jours ; le repos est valorisé.
- Français simple, tutoiement. Couleurs et logo de la salle.
- Dépôt public : aucun nom de personne, aucune donnée personnelle, ni notes coach, ni semaines à venir.
