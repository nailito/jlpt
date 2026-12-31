/** Les tableaux de kana. Sans autre import : la saisie des leçons guidées s'en sert, et `sons_parcours.py` les lit avec Node. */
export type Ecriture = 'katakana' | 'hiragana'
export type Partie = 'base' | 'accents' | 'composes'
export interface Kana { kana: string; son: string }

const TABLEAUX: Record<Partie, [string[], string][]> = {
  base: [
    [[...'あいうえお'], 'a i u e o'], [[...'かきくけこ'], 'ka ki ku ke ko'], [[...'さしすせそ'], 'sa shi su se so'], [[...'たちつてと'], 'ta chi tsu te to'],
    [[...'なにぬねの'], 'na ni nu ne no'], [[...'はひふへほ'], 'ha hi fu he ho'], [[...'まみむめも'], 'ma mi mu me mo'], [[...'や・ゆ・よ'], 'ya - yu - yo'],
    [[...'らりるれろ'], 'ra ri ru re ro'], [[...'わ・を・ん'], 'wa - o - n'],
  ],
  accents: [
    [[...'がぎぐげご'], 'ga gi gu ge go'], [[...'ざじずぜぞ'], 'za ji zu ze zo'], [[...'だぢづでど'], 'da ji zu de do'],
    [[...'ばびぶべぼ'], 'ba bi bu be bo'], [[...'ぱぴぷぺぽ'], 'pa pi pu pe po'],
  ],
  composes: Object.entries({ き: 'ky', し: 'sh', ち: 'ch', に: 'ny', ひ: 'hy', み: 'my', り: 'ry', ぎ: 'gy', じ: 'j', び: 'by', ぴ: 'py' })
    .map(([k, r]) => [[...'ゃゅょ'].map((v) => k + v), `${r}a ${r}u ${r}o`]),
}

export const enKatakana = (t: string) => t.replace(/[ぁ-ゖ]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 0x60))

/** Les lignes d'un tableau. null : case vide. */
export const lignes = (ecriture: Ecriture, partie: Partie): (Kana | null)[][] =>
  TABLEAUX[partie].map(([kana, sons]) => sons.split(' ').map((son, i) => (son === '-' ? null : { kana: ecriture === 'katakana' ? enKatakana(kana[i]) : kana[i], son })))
