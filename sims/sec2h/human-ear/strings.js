// Terminology from the Sec 2 H CRDP books, chapter 10 (The human ear / L’oreille humaine).
import { bi } from '../../../shared/tab-kit.js';
const C = ['Chapter 10: The human ear as a sound detector', 'Chapitre 10 : L’oreille humaine, détecteur de sons'];
const ref = (en, fr) => [`${C[0]} · ${en}`, `${C[1]} · ${fr}`];

export default bi({
  title: ['The human ear and ultrasound', 'L’oreille humaine et les ultrasons'],
  'tab.ear': ['The ear', 'L’oreille'], 'tab.range': ['Audible range', 'Sons audibles'], 'tab.sonar': ['Sonar', 'Sonar'], 'tab.echo': ['Ultrasound scan', 'Échographie'],
  'ref.ear': ref('10.1, 10.2 · pages 78–79 · Questions 1, 5, 6', '10.1, 10.2 · pages 78–79 · questions 1, 5, 6'),
  'ref.range': ref('10.3 · page 79 · Question 2', '10.3 · page 79 · question 2'),
  'ref.sonar': ref('10.4, 10.5 a · page 80 · Questions 3, 4, 6', '10.4, 10.5 a · page 80 · questions 3, 4, 6'),
  'ref.echo': ref('10.5 b · page 81 · Question 4', '10.5 b · page 81 · question 4'),

  'ctl.vib': ['Speed of the vibration (slowed down)', 'Rythme de la vibration (ralentie)'], 'ctl.pause': ['Pause / run', 'Pause / marche'],
  'hint.ear': ['Tap a part of the ear to know its role.', 'Touche une partie de l’oreille pour connaître son rôle.'],
  'z.outer': ['outer ear', 'oreille externe'], 'z.middle': ['middle ear', 'oreille moyenne'], 'z.inner': ['inner ear', 'oreille interne'],
  'p.pavilion': ['pavilion', 'pavillon'], 'p.meatus': ['auditory meatus (ear canal)', 'conduit auditif'], 'p.eardrum': ['eardrum', 'tympan'], 'p.bones': ['hammer, anvil, stirrup', 'marteau, enclume, étrier'], 'p.oval': ['oval window', 'fenêtre ovale'], 'p.cochlea': ['cochlea', 'cochlée'], 'p.nerve': ['auditory nerve', 'nerf auditif'],
  'd.pavilion': ['It collects the sound waves.', 'Il capte les ondes sonores.'],
  'd.meatus': ['It guides the waves to the eardrum (length about 25 mm).', 'Il guide les ondes jusqu’au tympan (longueur d’environ 25 mm).'],
  'd.eardrum': ['A membrane thinner than 0.1 mm that vibrates with the same frequency f as the sound.', 'Membrane de moins de 0,1 mm qui vibre à la même fréquence f que le son.'],
  'd.bones': ['Three small bones, surrounded by air, pass the vibrations to the oval window.', 'Trois osselets, entourés d’air, transmettent les vibrations à la fenêtre ovale.'],
  'd.oval': ['It connects the middle ear to the inner ear.', 'Elle relie l’oreille moyenne à l’oreille interne.'],
  'd.cochlea': ['Filled with a liquid: its hair-like cells vibrate and stimulate the nerve fibres.', 'Remplie d’un liquide : ses cellules ciliées vibrent et stimulent les fibres nerveuses.'],
  'd.nerve': ['It carries electrical signals (nerve impulses) of frequency f to the brain.', 'Il porte au cerveau des signaux électriques (influx nerveux) de fréquence f.'],
  'm.part': ['Part', 'Partie'], 'm.zone': ['Region', 'Région'],

  'ctl.lf': ['Frequency (scale in powers of 10)', 'Fréquence (échelle en puissances de 10)'],
  'q.i': ['10 Hz', '10 Hz'], 'q.l': ['200 Hz', '200 Hz'], 'q.h': ['5 kHz', '5 kHz'], 'q.u': ['50 kHz', '50 kHz'], 'ctl.sound': ['Sound on / off', 'Son : marche / arrêt'],
  'hint.range': ['Turn the sound on and sweep the frequency. The speaker of the device plays only 100 Hz to 15 kHz here.', 'Active le son et fais varier la fréquence. L’appareil ne joue ici que de 100 Hz à 15 kHz.'],
  'b.infra': ['infrasound', 'infrasons'], 'b.audible': ['audible sounds', 'sons audibles'], 'b.ultra': ['ultrasound', 'ultrasons'],
  'm.f': ['Frequency f', 'Fréquence f'], 'm.heard': ['Heard by the human ear', 'Perçu par l’oreille humaine'], yes: ['yes', 'oui'], no: ['no', 'non'],
  'fb.noplay': ['This frequency is not played by the simulation.', 'La simulation ne joue pas cette fréquence.'],

  'ctl.depth': ['Depth of the sea', 'Profondeur de la mer'], 'ctl.emit': ['Emit a pulse', 'Émettre une impulsion'], 'ctl.fish': ['Fish: yes / no', 'Poissons : oui / non'],
  'hint.sonar': ['The sonar measures the time t of the go and return. Calculate the distance d = v × t / 2.', 'Le sonar mesure la durée t de l’aller-retour. Calcule la distance d = v × t / 2.'],
  emitter: ['emitter–receiver', 'émetteur-récepteur'], 'm.v': ['Speed in sea water', 'Vitesse dans l’eau de mer'], 'm.t': ['Go and return time', 'Durée aller-retour'],

  'ctl.probe': ['Position of the probe (drag it)', 'Position de la sonde (fais-la glisser)'], 'ctl.bladder': ['Bladder full / empty', 'Vessie pleine / vide'],
  'hint.echo': ['Move the probe over the organ.', 'Déplace la sonde au-dessus de l’organe.'],
  'bl.full': ['full bladder', 'vessie pleine'], 'bl.empty': ['empty bladder', 'vessie vide'], organ: ['organ', 'organe'], screenEcho: ['image on the screen', 'image à l’écran'], probe: ['probe', 'sonde'],
  'm.band': ['Frequencies used', 'Fréquences utilisées'], 'm.echo': ['Echo from the organ', 'Écho de l’organe'], 'e.yes': ['received', 'reçu'], 'e.no': ['none', 'aucun'],
  'fb.water': ['Water lets ultrasound pass: the image is clear.', 'L’eau laisse passer les ultrasons : l’image est nette.'],
  'fb.nowater': ['With an empty bladder the image is poor.', 'Vessie vide, l’image est mauvaise.'],

  'act.ear.goal': ['Describe how the human ear receives sound.', 'Décrire comment l’oreille humaine reçoit le son.'],
  'act.ear.steps': [['Tap each part, from the pavilion to the nerve.', 'Follow the vibration from the eardrum to the cochlea.'], ['Touche chaque partie, du pavillon au nerf.', 'Suis la vibration du tympan à la cochlée.']],
  'act.ear.questions': [
    [['Are the ear bones immersed in a liquid?', 'No, they are surrounded by air.'], ['What connects the middle ear to the inner ear?', 'The oval window.']],
    [['Les osselets sont-ils plongés dans un liquide ?', 'Non, ils sont entourés d’air.'], ['Qu’est-ce qui relie l’oreille moyenne à l’oreille interne ?', 'La fenêtre ovale.']]],
  'act.range.goal': ['Identify the audible frequency range.', 'Identifier le domaine des fréquences audibles.'],
  'act.range.steps': [['Turn the sound on.', 'Go from low to high frequencies.', 'Find the two limits of the audible range.'], ['Active le son.', 'Va des basses aux hautes fréquences.', 'Trouve les deux limites du domaine audible.']],
  'act.range.questions': [
    [['What is the audible range?', 'From 16 Hz to 20 000 Hz.'], ['What are sounds above 20 000 Hz called?', 'Ultrasound.']],
    [['Quel est le domaine audible ?', 'De 16 Hz à 20 000 Hz.'], ['Comment appelle-t-on les sons au-dessus de 20 000 Hz ?', 'Des ultrasons.']]],
  'act.sonar.goal': ['Use an ultrasound echo to measure a depth.', 'Utiliser un écho d’ultrasons pour mesurer une profondeur.'],
  'act.sonar.steps': [['Emit a pulse and read t.', 'Calculate d.', 'Add the fish and emit again.'], ['Émets une impulsion et lis t.', 'Calcule d.', 'Ajoute les poissons et recommence.']],
  'act.sonar.questions': [
    [['Why do we divide by 2?', 'The wave travels the distance twice: go and return.'], ['Name two uses of sonar.', 'Depth of water, fish beds, wrecks.']],
    [['Pourquoi divise-t-on par 2 ?', 'L’onde parcourt la distance deux fois : aller et retour.'], ['Cite deux usages du sonar.', 'Profondeur de l’eau, bancs de poissons, épaves.']]],
  'act.echo.goal': ['Know how ultrasound gives images of organs.', 'Savoir comment les ultrasons donnent des images des organes.'],
  'act.echo.steps': [['Move the probe along the body.', 'Find where the echo returns.', 'Empty the bladder and compare.'], ['Déplace la sonde sur le corps.', 'Trouve où l’écho revient.', 'Vide la vessie et compare.']],
  'act.echo.questions': [
    [['What are the two roles of the probe?', 'It emits a pulse, then receives the reflected wave.'], ['Why must the bladder be full?', 'Water helps the ultrasound penetrate.']],
    [['Quels sont les deux rôles de la sonde ?', 'Elle émet une impulsion puis reçoit l’onde réfléchie.'], ['Pourquoi la vessie doit-elle être pleine ?', 'L’eau facilite la pénétration des ultrasons.']]],

  'info.book': ['Sec 2 H, chapter 10, pages 77–81.', 'Sec 2 H, chapitre 10, pages 77–81.'],
  'info.model': [['Audible range: 16 Hz to 20 000 Hz.', 'Sonar: d = v × t / 2, v = 1531 m/s in sea water.', 'Ultrasound scan: 2 MHz to 15 MHz.'], ['Domaine audible : 16 Hz à 20 000 Hz.', 'Sonar : d = v × t / 2, v = 1531 m/s dans l’eau de mer.', 'Échographie : 2 MHz à 15 MHz.']],
  'info.assumptions': [['The drawings of the ear and of the body are simplified.', 'Vibrations and sonar pulses are slowed down.'], ['Les dessins de l’oreille et du corps sont simplifiés.', 'Les vibrations et les impulsions du sonar sont ralenties.']],
});
