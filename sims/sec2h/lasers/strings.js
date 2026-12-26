// Terminology from the Sec 2 H CRDP books, chapter 8 (Lasers).
import { bi } from '../../../shared/tab-kit.js';
const C = ['Chapter 8: Lasers', 'Chapitre 8 : Les lasers'];
const ref = (en, fr) => [`${C[0]} · ${en}`, `${C[1]} · ${fr}`];

export default bi({
  title: ['Lasers', 'Les lasers'],
  'tab.coherent': ['Coherent light', 'Lumière cohérente'], 'tab.emission': ['Stimulated emission', 'Émission stimulée'], 'tab.ruby': ['Ruby laser', 'Laser à rubis'],
  'ref.coherent': ref('8.1, 8.2 · page 63 · Questions 1, 3, 5', '8.1, 8.2 · page 63 · questions 1, 3, 5'),
  'ref.emission': ref('8.3 How does a laser work? · pages 63–64 · Questions 8, 10', '8.3 Fonctionnement du laser · pages 63–64 · questions 8, 10'),
  'ref.ruby': ref('8.4 Types of lasers · pages 64–66 · Questions 2, 7', '8.4 Types de lasers · pages 64–66 · questions 2, 7'),

  'ctl.src': ['Light source', 'Source de lumière'], 'k.lamp': ['ordinary lamp', 'lampe ordinaire'], 'k.sodium': ['sodium lamp', 'lampe au sodium'], 'k.laser': ['laser', 'laser'],
  'hint.coherent': ['Compare the wavelengths and whether the crests are in step.', 'Compare les longueurs d’onde et vois si les crêtes sont en phase.'],
  'n.lamp': ['many wavelengths, not in step', 'plusieurs longueurs d’onde, sans accord de phase'], 'n.sodium': ['one wavelength, not in step', 'une seule longueur d’onde, sans accord de phase'], 'n.laser': ['one wavelength, in step, one direction', 'une seule longueur d’onde, en phase, une seule direction'],
  'm.mono': ['Monochromatic', 'Monochromatique'], 'm.step': ['In step', 'En phase'], yes: ['yes', 'oui'], no: ['no', 'non'],
  'fb.coherent': ['Coherent light: the waves are exactly in step.', 'Lumière cohérente : les ondes sont exactement en phase.'], 'fb.incoherent': ['This light is not coherent.', 'Cette lumière n’est pas cohérente.'],

  'ctl.pumpIt': ['Excite the atoms', 'Exciter les atomes'], 'ctl.send': ['Send one photon', 'Envoyer un photon'], 'ctl.reset2': ['All to ground', 'Tous au repos'],
  'hint.emission': ['Excite the atoms, then send a single photon and count the photons.', 'Excite les atomes, puis envoie un seul photon et compte les photons.'],
  ground: ['ground level', 'niveau fondamental'], excitedLevel: ['metastable excited level', 'niveau excité métastable'], photons: ['photons', 'photons'],
  'm.exc': ['Excited atoms', 'Atomes excités'], 'm.gnd': ['In ground level', 'Au niveau fondamental'], 'm.photons': ['Photons', 'Photons'],
  'fb.inversion': ['More atoms excited than not: population inversion.', 'Plus d’atomes excités que non excités : inversion de population.'],

  'ctl.flash': ['Flash lamp on / off', 'Lampe flash : marche / arrêt'],
  'hint.ruby': ['Switch on the flash lamp and wait for the beam.', 'Allume la lampe flash et attends le faisceau.'],
  mirror: ['mirror', 'miroir'], partial: ['half-silvered mirror', 'miroir semi-réfléchissant'], rod: ['ruby rod', 'barreau de rubis'], tube: ['flash tube', 'tube flash'], beam: ['laser beam', 'faisceau laser'],
  'm.flash': ['Flash lamp', 'Lampe flash'], on: ['on', 'allumée'], off: ['off', 'éteinte'], 'm.beam': ['Laser beam', 'Faisceau laser'],
  'fb.warning': ['Never look directly into a laser beam or its reflection.', 'Ne jamais regarder directement un faisceau laser ni son reflet.'],

  'act.coherent.goal': ['Distinguish laser light from ordinary light.', 'Distinguer la lumière laser de la lumière ordinaire.'],
  'act.coherent.steps': [['Compare the three sources.'], ['Compare les trois sources.']],
  'act.coherent.questions': [
    [['Give two differences between laser light and ordinary light.', 'Laser light has one wavelength, is in step, and hardly spreads.']],
    [['Donne deux différences entre la lumière laser et la lumière ordinaire.', 'La lumière laser a une seule longueur d’onde, est en phase et s’étale très peu.']]],
  'act.emission.goal': ['Understand stimulated emission.', 'Comprendre l’émission stimulée.'],
  'act.emission.steps': [['Send a photon while the atoms are at rest.', 'Excite the atoms.', 'Send one photon again and count.'], ['Envoie un photon quand les atomes sont au repos.', 'Excite les atomes.', 'Envoie de nouveau un photon et compte.']],
  'act.emission.questions': [
    [['One photon strikes an excited atom: how many photons leave?', 'Two identical photons.'], ['What does LASER stand for?', 'Light Amplification by the Stimulated Emission of Radiation.']],
    [['Un photon frappe un atome excité : combien de photons repartent ?', 'Deux photons identiques.'], ['Que signifie LASER ?', 'Amplification de la lumière par émission stimulée de rayonnement.']]],
  'act.ruby.goal': ['Describe a ruby laser.', 'Décrire un laser à rubis.'],
  'act.ruby.steps': [['Switch the flash lamp on.', 'Follow the photons between the two mirrors.'], ['Allume la lampe flash.', 'Suis les photons entre les deux miroirs.']],
  'act.ruby.questions': [
    [['How do the two mirrors differ?', 'One reflects all the light; the other is half-silvered and lets the beam out.'], ['Name other types of lasers.', 'Semiconductor, gas (He-Ne, CO₂) and liquid lasers.']],
    [['En quoi les deux miroirs diffèrent-ils ?', 'L’un réfléchit toute la lumière ; l’autre, semi-réfléchissant, laisse sortir le faisceau.'], ['Cite d’autres types de lasers.', 'Lasers à semi-conducteur, à gaz (He-Ne, CO₂) et à liquide.']]],

  'info.book': ['Sec 2 H, chapter 8, pages 62–67. Not required in 2026–2027.', 'Sec 2 H, chapitre 8, pages 62–67. Non requis en 2026–2027.'],
  'info.model': [['Stimulated emission: a photon makes an excited atom emit an identical photon.'], ['Émission stimulée : un photon fait émettre à un atome excité un photon identique.']],
  'info.assumptions': [['Atoms and photons are drawn schematically; spontaneous emission is not shown.'], ['Atomes et photons sont schématisés ; l’émission spontanée n’est pas représentée.']],
});
