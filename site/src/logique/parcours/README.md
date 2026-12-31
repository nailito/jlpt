# Créer une leçon guidée

Le parcours garde l’identifiant du catalogue, les fiches de grammaire, le dialogue et le journal. Le test de dispense et les révisions utilisent toujours les données du catalogue. Les leçons absentes du registre continuent à utiliser le parcours classique.

1. Prendre le dialogue, les règles et les objectifs dans `contenu/lecons-grammaire-n4.txt`. Conserver les identifiants. Réserver les questions de rappel aux révisions différées.
2. Ajouter un fichier par leçon comme `g4-1.ts`, conforme à `Pilote` dans `format.ts`. Alterner explications, exemples et questions. Prévoir une autre situation pour chaque reprise de mini-test. Les erreurs donnent lieu à un retour ciblé avec `selon`. L’apprenant répond toujours à une question, y compris pour les prérequis.
3. Chaque exemple japonais reste en texte brut. Dans les explications, utiliser *mot* pour la première couleur, ~mot~ pour la seconde et ｛行|い｝ pour une lecture. Les clés du lexique sont reconnues du groupe le plus long au plus court. Inclure les tuiles, les formes fléchies, les répliques et les variantes. Donner la lecture phonétique des particules.
4. Numéroter les choix et les répliques de preuve à partir de zéro. Un onglet couvre deux répliques. Éviter les titres qui dévoilent la réponse. Terminer par les constructions qui réalisent l’objectif annoncé. Prévoir chaque ordre de mots naturel dans les variantes.
5. Enregistrer la leçon dans `moteur.ts` et inscrire ses repères audio en secondes dans `catalogue.ts`. Mesurer les silences du MP3 avec ffmpeg et vérifier chaque frontière, y compris après un changement de vitesse. Les pauses à l’intérieur d’une réplique ne sont pas des frontières.
6. Lancer VOICEVOX Nemo en local puis `python3 -I contenu/sons_parcours.py` depuis la racine. Vérifier les lectures annoncées par le moteur. Le script réutilise les prises existantes, regroupe les mots communs et actualise l’index. Les banques sont mises en cache à la première ouverture du parcours.
7. Actualiser le périmètre dans `site/tests/parcours-riches.test.ts`. Exécuter `python3 -I contenu/verifier.py`, puis dans `site`, `npm test` et `CHEMIN_SITE=/jlpt/ npm run build`. Vérifier le parcours complet, la reprise après interruption, les erreurs, le bilan et le mode libre.

Les clés locales comprennent la page et le rang de chaque question. Si une leçon publiée change d’ordre, prévoir la migration de sa place ou une nouvelle version de parcours. Ne jamais effacer les résultats du journal.

## Relecture pédagogique des exercices

Avant de publier une leçon, essayer de réussir chaque question sans comprendre la règle. Si un raccourci suffit, réécrire la question et sa reprise.

- **Conjugaison.** Donner le verbe de départ et faire produire sa forme entière au clavier, y compris le radical. Accepter le japonais en kana et en kanji, les variantes valides et la conversion du clavier japonais. Utiliser un autre verbe dans le modèle visible. Dans un QCM, éviter qu’une seule option porte la terminaison annoncée.
- **Intention.** Préciser qui agit, à qui on parle et ce qu’on veut obtenir. Demander la permission de prendre une photo et demander à quelqu’un de prendre la photo sont deux situations différentes.
- **Écoute.** Garder les mêmes personnes, le même sujet et le même vocabulaire dans les choix. Faire varier la permission, la contrainte, la négation ou les rôles. Vérifier que le mot « silence » seul ne permet pas de trouver la réponse. Le titre reste neutre. La correction cite la réplique et explique la forme décisive.
- **Construction.** Afficher la consigne en français et les morceaux en japonais, sans traduction individuelle avant validation. Réserver les aides qui donnent le sens à l’explication et au corrigé.
- **Présentation.** Les couleurs, les longueurs des cases et les exemples ne doivent pas révéler la réponse. Les traductions superposées ont un fond opaque de jour comme de nuit.
- **Après une erreur.** Faire réutiliser la règle sur un autre verbe ou dans une nouvelle situation. Conserver le résultat du premier essai.

## Séances de grammaire N4

Chaque mini-test clôt une séance avec son propre bilan. Le dialogue, les questions d’écoute et les constructions finales constituent la dernière séance. Le journal conserve la clé du chapitre pour le test de dispense et les anciens résultats. Une séance terminée ajoute une entrée de la forme `lecon:g4-2/1`. Une fois toutes les séances faites, le chapitre est marqué terminé. Garder les clés et l’ordre des séances publiées ou prévoir une migration.

Les deux pilotes gardent leurs pages écrites à la main. Pour les autres chapitres, modifier les sources dans `contenu`.

- `chapitres-n4.txt` donne un objectif concret et les trois moments du dialogue.
- `ateliers-n4.txt` contient la consigne au clavier, la réponse entre crochets, sa lecture et les tuiles du mini-test.
- `reprises-n4.txt` propose une seconde situation et précise l’intention du contraste grammatical.
- `ateliers-ecoute-n4.txt` indique la réplique à partir de 1, la question, la bonne réponse, deux interprétations concurrentes et l’indice décisif.
- `lexique-n4.txt` associe forme écrite, lecture et sens. Une tuile composée conserve les lectures de ses mots.

Après une modification, lancer `python3 -I contenu/ateliers_n4.py` puis `python3 -I contenu/sons_parcours.py` avec Nemo. Le premier assemble les exercices avec les fiches de grammaire dans `ateliers.json`. Vérifier que le premier exemple ne donne pas la forme à saisir et que les autres formes naturelles sont acceptées.
