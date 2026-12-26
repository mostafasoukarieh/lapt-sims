// Terminology from the Sec 2 H CRDP books, chapter 11.
import { bi } from '../../../shared/tab-kit.js';
const C = ['Chapter 11: Acoustic energy and physiological qualities of sound', 'Chapitre 11 : Énergie acoustique et qualités physiologiques du son'];
const ref = (en, fr) => [`${C[0]} · ${en}`, `${C[1]} · ${fr}`];

export default bi({
  title: ['Acoustic energy and qualities of sound', 'Énergie acoustique et qualités du son'],
  'tab.energy': ['Energy', 'Énergie'], 'tab.level': ['Sound level', 'Niveau sonore'], 'tab.pitch': ['Pitch', 'Hauteur'], 'tab.timbre': ['Timbre', 'Timbre'],
  'ref.energy': ref('11.1 · page 83 · Questions 1–3', '11.1 · page 83 · questions 1–3'),
  'ref.level': ref('11.4, 11.6 to 11.8 · pages 84–85 · Questions 4–6, 9–11', '11.4, 11.6 à 11.8 · pages 84–85 · questions 4–6, 9–11'),
  'ref.pitch': ref('11.3 · pages 83–84', '11.3 · pages 83–84'),
  'ref.timbre': ref('11.5 · page 85', '11.5 · page 85'),

  'ctl.a': ['Amplitude a (× a₀)', 'Amplitude a (× a₀)'], 'ctl.f': ['Frequency f', 'Fréquence f'], 'ctl.sound': ['Sound on / off', 'Son : marche / arrêt'],
  'hint.energy': ['Double the amplitude, then double the frequency: what happens to the energy?', 'Double l’amplitude, puis double la fréquence : que devient l’énergie ?'],
  energyRel: ['Energy compared with the first sound', 'Énergie comparée au premier son'], 'm.a': ['a', 'a'], 'm.f': ['f', 'f'], 'm.E': ['E', 'E'],

  'ctl.L': ['Sound level L', 'Niveau sonore L'], 'ctl.record': ['Check this level', 'Vérifier ce niveau'],
  'hint.level': ['From the intensity I, calculate L = 10 log (I / I₀) with I₀ = 10⁻¹² W/m².', 'À partir de l’intensité I, calcule L = 10 log (I / I₀) avec I₀ = 10⁻¹² W/m².'],
  'thr.hear': ['threshold of hearing', 'seuil d’audibilité'], 'z.safe': ['not harmful', 'sans danger'], 'z.noise': ['noise that disturbs hearing', 'bruit qui fatigue l’audition'], 'z.harm': ['dangerous: cells can be destroyed', 'dangereux : des cellules peuvent être détruites'], 'z.pain': ['pain', 'douleur'],
  'm.L': ['L', 'L'], 'm.I': ['I', 'I'],
  'fb.harm': ['Above 90 dB a long exposure destroys the hair-like cells of the cochlea.', 'Au-delà de 90 dB, une exposition prolongée détruit les cellules ciliées de la cochlée.'],

  'hint.pitch': ['The pitch depends only on the frequency.', 'La hauteur ne dépend que de la fréquence.'],
  'pi.thick': ['thick (low) sound', 'son grave'], 'pi.medium': ['medium sound', 'son médium'], 'pi.sharp': ['sharp (high) sound', 'son aigu'], 'm.pitch': ['Sound', 'Son'],

  'ctl.inst': ['Source', 'Source'], 'i.fork': ['tuning fork', 'diapason'], 'i.violin': ['violin', 'violon'], 'i.flute': ['flute', 'flûte'],
  'hint.timbre': ['Same note, different shapes of vibration.', 'Même note, formes de vibration différentes.'], 'm.inst': ['Source', 'Source'],

  'act.energy.goal': ['Relate the acoustic energy to the amplitude and the frequency.', 'Relier l’énergie acoustique à l’amplitude et à la fréquence.'],
  'act.energy.steps': [['Start with a = a₀ and f = 100 Hz.', 'Change only the amplitude, then only the frequency.'], ['Pars de a = a₀ et f = 100 Hz.', 'Change seulement l’amplitude, puis seulement la fréquence.']],
  'act.energy.questions': [[['Write the relation between E, a and f.', 'E = k a² f².'], ['Define the acoustic intensity.', 'I = P / s: power received per unit area.']], [['Écris la relation entre E, a et f.', 'E = k a² f².'], ['Définis l’intensité acoustique.', 'I = P / s : puissance reçue par unité de surface.']]],
  'act.level.goal': ['Know the sound levels and their effect on the ear.', 'Connaître les niveaux sonores et leur effet sur l’oreille.'],
  'act.level.steps': [['Read the intensity at several levels.', 'Check a few levels and calculate L.'], ['Lis l’intensité à plusieurs niveaux.', 'Vérifie quelques niveaux et calcule L.']],
  'act.level.questions': [
    [['Find I for L = 80 dB.', 'I = 10⁻⁴ W/m².'], ['Find L for I = 10⁻² W/m².', 'L = 100 dB.']],
    [['Calcule I pour L = 80 dB.', 'I = 10⁻⁴ W/m².'], ['Calcule L pour I = 10⁻² W/m².', 'L = 100 dB.']]],
  'act.pitch.goal': ['Relate the pitch of a sound to its frequency.', 'Relier la hauteur d’un son à sa fréquence.'],
  'act.pitch.steps': [['Turn the sound on and raise the frequency.', 'Find the three groups.'], ['Active le son et augmente la fréquence.', 'Trouve les trois groupes.']],
  'act.pitch.questions': [[['Which frequencies give medium sounds?', 'From 300 Hz to 3000 Hz.']], [['Quelles fréquences donnent des sons médiums ?', 'De 300 Hz à 3000 Hz.']]],
  'act.timbre.goal': ['Distinguish two sounds of the same pitch.', 'Distinguer deux sons de même hauteur.'],
  'act.timbre.steps': [['Listen to each source and compare the curves.'], ['Écoute chaque source et compare les courbes.']],
  'act.timbre.questions': [[['What is the same, and what differs?', 'Same frequency; different timbres.']], [['Qu’est-ce qui est identique, qu’est-ce qui diffère ?', 'Même fréquence ; timbres différents.']]],

  'info.book': ['Sec 2 H, chapter 11, pages 82–86. Not required in 2026–2027.', 'Sec 2 H, chapitre 11, pages 82–86. Non requis en 2026–2027.'],
  'info.model': [['E = k a² f² ; I = P / s ; L = 10 log (I / I₀), I₀ = 10⁻¹² W/m².', 'Thick 16–300 Hz, medium 300–3000 Hz, sharp 3000–20 000 Hz.'], ['E = k a² f² ; I = P / s ; L = 10 log (I / I₀), I₀ = 10⁻¹² W/m².', 'Grave 16–300 Hz, médium 300–3000 Hz, aigu 3000–20 000 Hz.']],
  'info.assumptions': [['The timbres of the violin and the flute are simplified (a few harmonics).'], ['Les timbres du violon et de la flûte sont simplifiés (quelques harmoniques).']],
});
