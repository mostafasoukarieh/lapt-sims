// Terminology from the Sec 2 H CRDP books, chapter 6 (Electromagnetic waves / Ondes électromagnétiques).
import { bi } from '../../../shared/tab-kit.js';
const C = ['Chapter 6: Electromagnetic waves', 'Chapitre 6 : Ondes électromagnétiques'];
const ref = (en, fr) => [`${C[0]} · ${en}`, `${C[1]} · ${fr}`];

export default bi({
  title: ['Electromagnetic waves', 'Ondes électromagnétiques'],
  'tab.wave': ['A wave', 'Une onde'],
  'tab.spectrum': ['Spectrum and photons', 'Spectre et photons'],
  'tab.oven': ['Microwave oven', 'Four à micro-ondes'],
  'tab.infrared': ['Infrared', 'Infrarouge'],
  'tab.greenhouse': ['Greenhouse effect', 'Effet de serre'],
  'ref.wave': ref('6.1 Characteristics of waves · page 48 · Questions 1, 7, 10', '6.1 Caractéristiques des ondes · page 48 · questions 1, 7, 10'),
  'ref.spectrum': ref('6.2, 6.3 Photons and electromagnetic waves · pages 48–49 · Questions 3, 4, 6, 8, 11–14', '6.2, 6.3 Photons et ondes électromagnétiques · pages 48–49 · questions 3, 4, 6, 8, 11–14'),
  'ref.oven': ref('6.4 Microwave oven · pages 49–50', '6.4 Four à micro-ondes · pages 49–50'),
  'ref.infrared': ref('6.5 to 6.7 Infrared radiation · pages 50–51', '6.5 à 6.7 Rayonnement infrarouge · pages 50–51'),
  'ref.greenhouse': ref('6.8 The greenhouse effect · page 52', '6.8 L’effet de serre · page 52'),

  'ctl.amp': ['Amplitude', 'Amplitude'], 'ctl.lam': ['Wavelength λ', 'Longueur d’onde λ'], 'ctl.f': ['Frequency f', 'Fréquence f'],
  'ctl.record': ['Note this wave', 'Noter cette onde'],
  'hint.wave': ['Water waves as in a ripple tank. Calculate the period T = 1/f and the speed v = f × λ.', 'Ondes à la surface de l’eau, comme dans une cuve à ondes. Calcule la période T = 1/f et la vitesse v = f × λ.'],
  wavelength: ['wavelength', 'longueur d’onde'], amplitude: ['amplitude', 'amplitude'], crest: ['crest', 'crête'], trough: ['trough', 'creux'],
  particleNote: ['the red water particle only moves up and down', 'la particule d’eau rouge ne fait que monter et descendre'],
  propagation: ['propagation', 'propagation'],
  'm.amp': ['Amplitude', 'Amplitude'], 'm.lam': ['Wavelength λ', 'Longueur d’onde λ'], 'm.f': ['Frequency f', 'Fréquence f'],

  'ctl.lg': ['Wavelength in vacuum (scale in powers of 10)', 'Longueur d’onde dans le vide (échelle en puissances de 10)'],
  'q.radio': ['radio', 'radio'], 'q.micro': ['microwaves', 'micro-ondes'], 'q.ir': ['infrared', 'infrarouge'], 'q.red': ['red', 'rouge'], 'q.violet': ['violet', 'violet'], 'q.uv': ['ultraviolet', 'ultraviolet'],
  'ctl.photon': ['Study this photon', 'Étudier ce photon'],
  'hint.spectrum': ['Calculate f = c / λ and E = h × f (c = 3 × 10⁸ m/s, h = 6.6 × 10⁻³⁴ J·s). Type the number in front of the power of 10.', 'Calcule f = c / λ et E = h × f (c = 3 × 10⁸ m/s, h = 6,6 × 10⁻³⁴ J·s). Écris le nombre placé devant la puissance de 10.'],
  'r.radio': ['radio waves', 'ondes radio'], 'r.micro': ['microwaves', 'micro-ondes'], 'r.ir': ['infrared', 'infrarouge'], 'r.visible': ['visible light', 'lumière visible'], 'r.uv': ['ultraviolet', 'ultraviolet'], 'r.x': ['X-rays', 'rayons X'], 'r.gamma': ['gamma rays', 'rayons gamma'],
  incLambda: ['increasing wavelength', 'longueur d’onde croissante'], incF: ['increasing frequency and photon energy', 'fréquence et énergie du photon croissantes'],
  'm.region': ['Radiation', 'Rayonnement'], 'm.freq': ['Frequency f', 'Fréquence f'], 'm.energy': ['Energy of a photon E', 'Énergie d’un photon E'],
  'col.f': ['f (Hz)', 'f (Hz)'], 'col.E': ['E (J)', 'E (J)'],

  'ctl.cont': ['In the oven', 'Dans le four'], 'c.glass': ['Water (glass dish)', 'Eau (plat en verre)'], 'c.metal': ['Metal container', 'Récipient métallique'], 'c.dry': ['Dry object', 'Objet sec'],
  'ctl.start': ['Start / stop', 'Marche / arrêt'], 'ctl.door': ['Open / close the door', 'Ouvrir / fermer la porte'],
  'hint.oven': ['Start the oven with each content and compare the temperatures.', 'Mets le four en marche avec chaque contenu et compare les températures.'],
  magnetron: ['magnetron', 'magnétron'], stirrer: ['stirrer (metal fan)', 'agitateur (ventilateur métallique)'],
  'n.glass': ['The water molecules vibrate very fast: this is heat.', 'Les molécules d’eau vibrent très vite : c’est de la chaleur.'],
  'n.metal': ['Metal reflects microwaves: they do not reach the food.', 'Le métal réfléchit les micro-ondes : elles n’atteignent pas les aliments.'],
  'n.dry': ['Without water molecules there is almost no heating.', 'Sans molécules d’eau, l’échauffement est presque nul.'],
  'm.temp': ['Temperature of the content', 'Température du contenu'], 'm.state': ['Oven', 'Four'],
  'st.on': ['working', 'en marche'], 'st.off': ['off', 'arrêté'], 'st.open': ['door open', 'porte ouverte'],
  'fb.door': ['With the door open the magnetron stops: microwaves can harm the body.', 'Porte ouverte, le magnétron s’arrête : les micro-ondes peuvent nuire au corps.'],
  'fb.metal': ['Never put a metal container in a microwave oven.', 'Ne jamais mettre un récipient métallique dans un four à micro-ondes.'],
  'fb.dry': ['The temperature hardly rises.', 'La température monte à peine.'],

  'ctl.cam': ['Look with', 'Regarder avec'], 'cam.eye': ['the eye', 'l’œil'], 'cam.ir': ['an infrared camera', 'une caméra infrarouge'],
  'ctl.T': ['Temperature of the object', 'Température de l’objet'],
  'o.ice': ['ice', 'glace'], 'o.body': ['human body', 'corps humain'], 'o.iron': ['hot iron', 'fer chaud'], 'o.red': ['red-hot metal', 'métal chauffé au rouge'],
  'hint.infrared': ['Every object emits infrared radiation; the hotter it is, the more it emits.', 'Tout objet émet un rayonnement infrarouge ; plus il est chaud, plus il en émet.'],
  seen: ['seen', 'visible'], notSeen: ['no glow seen', 'aucune lueur visible'],
  'm.emit': ['Radiation emitted', 'Rayonnement émis'], 'em.ir': ['infrared (invisible)', 'infrarouge (invisible)'], 'em.both': ['infrared and red light', 'infrarouge et lumière rouge'],
  'm.amount': ['Amount of infrared', 'Quantité d’infrarouge'], 'am.low': ['small', 'faible'], 'am.mid': ['medium', 'moyenne'], 'am.high': ['large', 'grande'],

  'ctl.glass': ['Put / remove the glass', 'Mettre / enlever le verre'], 'ctl.sun': ['Sunlight', 'Lumière du Soleil'],
  'hint.green': ['Compare the temperature with and without the glass roof.', 'Compare la température avec et sans le toit de verre.'],
  inside: ['Inside', 'Intérieur'],
  legendSun: ['— radiation from the Sun', '— rayonnement du Soleil'], legendIR: ['— infrared from soil and plants', '— infrarouge du sol et des plantes'],
  'm.cover': ['Glass', 'Verre'], 'cov.yes': ['in place', 'en place'], 'cov.no': ['removed', 'enlevé'], 'm.temp2': ['Temperature of the air', 'Température de l’air'],
  'fb.trap': ['The glass lets the Sun’s radiation in but not the long-wavelength infrared out: the energy is trapped.', 'Le verre laisse entrer le rayonnement du Soleil mais pas sortir l’infrarouge de grande longueur d’onde : l’énergie est piégée.'],
  'fb.escape': ['Without glass the infrared radiation escapes.', 'Sans verre, le rayonnement infrarouge s’échappe.'],

  'act.wave.goal': ['Identify the characteristics of a wave.', 'Reconnaître les caractéristiques d’une onde.'],
  'act.wave.steps': [['Change the amplitude, then the wavelength: watch the drawing.', 'Note three different waves.', 'Calculate T and v for each one.'], ['Change l’amplitude, puis la longueur d’onde : observe le dessin.', 'Note trois ondes différentes.', 'Calcule T et v pour chacune.']],
  'act.wave.questions': [
    [['What is the wavelength?', 'The distance between two successive crests (or troughs).'], ['A water wave has T = 0.1 s and λ = 3.3 cm. What is its speed?', 'v = λ / T = 33 cm/s.']],
    [['Qu’est-ce que la longueur d’onde ?', 'La distance entre deux crêtes (ou deux creux) successives.'], ['Une onde à la surface de l’eau a T = 0,1 s et λ = 3,3 cm. Quelle est sa vitesse ?', 'v = λ / T = 33 cm/s.']]],
  'act.spectrum.goal': ['Place the electromagnetic radiations in the spectrum and calculate the energy of a photon.', 'Situer les rayonnements dans le spectre électromagnétique et calculer l’énergie d’un photon.'],
  'act.spectrum.steps': [['Slide from radio waves to gamma rays: what happens to f and E?', 'Choose red, then violet, and study both photons.', 'Compare their energies.'], ['Va des ondes radio aux rayons gamma : que deviennent f et E ?', 'Choisis le rouge, puis le violet, et étudie les deux photons.', 'Compare leurs énergies.']],
  'act.spectrum.questions': [
    [['Which of light, sound, X-rays and ultraviolet is not an electromagnetic wave?', 'Sound.'], ['What is the speed of all electromagnetic waves in vacuum?', '3 × 10⁸ m/s.'], ['A source gives 2 J each second at 5 × 10¹⁴ Hz. How many photons per second?', 'E = h f = 3.3 × 10⁻¹⁹ J, so about 6.1 × 10¹⁸ photons.']],
    [['Parmi la lumière, le son, les rayons X et l’ultraviolet, lequel n’est pas une onde électromagnétique ?', 'Le son.'], ['Quelle est la vitesse de toutes les ondes électromagnétiques dans le vide ?', '3 × 10⁸ m/s.'], ['Une source fournit 2 J par seconde à 5 × 10¹⁴ Hz. Combien de photons par seconde ?', 'E = h f = 3,3 × 10⁻¹⁹ J, donc environ 6,1 × 10¹⁸ photons.']]],
  'act.oven.goal': ['Understand how a microwave oven heats food.', 'Comprendre comment un four à micro-ondes chauffe les aliments.'],
  'act.oven.steps': [['Heat water in the glass dish.', 'Try the metal container, then the dry object.', 'Open the door while the oven is working.'], ['Chauffe de l’eau dans le plat en verre.', 'Essaie le récipient métallique, puis l’objet sec.', 'Ouvre la porte pendant que le four fonctionne.']],
  'act.oven.questions': [
    [['What produces the microwaves?', 'An electron tube called the magnetron.'], ['Into what is electrical energy converted?', 'Into microwave energy, then into heat in the food.']],
    [['Qu’est-ce qui produit les micro-ondes ?', 'Un tube électronique appelé magnétron.'], ['En quoi se transforme l’énergie électrique ?', 'En énergie micro-onde, puis en chaleur dans les aliments.']]],
  'act.infrared.goal': ['See that radiant heat is an invisible radiation.', 'Voir que la chaleur rayonnante est un rayonnement invisible.'],
  'act.infrared.steps': [['Look at the human body with the eye, then with the infrared camera.', 'Raise the temperature and watch the camera.', 'Find when the object starts to glow for the eye.'], ['Regarde le corps humain à l’œil, puis à la caméra infrarouge.', 'Élève la température et observe la caméra.', 'Cherche à partir de quand l’objet rougit pour l’œil.']],
  'act.infrared.questions': [
    [['Name two uses of infrared radiation.', 'Keeping food warm, night photographs, thermography, remote controls, weather satellites.'], ['Name one harm.', 'Too much exposure burns the tissues.']],
    [['Cite deux usages de l’infrarouge.', 'Garder les aliments chauds, photos de nuit, thermographie, télécommandes, satellites météo.'], ['Cite un danger.', 'Une exposition excessive brûle les tissus.']]],
  'act.greenhouse.goal': ['Explain the greenhouse effect.', 'Expliquer l’effet de serre.'],
  'act.greenhouse.steps': [['With the glass in place, raise the sunlight.', 'Remove the glass and wait.', 'Compare the two temperatures.'], ['Avec le verre en place, augmente la lumière.', 'Enlève le verre et attends.', 'Compare les deux températures.']],
  'act.greenhouse.questions': [
    [['Which radiation is trapped inside the greenhouse?', 'The infrared radiation emitted by the soil and the plants (not ultraviolet).']],
    [['Quel rayonnement est piégé dans la serre ?', 'Le rayonnement infrarouge émis par le sol et les plantes (et non l’ultraviolet).']]],

  'info.book': ['Sec 2 H, chapter 6 (6.1 to 6.8), pages 47–55.', 'Sec 2 H, chapitre 6 (6.1 à 6.8), pages 47–55.'],
  'info.model': [['v = f × λ ; T = 1/f ; in vacuum c = 3 × 10⁸ m/s ; photon energy E = h f = h c / λ.'], ['v = f × λ ; T = 1/f ; dans le vide c = 3 × 10⁸ m/s ; énergie d’un photon E = h f = h c / λ.']],
  'info.assumptions': [['The limits between the regions of the spectrum are approximate.', 'Temperatures in the oven and the greenhouse are illustrative.', 'Parts 6.9 (ultraviolet) and 6.10 (X-rays) are not taught in 2026–2027.'], ['Les limites entre les domaines du spectre sont approximatives.', 'Les températures du four et de la serre sont indicatives.', 'Les parties 6.9 (ultraviolet) et 6.10 (rayons X) ne sont pas au programme 2026–2027.']],
});
