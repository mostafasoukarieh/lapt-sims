// Terminology from the Sec 2 H CRDP books, chapter 1 (Electric current / Courant électrique).
import { bi } from '../../../shared/tab-kit.js';
const C = ['Chapter 1: Electric current', 'Chapitre 1 : Courant électrique'];
const ref = (en, fr) => [`${C[0]} · ${en}`, `${C[1]} · ${fr}`];

export default bi({
  title: ['Electric current', 'Courant électrique'],
  'tab.dc': ['Direct current', 'Courant continu'],
  'tab.scope': ['Oscilloscope: DC and AC', 'Oscilloscope : continu et alternatif'],
  'tab.magnet': ['Current from a magnet', 'Courant produit par un aimant'],
  'tab.energy': ['Energy and power', 'Énergie et puissance'],
  'ref.dc': ref('1.1 to 1.3 Direct current and voltage · pages 14–15', '1.1 à 1.3 Courant continu et tension · pages 14–15'),
  'ref.scope': ref('1.4 to 1.7 Oscilloscope · Activity 1 · pages 15–16', '1.4 à 1.7 Oscilloscope · activité 1 · pages 15–16'),
  'ref.magnet': ref('1.8 Activity 2 · page 17', '1.8 Activité 2 · page 17'),
  'ref.energy': ref('1.9 Electric energy · 1.10 Electric power · pages 17–18', '1.9 Énergie électrique · 1.10 Puissance électrique · pages 17–18'),

  min: ['min', 'min'],
  'sym.I': ['I', 'I'],
  'sym.U': ['V', 'U'],
  'sym.sweep': ['Time base', 'Balayage'],
  'sym.dec': ['.', ','],
  'ctl.source': ['DC source G', 'Source de tension continue G'],
  v15: ['1.5 V', '1,5 V'], v45: ['4.5 V', '4,5 V'], v9: ['9 V', '9 V'],
  'ctl.switch': ['Open / close the switch', 'Ouvrir / fermer l’interrupteur'],
  'ctl.record': ['Record a measurement', 'Noter une mesure'],
  'hint.dc': ['Close the circuit, then record I and V at different times (1 min of the experiment passes in 5 s).', 'Ferme le circuit, puis note I et U à différents instants (1 min de l’expérience passe en 5 s).'],
  'm.time': ['Time', 'Temps'],
  'm.i': ['Current I', 'Intensité I'],
  'm.u': ['Voltage V', 'Tension U'],

  'ctl.kind': ['Signal', 'Signal'],
  'kind.dc': ['DC', 'Continue'],
  'kind.ac': ['AC (sinusoidal)', 'Alternative (sinusoïdale)'],
  'kind.rev': ['DC reversed', 'Continue inversée'],
  'ctl.f': ['Frequency of the AC voltage', 'Fréquence de la tension alternative'],
  'ctl.vmax': ['Voltage (maximum value)', 'Tension (valeur maximale)'],
  'ctl.sv': ['Vertical sensitivity Sv', 'Sensibilité verticale Sv'],
  'ctl.vb': ['Time base', 'Balayage'],
  sv1: ['1 V/div', '1 V/div'], sv2: ['2 V/div', '2 V/div'], sv5: ['5 V/div', '5 V/div'],
  vb100: ['10 ms/div', '10 ms/div'], vb50: ['5 ms/div', '5 ms/div'], vb20: ['2 ms/div', '2 ms/div'], vb10: ['1 ms/div', '1 ms/div'], vb5: ['0.5 ms/div', '0,5 ms/div'],
  'ctl.recordScope': ['Measure this signal', 'Mesurer ce signal'],
  'hint.scope': ['For the AC voltage: count n, the divisions of one period, then T = n × time base and f = 1/T. The maximum value is (m/2) × Sv, where m is the number of divisions from the lowest to the highest point.', 'Pour la tension alternative : compte n, les divisions d’une période, puis T = n × balayage et f = 1/T. La valeur maximale est (m/2) × Sv, m étant le nombre de divisions du point le plus bas au point le plus haut.'],
  'm.sv': ['Vertical sensitivity Sv', 'Sensibilité verticale Sv'],
  'm.vb': ['Time base', 'Balayage'],
  'col.n': ['n (div)', 'n (div)'],
  'col.vm': ['Vmax (V)', 'Umax (V)'],
  'fb.dc': ['A DC voltage has no period: choose AC.', 'Une tension continue n’a pas de période : choisis alternative.'],
  'fb.off': ['The trace does not fit on the screen (one full period and the whole amplitude): change Sv or the time base.', 'Le signal ne tient pas sur l’écran (une période entière et toute l’amplitude) : change Sv ou le balayage.'],

  'ctl.pole': ['Pole of the magnet facing the coil', 'Pôle de l’aimant face à la bobine'],
  'pole.N': ['North N', 'Nord N'], 'pole.S': ['South S', 'Sud S'],
  'ctl.turns': ['Number of turns of the coil', 'Nombre de spires de la bobine'],
  'ctl.in': ['Move the magnet in', 'Introduire l’aimant'],
  'ctl.out': ['Move the magnet out', 'Retirer l’aimant'],
  'hint.magnet': ['You can also drag the magnet with your finger: quickly, slowly, or not at all.', 'Tu peux aussi déplacer l’aimant avec le doigt : vite, lentement, ou pas du tout.'],
  coil: ['coil', 'bobine'],
  'm.g': ['Galvanometer', 'Galvanomètre'],
  'dev.right': ['deviates to the right', 'dévie à droite'],
  'dev.left': ['deviates to the left', 'dévie à gauche'],
  'dev.none': ['at zero', 'à zéro'],
  'm.kind': ['Current obtained by moving in and out', 'Courant obtenu par va-et-vient'],
  'm.alt': ['alternating (it changes direction)', 'alternatif (il change de sens)'],

  'ctl.app': ['Appliance', 'Appareil'],
  'app.heater': ['Heater', 'Radiateur'],
  'app.bulb': ['100 W bulb', 'Ampoule 100 W'],
  'app.dishwasher': ['Dishwasher', 'Lave-vaisselle'],
  'app.lamp20': ['20 V lamp', 'Lampe 20 V'],
  'app.oven': ['Oven', 'Four'],
  'ctl.min': ['Operating time', 'Durée de fonctionnement'],
  'ctl.calc': ['Study this case', 'Étudier ce cas'],
  'hint.energy': ['For each case calculate the charge Q, the power P and the energy E.', 'Pour chaque cas, calcule la quantité d’électricité Q, la puissance P et l’énergie E.'],
  meter: ['Electric meter', 'Compteur électrique'],
  meterNote: ['the disk turns faster when P is larger', 'le disque tourne plus vite si P est plus grande'],
  'm.dur': ['Time t', 'Durée t'],
  'col.app': ['Appliance', 'Appareil'],

  'act.dc.goal': ['Show that a direct current keeps the same value as time goes on.', 'Montrer qu’un courant continu garde la même valeur au cours du temps.'],
  'act.dc.steps': [
    ['Choose the 4.5 V source and close the switch.', 'Record I and V five times at different moments.', 'Look at the two graphs.', 'Choose 9 V, close the circuit and record again: compare the currents.'],
    ['Choisis la source de 4,5 V et ferme l’interrupteur.', 'Note I et U cinq fois à des instants différents.', 'Observe les deux graphiques.', 'Choisis 9 V, ferme le circuit et note de nouveau : compare les intensités.']],
  'act.dc.questions': [
    [['What is the shape of the graph of I as a function of time?', 'A horizontal line: the current does not change. It is a direct current (DC).'], ['How are the ammeter and the voltmeter connected?', 'The ammeter in series; the voltmeter in parallel with the lamp.'], ['Calculate I for 4.5 V and R = 1800 Ω.', 'I = 4.5 / 1800 = 0.0025 A = 2.5 mA.']],
    [['Quelle est l’allure du graphique de I en fonction du temps ?', 'Une droite horizontale : l’intensité ne change pas. C’est un courant continu.'], ['Comment sont branchés l’ampèremètre et le voltmètre ?', 'L’ampèremètre en série ; le voltmètre en dérivation aux bornes de la lampe.'], ['Calcule I pour 4,5 V et R = 1800 Ω.', 'I = 4,5 / 1800 = 0,0025 A = 2,5 mA.']]],
  'act.scope.goal': ['Read a DC voltage and the period, frequency and maximum value of an AC voltage.', 'Lire une tension continue ainsi que la période, la fréquence et la valeur maximale d’une tension alternative.'],
  'act.scope.steps': [
    ['Choose DC, then DC reversed: where does the line go?', 'Choose AC at 100 Hz and a time base of 2 ms/div.', 'Press Measure and complete T, f and Vmax.', 'Change the frequency, then the time base, and measure again.'],
    ['Choisis Continue, puis Continue inversée : où va la ligne ?', 'Choisis Alternative à 100 Hz et un balayage de 2 ms/div.', 'Appuie sur Mesurer et complète T, f et Umax.', 'Change la fréquence, puis le balayage, et mesure de nouveau.']],
  'act.scope.questions': [
    [['What happens when the connections are reversed?', 'The line moves below the middle of the screen: the voltage is negative.'], ['If one period covers 10 divisions at 2 ms/div, what are T and f?', 'T = 20 ms = 0.02 s and f = 1/T = 50 Hz.'], ['Can a DC voltmeter show how an AC voltage varies?', 'No: we use an oscilloscope.']],
    [['Que se passe-t-il quand on inverse les branchements ?', 'La ligne passe sous le milieu de l’écran : la tension est négative.'], ['Si une période occupe 10 divisions à 2 ms/div, que valent T et f ?', 'T = 20 ms = 0,02 s et f = 1/T = 50 Hz.'], ['Un voltmètre continu peut-il montrer la variation d’une tension alternative ?', 'Non : on utilise un oscilloscope.']]],
  'act.magnet.goal': ['Observe that a moving magnet produces a current in a coil.', 'Observer qu’un aimant en mouvement produit un courant dans une bobine.'],
  'act.magnet.steps': [
    ['Move the magnet in, then out, and watch the needle.', 'Leave the magnet at rest inside the coil.', 'Change the pole facing the coil and repeat the two movements.', 'Choose 600 turns and compare the deviation with 100 turns.'],
    ['Introduis l’aimant, puis retire-le, et observe l’aiguille.', 'Laisse l’aimant au repos dans la bobine.', 'Change le pôle face à la bobine et refais les deux mouvements.', 'Choisis 600 spires et compare la déviation avec 100 spires.']],
  'act.magnet.questions': [
    [['Is there a current when the magnet is at rest?', 'No: the current exists only while the magnet (or the coil) moves.'], ['Is the current obtained by moving in and out DC or AC?', 'AC: it rises from zero, returns to zero, then flows the other way.']],
    [['Y a-t-il un courant quand l’aimant est au repos ?', 'Non : le courant n’existe que pendant le mouvement de l’aimant (ou de la bobine).'], ['Le courant obtenu par va-et-vient est-il continu ou alternatif ?', 'Alternatif : il part de zéro, revient à zéro, puis circule dans l’autre sens.']]],
  'act.energy.goal': ['Calculate the charge, the energy and the power of electrical appliances.', 'Calculer la quantité d’électricité, l’énergie et la puissance d’appareils électriques.'],
  'act.energy.steps': [
    ['Choose the heater and 10 minutes, then press Study this case.', 'Calculate Q = I × t (t in seconds), P = V × I and E in kWh.', 'Study two other appliances and find which one uses the most energy.'],
    ['Choisis le radiateur et 10 minutes, puis appuie sur Étudier ce cas.', 'Calcule Q = I × t (t en secondes), P = U × I et E en kWh.', 'Étudie deux autres appareils et cherche celui qui consomme le plus d’énergie.']],
  'act.energy.questions': [
    [['A 12 V car battery supplies 2 × 10⁴ C to start the motor. What energy is used?', 'E = V × Q = 12 × 2 × 10⁴ = 2.4 × 10⁵ J.'], ['A 5 A current boils a kettle in 300 s using 3.6 × 10⁵ J. What is the voltage?', 'V = E / (I × t) = 360 000 / 1500 = 240 V.'], ['What current does a 1200 W dishwasher draw on 220 V?', 'I = P / V = 1200 / 220 ≈ 5.45 A.']],
    [['Une batterie de 12 V fournit 2 × 10⁴ C pour démarrer le moteur. Quelle énergie est utilisée ?', 'E = U × Q = 12 × 2 × 10⁴ = 2,4 × 10⁵ J.'], ['Un courant de 5 A fait bouillir une bouilloire en 300 s avec 3,6 × 10⁵ J. Quelle est la tension ?', 'U = E / (I × t) = 360 000 / 1500 = 240 V.'], ['Quelle intensité traverse un lave-vaisselle de 1200 W sous 220 V ?', 'I = P / U = 1200 / 220 ≈ 5,45 A.']]],

  'info.book': ['Sec 2 H, chapter 1, pages 13–18.', 'Sec 2 H, chapitre 1, pages 13–18.'],
  'info.model': [
    ['Direct current: I = V / R, constant in time.', 'Sinusoidal voltage: v = Vmax sin(2πft), T = 1/f.', 'A current is induced only while the magnetic field through the coil changes.', 'Q = I × t ; E = V × I × t = V × Q ; P = E/t = V × I ; 1 kWh = 3.6 × 10⁶ J.'],
    ['Courant continu : I = U / R, constant au cours du temps.', 'Tension sinusoïdale : u = Umax sin(2πft), T = 1/f.', 'Un courant est induit seulement quand le champ magnétique dans la bobine varie.', 'Q = I × t ; E = U × I × t = U × Q ; P = E/t = U × I ; 1 kWh = 3,6 × 10⁶ J.']],
  'info.assumptions': [
    ['The source and the meters are ideal.', 'The galvanometer deviation is qualitative (no unit).', 'The same simple formula P = V × I is used for the AC appliances, with effective values.'],
    ['La source et les appareils de mesure sont idéaux.', 'La déviation du galvanomètre est qualitative (sans unité).', 'La même formule simple P = U × I est utilisée pour les appareils en alternatif, avec les valeurs efficaces.']],
});
