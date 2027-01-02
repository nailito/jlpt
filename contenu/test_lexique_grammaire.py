"""Tests de lexique_grammaire.py, sur le vrai catalogue.

Depuis le dossier contenu :
    uv run --offline --with sudachipy==0.7.0 --with sudachidict_core==20261015 python -m unittest test_lexique_grammaire
"""
import json
import unittest
from pathlib import Path

from lexique_grammaire import Lexique

CATALOGUE = Path(__file__).resolve().parent.parent / "site/public/contenu/mots.json"


class TestLexique(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.mots = json.loads(CATALOGUE.read_text(encoding="utf-8"))
        cls.lexique = Lexique(cls.mots)

    def egal(self, texte, attendu):
        """attendu : identifiants séparés par des espaces."""
        with self.subTest(texte):
            self.assertEqual(self.lexique.reperer(texte), attendu.split())

    def absent(self, texte, *ids):
        with self.subTest(texte):
            self.assertFalse(set(ids) & set(self.lexique.reperer(texte)))

    def present(self, texte, *ids):
        with self.subTest(texte):
            self.assertLessEqual(set(ids), set(self.lexique.reperer(texte)))

    def test_phrases_demandees(self):
        self.egal("｛明日|あした｝、私がご｛連絡|れんらく｝（　）。", "明日|あした 私|わたし 連絡|れんらく")
        self.egal("｛明日|あした｝、｛私|わたし｝がご｛連絡|れんらく｝（　）。", "明日|あした 私|わたし 連絡|れんらく")
        self.egal("｛昨日|きのう｝は｛好|す｝きな｛部屋|へや｝にいた。", "昨日|きのう 好き|すき 部屋|へや 居る|いる")

    def test_crochets_et_trous(self):
        self.egal("‹部屋|へや›で｛本|ほん｝を（　）。", "部屋|へや 本|ほん")
        self.egal("（　）（）＿＿ ★", "")
        self.egal("", "")

    def test_ordre_et_doublons(self):
        self.egal("本を読む。部屋で本を読む。", "本|ほん 読む|よむ 部屋|へや")

    def test_kana_et_kanji(self):
        for texte in ("｛昨日|きのう｝", "昨日", "きのう"):
            self.egal(texte, "昨日|きのう")
        self.present("てんきがよかった。", "天気|てんき", "いい|いい")
        self.egal("子どもと友だち", "子供|こども 友達|ともだち")

    def test_conjugaisons(self):
        for forme in ("食べます", "食べなかった", "食べられない", "食べさせて", "食べれば"):
            self.egal(forme, "食べる|たべる")
        self.egal("高くなかった", "高い|たかい")
        self.egal("｛来|き｝てください", "来る|くる")
        # 行き est aussi un nom du catalogue : le verbe ne doit pas le désigner.
        self.egal("｛行|い｝きます", "行く|いく")

    def test_auxiliaires(self):
        self.egal("食べている", "食べる|たべる")
        self.egal("食べてもいいです", "食べる|たべる")
        self.egal("食べてはいけません", "食べる|たべる")
        self.egal("食べ始めた", "食べる|たべる")
        self.egal("早く起きなさい", "早い|はやい 起きる|おきる")
        self.egal("行ったことがある", "行く|いく")
        self.absent("｛寝|ね｝てしまった", "しまった|しまった", "しまう|しまう")
        self.present("電話があった。", "有る|ある")

    def test_tournures(self):
        self.egal("（　）わけにはいかない。", "")
        self.egal("日本に関する本", "日本|にほん 本|ほん")
        self.absent("家にいるに違いない", "違いない|ちがいない", "違い|ちがい")
        self.absent("知っているくせに", "癖|くせ")
        self.absent("今日は月曜日だから", "だから|だから")
        self.present("だから、行かない。", "だから|だから")
        self.absent("辞書では", "では|では")
        self.present("手に取って見た", "手|て", "取る|とる")

    def test_verbes_grammaticaux_apres_particule(self):
        self.absent("元気なわけではありません", "有る|ある", "では|では")
        self.absent("歩いて帰るしかありません", "有る|ある")
        self.absent("若いからといって", "言う|いう")
        self.present("母に言った", "言う|いう")

    def test_suru(self):
        self.egal("勉強する", "勉強|べんきょう")
        self.egal("スポーツをする", "スポーツ|スポーツ する|する")
        self.egal("びっくりした", "びっくりする|びっくりする")

    def test_honorifiques(self):
        self.egal("おっしゃいます。", "おっしゃる|おっしゃる")
        self.egal("お｛待|ま｝ちください", "待つ|まつ")
        self.egal("お｛帰|かえ｝りになりました", "帰る|かえる")
        self.egal("ご｛覧|らん｝になる", "ごらんになる|ごらんになる")
        self.egal("お｛茶|ちゃ｝をください", "お茶|おちゃ 下さい|ください")

    def test_nombres_et_compteurs(self):
        self.egal("｛三時|さんじ｝", "三|さん 時|じ")
        self.egal("｛四月|しがつ｝", "四|し 月|がつ")
        self.absent("三本の木", "本|ほん")
        self.absent("三十分", "十分|じゅうぶん")
        self.absent("一日", "一日|ついたち", "日|にち")

    def test_noms_propres(self):
        self.egal("｛林|はやし｝さん", "")
        self.egal("｛森|もり｝先生", "先生|せんせい")
        self.present("日本", "日本|にほん")

    def test_homophones(self):
        self.egal("｛開|あ｝いている", "開く|あく")
        self.egal("｛開|ひら｝いた", "開く|ひらく")
        self.egal("開いた", "")
        self.egal("行った", "行く|いく")
        self.absent("好きな部屋にいた", "板|いた")
        self.absent("今晩は勉強する", "こんばんは|こんばんは")
        self.absent("あにはいしゃです", "歯医者|はいしゃ")
        self.absent("山を下りる", "降りる|おりる")
        self.absent("｛撮|と｝らない方がいい", "方|かた")

    def test_composes(self):
        self.egal("再来月、国に帰ります", "再来月|さらいげつ 国|くに 帰る|かえる")
        self.egal("会議室", "会議室|かいぎしつ" if "会議室|かいぎしつ" in {m["id"] for m in self.mots} else "会議|かいぎ")

    def test_identifiants_du_catalogue(self):
        connus = {m["id"] for m in self.mots}
        for m in self.mots:
            trouves = self.lexique.reperer((m.get("phrase") or {}).get("jp", ""))
            self.assertLessEqual(set(trouves), connus)
            self.assertEqual(len(trouves), len(set(trouves)))


if __name__ == "__main__":
    unittest.main()
