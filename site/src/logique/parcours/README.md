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
