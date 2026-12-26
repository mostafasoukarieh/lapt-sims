// Terminology from the Sec 2 H CRDP books, chapter 3 (Transformers and power transmission / Transformateur et transport d'énergie).
import { bi } from '../../../shared/tab-kit.js';
const C = ['Chapter 3: Transformers and power transmission', 'Chapitre 3 : Transformateur et transport d’énergie'];
const ref = (en, fr) => [`${C[0]} · ${en}`, `${C[1]} · ${fr}`];

export default bi({
  title: ['Transformer and power transmission', 'Transformateur et transport d’énergie'],
  'tab.transformer': ['Transformer', 'Transformateur'],
  'tab.transport': ['Power transmission', 'Transport de l’énergie'],
  'tab.meter': ['Meter and bill', 'Compteur et facture'],
  'ref.transformer': ref('3.1 Transformer · 3.3 Voltage and current modification · pages 29–30 · Questions 1–3, 14–17', '3.1 Transformateur · 3.3 Modifications de la tension et du courant · pages 29–30 · questions 1–3, 14–17'),
  'ref.transport': ref('3.2 Power transmission from the station to the house · pages 29–30 · Question 10', '3.2 Transport d’énergie de la centrale à la maison · pages 29–30 · question 10'),
  'ref.meter': ref('3.4 Electric meter · 3.5 Cost of electric energy · pages 30–31 · Question 18', '3.4 Compteur électrique · 3.5 Prix de l’énergie électrique · pages 30–31 · question 18'),

  'sym.U': ['V', 'U'],
  'ctl.source': ['Source of the primary', 'Source du primaire'],
  'src.ac': ['AC', 'Alternative'], 'src.dc': ['DC', 'Continue'],
  'ctl.v1': ['Primary voltage V1', 'Tension au primaire U1'],
  'ctl.n1': ['Turns of the primary n1', 'Spires du primaire n1'],
  'ctl.n2': ['Turns of the secondary n2', 'Spires du secondaire n2'],
  'ctl.load': ['Resistance of the lamp', 'Résistance de la lampe'],
  'ctl.record': ['Note this set-up', 'Noter ce montage'],
  'hint.transformer': ['Calculate V2 from V2 / V1 = n2 / n1, and the ratio of the currents I2 / I1.', 'Calcule U2 à partir de U2 / U1 = n2 / n1, puis le rapport des intensités I2 / I1.'],
  primary: ['primary (input)', 'primaire (entrée)'],
  secondary: ['secondary (output)', 'secondaire (sortie)'],
  core: ['iron core', 'noyau de fer'],
  'm.type': ['Transformer', 'Transformateur'],
  up: ['step-up', 'survolteur'], down: ['step-down', 'sous-volteur'], same: ['same voltage', 'même tension'],
  'm.v1': ['Primary voltage V1', 'Tension au primaire U1'],
  'm.i1': ['Primary current I1', 'Intensité au primaire I1'],
  'fb.dc': ['A transformer does not work with a DC voltage: nothing is produced in the secondary.', 'Un transformateur ne fonctionne pas avec une tension continue : rien n’apparaît au secondaire.'],

  'ctl.use': ['Transformers', 'Transformateurs'],
  'use.no': ['Without (220 V)', 'Sans (220 V)'],
  'use.yes': ['With transformers', 'Avec transformateurs'],
  'ctl.p': ['Power to transmit P', 'Puissance à transporter P'],
  'ctl.u': ['Voltage of the line', 'Tension de la ligne'],
  'ctl.r': ['Resistance of the line R', 'Résistance de la ligne R'],
  'hint.transport': ['For the same power, raise the voltage and watch the current and the losses.', 'Pour la même puissance, augmente la tension et observe l’intensité et les pertes.'],
  station: ['power station', 'centrale'], town: ['houses', 'maisons'],
  stepUp: ['step-up', 'survolteur'], stepDown: ['step-down', 'sous-volteur'],
  lost: ['Power lost as heat in the line', 'Puissance perdue en chaleur dans la ligne'],
  'm.U': ['Voltage of the line', 'Tension de la ligne'],
  'm.I': ['Current I = P / V', 'Intensité I = P / U'],
  'm.loss': ['Losses R × I²', 'Pertes R × I²'],
  'm.out': ['Power received', 'Puissance reçue'],
  'fb.impossible': ['Impossible: the line would lose all the power. The voltage must be raised.', 'Impossible : la ligne perdrait toute la puissance. Il faut élever la tension.'],
  'fb.high': ['Large losses in the line.', 'Grandes pertes dans la ligne.'],
  'fb.low': ['Small losses: efficient transmission.', 'Faibles pertes : transport efficace.'],

  'ctl.next': ['Next reading', 'Relevé suivant'],
  'ctl.bill': ['Prepare the bill', 'Établir la facture'],
  'hint.meter': ['Find the energy consumed between the two readings, then its cost with the book’s prices (each price applies only to its own part).', 'Trouve l’énergie consommée entre les deux relevés, puis son prix avec les tarifs du livre (chaque prix ne s’applique qu’à sa tranche).'],
  lastReading: ['Last reading', 'Ancien relevé'],
  newReading: ['Present reading', 'Nouveau relevé'],
  tariff: ['Prices of the book (not today’s prices)', 'Tarifs du livre (pas les tarifs actuels)'],
  tier1: ['first 200 kWh', 'les 200 premiers kWh'],
  tier2: ['from 200 to 600 kWh', 'de 200 à 600 kWh'],
  tier3: ['above 600 kWh', 'au-delà de 600 kWh'],
  ll: ['L.L.', 'L.L.'],
  'm.last': ['Last reading', 'Ancien relevé'],
  'm.now': ['Present reading', 'Nouveau relevé'],
  'col.reading': ['Readings', 'Relevés'],
  'col.cost': ['Cost (L.L.)', 'Prix (L.L.)'],

  'act.transformer.goal': ['Discover how a transformer changes the voltage and the current.', 'Découvrir comment un transformateur modifie la tension et l’intensité.'],
  'act.transformer.steps': [
    ['With n1 = 400 and n2 = 100, note the set-up and calculate V2.', 'Make n2 larger than n1: which type of transformer is it now?', 'Note this set-up and compare I2 with I1.', 'Change the source to DC.'],
    ['Avec n1 = 400 et n2 = 100, note le montage et calcule U2.', 'Rends n2 plus grand que n1 : de quel type est alors le transformateur ?', 'Note ce montage et compare I2 à I1.', 'Passe à une source continue.']],
  'act.transformer.questions': [
    [['A transformer has 200 primary and 400 secondary turns. What is the current in the secondary?', 'Half that in the primary.'], ['n1 = 400, n2 = 100, V2 = 60 V. What is V1?', 'V1 = V2 × n1 / n2 = 240 V.'], ['Does a transformer work with DC?', 'No: it needs a varying (alternating) voltage.']],
    [['Un transformateur a 200 spires au primaire et 400 au secondaire. Que vaut l’intensité au secondaire ?', 'La moitié de celle du primaire.'], ['n1 = 400, n2 = 100, U2 = 60 V. Que vaut U1 ?', 'U1 = U2 × n1 / n2 = 240 V.'], ['Un transformateur fonctionne-t-il en courant continu ?', 'Non : il faut une tension variable (alternative).']]],
  'act.transport.goal': ['Understand why electric energy is transmitted at high voltage.', 'Comprendre pourquoi l’énergie électrique est transportée sous haute tension.'],
  'act.transport.steps': [
    ['Without transformers, send 20 kW: read the current and the losses.', 'Choose “With transformers” and set 10 kV.', 'Double the voltage and compare the losses.'],
    ['Sans transformateurs, transporte 20 kW : lis l’intensité et les pertes.', 'Choisis « Avec transformateurs » et règle 10 kV.', 'Double la tension et compare les pertes.']],
  'act.transport.questions': [
    [['By what factor are the losses divided when the voltage is multiplied by 10?', 'By 100: the current is divided by 10 and the losses R I² by 100.'], ['Which transformer is at the station, and which one near the houses?', 'Step-up at the station, step-down near the houses.']],
    [['Par combien les pertes sont-elles divisées quand la tension est multipliée par 10 ?', 'Par 100 : l’intensité est divisée par 10 et les pertes R I² par 100.'], ['Quel transformateur est à la centrale, et lequel près des maisons ?', 'Survolteur à la centrale, sous-volteur près des maisons.']]],
  'act.meter.goal': ['Read an electric meter and calculate the bill.', 'Lire un compteur électrique et calculer la facture.'],
  'act.meter.steps': [
    ['Prepare the bill of the first readings (question 18).', 'Calculate the energy, then the cost of each part.', 'Take the next reading and prepare a new bill.'],
    ['Établis la facture des premiers relevés (question 18).', 'Calcule l’énergie, puis le prix de chaque tranche.', 'Fais le relevé suivant et établis une nouvelle facture.']],
  'act.meter.questions': [
    [['What is the commercial unit of energy?', 'The kilowatt-hour (kWh) = 3.6 × 10⁶ J.'], ['Cost for 879 kWh?', '200 × 80 + 400 × 90 + 279 × 100 = 79 900 L.L.']],
    [['Quelle est l’unité commerciale de l’énergie ?', 'Le kilowatt-heure (kWh) = 3,6 × 10⁶ J.'], ['Prix de 879 kWh ?', '200 × 80 + 400 × 90 + 279 × 100 = 79 900 L.L.']]],

  'info.book': ['Sec 2 H, chapter 3, pages 28–32.', 'Sec 2 H, chapitre 3, pages 28–32.'],
  'info.model': [
    ['Ideal transformer: V2 / V1 = n2 / n1, I1 / I2 = n2 / n1, P1 = P2.', 'Line losses: P lost = R I² with I = P / V.', 'Energy: E (kWh) = P (kW) × t (h).'],
    ['Transformateur parfait : U2 / U1 = n2 / n1, I1 / I2 = n2 / n1, P1 = P2.', 'Pertes en ligne : P perdue = R I² avec I = P / U.', 'Énergie : E (kWh) = P (kW) × t (h).']],
  'info.assumptions': [
    ['No losses in the transformers.', 'The line resistance and the powers are chosen for the simulation, not given in the book.', 'The prices are those of the book’s question 18; current prices are different.'],
    ['Pas de pertes dans les transformateurs.', 'La résistance de la ligne et les puissances sont choisies pour la simulation, non données dans le livre.', 'Les tarifs sont ceux de la question 18 du livre ; les tarifs actuels sont différents.']],
});
