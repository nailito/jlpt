/** Ce petit index suffit au routeur. Les exercices restent dans le module chargé à l’ouverture.
    Repères en secondes, dans les silences des dialogues réellement livrés. */
export const dialogues = {
  'g5-1': [0, 3.27, 7.47, 10.41, 15.50, 18.69, 22.05],
  'g4-1': [0, 3.40, 10.37, 13.73, 21.50, 24.04, 29.52],
  'g4-21': [0, 4.41, 9.16, 14.04, 15.60, 20.74, 25.01],
}
export const aParcours = (id: string) => Object.hasOwn(dialogues, id)
