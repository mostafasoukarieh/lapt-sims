// Terminology from the Sec 2 H CRDP books, chapter 4 (Domestic electricity and its dangers / L'électricité domestique et ses dangers).
import { bi } from '../../../shared/tab-kit.js';
const C = ['Chapter 4: Domestic electricity and its dangers', 'Chapitre 4 : L’électricité domestique et ses dangers'];
const ref = (en, fr) => [`${C[0]} · ${en}`, `${C[1]} · ${fr}`];

export default bi({
  title: ['Electricity at home and in the car', 'L’électricité à la maison et dans la voiture'],
  'tab.house': ['The house circuit', 'Le circuit de la maison'],
  'tab.appliance': ['Buying an appliance', 'Achat d’un appareil'],
  'tab.car': ['The car circuit', 'Le circuit de la voiture'],
  'tab.safety': ['Dangers', 'Dangers'],
  'ref.house': ref('4.1 to 4.3 · pages 34–35 · Questions 1–5, 11, 12', '4.1 à 4.3 · pages 34–35 · questions 1–5, 11, 12'),
  'ref.appliance': ref('4.4 Buying an electrical appliance · page 35', '4.4 Achat d’un appareil électrique · page 35'),
  'ref.car': ref('4.5 Electricity in the car · pages 36–37 · Questions 6, 7', '4.5 L’électricité dans la voiture · pages 36–37 · questions 6, 7'),
  'ref.safety': ref('4.6 Dangers of electricity · pages 38–39 · Questions 8–10', '4.6 Dangers de l’électricité · pages 38–39 · questions 8–10'),

  'app.bulb60': ['60 W lamp', 'Lampe 60 W'], 'app.toaster': ['Toaster', 'Grille-pain'], 'app.radio': ['Radio', 'Radio'], 'app.bulb120': ['120 W lamp', 'Lampe 120 W'], 'app.heater': ['Heater', 'Radiateur'],
  'ctl.fuse': ['Fuse / circuit breaker', 'Fusible / disjoncteur'],
  f5: ['5 A', '5 A'], f10: ['10 A', '10 A'], f20: ['20 A', '20 A'],
  'ctl.short': ['Make a short circuit', 'Provoquer un court-circuit'],
  'ctl.reset': ['Reset the breaker', 'Réarmer le disjoncteur'],
  'hint.house': ['Switch the appliances on one after the other and follow the total current.', 'Mets les appareils en marche l’un après l’autre et suis l’intensité totale.'],
  meter: ['Meter', 'Compteur'], fuse: ['Fuse', 'Fusible'], short: ['short circuit', 'court-circuit'],
  'm.total': ['Total power', 'Puissance totale'],
  'm.I': ['Total current', 'Intensité totale'],
  'm.fuse': ['Maximum current allowed', 'Intensité maximale permise'],
  'fb.short': ['Short circuit: the current becomes very large and the protection cuts the circuit.', 'Court-circuit : l’intensité devient très grande et la protection coupe le circuit.'],
  'fb.over': ['Overload: the total current is larger than the rating, the protection cuts the circuit.', 'Surcharge : l’intensité totale dépasse le calibre, la protection coupe le circuit.'],
  'fb.near': ['Close to the limit.', 'Proche de la limite.'],

  'ctl.app': ['Appliance', 'Appareil'],
  'lab.vacuum': ['Vacuum cleaner', 'Aspirateur'], 'lab.recorder': ['Radio recorder', 'Radiocassette'], 'lab.tv': ['Television', 'Téléviseur'], 'lab.iron': ['Iron', 'Fer à repasser'], 'lab.toaster': ['Toaster', 'Grille-pain'],
  'ctl.mains': ['Voltage of your mains', 'Tension de ton secteur'],
  v220: ['220 V (Lebanon)', '220 V (Liban)'], v110: ['110 V', '110 V'],
  'ctl.hours': ['Daily use', 'Utilisation par jour'],
  'ctl.study': ['Study this appliance', 'Étudier cet appareil'],
  'hint.appliance': ['Calculate the current it draws on 220 V (I = P / V) and the energy used each day.', 'Calcule l’intensité absorbée sous 220 V (I = P / U) et l’énergie consommée chaque jour.'],
  warnLabel: ['WARNING: do not open. Risk of electric shock.', 'ATTENTION : ne pas ouvrir. Risque d’électrocution.'],
  mains: ['Mains', 'Secteur'], compatible: ['suitable', 'convient'], incompatible: ['not suitable', 'ne convient pas'],
  'm.fit': ['Can it be plugged in directly?', 'Peut-on le brancher directement ?'],
  yes: ['yes', 'oui'], needTr: ['no: a transformer is needed', 'non : il faut un transformateur'],
  'col.app': ['Appliance', 'Appareil'],

  'ctl.key': ['Ignition key', 'Clé de contact'],
  'ctl.engine': ['Start / stop the engine', 'Démarrer / arrêter le moteur'],
  'car.side': ['sidelights', 'feux de position'], 'car.head': ['headlights', 'phares'], 'car.wiper': ['wipers', 'essuie-glaces'], 'car.radio': ['radio', 'radio'],
  'hint.car': ['Turn the key, switch on the devices, then start the engine and watch the ammeter.', 'Tourne la clé, mets des appareils en marche, puis démarre le moteur et observe l’ampèremètre.'],
  frame: ['all circuits return through the car’s frame', 'tous les circuits sont fermés à travers la carrosserie'],
  ignKey: ['ignition switch', 'contact'], dynamo: ['dynamo', 'dynamo'], ignition: ['spark plugs', 'bougies'],
  charging: ['charging', 'en charge'], discharging: ['discharging', 'se décharge'],
  'm.load': ['Current used by the devices', 'Intensité utilisée par les appareils'],
  'm.dyn': ['Current given by the dynamo', 'Intensité fournie par la dynamo'],
  'm.bat': ['Battery', 'Batterie'],
  'fb.drain': ['Engine stopped: the battery alone feeds the devices and runs down.', 'Moteur arrêté : la batterie seule alimente les appareils et se décharge.'],

  'ctl.kind': ['Type of voltage', 'Type de tension'],
  'src.ac': ['AC', 'Alternative'], 'src.dc': ['DC', 'Continue'],
  'ctl.u': ['Voltage touched', 'Tension touchée'],
  'ctl.skin': ['Skin', 'Peau'], 'skin.dry': ['dry', 'sèche'], 'skin.wet': ['wet', 'mouillée'],
  'hint.safety': ['Never experiment with real mains voltage: it can kill. This is only a model.', 'Ne fais jamais d’essais avec le secteur : il peut tuer. Ceci n’est qu’un modèle.'],
  'th.least': ['Least current detected', 'Courant minimal perceptible'],
  'th.muscle': ['Threshold of muscular control', 'Seuil du contrôle musculaire'],
  'th.danger': ['Danger to life', 'Danger de mort'],
  'th.fibril': ['Ventricular fibrillation', 'Fibrillation ventriculaire'],
  'th.none': ['Below the current that can be felt.', 'En dessous du courant perceptible.'],
  wires: ['Colours of a flexible cable', 'Couleurs d’un câble souple'],
  'w.live': ['live (brown)', 'phase (marron)'], 'w.neutral': ['neutral (blue)', 'neutre (bleu)'], 'w.earth': ['earth (green-yellow)', 'terre (vert-jaune)'],
  'm.R': ['Resistance of the body (model)', 'Résistance du corps (modèle)'],
  'm.body': ['Current through the body', 'Intensité dans le corps'],

  'act.house.goal': ['Understand how the appliances of a house are connected and protected.', 'Comprendre comment les appareils d’une maison sont branchés et protégés.'],
  'act.house.steps': [
    ['Switch on the lamps and the radio: does switching one off affect the others?', 'With the 10 A fuse, add the toaster, then the heater.', 'Reset, choose 20 A and try again.', 'Make a short circuit.'],
    ['Allume les lampes et la radio : éteindre l’un change-t-il les autres ?', 'Avec le fusible de 10 A, ajoute le grille-pain, puis le radiateur.', 'Réarme, choisis 20 A et recommence.', 'Provoque un court-circuit.']],
  'act.house.questions': [
    [['Are the lamps of a house connected in series or in parallel?', 'In parallel: each one works independently, on 220 V.'], ['What is the role of a fuse?', 'It cuts the circuit when the current is too large (overload or short circuit).'], ['What advantage has a circuit breaker over a fuse?', 'It is not replaced after it cuts: it is switched on again.']],
    [['Les lampes d’une maison sont-elles en série ou en dérivation ?', 'En dérivation : chacune fonctionne indépendamment, sous 220 V.'], ['Quel est le rôle d’un fusible ?', 'Il coupe le circuit quand l’intensité est trop grande (surcharge ou court-circuit).'], ['Quel avantage a un disjoncteur sur un fusible ?', 'On ne le remplace pas après la coupure : on le réarme.']]],
  'act.appliance.goal': ['Read the information written on an appliance before buying it.', 'Lire les indications d’un appareil avant de l’acheter.'],
  'act.appliance.steps': [
    ['Check each appliance on 220 V, then on 110 V.', 'Study the vacuum cleaner for 2 h a day and calculate I and E.', 'Compare with the television.'],
    ['Vérifie chaque appareil sous 220 V, puis sous 110 V.', 'Étudie l’aspirateur 2 h par jour et calcule I et E.', 'Compare avec le téléviseur.']],
  'act.appliance.questions': [
    [['Which factors matter when buying an appliance?', 'Voltage, power (or current), time of use, life time, availability and price of spare parts, warranty and maintenance.'], ['What do you do if the appliance is made for 110 V only?', 'Use it through a suitable (step-down) transformer.']],
    [['Quels facteurs comptent quand on achète un appareil ?', 'Tension, puissance (ou intensité), durée d’utilisation, durée de vie, disponibilité et prix des pièces de rechange, garantie et entretien.'], ['Que faire si l’appareil est prévu seulement pour 110 V ?', 'L’utiliser avec un transformateur (sous-volteur) convenable.']]],
  'act.car.goal': ['Discover the role of the battery, the dynamo and the ignition system.', 'Découvrir le rôle de la batterie, de la dynamo et du système d’allumage.'],
  'act.car.steps': [
    ['Turn the key and switch on the headlights and the radio: read the ammeter.', 'Start the engine: what does the ammeter show now?', 'Switch off the key: which devices still work?'],
    ['Tourne la clé et allume les phares et la radio : lis l’ampèremètre.', 'Démarre le moteur : qu’indique maintenant l’ampèremètre ?', 'Coupe le contact : quels appareils marchent encore ?']],
  'act.car.questions': [
    [['What is the role of the dynamo?', 'It charges the battery and compensates the energy used; it works only while the engine runs.'], ['What is the role of the ignition system?', 'It gives a very high voltage (10 to 30 kV) to the spark plugs to ignite the fuel.']],
    [['Quel est le rôle de la dynamo ?', 'Elle charge la batterie et compense l’énergie consommée ; elle ne marche que si le moteur tourne.'], ['Quel est le rôle du système d’allumage ?', 'Il fournit une très haute tension (10 à 30 kV) aux bougies pour enflammer le carburant.']]],
  'act.safety.goal': ['Know when an electric current becomes dangerous for the human body.', 'Savoir quand un courant électrique devient dangereux pour le corps humain.'],
  'act.safety.steps': [
    ['With dry skin, raise the AC voltage slowly and watch the thresholds.', 'Repeat at the same voltage with wet skin.', 'Compare AC and DC at the same voltage.'],
    ['Avec la peau sèche, augmente lentement la tension alternative et observe les seuils.', 'Refais à la même tension avec la peau mouillée.', 'Compare l’alternatif et le continu à la même tension.']],
  'act.safety.questions': [
    [['Why is electricity more dangerous with a wet skin?', 'The resistance of the body decreases, so the current increases.'], ['Name two serious dangers of electricity.', 'Electric shock (burns, death) and fire.'], ['How are wires insulated?', 'With a plastic material, usually PVC.']],
    [['Pourquoi l’électricité est-elle plus dangereuse quand la peau est mouillée ?', 'La résistance du corps diminue, donc l’intensité augmente.'], ['Cite deux dangers graves de l’électricité.', 'L’électrocution (brûlures, mort) et l’incendie.'], ['Comment isole-t-on les fils ?', 'Avec une matière plastique, généralement le PVC.']]],

  'info.book': ['Sec 2 H, chapter 4, pages 33–39.', 'Sec 2 H, chapitre 4, pages 33–39.'],
  'info.model': [
    ['Appliances in parallel: the total current is the sum of the currents I = P / V.', 'A fuse or circuit breaker cuts the circuit above its rating.', 'Body current I = V / R ; thresholds of the book (page 39).'],
    ['Appareils en dérivation : l’intensité totale est la somme des intensités I = P / U.', 'Un fusible ou un disjoncteur coupe le circuit au-delà de son calibre.', 'Courant dans le corps I = U / R ; seuils du livre (page 39).']],
  'info.assumptions': [
    ['Appliance powers, car currents and body resistances (dry 5000 Ω, wet 1500 Ω) are values chosen for the simulation; a real body resistance varies a lot.', 'The book’s table of wire sizes (page 37) writes “14 mm … 6 mm”: these are American wire gauge numbers, not millimetres.'],
    ['Les puissances, les intensités de la voiture et les résistances du corps (sec 5000 Ω, mouillé 1500 Ω) sont choisies pour la simulation ; la résistance réelle du corps varie beaucoup.', 'Le tableau des fils du livre (page 37) écrit « 14 mm … 6 mm » : ce sont des numéros de calibre américain (AWG), non des millimètres.']],
});
