// Terminology from the Sec 2 H CRDP books, chapter 2.
import { bi } from '../../../shared/tab-kit.js';
const C = ['Chapter 2: Consumption and production of electric energy', 'Chapitre 2 : Consommation et production de l’énergie électrique'];
const ref = (en, fr) => [`${C[0]} · ${en}`, `${C[1]} · ${fr}`];

export default bi({
  title: ['Consumption and production of electric energy', 'Consommation et production de l’énergie électrique'],
  'tab.motor': ['Motor', 'Moteur'], 'tab.electrolysis': ['Electrolytic cell', 'Électrolyseur'], 'tab.cells': ['Cells and batteries', 'Piles et accumulateurs'], 'tab.plants': ['Power plants', 'Centrales'],
  'ref.motor': ref('2.1 a Motor · page 20 · Question 15', '2.1 a Moteur · page 20 · question 15'),
  'ref.electrolysis': ref('2.1 b Electrolytic cell · pages 20–21', '2.1 b Électrolyseur · pages 20–21'),
  'ref.cells': ref('2.2 Production of electric energy · pages 22–23', '2.2 Production de l’énergie électrique · pages 22–23'),
  'ref.plants': ref('2.3 Power stations · pages 24–26', '2.3 Centrales électriques · pages 24–26'),

  'ctl.V': ['Voltage across the motor V', 'Tension aux bornes du moteur U'], 'ctl.e': ['Back electromotive force e', 'Force contre-électromotrice e'], 'ctl.r': ['Internal resistance r', 'Résistance interne r'],
  'ctl.block': ['Block / free the rotor', 'Bloquer / libérer le rotor'], 'ctl.record': ['Note these values', 'Noter ces valeurs'],
  'hint.motor': ['Calculate the power consumed, the useful power and the power lost as heat.', 'Calcule la puissance consommée, la puissance utile et la puissance perdue en chaleur.'],
  source: ['source', 'générateur'], motorName: ['motor', 'moteur'], blocked: ['rotor blocked', 'rotor bloqué'],
  pc: ['consumed V I', 'consommée U I'], pu: ['useful e I', 'utile e I'], ph: ['heat r I²', 'chaleur r I²'],
  'm.V': ['V', 'U'], 'm.I': ['I', 'I'], 'm.e': ['e', 'e'], 'm.r': ['r', 'r'],
  'fb.block': ['Blocked motor: no useful power, all the energy becomes heat. It can burn.', 'Moteur bloqué : aucune puissance utile, toute l’énergie devient chaleur. Il peut griller.'],
  'fb.low': ['The voltage is not larger than e: the motor does not turn.', 'La tension ne dépasse pas e : le moteur ne tourne pas.'],

  'ctl.switch': ['Close / open the circuit', 'Fermer / ouvrir le circuit'],
  'hint.elec': ['Close the circuit and follow the ions.', 'Ferme le circuit et suis les ions.'],
  anode: ['anode (+)', 'anode (+)'], cathode: ['cathode (−)', 'cathode (−)'],
  'm.circuit': ['Circuit', 'Circuit'], closed: ['closed', 'fermé'], open: ['open', 'ouvert'], 'm.energy': ['Energy', 'Énergie'], 'en.chem': ['electric → chemical (and heat)', 'électrique → chimique (et chaleur)'], 'en.none': ['none', 'aucune'],
  'fb.elec': ['Negative ions go to the anode, positive ions to the cathode: chemical reactions occur there (electrolysis).', 'Les ions négatifs vont à l’anode, les positifs à la cathode : des réactions chimiques s’y produisent (électrolyse).'],

  'ctl.type': ['Type', 'Type'], 'ty.dry': ['dry cell', 'pile sèche'], 'ty.alk': ['alkaline cell', 'pile alcaline'], 'ty.lead': ['lead-acid battery', 'accumulateur au plomb'],
  'ctl.n': ['Number of cells in series', 'Nombre d’éléments en série'],
  'hint.cells': ['Cells in series add their voltages.', 'Les éléments en série ajoutent leurs tensions.'],
  vsym: ['V', 'U'], 'm.one': ['One cell', 'Un élément'], 'm.total': ['Battery', 'Batterie'],
  'd.dry': ['Zinc can, carbon rod and a moist paste of ammonium chloride: 1.5 V.', 'Boîtier en zinc, tige de carbone et pâte humide de chlorure d’ammonium : 1,5 V.'],
  'd.alk': ['Electrolyte: a strong base (potassium hydroxide). 1.5 V, longer service.', 'Électrolyte : une base forte (hydroxyde de potassium). 1,5 V, plus longue durée.'],
  'd.lead': ['Lead and lead oxide plates in sulphuric acid. It can be recharged (car battery).', 'Plaques de plomb et d’oxyde de plomb dans l’acide sulfurique. Il se recharge (batterie de voiture).'],

  'ctl.plant': ['Power station', 'Centrale'], 'pl.fossil': ['fossil fuel', 'thermique'], 'pl.nuclear': ['nuclear', 'nucléaire'], 'pl.hydro': ['hydroelectric', 'hydroélectrique'],
  'hint.plants': ['In all three, a turbine turns a generator.', 'Dans les trois, une turbine fait tourner un alternateur.'],
  steam: ['steam', 'vapeur'], turbine: ['turbine', 'turbine'], generator: ['generator', 'alternateur'],
  'm.source': ['Source', 'Source'], 'src.fossil': ['coal, oil, gas (non-renewable)', 'charbon, pétrole, gaz (non renouvelables)'], 'src.nuclear': ['uranium or plutonium', 'uranium ou plutonium'], 'src.hydro': ['falling water', 'chute d’eau'],
  'm.chain': ['Energy chain', 'Chaîne d’énergie'], 'ch.fossil': ['chemical → heat → mechanical → electric', 'chimique → thermique → mécanique → électrique'], 'ch.nuclear': ['nuclear → heat → mechanical → electric', 'nucléaire → thermique → mécanique → électrique'], 'ch.hydro': ['potential → kinetic → mechanical → electric', 'potentielle → cinétique → mécanique → électrique'],
  'env.fossil': ['Smoke: carbon dioxide and sulphur gases, acid rain.', 'Fumées : dioxyde de carbone et gaz soufrés, pluies acides.'],
  'env.nuclear': ['No air pollution in normal use, but dangerous radioactive wastes.', 'Pas de pollution de l’air en fonctionnement normal, mais des déchets radioactifs dangereux.'],
  'env.hydro': ['Clean and cheap: no pollution in the production.', 'Propre et peu coûteuse : pas de pollution à la production.'],

  'act.motor.goal': ['Follow the energy consumed by a motor.', 'Suivre l’énergie consommée par un moteur.'],
  'act.motor.steps': [['Choose V = 6 V, e = 4 V, r = 1 Ω.', 'Note the values and calculate the three powers.', 'Block the rotor.'], ['Choisis U = 6 V, e = 4 V, r = 1 Ω.', 'Note les valeurs et calcule les trois puissances.', 'Bloque le rotor.']],
  'act.motor.questions': [
    [['Motor: e = 4 V, r = 1 Ω, V = 6 V, I = 2 A. Power consumed, useful, lost?', '12 W, 8 W and 4 W.'], ['Energy consumed in 2 hours?', '12 W × 2 h = 24 Wh = 86 400 J.']],
    [['Moteur : e = 4 V, r = 1 Ω, U = 6 V, I = 2 A. Puissances consommée, utile, perdue ?', '12 W, 8 W et 4 W.'], ['Énergie consommée en 2 heures ?', '12 W × 2 h = 24 Wh = 86 400 J.']]],
  'act.electrolysis.goal': ['See what an electrolytic cell does with electric energy.', 'Voir ce qu’un électrolyseur fait de l’énergie électrique.'],
  'act.electrolysis.steps': [['Close the circuit.', 'Say where each kind of ion goes.'], ['Ferme le circuit.', 'Dis où va chaque type d’ions.']],
  'act.electrolysis.questions': [[['What is electrolysis?', 'The breakdown of a compound by an electric current.']], [['Qu’est-ce que l’électrolyse ?', 'La décomposition d’un corps par le courant électrique.']]],
  'act.cells.goal': ['Combine cells to obtain a larger voltage.', 'Associer des éléments pour obtenir une tension plus grande.'],
  'act.cells.steps': [['Make 6 V with dry cells.', 'Make 12 V with lead-acid cells.'], ['Obtiens 6 V avec des piles sèches.', 'Obtiens 12 V avec des éléments au plomb.']],
  'act.cells.questions': [[['How many dry cells give 6 V?', 'Four in series.'], ['Which of these can be recharged?', 'The lead-acid battery.']], [['Combien de piles sèches donnent 6 V ?', 'Quatre en série.'], ['Lequel peut être rechargé ?', 'L’accumulateur au plomb.']]],
  'act.plants.goal': ['Compare the power stations.', 'Comparer les centrales électriques.'],
  'act.plants.steps': [['Look at each power station.', 'Find what they have in common.', 'Compare their effects on the environment.'], ['Observe chaque centrale.', 'Trouve ce qu’elles ont en commun.', 'Compare leurs effets sur l’environnement.']],
  'act.plants.questions': [[['Which fossil fuel pollutes least?', 'Natural gas.'], ['Name a lake used for hydroelectricity in Lebanon.', 'Qaraoun.']], [['Quel combustible fossile pollue le moins ?', 'Le gaz naturel.'], ['Cite un lac utilisé pour l’hydroélectricité au Liban.', 'Qaraoun.']]],

  'info.book': ['Sec 2 H, chapter 2, pages 19–27. Not required in 2026–2027.', 'Sec 2 H, chapitre 2, pages 19–27. Non requis en 2026–2027.'],
  'info.model': [['Motor: V = e + r I ; P = V I = e I + r I².', 'Dry and alkaline cells 1.5 V ; one lead-acid cell 2 V.'], ['Moteur : U = e + r I ; P = U I = e I + r I².', 'Piles sèches et alcalines 1,5 V ; un élément au plomb 2 V.']],
  'info.assumptions': [['e is taken constant while the rotor turns.', 'The 2 V of a lead-acid cell is the usual value.', 'The book calls ammonium chloride a “dry base”; it is in fact a salt.'], ['e est supposée constante quand le rotor tourne.', 'Les 2 V d’un élément au plomb sont la valeur usuelle.', 'Le livre appelle le chlorure d’ammonium une « base sèche » ; c’est en réalité un sel.']],
});
