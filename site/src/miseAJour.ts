import { peutRecharger } from './logique/miseAJour'

/** Entre deux recherches de nouvelle version, en revenant sur le site. */
const DELAI = 10 * 60_000

/** Une page ouverte garde son ancien code même quand la nouvelle version est prête : elle se recharge dès que rien n'est en cours. */
export function suivreMisesAJour() {
  const sw = navigator.serviceWorker
  if (!sw) return
  // À la toute première visite, la prise en main n'est pas une mise à jour.
  let suivie = !!sw.controller
  let prete = false
  let derniere = Date.now()

  const essayer = () => {
    if (!prete || !peutRecharger({
      page: document.querySelector<HTMLElement>('main[data-page]')?.dataset.page,
      fenetre: !!document.querySelector('dialog[open], [role="dialog"], [role="alertdialog"], [data-lecon="en-cours"]'),
      saisie: !!document.activeElement?.matches('input, textarea, select'),
    })) return
    prete = false
    location.reload()
  }
  sw.addEventListener('controllerchange', () => {
    if (suivie) prete = true
    suivie = true
    essayer()
  })
  // Le nouvel écran doit être affiché avant d'être regardé.
  addEventListener('hashchange', () => setTimeout(essayer, 300))
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return
    essayer()
    // Un site repris sans être rouvert ne cherche pas de nouvelle version tout seul.
    if (Date.now() - derniere < DELAI) return
    derniere = Date.now()
    void sw.getRegistration().then((r) => r?.update()).catch(() => { /* Sans réseau : une autre fois. */ })
  })
}
