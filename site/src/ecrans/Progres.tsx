import { cleLire, estAcquise, motDe } from '../logique/cartes'
import { declareAcquis, niveauAcquis } from '../logique/niveaux'
import { pluriel, useApplication, useProgression } from './contexte'
import { EtatCompte } from './EtatCompte'
import { Situation } from './Situation'

export function Progres() {
  const { mots, motsParId, kanji } = useApplication()
  const { cartes, journal, reglages } = useProgression()
  const acquis = mots.filter((m) => estAcquise(cartes.get(cleLire(m.id))))
  const kanjiVus = new Set(acquis.flatMap((m) => m.kanji))
  let controles = 0, reussis = 0
  for (const c of cartes.values()) { controles += c.controles; reussis += c.controlesReussis }
  const liste = (ids: Iterable<string>) => [...new Set(ids)].map((id) => motsParId.get(id)).filter((m) => m !== undefined)
  const difficiles = liste([...cartes.values()].filter((c) => c.difficile).map((c) => motDe(c.cle)))
  const signales = liste(journal.filter((e) => e.resultat === 'signale').map((e) => motDe(e.element)))

  return (
    <>
      <h1>Progrès</h1>
      <Situation />
      <h2>Vocabulaire</h2>
      <table data-role="niveaux">
        <thead><tr><th scope="col">Niveau</th><th scope="col">Mots acquis</th><th scope="col">Mots rencontrés</th><th scope="col">Kanji vus</th></tr></thead>
        <tbody>
          {([5, 4, 3] as const).map((n) => {
            const m = mots.filter((x) => x.niveau === n)
            const k = Object.keys(kanji).filter((x) => kanji[x].niveau === n)
            return (
              <tr key={n}>
                <th scope="row">N{n}{declareAcquis(n, niveauAcquis(reglages)) && <small> déclaré acquis</small>}</th>
                <td>{acquis.filter((x) => x.niveau === n).length} / {m.length}</td>
                <td>{m.filter((x) => cartes.has(cleLire(x.id))).length} / {m.length}</td>
                <td>{k.filter((x) => kanjiVus.has(x)).length} / {k.length}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <p>Un mot est acquis quand il a été vérifié ou que sa prochaine révision est prévue dans 21 jours ou plus. Les kanji vus sont ceux des mots acquis.</p>
      <p data-role="memoire">
        {controles < 20
          ? `Mémoire réelle : encore ${pluriel(20 - controles, 'révision espacée', 'révisions espacées')} avant d’afficher un taux.`
          : `Mémoire réelle : ${Math.round((100 * reussis) / controles)} % de réussite sur ${controles} révisions espacées. Visé : 90 %.`}
      </p>
      {([['Mots difficiles, ratés 6 fois ou plus', difficiles, 'difficiles'], ['Mots signalés, à vérifier', signales, 'signales']] as const).map(([titre, l, role]) => l.length > 0 && (
        <section key={role} data-role={role}>
          <h2>{titre}</h2>
          <ul>{l.map((m) => <li key={m.id}><span lang="ja">{m.ecriture}（{m.lecture}）</span> {m.sens.join(', ')}</li>)}</ul>
        </section>
      ))}
      <EtatCompte />
    </>
  )
}
