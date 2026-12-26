// Terminology from the Sec 2 H CRDP books, chapter 7 (Optical systems / Systèmes optiques).
import { bi } from '../../../shared/tab-kit.js';
const C = ['Chapter 7: Optical systems', 'Chapitre 7 : Systèmes optiques'];
const ref = (en, fr) => [`${C[0]} · ${en}`, `${C[1]} · ${fr}`];

export default bi({
  title: ['Optical systems', 'Systèmes optiques'],
  'tab.pinhole': ['Pinhole camera', 'Sténopé'],
  'tab.camera': ['Camera', 'Appareil photo'],
  'tab.eye': ['The eye', 'L’œil'],
  'tab.microscope': ['Microscope', 'Microscope'],
  'tab.endoscope': ['Endoscope', 'Endoscope'],
  'ref.pinhole': ref('7.1 Pinhole camera · Activity 1 · page 56 · Question 5', '7.1 Sténopé ou chambre noire · activité 1 · page 56 · question 5'),
  'ref.camera': ref('7.2 Focusing of a camera · pages 56–57 · Question 8', '7.2 Mise au point d’un appareil photographique · pages 56–57 · question 8'),
  'ref.eye': ref('7.2 Comparison with the eye · page 57 · Question 6', '7.2 Accommodation de l’œil · page 57 · question 6'),
  'ref.microscope': ref('7.3 Microscope · page 58 · Question 7', '7.3 Microscope · page 58 · question 7'),
  'ref.endoscope': ref('7.4 Endoscope and gastroscope · pages 58–59 · Reading: optical fibres · Question 4', '7.4 Endoscope et gastroscope · pages 58–59 · lecture : fibres optiques · question 4'),

  'ctl.ab': ['Height of the object AB', 'Hauteur de l’objet AB'], 'ctl.do': ['Distance object – hole dₒ', 'Distance objet – trou dₒ'], 'ctl.di': ['Length of the box dᵢ', 'Longueur de la boîte dᵢ'],
  'ctl.hole': ['Hole', 'Trou'], 'hole.small': ['small', 'petit'], 'hole.big': ['large', 'grand'],
  'ctl.record': ['Note this set-up', 'Noter ce montage'],
  'hint.pinhole': ['Find the relation between AB, A’B’, dₒ and dᵢ: A’B’ / AB = dᵢ / dₒ.', 'Trouve la relation entre AB, A’B’, dₒ et dᵢ : A’B’ / AB = dᵢ / dₒ.'],
  screen: ['translucent screen', 'écran translucide'],
  'm.ab': ['Object AB', 'Objet AB'], 'm.do': ['dₒ', 'dₒ'], 'm.di': ['dᵢ', 'dᵢ'], 'm.image': ['Image', 'Image'],
  'img.sharp': ['sharp', 'nette'], 'img.blur': ['blurred', 'floue'],

  'ctl.p': ['Distance of the object p', 'Distance de l’objet p'], 'ctl.x': ['Focusing ring: distance lens – film p’', 'Bague de mise au point : distance objectif – pellicule p’'],
  'hint.camera': ['Turn the ring until the photograph is sharp.', 'Tourne la bague jusqu’à ce que la photo soit nette.'],
  photo: ['photograph', 'photo'], film: ['film', 'pellicule'], lensName: ['converging lens', 'lentille convergente'],
  'm.p': ['Object distance p', 'Distance de l’objet p'], 'm.f': ['Focal length f (constant)', 'Distance focale f (constante)'], 'm.pp': ['Lens – film distance p’', 'Distance objectif – pellicule p’'],
  'fb.sharp': ['Sharp image: it is formed on the film.', 'Image nette : elle se forme sur la pellicule.'],
  'fb.out': ['Blurred: move the lens away from the film.', 'Floue : éloigne l’objectif de la pellicule.'],
  'fb.in': ['Blurred: bring the lens nearer to the film.', 'Floue : rapproche l’objectif de la pellicule.'],

  'ctl.peye': ['Distance of the object', 'Distance de l’objet'], 'ctl.acc': ['Eye lens', 'Cristallin'], 'acc.no': ['at rest (thin)', 'au repos (mince)'], 'acc.yes': ['accommodating (thick)', 'accommodé (bombé)'],
  'hint.eye': ['The lens–retina distance cannot change: the eye changes the shape of its lens.', 'La distance cristallin – rétine ne change pas : l’œil modifie la forme de son cristallin.'],
  retina: ['retina', 'rétine'], iris: ['iris', 'iris'],
  'm.shape': ['Shape of the lens', 'Forme du cristallin'], 'shape.thick': ['thicker', 'plus bombé'], 'shape.thin': ['thinner', 'plus mince'],
  'm.focus': ['Focal length', 'Distance focale'], 'focus.var': ['variable', 'variable'],
  'fb.eyeSharp': ['The image is formed on the retina: clear vision.', 'L’image se forme sur la rétine : vision nette.'],
  'fb.accommodate': ['Near object: the lens must become thicker.', 'Objet proche : le cristallin doit se bomber.'],
  'fb.relax': ['Distant object: the lens must relax.', 'Objet éloigné : le cristallin doit se relâcher.'],

  'ctl.m1': ['Objective magnification', 'Grandissement de l’objectif'], 'ctl.m2': ['Eyepiece magnification', 'Grossissement de l’oculaire'],
  x4: ['× 4', '× 4'], x5: ['× 5', '× 5'], x10: ['× 10', '× 10'], x15: ['× 15', '× 15'], x40: ['× 40', '× 40'],
  'ctl.knob': ['Focusing knob', 'Vis de mise au point'],
  'hint.micro': ['Turn the knob until the hair is sharp, then calculate the total magnification.', 'Tourne la vis jusqu’à voir le cheveu nettement, puis calcule le grossissement total.'],
  objective: ['objective', 'objectif'], eyepiece: ['eyepiece', 'oculaire'], hair: ['a short hair', 'un bout de cheveu'],
  'm.m1': ['Objective', 'Objectif'], 'm.m2': ['Eyepiece', 'Oculaire'], 'm.view': ['View', 'Vue'],
  'col.total': ['total ×', 'total ×'],

  'ctl.ang': ['Angle of incidence on the wall', 'Angle d’incidence sur la paroi'], 'ctl.bend': ['Bending of the fibre', 'Courbure de la fibre'],
  'hint.endo': ['Lower the angle of incidence and watch the light.', 'Diminue l’angle d’incidence et observe la lumière.'],
  lightIn: ['light enters', 'la lumière entre'], lightOut: ['light comes out', 'la lumière sort'], escapes: ['light escapes', 'la lumière s’échappe'], fibre: ['optical fibre (glass)', 'fibre optique (verre)'],
  'm.ang': ['Angle of incidence', 'Angle d’incidence'], 'm.crit': ['Critical angle (glass – air)', 'Angle limite (verre – air)'],
  'fb.tir': ['Total internal reflection: the light follows the fibre, even when it is bent.', 'Réflexion totale : la lumière suit la fibre, même courbée.'],
  'fb.leak': ['The angle is smaller than the critical angle: part of the light leaves the fibre.', 'L’angle est inférieur à l’angle limite : une partie de la lumière sort de la fibre.'],

  'act.pinhole.goal': ['Observe the image of a pinhole camera and find its size.', 'Observer l’image d’un sténopé et trouver sa taille.'],
  'act.pinhole.steps': [['Look at the image: is it upright?', 'Move the object farther, then make the box longer.', 'Note three set-ups and calculate A’B’.', 'Enlarge the hole.'], ['Observe l’image : est-elle droite ?', 'Éloigne l’objet, puis allonge la boîte.', 'Note trois montages et calcule A’B’.', 'Agrandis le trou.']],
  'act.pinhole.questions': [
    [['How is the image oriented?', 'Upside down (inverted).'], ['How can you reduce the size of the image of a distant lamp?', 'Shorten the box or increase the distance to the lamp.'], ['What happens with a large hole?', 'The image is brighter but blurred.']],
    [['Comment l’image est-elle orientée ?', 'Renversée.'], ['Comment réduire la taille de l’image d’une lampe éloignée ?', 'Raccourcir la boîte ou éloigner la lampe.'], ['Qu’arrive-t-il avec un grand trou ?', 'L’image est plus lumineuse mais floue.']]],
  'act.camera.goal': ['Focus a camera on objects at different distances.', 'Mettre au point un appareil photo sur des objets à différentes distances.'],
  'act.camera.steps': [['Focus on an object at 200 cm.', 'Bring the object to 15 cm and focus again.', 'Say in which direction the lens moved.'], ['Mets au point sur un objet à 200 cm.', 'Rapproche l’objet à 15 cm et refais la mise au point.', 'Dis dans quel sens l’objectif s’est déplacé.']],
  'act.camera.questions': [
    [['A person comes nearer: how must the lens be moved?', 'Away from the film (outwards).'], ['What controls the light entering the camera?', 'The diaphragm, the exposure time and the sensitivity of the film.']],
    [['Une personne se rapproche : comment déplacer l’objectif ?', 'L’éloigner de la pellicule (vers l’avant).'], ['Qu’est-ce qui règle la lumière reçue par l’appareil ?', 'Le diaphragme, le temps de pose et la sensibilité de la pellicule.']]],
  'act.eye.goal': ['Compare the accommodation of the eye with the focusing of a camera.', 'Comparer l’accommodation de l’œil à la mise au point d’un appareil photo.'],
  'act.eye.steps': [['Look at a distant object with the lens at rest.', 'Bring the object to 25 cm.', 'Let the eye accommodate.'], ['Regarde un objet éloigné avec le cristallin au repos.', 'Rapproche l’objet à 25 cm.', 'Laisse l’œil accommoder.']],
  'act.eye.questions': [
    [['What changes in the eye when it looks at a near object?', 'The lens is squeezed to become thicker: its focal length decreases.'], ['What plays the role of the diaphragm in the eye?', 'The iris.'], ['What plays the role of the film?', 'The retina.']],
    [['Qu’est-ce qui change dans l’œil quand il regarde un objet proche ?', 'Le cristallin se bombe : sa distance focale diminue.'], ['Qu’est-ce qui joue le rôle du diaphragme dans l’œil ?', 'L’iris.'], ['Qu’est-ce qui joue le rôle de la pellicule ?', 'La rétine.']]],
  'act.microscope.goal': ['Know the two lenses of a microscope and its total magnification.', 'Connaître les deux lentilles du microscope et son grossissement total.'],
  'act.microscope.steps': [['Turn the focusing knob until the view is sharp.', 'Try several objectives and eyepieces.', 'Note them and calculate the total magnification.'], ['Tourne la vis jusqu’à obtenir une vue nette.', 'Essaie plusieurs objectifs et oculaires.', 'Note-les et calcule le grossissement total.']],
  'act.microscope.questions': [
    [['What is the role of the objective?', 'It gives a real, inverted and magnified image A₁B₁ of the object.'], ['What is the role of the eyepiece?', 'It acts as a magnifier: it gives a virtual, magnified image A₂B₂.']],
    [['Quel est le rôle de l’objectif ?', 'Il donne de l’objet une image réelle, renversée et agrandie A₁B₁.'], ['Quel est le rôle de l’oculaire ?', 'Il joue le rôle d’une loupe : il donne une image virtuelle agrandie A₂B₂.']]],
  'act.endoscope.goal': ['Understand how optical fibres carry light inside the body.', 'Comprendre comment les fibres optiques transportent la lumière dans le corps.'],
  'act.endoscope.steps': [['Bend the fibre and follow the light.', 'Lower the angle of incidence below 42°.', 'Find the angle from which the light stays inside.'], ['Courbe la fibre et suis la lumière.', 'Diminue l’angle d’incidence sous 42°.', 'Trouve l’angle à partir duquel la lumière reste dedans.']],
  'act.endoscope.questions': [
    [['On which phenomenon does the endoscope work?', 'Total internal reflection.'], ['Why does an endoscope have two bundles of fibres?', 'One carries light into the body, the other brings the image back.']],
    [['Sur quel phénomène repose l’endoscope ?', 'La réflexion totale.'], ['Pourquoi un endoscope a-t-il deux faisceaux de fibres ?', 'L’un porte la lumière dans le corps, l’autre rapporte l’image.']]],

  'info.book': ['Sec 2 H, chapter 7, pages 55–61.', 'Sec 2 H, chapitre 7, pages 55–61.'],
  'info.model': [['Pinhole: A’B’ / AB = dᵢ / dₒ.', 'Camera: 1/f = 1/p + 1/p’ ; f constant.', 'Microscope: total magnification = objective × eyepiece.', 'Total internal reflection when the angle of incidence exceeds the critical angle (about 42° for glass).'], ['Sténopé : A’B’ / AB = dᵢ / dₒ.', 'Appareil photo : 1/f = 1/p + 1/p’ ; f constante.', 'Microscope : grossissement total = objectif × oculaire.', 'Réflexion totale quand l’angle d’incidence dépasse l’angle limite (environ 42° pour le verre).']],
  'info.assumptions': [['Thin lenses; the ray diagrams are schematic and not to scale.', 'The focal length of the camera (5 cm) and the magnifications are chosen for the simulation.'], ['Lentilles minces ; les schémas de rayons sont simplifiés et sans échelle.', 'La distance focale de l’appareil (5 cm) et les grossissements sont choisis pour la simulation.']],
});
