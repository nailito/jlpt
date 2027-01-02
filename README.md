# JLPT

Entraînement au JLPT pour un petit groupe d'amis, du N5 au N3. Créer un compte demande le code d'invitation.

**État au 26 décembre 2026 :** étapes 1 à 4 faites, site en ligne : https://nailito.github.io/jlpt/. Leçons de kanji et de vocabulaire faites. Leçons de grammaire faites. Examen blanc N4 et N3 fait.

## Lancer le site

```bash
cd site && npm install && npm run dev
```

## Vérifier

```bash
cd site && npm test && npm run build
```

## Refaire le contenu

```bash
sh contenu/telecharger.sh
python3 -I contenu/preparer.py
uv run --with sudachipy --with sudachidict_core python contenu/lectures.py
python3 -I contenu/questions.py
python3 -I contenu/textes_fr.py
python3 -I contenu/lecons.py
python3 -I contenu/synonymes.py
python3 -I contenu/homographes.py
python3 -I contenu/lecons_grammaire.py
uv run --with sudachipy==0.7.0 --with sudachidict_core==20261015 python contenu/cartographier.py
python3 -I contenu/audio.py
uv run --with numpy python contenu/sons_mots.py
python3 -I contenu/verifier.py
```

Le script `contenu/cartographier.py` associe chaque phrase de grammaire aux mots du dictionnaire. Il lit les textes utilisés par le site avec Node 24, puis les analyse avec Sudachi. Relancer la commande après une modification des dialogues, des exemples, des phrases de révision ou des entrées du lexique (identifiant, écriture, lecture, niveau ou statut d’affixe). L’option `--verifier` compare le résultat au fichier versionné sans le modifier.

Dans `site/src/donnees/lexique-grammaire.json`, les révisions sont indexées par question, les productions écrites par règle et les dialogues et exemples par chapitre puis par rang. Une liste vide signifie que l’analyse n’a identifié aucun mot avec assez de certitude. La présence d’un mot ne préjuge ni de sa maîtrise par l’élève ni de son rôle comme prérequis. Les phrases à trous sont analysées telles que l’élève les voit, sans la réponse. Les tests de niveau, les examens et les dialogues inédits d’évaluation sont exclus.

Les phrases d'exemple des mots viennent de `contenu/phrases.txt`, écrites pour ce site, puis de Tatoeba pour les autres mots. Quand une phrase de Tatoeba est fausse ou mal choisie, en écrire une dans `phrases.txt`. Les mots de base et les mots courants du N3 oubliés par la liste d'origine sont au début de `preparer.py` : pour en ajouter un, écrire aussi son sens dans `traductions.json` et sa phrase dans `phrases.txt`.

`contenu/ecritures.txt` dit comment chaque mot est montré : 沢山 s'écrit d'habitude en hiragana, le site montre donc たくさん, ne demande que son sens, et ne dit « S'écrit parfois 沢山 » qu'après la réponse. `preparer.py` s'arrête quand le dictionnaire signale un mot (d'habitude en hiragana, écriture rare, kanji hors de la liste officielle) et qu'aucune décision n'est écrite dans ce fichier. `verifier.py` empêche la mise en ligne si un de ces mots revient en kanji dans une question, une phrase ou une explication. Ne pas changer l'identifiant d'un mot (`沢山|たくさん`) : la progression y est attachée.

« Signaler cette question » sert à montrer une question pour en discuter. Elle reste dans les exercices et compte comme les autres. Le site garde la réponse choisie et les choix, et la liste est en bas de Progrès > Carnet d'erreurs. `python3 -I contenu/signalements.py` affiche les dernières. Il lit la fonction `signalements` de `supabase/schema.sql`, ouverte sans compte : elle donne la question, la réponse et la date, jamais la personne.

`contenu/questions-mots-n3.txt` donne une question d'entraînement à chacun des 1 518 mots N3 qui n'en avaient pas, `contenu/questions-mots-n4.txt` aux 611 mots N4, et `contenu/questions-mots-n5.txt` aux 173 mots N5 (plus deux mots N3). Même format que `questions.txt` : une seule réponse possible, et une raison pour chaque mauvais choix. Au N4, les choix sont montrés en kana : deux choix ne doivent pas se prononcer pareil.

Le test de niveau tire 24 questions, 12 pour chacun des deux niveaux testés (12 en tout quand on vise le N5), parmi les 360 de `contenu/test.txt` et `contenu/test-n5.txt` à `test-n3.txt`. Garder dix questions de réserve pour chaque place du test.

Dans le test et à l'entraînement, sauf à l'écoute, les kanji sont aidés comme dans les [sujets d'exemple officiels](https://www.jlpt.jp/samples/sample2018/pdf/N5G.pdf) : au N5, vocabulaire en kana avec des espaces entre les mots, sauf le mot testé, et lecture au-dessus de tous les kanji en grammaire et dans les textes ; au N4, seuls les kanji les plus courants restent sans aide ; au N3, ceux du N5 et du N4. `verifier.py` le contrôle. Dans le test, l'aide est écrite dans les fichiers. À l'entraînement, `lectures.py` la prépare dans `lectures.json` et `questions.py` l'ajoute : relire les lignes nouvelles, et mettre les corrections dans `lectures-corrections.json`. Une lecture écrite dans la question elle-même, comme `｛値|ね｝`, passe avant celle de `lectures.py`. À l'écoute, `lectures.py` s'occupe seulement de ce qui s'affiche après la réponse : le dialogue écrit et la correction. Ces lectures ne changent pas l'audio. Les corrections des autres exercices ont les mêmes lectures, y compris au test. Dans les fiches et les leçons de grammaire, tous les kanji ont la leur, à tous les niveaux : celles des phrases sont écrites dans les fichiers, `lectures.py` prépare celles du japonais cité en français.

Dans les questions de kanji (lecture et écriture), les mauvais choix sont construits pour qu'on ne puisse pas trouver sans savoir : la bonne réponse ne doit être ni la plus proche des autres choix, ni la plus éloignée, plus souvent que par hasard. `questions.py` les fabrique pour l'entraînement, `test*.txt` contient ceux du test, écrits à la main. Au N5 et au N4, l'examen demande surtout des mots d'un seul kanji, souvent conjugués ou avec un compteur (山, 四時, 港, 切る) : leurs mauvais choix sont écrits à la main dans `kanji-n5.txt` et `kanji-n4.txt`, à la forme du dictionnaire, et `questions.py` les met à la forme de la phrase d'exemple. `verifier.py` refuse le contenu si l'une de ces deux astuces réussit plus de 35 fois sur 100, ou si on trouve aussi souvent en écartant les kanji que le site n'enseigne pas, et `tri.test.ts` contrôle la même chose pour le tri et les révisions.

Les textes et dialogues d'entraînement sont dans `contenu/lecture-n5.txt`, `n4` et `n3`, et dans `contenu/ecoute-n5.txt`, `n4` et `n3`. Le format est décrit au début de chaque fichier. Pour « Comprendre ce qu’il faut faire » (`ecoute_tache`), « Comprendre un détail » (`ecoute_points`) et « Comprendre l’idée générale » (`ecoute_generale`), la correction (`site/src/ecrans/CorrectionEcoute.tsx`) a toujours le même ordre : les deux réponses et leur sens, la question, les phrases clés du dialogue, pourquoi, les autres choix, puis tout le dialogue. « Réponse rapide » (`ecoute_reponse`) et « Que dire ? » (`ecoute_expression`) suivent le même ordre, avec la phrase entendue ou la situation à la place de la question ; les traductions viennent de `contenu/textes-fr.txt`. Les questions sur un texte à lire, et celles du test de niveau (lecture et écoute), ont la même correction, avec les phrases clés ; dans un texte, elles sont aussi surlignées. En visant le N4, le site propose ceux du N5 d'abord, partie par partie : ceux du N4 arrivent quand le test de niveau est réussi au N5 pour cette partie, ou après 7 bonnes réponses sur les 10 dernières.

Les dictées (`ecoute_dictee`) sont dans `contenu/dictee.txt` : on écoute une phrase, puis on la recompose avec ses morceaux, plus un ou deux morceaux en trop qui lui ressemblent (四日 et 八日). Seule la phrase entendue est juste. Elles viennent dans l’épreuve Écoute, mais ne comptent pas dans « prêt ou non » : cet exercice n’est pas au JLPT.

« Pas d’écoute pendant 15 min », sous chaque exercice d’écoute, met l’écoute en pause sur cet appareil (`site/src/logique/pauseEcoute.ts`). Rien n’est noté : les questions reviennent après. Les examens blancs n’ont pas ce bouton, comme le vrai.

Les examens blancs suivent `PLAN`, dans `site/src/logique/examen.ts` : mêmes épreuves, mêmes durées et mêmes nombres de questions que le vrai, à peu près. Les questions de `contenu/examen-n5.txt`, `examen-n3.txt`, `examen-lecture-n3.txt`, `examen-n4.txt` et `examen-lecture-n4.txt` leur sont réservées : de quoi passer deux examens N5, quatre N3 et un N4 sans rien revoir. Le reste vient des questions d'entraînement, celles jamais vues d'abord. Pour ajouter un examen, compléter ces fichiers et changer `EXAMEN` dans `verifier.py`. L'écoute dure environ 20 minutes, moins que la vraie. Au N5, les textes et les dialogues viennent tous de l'entraînement.

Les livrets d'exemple officiels (2012 et 2018) viennent de jlpt.jp et appartiennent à leurs auteurs, la Fondation du Japon et JEES. `uv run --with pdfplumber --with pillow python contenu/livrets.py` les télécharge et les prépare dans `site/public/livrets/`. `uv run --with sudachipy --with sudachidict_core python contenu/livrets_explications.py 2018-n5` y ajoute les explications écrites dans `prive/livrets/explications/` (à relancer après `livrets.py`).

Chaque texte à lire et chaque dialogue est traduit dans `contenu/textes-fr.txt`, une ligne de français par ligne de japonais : la correction les montre l'un sous l'autre. Après avoir ajouté un texte, `python3 -I contenu/textes_fr.py --manque` montre ce qui reste à traduire. Quand le japonais change, `verifier.py` refuse le contenu tant que la traduction n'a pas été relue.

`audio.py` demande ffmpeg et le moteur VOICEVOX Nemo lancé. Il ne refait que les dialogues modifiés, et `verifier.py` refuse un audio qui ne correspond plus à son texte.

`sons_mots.py` donne une voix à chaque mot, dans `site/public/contenu/voix/` : un vrai enregistrement de Tofugu ou de Kanji alive quand il existe, sinon VOICEVOX Nemo. À lancer après avoir ajouté un mot, sinon `verifier.py` refuse le contenu. Il ne refait que les mots nouveaux. Les enregistrements à télécharger avant sont décrits au début du fichier. Pour écarter une prise qui sonne mal, l'ajouter à `ECARTES`.

Le paysage de l'accueil bouge grâce à de petites couches posées sur l'image. Après un changement d'une image `fuji-baie`, corriger les places dans `contenu/paysage.py`, puis lancer `uv run --with numpy --with pillow python contenu/paysage.py`.

Le N5 du site compte 104 kanji : ceux de l'ancienne liste officielle, que les livrets N5 de 2012 et 2018 suivent encore, et 元. `KANJI_N5`, dans `contenu/preparer.py`, ajoute ceux que le dictionnaire range ailleurs. Un mot N5 qui a un kanji plus difficile (冷蔵庫) montre sa lecture et ne demande que son sens, comme à l'examen : `lireDes`, dans `mots.json`, dit à partir de quel niveau visé la lecture est demandée (朝 et 便利 : 4). Au N4 et au N3, `lireDes` vaut 0 (lecture toujours montrée) seulement pour les mots dont un kanji n'est jamais demandé avant le N2 (挨拶, 雰囲気) : `lire_kanji`, dans `preparer.py`, les trouve. Les phrases d'exemple du N5 et de ces mots ont la lecture de leurs kanji (`phrase.lu`). `preparer.py` efface ces lectures : relancer ensuite `lectures.py`, puis `questions.py`. `verifier.py` contrôle que chaque mot a la même lecture dans sa phrase.

La liste d'origine oubliait des kanji que l'examen N3 demande (訓, 温, 雲) : 11 des 28 questions de kanji des livrets N3 de 2012 et 2018. Les 70 dernières leçons N3 ajoutent ces 282 kanji, marqués `ajoute` dans `kanji.json`. Leurs questions sont fabriquées à part, avec `RESSEMBLANCES_AJOUTS`, pour ne pas changer celles déjà relues.

Dans les leçons et les révisions, les mauvais choix sont du même thème que la réponse : 兄 se joue contre 姉, 弟 et 妹. Les familles de sens sont écrites à la main dans `site/src/logique/familles.ts`, avec les kanji à ne jamais mettre face à face parce que leurs sens se recouvrent. Un kanji ajouté à une leçon doit y avoir au moins trois voisins, sinon les tests échouent. Après un changement des familles ou des mots, lancer `python3 -I contenu/synonymes.py` : il cherche dans le dictionnaire les mots proches qui peuvent vouloir dire la même chose, pour ne pas poser une question avec deux bonnes réponses.

Les leçons viennent de `contenu/lecons-kanji.txt`. Leur numéro (`n5-1`) suit leur place dans le fichier et sert à retenir celles qui sont faites : ajouter une leçon seulement à la fin de son niveau, ne pas changer l'ordre. `lecons.py` prépare aussi dans `traits-mots.json` le tracé des kanji qui n'ont pas de leçon, pour retracer un mot raté : le relancer après avoir ajouté un mot, sinon `verifier.py` refuse le contenu.

Quand le test de niveau montre qu'un niveau est solide, la fin du test et la page Leçons proposent de chercher les leçons à sauter (`#/lecon/placement/kanji/5`, règles dans `site/src/logique/placement.ts`) : deux questions par leçon. Tout juste, la leçon est « Déjà su » et ses mots seront revérifiés une fois. À la première erreur, elle reste à faire, avant toutes les autres.

L'onglet Kana des leçons est une révision libre : il ne compte ni dans le test, ni dans les révisions, ni dans la page Progrès. Les kana ratés restent sur l'appareil. `lecons.py` prépare les tracés dans `kana.json`, `uv run --with numpy python contenu/sons_kana.py` les sons dans `sons-kana.json` (de vraies voix : la voix de l'appareil dit mal un son isolé), et les questions se fabriquent dans `site/src/logique/kana.ts`. Dans « Quel est ce mot ? », la lecture est écrite en petit sous chaque sens : la question vérifie qu'on lit le mot, pas qu'on devine d'où il vient.

Les phrases à trou sont dans `contenu/grammaire-n5.txt`, `n4.txt` et `n3.txt`. Sous chaque phrase, quatre lignes « > » : pourquoi le bon choix va ici, puis pourquoi chaque mauvais choix n'y va pas, dans le même ordre. Chacune dit ce que le choix veut dire, puis revient à la phrase. Dans les autres fichiers de questions, une ligne « > » sous le bon choix dit pourquoi il va, et la raison de chaque mauvais choix est écrite de la même façon. C'est fait pour tout le vocabulaire, du N5 au N3. Après « Quel mot complète la phrase ? », la correction suit toujours le même ordre (`site/src/ecrans/CorrectionMot.tsx`) : ta réponse si elle est fausse, le mot, sa phrase, un autre exemple, les autres choix. « Même sens » et « bien employer le mot » suivent le même ordre avec des phrases entières (`CorrectionPhrases`, même fichier) ; pour « bien employer le mot », le début d'une raison est la traduction de ce que la mauvaise phrase essaie de dire. La correction d'une phrase à trou de grammaire a la même forme, avec la règle à la place du mot (`CorrectionRegle.tsx`). Elles tirent tout de ces lignes : chacune commence donc par « le sens », puis « : » et la raison, et `verifier.py` le contrôle. Seule la raison du bon choix d'une question de grammaire peut commencer autrement. Une phrase à remettre en ordre a deux lignes sous sa traduction : « * », le sens des quatre morceaux dans l'ordre de la phrase, séparés par « / », et « > », comment trouver cet ordre (`CorrectionOrdre.tsx`). Un texte à trous a la même correction qu'une phrase à trou : une ligne « > » sous le bon choix, une raison par mauvais choix, et « = » donne seulement la traduction de la phrase.

Les raisons des exercices de kanji (lire un mot, l'écrire en kanji) ne s'écrivent pas à la main : `contenu/corrections_kanji.py` les fabrique, appelé par `questions.py`, test de niveau compris. Chacune dit ce que veut dire le mauvais choix, ou « Ce mot n'existe pas », puis d'où vient l'erreur : une lecture prise dans un autre mot, un son trop court, un kanji qui ressemble. `contenu/kanji-proches.txt` dit comment distinguer deux kanji proches (日 et 目) et corrige les sens que le dictionnaire français traduit mal. La correction (`CorrectionKanji`, dans `CorrectionMot.tsx`) suit le même ordre que pour un mot, avec en plus chaque kanji. Sa deuxième phrase est `exemple`, dans `mots.json` : `questions.py` la prend chez un autre mot, ou dans une phrase à trou. Environ un tiers des mots n'en ont pas.

Les leçons de grammaire sont dans `contenu/lecons-grammaire-n5.txt`, `n4.txt` et `n3.txt`. Leur numéro (`g5-1`) est écrit au début de chaque leçon : ne jamais le changer, mais on peut insérer une leçon où on veut, avec le numéro libre suivant. Chaque règle du niveau y a sa leçon, une seule. Les corrections reprennent son « quand », sa situation « dire » et ses exemples : ils doivent se comprendre sans avoir jamais vu la règle. Dans « dire », la bonne phrase et chaque mauvais choix ont leur explication : la traduction, puis pourquoi ça va ou non dans cette situation. La correction (`CorrectionDire.tsx`) montre les deux séparément : commencer par « la traduction. » entière, ou par « Cette phrase ne se dit pas. » Le format est décrit au début de `contenu/lecons_grammaire.py`. Après un changement de dialogue, relancer `contenu/audio.py`.

« Ma journée » (`g5-1`) a son propre parcours de 17 pages : contenu et questions dans `site/src/logique/journee.ts`, écrans dans `site/src/ecrans/journee/`. Son dialogue et son test « Déjà su » viennent toujours de `lecons-grammaire-n5.txt`. Après un changement de mot ou de phrase, lancer VOICEVOX Nemo puis `python3 -I contenu/sons_journee.py`.

Après le dialogue, l’élève découvre les mots et leurs expressions en contexte. Une question porte sur une expression tirée au sort après les cartes de vocabulaire. Pour chaque règle, `observer` décompose un passage du dialogue, `nuance` explique une différence d’usage et `produire` fait écrire une réponse avant la règle suivante. Les exercices mélangés terminent la leçon. Le bilan compte les premières tentatives de ces exercices.

Avant un nouveau chapitre guidé N5 ou N4, les mots du dialogue et des exemples sont présentés par groupes de cinq au maximum. Seuls les mots du niveau ou plus faciles dont le sens n’a jamais été trouvé sont demandés. Une leçon de kanji ou un niveau acquis ne dispense pas de ce test individuel. Les cartes de mots du bloc `grammaire` donnent la lecture et testent uniquement le sens. Les mots réussis passent en révision. Une séance commencée ou terminée garde le chapitre ouvert. Le test de dispense, les étapes libres et l’écoute restent accessibles directement.

Dans Leçons > Grammaire > Conjugaisons, une série libre comprend six verbes puis trois phrases à compléter. Le choix du prochain verbe dépend des erreurs par famille et par forme. Les 200 dernières tentatives sont conservées sur l’appareil, séparément par profil et par remise à zéro, sans enregistrer la saisie. Elles ne changent ni les leçons, ni les révisions, ni le test de niveau.

En révision, le QCM de grammaire privilégie la phrase qui contient le moins de mots encore inconnus. Le hasard départage les phrases à égalité. Un mot compte après une réponse juste sur son sens, une leçon de kanji validée qui le contient ou un niveau acquis au test. Savoir lire un mot ne suffit pas. Si tous les mots repérés pour la règle sont acquis, toutes les phrases reviennent dans le tirage. Le tri, les rappels écrits, le test de niveau et les examens gardent leur fonctionnement.

Le champ `rappel` est réservé à la première révision espacée d’une carte de grammaire à l’état `apprise`. Prévoir une situation différente, compréhensible sans la leçon. La saisie accepte les kana et les lettres latines. Écrire chaque variante recevable en hiragana dans les réponses et préciser dans la consigne le registre, le verbe ou la tournure à employer. Une erreur au rappel fait revenir la règle en QCM.

L'écriture d'un mot suit ce que la personne sait lire (`site/src/logique/ecriture.ts`) : きのう, puis 昨日 avec sa lecture au-dessus dès qu'elle l'a trouvée une fois, puis 昨日 seul quand elle l'a trouvée deux jours différents, dont une fois en l'écrivant. Une erreur ramène la lecture. Seules comptent les questions où la lecture est à trouver sans aide. Un appui sur un mot affiché seul montre sa lecture, et le mot revient le lendemain ; ces appuis restent sur l'appareil. Le test de niveau, les examens blancs et les livrets ne changent pas. Pour les phrases de vocabulaire N5 et N4, écrites en kana, `lectures.py` garde les kanji à côté (`avecKanji` dans `questions.json`, ‹昨日|きのう›).

La lecture d'un mot en kanji se demande d'abord avec quatre choix, puis s'écrit au clavier (`site/src/logique/lecture.ts`), dans les révisions et dans « Comment se lit le mot marqué ? ». Elle est à écrire dès que le mot est supposé su : lecture trouvée deux jours différents sans erreur, ou mot déclaré connu au tri ou par une leçon sautée. Deux lectures écrites ratées à la suite ramènent aux choix, jusqu'à deux nouveaux jours justes. « Je ne sais pas » compte comme une erreur. Restent en choix : les leçons, le test de niveau, les examens blancs, et les mots dont la lecture est donnée au niveau visé (`lireDes`). Chaque lecture écrite ajoute au journal une ligne `q:saisie:<mot>`, en plus de la note de la carte ou de la question : un sens raté n'efface donc pas une lecture juste.

Un mot en kanji n'est « acquis » dans Progrès que si sa lecture a été écrite depuis la dernière erreur. Ceux qui l'étaient par choix seuls ne le sont plus : ils reviennent pour une vérification écrite, entre 3 et 62 jours après le 1er janvier 2027 (ou après leur dernière réponse), pour ne pas tout redemander d'un coup.

La saisie accepte les hiragana, un clavier japonais ou les lettres latines, converties sur l'appareil. La lecture doit être exacte : おばさん n'est pas おばあさん. `AUTRES_LECTURES`, dans `lectures-mot.ts`, donne les autres lectures de même sens (明日 : あした, あす, みょうにち), relues à la main : en ajouter une seulement si elle est juste dans la phrase d'exemple du mot. Quand une écriture se lit autrement avec un autre sens (一日, 空), la phrase d'exemple s'affiche : `contenu/homographes.py` les trouve, à relancer après avoir ajouté un mot.

Un mot montré seul et un mot dans une phrase ne suivent pas la même règle. Seul, 四 se lit し ou よん : `LECTURES_SEUL` accepte les deux sur ses deux fiches, comme pour 七 et 九, et aucune phrase n'est montrée avant la réponse. N'y mettre une lecture que si une autre fiche a la même écriture et le même sens : ni よ (四時), ni とお pour 十 (il compte des objets), ni にん pour 人. Dans « Comment se lit le mot marqué ? », seule compte la lecture de ce qui est entre 【】 : 【四月】 se lit しがつ, 【四】ばん se lit よん. `LECTURES_SEUL` n'y sert jamais. `phraseIndice` marque de la même façon le mot dans la phrase montrée (三【人】), et la retire quand le mot n'y est que dans un composé, sauf pour un homographe ou un affixe. Les mauvais choix ne sont jamais une lecture acceptée.

« Pourquoi ces kanji ? » vient de `contenu/pourquoi-kanji.txt` : une ou deux phrases qui relient les kanji d'un mot à son sens, pour chaque mot écrit avec au moins deux kanji. Les règles d'écriture sont au début du fichier. Après avoir ajouté un mot, y écrire sa ligne, sinon `preparer.py` s'arrête. Une origine incertaine est dite, jamais inventée.

Une règle ratée met sa leçon en avant dans Leçons (`site/src/logique/lecon-ratee.ts`) : une erreur suffit si la leçon n'a jamais été faite, deux si elle l'a été. Une seule leçon à la fois, la plus facile. Finir la leçon, réussir son test, ou réussir la règle deux jours différents l'enlève.

La page **Comptes** s'ouvre en se connectant avec le compte `admin` : renommer, donner un nouveau mot de passe, supprimer, changer le code d'invitation. Ce compte ne s'entraîne pas et sa connexion ne touche pas à la progression gardée sur l'appareil. Le droit vient de `"admin": true` dans `raw_app_meta_data` (table `auth.users`), et les fonctions `admin_*` de `supabase/schema.sql` le vérifient à chaque appel : cacher la page ne suffirait pas, le code est public.

## Fichiers

Les dossiers `conception/`, `plans/` et `recherche/` ne sont pas dans le dépôt public : leurs liens ne marchent que sur le Mac.

| Fichier | Contenu |
| --- | --- |
| [conception/2026-12-25-conception-site.md](conception/2026-12-25-conception-site.md) | Écrans, règles, données et étapes du site |
| [conception/2026-12-26-onboarding.md](conception/2026-12-26-onboarding.md) | Comptes, code d'invitation et premiers écrans |
| [conception/consignes-astra.md](conception/consignes-astra.md) | Consignes pour faire le design |
| [conception/todo-design.md](conception/todo-design.md) | Améliorations du design, faites et à faire |
| [conception/mise-en-ligne.md](conception/mise-en-ligne.md) | Supabase, GitHub et iPhone, pas à pas |
| [plans/2026-12-25-etape-1.md](plans/2026-12-25-etape-1.md) | Plan de l'étape 1 |
| [plans/2026-12-25-etape-2.md](plans/2026-12-25-etape-2.md) | Plan de l'étape 2 |
| [plans/2026-12-25-etape-3.md](plans/2026-12-25-etape-3.md) | Plan de l'étape 3 |
| [plans/2026-12-26-etape-4.md](plans/2026-12-26-etape-4.md) | Plan de l'étape 4 |
| [plans/2026-12-26-onboarding.md](plans/2026-12-26-onboarding.md) | Plan des comptes et de l'onboarding |
| `site/` | Code du site et tests |
| `contenu/` | Scripts qui préparent le contenu, traductions, fiches de grammaire, questions, textes, dialogues et test |
| `supabase/schema.sql` | Tables et règles d'accès |
| `.github/workflows/` | Mise en ligne et signal quotidien |
| [recherche/01-examen.md](recherche/01-examen.md) | Épreuves, durées, notation, dates en France |
| [recherche/02-projets-existants.md](recherche/02-projets-existants.md) | Projets GitHub étudiés, ce qu'on réutilise ou non |
| [recherche/03-donnees-et-licences.md](recherche/03-donnees-et-licences.md) | Sources de données, couverture mesurée, licences |
| [recherche/04-raisonnement.md](recherche/04-raisonnement.md) | Idées, approches comparées, décisions et questions ouvertes |
| [recherche/05-code-anki-hanabira.md](recherche/05-code-anki-hanabira.md) | Lecture du code des deux projets, ce qu'on garde |
| [recherche/mesure_donnees.py](recherche/mesure_donnees.py) | Script qui a produit les chiffres de couverture |
