# Créer une leçon guidée

Le parcours garde l’identifiant du catalogue, les fiches de grammaire, le dialogue et le journal. Le test de dispense et les révisions utilisent toujours les données du catalogue. Les leçons absentes du registre continuent à utiliser le parcours classique.

1. Prendre le dialogue, les règles et les objectifs dans `contenu/lecons-grammaire-n4.txt` ou `-n5.txt`. Conserver les identifiants. Réserver les questions de rappel aux révisions différées.
2. Ajouter un fichier par leçon comme `g4-1.ts`, conforme à `Pilote` dans `format.ts`. Alterner explications, exemples et questions. Prévoir une autre situation pour chaque reprise de mini-test. Les erreurs donnent lieu à un retour ciblé avec `selon`. L’apprenant répond toujours à une question, y compris pour les prérequis.
3. Chaque exemple japonais reste en texte brut. Dans les explications, utiliser *mot* pour la première couleur, ~mot~ pour la seconde et ｛行|い｝ pour une lecture. Les clés du lexique sont reconnues du groupe le plus long au plus court. Inclure les tuiles, les formes fléchies, les répliques et les variantes. Donner la lecture phonétique des particules.
4. Numéroter les choix et les répliques de preuve à partir de zéro. Un onglet couvre deux répliques. Éviter les titres qui dévoilent la réponse. Terminer par les constructions qui réalisent l’objectif annoncé. Prévoir chaque ordre de mots naturel dans les variantes.
5. Enregistrer la leçon dans `moteur.ts` et inscrire ses repères audio en secondes dans `catalogue.ts`. Mesurer les silences du MP3 avec ffmpeg et vérifier chaque frontière, y compris après un changement de vitesse. Les pauses à l’intérieur d’une réplique ne sont pas des frontières.
6. Lancer VOICEVOX Nemo en local puis `python3 -I contenu/sons_parcours.py` depuis la racine. Vérifier les lectures annoncées par le moteur. Le script réutilise les prises existantes, regroupe les mots communs et actualise l’index. Les banques sont mises en cache à la première ouverture du parcours.
7. Actualiser le périmètre dans `site/tests/parcours-riches.test.ts`. Exécuter `python3 -I contenu/verifier.py`, puis dans `site`, `npm test` et `CHEMIN_SITE=/jlpt/ npm run build`. Vérifier le parcours complet, la reprise après interruption, les erreurs, le bilan et le mode libre.

Les clés locales comprennent la page et le rang de chaque question. Si une leçon publiée change d’ordre, prévoir la migration de sa place ou une nouvelle version de parcours. Ne jamais effacer les résultats du journal.

## Relecture pédagogique des exercices

Avant de publier une leçon, essayer de réussir chaque question sans comprendre la règle. Si un raccourci suffit, réécrire la question et sa reprise.

- **Conjugaison.** Donner le verbe de départ et faire produire sa forme entière au clavier, y compris le radical. Accepter le japonais en kana et en kanji, les variantes valides, la conversion du clavier japonais et les lettres latines (« tabete » donne たべて). Utiliser un autre verbe dans le modèle visible. Dans un QCM, éviter qu’une seule option porte la terminaison annoncée.
- **Intention.** Préciser qui agit, à qui on parle et ce qu’on veut obtenir. Demander la permission de prendre une photo et demander à quelqu’un de prendre la photo sont deux situations différentes.
- **Écoute.** Garder les mêmes personnes, le même sujet et le même vocabulaire dans les choix. Faire varier la permission, la contrainte, la négation ou les rôles. Vérifier que le mot « silence » seul ne permet pas de trouver la réponse. Le titre reste neutre. La correction cite la réplique et explique la forme décisive.
- **Corrigés d’écoute.** Sur la page Compréhension, chaque réponse est enregistrée aussitôt puis la question suivante s’affiche, sans verdict ni corrigé. Les variantes des questions ratées (`g5-1`, `g4-1`, `g4-21`) passent avant les corrigés, car elles portent souvent sur la même réplique : une bonne réponse ne peut pas venir du souvenir de la correction. Les corrigés complets arrivent ensemble sur la page des résultats, avec la réécoute de chaque réplique. Ceux des questions ratées sont ouverts. La position se déduit des réponses (`aRepondre` dans `format.ts`). Cet ordre dispense de vérifier les répliques communes, mais l’énoncé d’une question ne doit pas répondre à une autre. `tests/corriges-ecoute.test.ts` contrôle tous les chapitres.
- **Construction.** Afficher la consigne en français et les morceaux en japonais, sans traduction individuelle avant validation. Réserver les aides qui donnent le sens à l’explication et au corrigé.
- **Présentation.** Les couleurs, les longueurs des cases et les exemples ne doivent pas révéler la réponse. Les traductions superposées ont un fond opaque de jour comme de nuit.
- **Après une erreur.** Faire réutiliser la règle sur un autre verbe ou dans une nouvelle situation. Conserver le résultat du premier essai.

## Corrections

Une correction s’adresse à quelqu’un qui ne savait pas : d’abord ce que la phrase veut dire, ensuite la règle, enfin ce qui fait que chaque choix va ou ne va pas. `Correction`, dans `ecrans/journee/Pratique.tsx`, affiche toujours les mêmes parties dans le même ordre :

1. Ta réponse, avec l’explication de l’erreur quand elle est prévue (`faux` ou `retour`).
2. La bonne réponse.
3. Dans le dialogue, pour une question d’écoute : la réplique et sa traduction.
4. La règle, reprise de `lecons-grammaire.json`. Sa construction n’est pas montrée, car ses exemples peuvent donner la réponse d’une question suivante.
5. Pourquoi.
6. Ne confonds pas, après une erreur. Pour un choix entre des phrases japonaises, cette partie devient « Les autres choix », repliés.

Pour les chapitres assemblés, les explications sont dans `corriges-n4.txt` et `corriges-n5.txt`, un bloc par règle :

- `clavier`, `reprise` : les deux formes à écrire. Dire ce que la phrase exprime, puis comment la forme se fabrique.
- `mini-test`, `ordre`, `finale` : les trois phrases à construire. Dire pourquoi les morceaux vont dans cet ordre.
- `piège` et `situation`, chacun avec `juste`, `faux` et `autre` : le premier et le second choix entre des phrases. Commencer par la traduction entre guillemets, ou par « Cette phrase ne se dit pas. » Relier ensuite la raison à la situation de la question.

`ateliers.py` et `tests/corrections-lecons.test.ts` refusent une explication de moins de 60 caractères et un choix sans traduction ni raison.

## Séances de grammaire N5 et N4

Chaque mini-test clôt une séance avec son propre bilan. Le dialogue, les questions d’écoute et les constructions finales constituent la dernière séance. Le journal conserve la clé du chapitre pour le test de dispense et les anciens résultats. Une séance terminée ajoute une entrée de la forme `lecon:g4-2/1`. Une fois toutes les séances faites, le chapitre est marqué terminé. Garder les clés et l’ordre des séances publiées ou prévoir une migration.

`g5-1`, `g4-1` et `g4-21` gardent leurs pages écrites à la main. Pour les autres chapitres, modifier les sources dans `contenu`. Chaque fichier ci-dessous existe pour les deux niveaux, avec `-n5` à la place de `-n4`.

- `chapitres-n4.txt` donne un objectif concret et les trois moments du dialogue.
- `modeles-n4.txt` contient les deux ou trois exemples de la première page. Ils montrent la formation avec d’autres verbes que ceux demandés. Quand deux formes se font concurrence (それで et それに, まで et までに, 間 et 間に), les deux restent visibles et l’élève doit trancher.
- `ateliers-n4.txt` contient la consigne au clavier, la réponse entre crochets, sa lecture suivie des autres réponses justes, puis les tuiles du mini-test et leurs autres ordres.
- `reprises-n4.txt` donne la seconde question au clavier et l’intention du contraste grammatical.
- `contrastes-n4.txt` propose une autre situation pour la reprise de ce contraste.
- `nuances-n4.txt` ajoute à ces deux questions un troisième choix, faux pour une raison nette. Il garde le rang 2 dans `choix`, car une réponse enregistrée est un rang. `ordre` ne mélange que l’affichage.
- `corriges-n4.txt` contient toutes les explications de ces exercices, règle par règle. Voir « Corrections ».
- `finales-n4.txt` contient les constructions de la dernière séance. Ensemble, elles racontent l’objectif annoncé.
- `intrus-n4.txt` ajoute un morceau en trop à une construction finale. La phrase faite avec lui doit être fausse, sans discussion possible. Écarter par exemple います pour `te-aru` et より pour `hodo-nai`.
- `ateliers-ecoute-n4.txt` indique la réplique à partir de 1, la question, la bonne réponse, deux interprétations concurrentes et l’indice décisif.
- `lexique-n4.txt` associe forme écrite, lecture et sens. Une tuile composée conserve les lectures de ses mots. Quand une suite de kana change de sens selon ses voisins, ajouter une condition dans `moteur.ts`.

Particularités utiles au N5, prévues par `contenu/ateliers.py` :

- `exemples-n5.txt`, facultatif, remplace les exemples de la fiche sur la page des formulations, quand ceux de la fiche donnent une réponse.
- `*` dans le champ des autres ordres accepte toutes les permutations des morceaux, le dernier restant à sa place. À réserver aux phrases où tous ces ordres sont naturels.
- Une clé `g5-8:から` dans le lexique remplace le sens du mot dans ce seul chapitre.
- Un exemple de la fiche contenu dans une bonne réponse est retiré de la page au N5.

Les repères audio du N5 ont été calculés en synthétisant de nouveau chaque réplique avec Nemo et en additionnant les durées. La même méthode retrouve ceux de `g5-1` à 0,01 s près.

La première ligne de chaque fichier rappelle l’ordre des champs. La reprise du mini-test à construire vient de l’exercice `ordre` de `lecons-grammaire-n4.txt`.

Après une modification, lancer dans l’ordre `lectures.py` (avec sudachi, voir son en-tête), `lecons_grammaire.py`, `ateliers.py`, puis `sons_parcours.py` avec Nemo. Relire les lignes nouvelles de `lectures.json` et les lectures annoncées par Nemo. L’assemblage s’arrête si un exemple ou une question au clavier donne déjà une phrase du mini-test.

Au bilan, une réussite après erreur demande une autre question : la variante du mini-test, à son premier essai. La même question refaite après la correction donne « Corrigé, à revoir ». Elle quitte la liste à retravailler sans compter comme réussie.

`rappel` et `produire`, dans `lecons-grammaire-n4.txt` et `lecons-grammaire-n5.txt`, sont réservés aux révisions. Le premier rappel d’une règle est une phrase à écrire. Raté, il laisse la place à l’autre phrase à une révision d’un autre jour, et ainsi de suite jusqu’à une réussite écrite. Aucune des deux ne doit recopier une phrase de la leçon.

Quand la consigne laisse plusieurs réponses naturelles, les accepter toutes ou nommer la construction attendue. Ne jamais compter comme fausse une phrase japonaise juste qui répond à la demande.

- **Écritures.** `graphies.ts` déduit des réponses prévues leurs autres écritures : kanji ou kana groupe par groupe, 8時 pour 八時, 頃, 事, 出来, 時, 後, 綺麗. N’écrire dans les sources que la forme en kanji, sa lecture en kana et les autres formulations. Un kanji de même son mais d’un autre mot (飼って pour 買って) reste faux.
- **Formulations.** Écrire chaque autre réponse en kanji et en kana dans `ateliers` et `reprises`. Dans `produire` et `rappel`, écrire chaque réponse avec ses lectures (｛食|た｝べた) : les kana et les mélanges en sont déduits. Un autre kanji du même mot s’ajoute comme une réponse de plus (｛見|み｝たくない / ｛観|み｝たくない) et n’est pas montré au corrigé. Sans registre imposé, accepter la forme polie et la forme familière.
- **Construction imposée.** Si une autre tournure juste ferait manquer la règle, la consigne la cite ou l’écarte (« avec に, sans ため »), sans donner la forme à produire.

## Champ de saisie

`ChampJaponais.tsx` est le seul champ des phrases à écrire, dans les leçons guidées et dans les révisions N5 et N4. Il prend la place du trou, et les lectures des autres mots restent affichées. Les lettres latines deviennent des hiragana pendant la frappe, sauf quand un clavier compose. Entrée ne valide ni une conversion du clavier japonais, ni une touche restée enfoncée. Une lettre restée latine est signalée sans être notée. Un kanji inattendu est une réponse, donc une erreur. Les productions sans `ecritures` (N3) gardent leur champ séparé en hiragana.

`tests/reponses-valides.test.ts` garde pour chaque cas des réponses à accepter et des réponses à refuser.

`versionParcours` dans `reprise.ts` numérote les places locales. L’augmenter si l’ordre ou le sens des questions change. Le nombre de séances dans `catalogue.ts` permet de conclure un chapitre dont les séances ont été finies sur plusieurs appareils.

## Conjugaisons N5

Les modules `g5-17.ts`, `g5-18.ts` et `g5-19.ts` complètent les ateliers lors du chargement. Chaque mini-test termine une séance. Une règle peut désormais occuper plusieurs séances. Expliquer chaque changement de kana avant de le demander, puis choisir un autre verbe pour la reprise.

Dans `catalogue.ts`, `ordreSeances` donne les identifiants dans l’ordre pédagogique. Les liens et le journal utilisent ces identifiants stables. Pour ces trois chapitres, le dialogue garde l’identifiant 3. La migration de la version 5 à la version 6 conserve la position et les réponses dans les séances inchangées. Les séances réécrites reprennent au début et le journal reste intact.

## Traductions en contexte

Les fichiers `groupes-n4.ts` et `groupes-n5.ts` associent une expression à son sens dans une leçon. Chaque entrée donne le texte japonais, sa lecture phonétique, le sens en français et une courte explication. Pour les lectures dans l’explication, employer la notation `｛混|こ｝む`. Deux champs facultatifs permettent de préciser ce qui doit figurer juste avant et juste après l’expression.

Dans « Un anniversaire », 母に signifie « de ma mère » devant 時計をもらいました et « à ma mère » devant 花をあげます. Les deux entrées partagent leur son. Le moteur réunit des mots entiers du lexique sans franchir la ponctuation. À position égale, il préfère l’expression la plus longue, puis le contexte le plus précis.

Pendant un exercice, la bulle propose l’écoute des morceaux. Le sens de la construction et son explication deviennent accessibles dans le corrigé. Les mots isolés gardent leur fonctionnement habituel.

Après un changement, régénérer les banques avec `python3 -I contenu/sons_parcours.py` puis vérifier les exemples réels et les interactions avec les tests `groupes.test.ts` et `traductions-parcours.test.ts`.
