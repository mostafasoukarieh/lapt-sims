// Terminology from the Sec 2 H CRDP books, chapter 5 (Sources and aspects of light / Sources et aspects de la lumière).
import { bi } from '../../../shared/tab-kit.js';
const C = ['Chapter 5: Sources and aspects of light', 'Chapitre 5 : Sources et aspects de la lumière'];
const ref = (en, fr) => [`${C[0]} · ${en}`, `${C[1]} · ${fr}`];

export default bi({
  title: ['Sources and aspects of light', 'Sources et aspects de la lumière'],
  'tab.sources': ['Natural or artificial?', 'Naturelle ou artificielle ?'],
  'tab.lamps': ['Electric lamps', 'Lampes électriques'],
  'tab.nature': ['Particle or wave?', 'Corpuscule ou onde ?'],
  'tab.energy': ['Light is energy', 'La lumière est une énergie'],
  'ref.sources': ref('5.1, 5.2 Sources of light · page 42 · Questions 2, 3, 5', '5.1, 5.2 Sources de lumière · page 42 · questions 2, 3, 5'),
  'ref.lamps': ref('Reading: electric lamps · pages 45–46', 'Lecture : les lampes électriques · pages 45–46'),
  'ref.nature': ref('5.4 Nature of light · pages 43–44 · Questions 6, 8', '5.4 Nature de la lumière · pages 43–44 · questions 6, 8'),
  'ref.energy': ref('5.3, 5.5 Light as a form of energy · pages 43–44 · Questions 7, 9', '5.3, 5.5 La lumière, une forme d’énergie · pages 43–44 · questions 7, 9'),

  'hint.sources': ['Touch a card to choose: natural or artificial. Touch again to change.', 'Touche une carte pour choisir : naturelle ou artificielle. Touche encore pour changer.'],
  natural: ['natural', 'naturelle'], artificial: ['artificial', 'artificielle'],
  's.sun': ['Sun', 'Soleil'], 's.candle': ['Candle flame', 'Flamme de bougie'], 's.star': ['Star', 'Étoile'], 's.lamp': ['Electric lamp', 'Lampe électrique'],
  's.fire': ['Wood fire', 'Feu de bois'], 's.ladybird': ['Firefly', 'Luciole'], 's.toaster': ['Toaster wires', 'Fils du grille-pain'], 's.neon': ['Neon tube', 'Tube au néon'],
  'm.good': ['Correct answers', 'Réponses justes'],

  'ctl.lamp': ['Lamp', 'Lampe'],
  'l.filament': ['Filament', 'À filament'], 'l.neon': ['Neon', 'Néon'], 'l.sodium': ['Sodium', 'Sodium'], 'l.mercury': ['Mercury', 'Mercure'], 'l.fluo': ['Fluorescent', 'Fluorescente'],
  'ctl.onoff': ['Switch on / off', 'Allumer / éteindre'],
  'hint.lamps': ['Compare the filament lamp with the gas lamps.', 'Compare la lampe à filament avec les lampes à gaz.'],
  coating: ['the inner coating glows', 'la couche intérieure devient fluorescente'],
  'd.filament': ['The current makes the solid filament white-hot.', 'Le courant porte le filament solide à incandescence.'],
  'd.neon': ['Electrons strike the neon atoms: orange-red light.', 'Les électrons frappent les atomes de néon : lumière rouge orangé.'],
  'd.sodium': ['Sodium vapour gives a yellow light.', 'La vapeur de sodium donne une lumière jaune.'],
  'd.mercury': ['Mercury vapour gives a bluish-green light.', 'La vapeur de mercure donne une lumière vert bleuâtre.'],
  'd.fluo': ['Invisible ultraviolet radiation makes the coating glow.', 'Un rayonnement ultraviolet invisible rend la couche fluorescente.'],
  'm.how': ['What emits the light', 'Ce qui émet la lumière'],
  'how.solid': ['a heated solid', 'un solide chauffé'], 'how.gas': ['a gas crossed by a current', 'un gaz traversé par un courant'],
  'm.colour': ['Colour', 'Couleur'],
  'col.filament': ['yellowish white', 'blanc jaunâtre'], 'col.neon': ['orange-red', 'rouge orangé'], 'col.sodium': ['yellow', 'jaune'], 'col.mercury': ['bluish green', 'vert bleuâtre'], 'col.fluo': ['daylight white', 'blanc (lumière du jour)'],

  'ctl.theory': ['Theory', 'Théorie'], 'th.particle': ['Particle theory', 'Théorie corpusculaire'], 'th.wave': ['Wave theory', 'Théorie ondulatoire'],
  'ctl.slit': ['Opening', 'Ouverture'], 'slit.wide': ['wide', 'large'], 'slit.narrow': ['very narrow', 'très étroite'],
  'hint.nature': ['Narrow the opening and compare what each theory predicts.', 'Rétrécis l’ouverture et compare les prévisions des deux théories.'],
  source: ['source', 'source'], screen: ['screen', 'écran'],
  'm.obs': ['Behaviour of the light', 'Comportement de la lumière'],
  'obs.straight': ['travels in straight lines', 'se propage en ligne droite'], 'obs.spread': ['spreads out (diffraction)', 's’étale (diffraction)'],
  'm.sci': ['Supported by', 'Soutenue par'],
  'sci.particle': ['Newton, Pythagoras', 'Newton, Pythagore'], 'sci.wave': ['Huygens, Fresnel', 'Huygens, Fresnel'],
  'fb.particle': ['Particles alone cannot explain that light spreads out behind a very narrow opening.', 'Des particules seules n’expliquent pas l’étalement de la lumière après une ouverture très étroite.'],
  'fb.wave': ['The spreading of light through a very narrow opening shows its wave behaviour.', 'L’étalement de la lumière à travers une ouverture très étroite montre son aspect ondulatoire.'],

  'ctl.use': ['Experiment', 'Expérience'], 'u.lens': ['Magnifying glass and paper', 'Loupe et papier'], 'u.cell': ['Solar cell and motor', 'Photopile et moteur'],
  'ctl.light': ['Intensity of sunlight', 'Intensité de la lumière solaire'],
  'hint.energy': ['Change the intensity of the light and watch what it produces.', 'Change l’intensité de la lumière et observe ce qu’elle produit.'],
  paper: ['paper', 'papier'], cell: ['solar cell', 'photopile'],
  'm.T': ['Temperature of the paper', 'Température du papier'],
  'm.change': ['Light is converted into', 'La lumière se transforme en'],
  'ch.heat': ['heat energy', 'énergie calorifique'], 'ch.elec': ['electrical energy', 'énergie électrique'],
  'm.motor': ['Motor', 'Moteur'], 'motor.turns': ['turns', 'tourne'], 'motor.stop': ['stopped', 'arrêté'],
  'fb.fire': ['The paper catches fire: the sunlight focused by the lens carries energy.', 'Le papier s’enflamme : la lumière concentrée par la loupe transporte de l’énergie.'],

  'act.sources.goal': ['Distinguish natural and artificial sources of light.', 'Distinguer les sources de lumière naturelles et artificielles.'],
  'act.sources.steps': [['Classify the eight sources.', 'Correct the cards with a red border.', 'Say which sources we can control.'], ['Classe les huit sources.', 'Corrige les cartes au bord rouge.', 'Dis quelles sources nous pouvons contrôler.']],
  'act.sources.questions': [
    [['Why is the Moon not in the list of sources?', 'It does not produce light: it reflects the light of the Sun.'], ['Can the light of the Sun be controlled?', 'No: we cannot control the energy supply of a natural source.']],
    [['Pourquoi la Lune ne figure-t-elle pas parmi les sources ?', 'Elle ne produit pas de lumière : elle renvoie celle du Soleil.'], ['Peut-on contrôler la lumière du Soleil ?', 'Non : on ne contrôle pas l’énergie d’une source naturelle.']]],
  'act.lamps.goal': ['Compare how electric lamps produce light.', 'Comparer la façon dont les lampes électriques produisent la lumière.'],
  'act.lamps.steps': [['Switch on the filament lamp.', 'Look at each gas lamp and note its colour.', 'Explain the special role of the coating in the fluorescent tube.'], ['Allume la lampe à filament.', 'Observe chaque lampe à gaz et note sa couleur.', 'Explique le rôle de la couche dans le tube fluorescent.']],
  'act.lamps.questions': [
    [['What are the two main types of electric lamps?', 'Lamps where a solid (or liquid) is heated, and lamps where a gas is crossed by a current.']],
    [['Quels sont les deux principaux types de lampes électriques ?', 'Les lampes où un solide (ou un liquide) est chauffé, et celles où un gaz est traversé par un courant.']]],
  'act.nature.goal': ['Know the two historical theories of light and what each one explains.', 'Connaître les deux théories historiques de la lumière et ce que chacune explique.'],
  'act.nature.steps': [['With a wide opening, compare the two theories.', 'Narrow the opening with the particle theory.', 'Choose the wave theory with the narrow opening.'], ['Avec une ouverture large, compare les deux théories.', 'Rétrécis l’ouverture avec la théorie corpusculaire.', 'Choisis la théorie ondulatoire avec l’ouverture étroite.']],
  'act.nature.questions': [
    [['Which fact supports the particle theory?', 'Light seems to travel in straight lines.'], ['Which fact supports the wave theory?', 'Light spreads out through a very narrow opening or around small objects.'], ['Who associated a wave with every particle?', 'Louis de Broglie, in 1924.']],
    [['Quel fait soutient la théorie corpusculaire ?', 'La lumière semble se propager en ligne droite.'], ['Quel fait soutient la théorie ondulatoire ?', 'La lumière s’étale à travers une ouverture très étroite ou autour de petits objets.'], ['Qui a associé une onde à toute particule ?', 'Louis de Broglie, en 1924.']]],
  'act.energy.goal': ['Show that light carries energy.', 'Montrer que la lumière transporte de l’énergie.'],
  'act.energy.steps': [['With the magnifying glass, raise the intensity until the paper burns.', 'Choose the solar cell and switch the light off, then on.', 'Name the energy obtained in each experiment.'], ['Avec la loupe, augmente l’intensité jusqu’à ce que le papier brûle.', 'Choisis la photopile, coupe la lumière puis rallume-la.', 'Nomme l’énergie obtenue dans chaque expérience.']],
  'act.energy.questions': [
    [['Give one piece of evidence that light can do work.', 'In a photoelectric cell or a solar battery, light ejects electrons and produces electrical energy.'], ['What happens to light energy after it leaves the source?', 'It is gradually absorbed by the surrounding medium and converted into heat or other forms of energy.']],
    [['Donne une preuve que la lumière peut effectuer un travail.', 'Dans une cellule photoélectrique ou une pile solaire, la lumière arrache des électrons et produit de l’énergie électrique.'], ['Que devient l’énergie lumineuse après avoir quitté la source ?', 'Elle est absorbée peu à peu par le milieu et transformée en chaleur ou en d’autres formes d’énergie.']]],

  'info.book': ['Sec 2 H, chapter 5, pages 41–46.', 'Sec 2 H, chapitre 5, pages 41–46.'],
  'info.model': [['Natural sources exist in nature; artificial sources are made by man.', 'Light carries energy and shows both particle and wave behaviour.'], ['Les sources naturelles existent dans la nature ; les sources artificielles sont fabriquées par l’homme.', 'La lumière transporte de l’énergie et présente les aspects corpusculaire et ondulatoire.']],
  'info.assumptions': [['The drawings of the slit and of the lamps are schematic, not to scale.', 'The paper ignites near 233 °C.'], ['Les dessins de la fente et des lampes sont schématiques, sans échelle.', 'Le papier s’enflamme vers 233 °C.']],
});
