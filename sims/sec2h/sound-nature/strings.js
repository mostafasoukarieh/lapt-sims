// Terminology from the Sec 2 H CRDP books, chapter 9 (Vibratory nature of sound / Nature vibratoire du son).
import { bi } from '../../../shared/tab-kit.js';
const C = ['Chapter 9: Vibratory nature of sound', 'Chapitre 9 : Nature vibratoire du son'];
const ref = (en, fr) => [`${C[0]} · ${en}`, `${C[1]} · ${fr}`];

export default bi({
  title: ['Vibratory nature of sound', 'Nature vibratoire du son'],
  'tab.source': ['Tuning fork', 'Diapason'],
  'tab.vacuum': ['Vacuum', 'Le vide'],
  'tab.spring': ['Spring', 'Ressort'],
  'tab.gas': ['Speed in gases', 'Vitesse dans les gaz'],
  'tab.media': ['Solids and liquids', 'Solides et liquides'],
  'ref.source': ref('Activity 1 · pages 70–71 · Questions 8–10, 12', 'Activité 1 · pages 70–71 · questions 8–10, 12'),
  'ref.vacuum': ref('Propagation of sound: the bell jar · page 71 · Question 6', 'Propagation du son : la cloche à vide · page 71 · question 6'),
  'ref.spring': ref('Activity 2 · pages 72–73 · Questions 11, 17', 'Activité 2 · pages 72–73 · questions 11, 17'),
  'ref.gas': ref('Speed of sound in a gas · pages 73–74 · Questions 13, 14', 'Vitesse du son dans un gaz · pages 73–74 · questions 13, 14'),
  'ref.media': ref('Speed in liquids and solids · pages 74–75 · Questions 15, 16', 'Vitesse dans les liquides et les solides · pages 74–75 · questions 15, 16'),

  'ctl.fork': ['Tuning fork', 'Diapason'], f250: ['A', 'A'], f400: ['B', 'B'], f500: ['C', 'C'], f1000: ['D', 'D'],
  'ctl.tb': ['Time base of the oscilloscope', 'Balayage de l’oscilloscope'], tb02: ['0.2 ms/div', '0,2 ms/div'], tb05: ['0.5 ms/div', '0,5 ms/div'], tb1: ['1 ms/div', '1 ms/div'],
  'ctl.sound': ['Sound on / off', 'Son : marche / arrêt'], 'ctl.record': ['Study this wave', 'Étudier ce signal'],
  'hint.source': ['Count the divisions of one period, then T = divisions × time base and f = 1/T (T in seconds).', 'Compte les divisions d’une période, puis T = divisions × balayage et f = 1/T (T en secondes).'],
  toScope: ['microphone → oscilloscope', 'microphone → oscilloscope'], timebase: ['time base', 'balayage'],
  'm.tb': ['Time base', 'Balayage'], 'm.wave': ['Vibration', 'Vibration'], sinus: ['sinusoidal', 'sinusoïdale'],
  'col.fork': ['No.', 'N°'],

  'ctl.pump': ['Pump the air out', 'Faire le vide'], 'ctl.letin': ['Let the air in', 'Laisser rentrer l’air'],
  'hint.vacuum': ['The bell keeps ringing. Pump the air out and watch what reaches the ear.', 'La sonnette continue de sonner. Fais le vide et observe ce qui arrive à l’oreille.'],
  pump: ['pump', 'pompe'], 'm.air': ['Air left in the jar', 'Air restant sous la cloche'], 'm.heard': ['Sound heard', 'Son entendu'],
  'h.loud': ['clear', 'net'], 'h.weak': ['weak', 'faible'], 'h.none': ['almost nothing', 'presque rien'],
  'fb.vacuum': ['We see the bell vibrate but we do not hear it: sound does not propagate in vacuum.', 'On voit la sonnette vibrer mais on ne l’entend pas : le son ne se propage pas dans le vide.'],

  'ctl.f': ['Frequency of the source', 'Fréquence de la source'], 'ctl.spring': ['Spring', 'Ressort'], 'sp.soft': ['slow wave', 'onde lente'], 'sp.stiff': ['fast wave', 'onde rapide'],
  'hint.spring': ['The red coil only moves back and forth: the wave is longitudinal.', 'La spire rouge fait seulement des va-et-vient : l’onde est longitudinale.'],
  compression: ['compression', 'compression'], rarefaction: ['rarefaction', 'dilatation'], propagation: ['propagation', 'propagation'],
  'm.f': ['Frequency f', 'Fréquence f'], 'm.v': ['Speed v', 'Vitesse v'],

  'ctl.gas': ['Gas', 'Gaz'], 'g.air': ['air', 'air'], 'g.h2': ['hydrogen', 'hydrogène'], 'g.he': ['helium', 'hélium'], 'g.c2h4': ['ethylene', 'éthylène'], 'g.o2': ['oxygen', 'oxygène'], 'g.co2': ['CO₂', 'CO₂'],
  'ctl.T': ['Temperature', 'Température'], 'ctl.calc': ['Calculate its speed', 'Calculer sa vitesse'],
  'hint.gas': ['Laplace formula: v = 16.95 √(γ T / d), with T in kelvin.', 'Formule de Laplace : v = 16,95 √(γ T / d), avec T en kelvins.'],
  'm.gamma': ['γ', 'γ'], 'm.d': ['Relative density d', 'Densité d'], 'm.TK': ['T', 'T'], 'col.gas': ['Gas', 'Gaz'],

  'ctl.m1': ['Solid', 'Solide'], 'ctl.m2': ['Liquid', 'Liquide'], 'ctl.d': ['Distance', 'Distance'], 'ctl.hit': ['Send the sound', 'Émettre le son'],
  'md.steel': ['steel', 'acier'], 'md.aluminium': ['aluminium', 'aluminium'], 'md.copper': ['copper', 'cuivre'], 'md.lead': ['lead', 'plomb'],
  'md.water': ['fresh water', 'eau douce'], 'md.seawater': ['sea water', 'eau de mer'], 'md.glycerine': ['glycerine', 'glycérine'], 'md.mercury': ['mercury', 'mercure'], 'md.alcohol': ['ethyl alcohol', 'alcool éthylique'], 'md.air': ['dry air', 'air sec'],
  'hint.media': ['Compare the arrival times. The animation is slowed down.', 'Compare les durées de parcours. L’animation est ralentie.'],
  'm.dist': ['Distance', 'Distance'], 'm.time': ['Time since the start', 'Temps écoulé'],

  'act.source.goal': ['Show that a tuning fork produces a sinusoidal vibration and measure its frequency.', 'Montrer qu’un diapason produit une vibration sinusoïdale et mesurer sa fréquence.'],
  'act.source.steps': [['Choose a tuning fork and a time base that shows a few periods.', 'Press “Study this wave”.', 'Calculate T, then f, and do it for another fork.'], ['Choisis un diapason et un balayage qui montre quelques périodes.', 'Appuie sur « Étudier ce signal ».', 'Calcule T, puis f, et recommence avec un autre diapason.']],
  'act.source.questions': [
    [['What is the relation between f and T?', 'f = 1/T.'], ['Is the vibration of a tuning fork periodic?', 'Yes, it is periodic and sinusoidal.']],
    [['Quelle est la relation entre f et T ?', 'f = 1/T.'], ['La vibration d’un diapason est-elle périodique ?', 'Oui, elle est périodique et sinusoïdale.']]],
  'act.vacuum.goal': ['Show that sound needs a material medium.', 'Montrer que le son a besoin d’un milieu matériel.'],
  'act.vacuum.steps': [['Listen with the jar full of air.', 'Pump the air out.', 'Let the air in again.'], ['Écoute avec la cloche pleine d’air.', 'Fais le vide.', 'Laisse rentrer l’air.']],
  'act.vacuum.questions': [[['Why can astronauts not hear each other directly in space?', 'There is no material medium to carry the sound.']], [['Pourquoi les astronautes ne s’entendent-ils pas directement dans l’espace ?', 'Aucun milieu matériel ne transporte le son.']]],
  'act.spring.goal': ['Relate wavelength, speed and period.', 'Relier longueur d’onde, vitesse et période.'],
  'act.spring.steps': [['Watch the compressions move along the spring.', 'Change the frequency: what happens to λ?', 'Note several cases and calculate T and λ.'], ['Observe les compressions avancer le long du ressort.', 'Change la fréquence : que devient λ ?', 'Note plusieurs cas et calcule T et λ.']],
  'act.spring.questions': [
    [['What is the wavelength?', 'The distance travelled by the wave in one period: λ = v T = v / f.'], ['A 440 Hz sound travels at 330 m/s. Find λ.', 'λ = 0.75 m.']],
    [['Qu’est-ce que la longueur d’onde ?', 'La distance parcourue par l’onde pendant une période : λ = v T = v / f.'], ['Un son de 440 Hz se propage à 330 m/s. Calcule λ.', 'λ = 0,75 m.']]],
  'act.gas.goal': ['Calculate the speed of sound in a gas with the Laplace formula.', 'Calculer la vitesse du son dans un gaz par la formule de Laplace.'],
  'act.gas.steps': [['Choose air at 15 °C and calculate v.', 'Compare with hydrogen and helium.', 'Raise the temperature.'], ['Choisis l’air à 15 °C et calcule v.', 'Compare avec l’hydrogène et l’hélium.', 'Élève la température.']],
  'act.gas.questions': [
    [['In which gas is sound faster: a light one or a heavy one?', 'In a light one (small d).'], ['What is the effect of temperature?', 'The speed increases with temperature.']],
    [['Dans quel gaz le son est-il le plus rapide : léger ou lourd ?', 'Dans un gaz léger (d petite).'], ['Quel est l’effet de la température ?', 'La vitesse augmente avec la température.']]],
  'act.media.goal': ['Compare the speed of sound in solids, liquids and gases.', 'Comparer la vitesse du son dans les solides, les liquides et les gaz.'],
  'act.media.steps': [['Choose a solid and a liquid, then send the sound.', 'Read the three times.', 'Try lead.'], ['Choisis un solide et un liquide, puis émets le son.', 'Lis les trois durées.', 'Essaie le plomb.']],
  'act.media.questions': [
    [['In which medium is sound usually the fastest?', 'In solids.'], ['Sea water: v = 1531 m/s, ρ = 1025 kg/m³. Using v = √(K/ρ), find K.', 'K = ρ v² ≈ 2.4 × 10⁹ N/m².']],
    [['Dans quel milieu le son est-il en général le plus rapide ?', 'Dans les solides.'], ['Eau de mer : v = 1531 m/s, ρ = 1025 kg/m³. Avec v = √(K/ρ), calcule K.', 'K = ρ v² ≈ 2,4 × 10⁹ N/m².']]],

  'info.book': ['Sec 2 H, chapter 9, pages 69–76.', 'Sec 2 H, chapitre 9, pages 69–76.'],
  'info.model': [['f = 1/T ; λ = v T = v / f.', 'Gas: v = 16.95 √(γ T / d). Liquid: v = √(K/ρ). Thin rod: v = √(Y/ρ).', 'Speeds in solids and liquids: tables of the book.'], ['f = 1/T ; λ = v T = v / f.', 'Gaz : v = 16,95 √(γ T / d). Liquide : v = √(K/ρ). Tige mince : v = √(Y/ρ).', 'Vitesses dans les solides et les liquides : tableaux du livre.']],
  'info.assumptions': [
    ['The oscillation of the fork and the waves are drawn much larger and slower than they are.', 'γ and d of the gases are the usual physical values. They differ from some data of question 14 of the book (hydrogen d ≈ 0.07, helium γ ≈ 1.67 and d ≈ 0.14).'],
    ['La vibration du diapason et les ondes sont très agrandies et ralenties.', 'γ et d des gaz sont les valeurs physiques usuelles. Elles diffèrent de certaines données de la question 14 du livre (hydrogène d ≈ 0,07, hélium γ ≈ 1,67 et d ≈ 0,14).'],
  ],
});
