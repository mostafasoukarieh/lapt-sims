// Terminology from the Sec 2 H CRDP books, chapter 12.
import { bi } from '../../../shared/tab-kit.js';
const C = ['Chapter 12: Musical instruments', 'Chapitre 12 : Instruments de musique'];
const ref = (en, fr) => [`${C[0]} · ${en}`, `${C[1]} · ${fr}`];

export default bi({
  title: ['Vibrating strings and sound pipes', 'Cordes vibrantes et tuyaux sonores'],
  'tab.string': ['Vibrating string', 'Corde vibrante'], 'tab.pipe': ['Sound pipe', 'Tuyau sonore'], 'tab.families': ['Instruments', 'Instruments'],
  'ref.string': ref('12.3 a · pages 89–90 · Questions 2, 4, 6, 11', '12.3 a · pages 89–90 · questions 2, 4, 6, 11'),
  'ref.pipe': ref('12.3 b–d · pages 90–91 · Questions 7, 8, 12, 13', '12.3 b–d · pages 90–91 · questions 7, 8, 12, 13'),
  'ref.families': ref('12.1, 12.2 · pages 88–89 · Questions 1, 9, 10', '12.1, 12.2 · pages 88–89 · questions 1, 9, 10'),

  'ctl.L': ['Length of the string L', 'Longueur de la corde L'], 'ctl.F': ['Tension F', 'Tension F'], 'ctl.mu': ['Linear mass μ', 'Masse linéique μ'],
  'ctl.K': ['Harmonic K', 'Harmonique K'], k1: ['1', '1'], k2: ['2', '2'], k3: ['3', '3'],
  'ctl.sound': ['Sound on / off', 'Son : marche / arrêt'], 'ctl.record': ['Note this case', 'Noter ce cas'],
  'hint.string': ['N = (K / 2L) √(F / μ), with μ in kg/m. Sound only from 100 Hz upwards.', 'N = (K / 2L) √(F / μ), avec μ en kg/m. Son seulement à partir de 100 Hz.'],
  'm.L': ['L', 'L'], 'm.F': ['F', 'F'], 'm.mu': ['μ', 'μ'], 'm.K': ['K', 'K'], 'm.v': ['Speed of sound V', 'Vitesse du son V'], 'm.harm': ['Order of the harmonic', 'Rang de l’harmonique'],

  'ctl.type': ['Pipe', 'Tuyau'], 'ty.open': ['open', 'ouvert'], 'ty.closed': ['closed', 'fermé'], 'ctl.Lp': ['Length of the pipe L', 'Longueur du tuyau L'],
  'hint.pipe': ['Open: N = K V / 2L. Closed: N = (2K − 1) V / 4L. Sound only from 100 Hz upwards.', 'Ouvert : N = K V / 2L. Fermé : N = (2K − 1) V / 4L. Son seulement à partir de 100 Hz.'],
  'col.pipe': ['Pipe', 'Tuyau'],

  'ctl.fam': ['Family', 'Famille'], 'fa.string': ['stringed', 'à cordes'], 'fa.wind': ['wind', 'à vent'], 'fa.perc': ['percussion', 'à percussion'],
  'hint.fam': ['Choose a family.', 'Choisis une famille.'], 'm.fam': ['Family', 'Famille'],
  'in.guitar': ['guitar', 'guitare'], 'in.violin': ['violin', 'violon'], 'in.piano': ['piano', 'piano'], 'in.trumpet': ['trumpet', 'trompette'], 'in.saxophone': ['saxophone', 'saxophone'], 'in.flute': ['flute', 'flûte'], 'in.drum': ['drum', 'tambour'], 'in.tabla': ['tabla', 'tabla'], 'in.bell': ['bell', 'cloche'],
  'd.string': ['Strings are rubbed, plucked or struck.', 'Les cordes sont frottées, pincées ou frappées.'],
  'd.wind': ['Played by blowing air inside them.', 'On en joue en y soufflant de l’air.'],
  'd.perc': ['Played by hitting with sticks or hands.', 'On en joue en frappant avec des baguettes ou les mains.'],

  'act.string.goal': ['Verify the laws of vibrating strings.', 'Vérifier les lois des cordes vibrantes.'],
  'act.string.steps': [['Change one quantity at a time: L, F, then μ.', 'Note each case and calculate N.'], ['Change une seule grandeur à la fois : L, F, puis μ.', 'Note chaque cas et calcule N.']],
  'act.string.questions': [
    [['A 2 g string, 50 cm long, tension 100 N: fundamental frequency?', 'μ = 0.004 kg/m, N₁ ≈ 158 Hz; N₂ ≈ 316 Hz, N₃ ≈ 474 Hz.'], ['What happens to N when L is doubled?', 'It is halved.']],
    [['Corde de 2 g, 50 cm, tension 100 N : fréquence fondamentale ?', 'μ = 0,004 kg/m, N₁ ≈ 158 Hz ; N₂ ≈ 316 Hz, N₃ ≈ 474 Hz.'], ['Que devient N si on double L ?', 'Elle est divisée par 2.']]],
  'act.pipe.goal': ['Compare the harmonics of open and closed pipes.', 'Comparer les harmoniques des tuyaux ouverts et fermés.'],
  'act.pipe.steps': [['Take an open pipe of 1 m and look at the three harmonics.', 'Close the end and compare.'], ['Prends un tuyau ouvert de 1 m et observe les trois harmoniques.', 'Ferme le bout et compare.']],
  'act.pipe.questions': [
    [['Open pipe, L = 100 cm, V = 331 m/s: N₁ and N₂?', '165.5 Hz and 331 Hz.'], ['A closed pipe gives 440 Hz. Can it give 880 Hz?', 'No: it gives only odd harmonics. Its length is about 19 cm.']],
    [['Tuyau ouvert, L = 100 cm, V = 331 m/s : N₁ et N₂ ?', '165,5 Hz et 331 Hz.'], ['Un tuyau fermé donne 440 Hz. Peut-il donner 880 Hz ?', 'Non : il ne donne que les harmoniques impairs. Sa longueur est d’environ 19 cm.']]],
  'act.families.goal': ['Identify the three families of instruments.', 'Identifier les trois familles d’instruments.'],
  'act.families.steps': [['Look at each family.'], ['Observe chaque famille.']],
  'act.families.questions': [[['Is the lute a wind instrument?', 'No, it is a stringed instrument.']], [['Le luth est-il un instrument à vent ?', 'Non, c’est un instrument à cordes.']]],

  'info.book': ['Sec 2 H, chapter 12, pages 87–92. Not required in 2026–2027.', 'Sec 2 H, chapitre 12, pages 87–92. Non requis en 2026–2027.'],
  'info.model': [['String: N = (K / 2L) √(F / μ).', 'Open pipe: N = K V / 2L ; closed pipe: N = (2K − 1) V / 4L.'], ['Corde : N = (K / 2L) √(F / μ).', 'Tuyau ouvert : N = K V / 2L ; fermé : N = (2K − 1) V / 4L.']],
  'info.assumptions': [['V = 331 m/s as in the book’s questions (the speed in dry air at 0 °C; at 25 °C it is about 346 m/s).'], ['V = 331 m/s comme dans les questions du livre (vitesse dans l’air sec à 0 °C ; à 25 °C elle est d’environ 346 m/s).']],
});
