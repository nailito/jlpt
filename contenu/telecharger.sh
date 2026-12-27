#!/bin/sh
# Récupère les sources libres dans contenu/sources/. À lancer avant preparer.py, seulement pour refaire le contenu.
set -eu
cd "$(dirname "$0")" && mkdir -p sources && cd sources
D=https://github.com/scriptin/jmdict-simplified/releases/download/3.6.2%2B20261221203755
T=https://downloads.tatoeba.org/exports/per_language
for k in jmdict-fre jmdict-eng kanjidic2-all; do curl -fsSL -o "$k.tgz" "$D/$k-3.6.2%2B20261221203755.json.tgz"; done
for n in 5 4 3; do curl -fsSL -o "n$n.csv" "https://raw.githubusercontent.com/jamsinclair/open-anki-jlpt-decks/main/src/n$n.csv"; done
curl -fsSL -o kanji-niveaux.json https://raw.githubusercontent.com/davidluzgouveia/kanji-data/master/kanji.json
curl -fsSL -o kanjivg.xml.gz https://github.com/KanjiVG/kanjivg/releases/download/r20260714/kanjivg-20260714.xml.gz
curl -fsSL -o jpn.tsv.bz2 "$T/jpn/jpn_sentences.tsv.bz2"
curl -fsSL -o fra.tsv.bz2 "$T/fra/fra_sentences.tsv.bz2"
curl -fsSL -o liens.tsv.bz2 "$T/jpn/jpn-fra_links.tsv.bz2"
