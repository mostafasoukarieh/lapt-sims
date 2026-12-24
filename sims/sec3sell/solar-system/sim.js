// Sec 3 SE-LH — Chapter 8: The solar system.
// Owner decision 2 (11 Nov 2026): book values (book of 2000) with a visible "Update / Mise à jour" note for out-of-date facts.
// Table 8.1 vs the text: Venus mass 4.974 (table) / 4.869 × 10²⁴ kg (text, and 0.8150 × Earth) → 4.869; Mercury rotation 58.65 d (table) /
// 86.65 d (text) → 58.65; Pluto rotation 6.4 y (table) / 6.4 days (text) → 6.4 days; Saturn rotation 10 h 39 min (table) / 10 h 14 min (text) → table.
import strings from './strings.js';
import { initSim, DEBUG } from '../../../shared/sim-shell.js';
import { t, onLangChange } from '../../../shared/i18n.js';
import { num, qty } from '../../../shared/format.js';
import { createButton, createSegmented, createSlider, el } from '../../../shared/controls.js';
import { setupCanvas, cssVar, onThemeChange, roundRect, arrow } from '../../../shared/draw.js';
import { createLoop } from '../../../shared/loop.js';
import { label } from '../../../shared/figures.js';
import { calcCell, calcSig, calcDone } from '../../../shared/calc-cell.js';
import { SKY, PLANET_COLORS, makeStars, spaceBg, drawSun, drawPlanet, drawEarth, orbit, keplerPos } from '../../../shared/sky-draw.js';

const TAU = 2 * Math.PI;
const DEG = Math.PI / 180;
const W = 600;
const TABS = ['orbits', 'compare', 'sun', 'moon', 'small', 'quiz'];
const HEIGHTS = { orbits: 420, compare: 420, sun: 400, moon: 380, small: 400, quiz: 320 };
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

/* ================================================================
   Table 8.1 (and the text of the chapter)
   ================================================================ */
// d AU · rev days · rot hours (negative = retrograde) · R km · vol (Earth = 1) · mass kg · mass (Earth = 1) · density g/cm³ · atmosphere key · T °C · moons · inclination (° — not in the book, for the edge-on view)
const Y = 365.26;
const P = {
  Mercury: { d: 0.38, rev: 87.97, rot: 58.65 * 24, R: 2440, vol: 0.06, m: 3.302e23, mE: 0.0553, rho: 5.43, atm: 'mercury', T: '−170 → 450', moons: 0, inc: 7 },
  Venus: { d: 0.72, rev: 224.7, rot: -243 * 24, R: 6052, vol: 0.88, m: 4.869e24, mE: 0.815, rho: 5.24, atm: 'venus', T: '480', moons: 0, inc: 3.4 },
  Earth: { d: 1, rev: 365.26, rot: 23 + 56 / 60, R: 6378, vol: 1, m: 5.974e24, mE: 1, rho: 5.52, atm: 'earth', T: '22', moons: 1, inc: 0 },
  Mars: { d: 1.52, rev: 687, rot: 24 + 37 / 60, R: 3397, vol: 0.15, m: 6.419e23, mE: 0.1074, rho: 3.93, atm: 'mars', T: '−170 → 35', moons: 2, inc: 1.9 },
  Jupiter: { d: 5.2, rev: 11.87 * Y, rot: 9 + 55 / 60, R: 71400, vol: 1316, m: 1.8988e27, mE: 317.8, rho: 1.33, atm: 'h2he', T: '−150', moons: 16, inc: 1.3 },
  Saturn: { d: 9.53, rev: 29.41 * Y, rot: 10 + 39 / 60, R: 60330, vol: 755, m: 5.684e26, mE: 95.15, rho: 0.7, atm: 'h2he', T: '−180', moons: 18, inc: 2.5 },
  Uranus: { d: 19.19, rev: 84 * Y, rot: -(17 + 14 / 60), R: 25560, vol: 67, m: 8.698e25, mE: 14.56, rho: 1.27, atm: 'h2heCH4', T: '−200', moons: 18, inc: 0.8 },
  Neptune: { d: 30, rev: 164.8 * Y, rot: 16, R: 24764, vol: 57, m: 1.028e26, mE: 17.2, rho: 1.64, atm: 'h2heCH4', T: '−210', moons: 8, inc: 1.8 },
  Pluto: { d: 39.53, rev: 247.6 * Y, rot: -6.4 * 24, R: 1500, vol: 0.02, m: 1.5e22, mE: 0.0026, rho: 2.2, atm: 'pluto', T: '−230', moons: 1, inc: 17 },
};
const NAMES = Object.keys(P);
const EXTRA = {
  Sun: { R: 696000, m: 2e30, mE: 330000, rho: 1.41, rot: 27 * 24, T: '5500', atm: 'sun' },
  Moon: { R: 1738, m: 7.35e22, mE: 1 / 81, rho: 3.34, rot: 27.3 * 24, T: '−80 → 100', atm: 'none' },
};
const BODY = (n) => P[n] || EXTRA[n];
const COLOR = (n) => (n === 'Sun' ? '#ffb020' : n === 'Moon' ? '#c9ccd3' : n === 'Pluto' ? PLANET_COLORS.Pluto : PLANET_COLORS[n]);
const MASS_ORDER = [...NAMES].sort((a, b) => P[a].m - P[b].m);

// quiz cards (Questions 1, 2, 4, 5 and 10)
const pn = (...n) => n.map((x) => `pn.${x}`);
const CARDS = [
  { id: 'q1a', opts: pn('Mercury', 'Venus', 'Mars', 'Pluto'), a: 0 },
  { id: 'q1b', opts: pn('Venus', 'Mars', 'Mercury', 'Jupiter'), a: 0 },
  { id: 'q1c', opts: pn('Mars', 'Venus', 'Saturn', 'Uranus'), a: 0 },
  { id: 'q1d', opts: pn('Jupiter', 'Saturn', 'Uranus', 'Neptune'), a: 1 },
  { id: 'q1e', opts: pn('Neptune', 'Uranus', 'Saturn', 'Earth'), a: 1 },
  { id: 'q2a', opts: ['o.meteoroids', 'o.asteroids', 'o.comets', 'o.moons'], a: 0 },
  { id: 'q2b', opts: ['o.photosphere', 'o.chromosphere', 'o.corona', 'o.core'], a: 0 },
  { id: 'q2c', opts: ['o.photosphere', 'o.chromosphere', 'o.corona', 'o.core'], a: 0 },
  { id: 'q2d', opts: ['o.ecliptic', 'o.equator', 'o.horizon'], a: 0 },
  { id: 'q2e', opts: ['o.direct', 'o.retrograde'], a: 0 },
  { id: 'q4i', opts: ['o.combustion', 'o.fission', 'o.fusion', 'o.greenhouse'], a: 2 },
  { id: 'q4ii', opts: pn('Pluto', 'Jupiter', 'Mars', 'Mercury'), a: 3 },
  { id: 'q4iii', opts: pn('Earth', 'Jupiter', 'Mars', 'Uranus'), a: 0 },
  { id: 'q4iv', opts: pn('Pluto', 'Saturn', 'Uranus', 'Mars'), a: 1 },
  { id: 'q4v', opts: ['o.toSun', 'o.awaySun', 'o.toEarth', 'o.toEast'], a: 1 },
  { id: 'q4vi', opts: pn('Pluto', 'Neptune', 'Mercury', 'Uranus'), a: 2 },
  { id: 'q4vii', opts: ['o.CO', 'o.HHe', 'o.OH', 'o.CHe'], a: 1 },
  { id: 'q4viii', opts: pn('Earth', 'Jupiter', 'Saturn', 'Uranus'), a: 1 },
  { id: 'q4ix', opts: ['o.FeNi', 'o.H', 'o.water', 'o.CO2'], a: 0 },
  { id: 'q5a', opts: ['tf.true', 'tf.false'], a: 1 },
  { id: 'q5c', opts: ['tf.true', 'tf.false'], a: 0 },
  { id: 'q5d', opts: ['tf.true', 'tf.false'], a: 1 },
  { id: 'q5e', opts: ['tf.true', 'tf.false'], a: 1 },
  { id: 'q5f', opts: ['tf.true', 'tf.false'], a: 0 },
  { id: 'q5g', opts: ['tf.true', 'tf.false'], a: 1 },
  { id: 'q5h', opts: ['tf.true', 'tf.false'], a: 1 },
  { id: 'q5i', opts: ['tf.true', 'tf.false'], a: 1 },
  { id: 'q10', opts: pn('Venus', 'Mercury', 'Jupiter', 'Pluto'), a: 0 },
];
const Q12 = () => {
  const yearH = 11.87 * Y * 24, dayH = 9 + 55 / 60;
  return [
    { key: 'year', expected: yearH, tol: 60, dec: 0, unit: 'h' },
    { key: 'day', expected: dayH, tol: 0.01, dec: 2, unit: 'h' },
    { key: 'n', expected: yearH / dayH, tol: 15, dec: 0, unit: '' },
  ];
};

/* ================================================================
   State
   ================================================================ */
function initialState(tab) {
  switch (tab) {
    case 'orbits': return { t: 0, run: true, speed: 30, scale: 'spread', view: 'top' };
    case 'compare': return { a: 'Earth', b: 'Jupiter' };
    case 'sun': return { layer: 'core' };
    case 'moon': return { day: 0, run: true, sync: true };
    case 'small': return { mode: 'comet', comet: 'halley', M: 2.4, run: true, mass: 'g', fall: 0, ast: 0 };
    default: return { mode: 'cards', deck: shuffle(CARDS.map((_, i) => i)), i: 0, picked: null, ok: 0, total: 0, rank: [], work: Q12(), fb: null };
  }
}
let S = Object.fromEntries(TABS.map((k) => [k, initialState(k)]));

/* ================================================================
   Canvas and loop
   ================================================================ */
let shell;
let drawQueued = false;
let now = 0;
const canvas = document.getElementById('stage');
const view = setupCanvas(canvas, { width: W, height: 420, maxHeightVh: () => (window.innerWidth < 880 ? 50 : 76), onResize: () => requestDraw() });
function requestDraw() {
  if (drawQueued) return;
  drawQueued = true;
  requestAnimationFrame(() => { drawQueued = false; draw(); });
}
onThemeChange(() => requestDraw());
const STARS = makeStars(140, 600, 420, 21);
const BELT = Array.from({ length: 260 }, (_, i) => ({ r: 2.2 + Math.random() * 1.1, a: Math.random() * TAU, s: 0.6 + Math.random() * 1.2, k: i }));
const COMETS = { encke: { T: 3.3, e: 0.85, a: 2.2 }, halley: { T: 76, e: 0.967, a: 17.8 } };
const METEOR = { g: { stop: 85, ground: false, crater: false }, kg: { stop: 40, ground: false, crater: false }, kg100: { stop: 0, ground: true, crater: false }, t: { stop: 0, ground: true, crater: true } };

const loop = createLoop({
  step(dt) {
    now += dt;
    if (!shell) return false;
    const st = S[shell.tab];
    if (shell.tab === 'orbits' && st.run) st.t += dt * st.speed;
    if (shell.tab === 'moon' && st.run) { st.day += dt * 2; if (st.day >= 27.3) st.day -= 27.3; }
    if (shell.tab === 'small' && st.run) {
      if (st.mode === 'comet') st.M = (st.M + (dt * TAU) / 12) % TAU;
      else if (st.mode === 'asteroids') st.ast += dt;
      else { st.fall = Math.min(1, st.fall + dt / 3); if (st.fall >= 1) st.run = false; }
    }
    return true;
  },
  render() { draw(); updateMeasures(); },
});

/* ================================================================
   Drawing
   ================================================================ */
const sl = (ctx, s, x, y, o = {}) => label(ctx, s, x, y, { size: 12, weight: 700, color: SKY.text, halo: false, ...o });
function note(ctx, s, x, y, o = {}) { label(ctx, s, x, y, { size: 12, weight: 600, color: cssVar('--muted'), ...o }); }
function updateBox(ctx, lines, x, y, w) {
  const h = 10 + lines.length * 15;
  ctx.fillStyle = 'rgba(214,120,30,0.18)'; ctx.strokeStyle = 'rgba(240,150,60,0.8)'; ctx.lineWidth = 1;
  roundRect(ctx, x, y, w, h, 7); ctx.fill(); ctx.stroke();
  lines.forEach((l, i) => label(ctx, l, x + 8, y + 12 + i * 15, { size: 10.5, weight: i ? 600 : 800, align: 'left', color: '#f0a050', halo: false }));
}
function wrap(ctx, text, x, y, maxW, lh, o = {}) {
  ctx.save(); ctx.font = `${o.weight || 700} ${o.size || 15}px system-ui, sans-serif`;
  const words = String(text).split(' '); const lines = []; let line = '';
  for (const w of words) { const tst = line ? `${line} ${w}` : w; if (ctx.measureText(tst).width > maxW && line) { lines.push(line); line = w; } else line = tst; }
  if (line) lines.push(line);
  ctx.restore();
  lines.forEach((l, i) => label(ctx, l, x, y + i * lh - ((lines.length - 1) * lh) / 2, { size: o.size || 15, weight: o.weight || 700, color: o.color }));
}
function draw() {
  if (!shell) return;
  const tab = shell.tab;
  if (view.height !== HEIGHTS[tab]) view.setLogicalSize(W, HEIGHTS[tab]);
  const ctx = view.begin();
  ctx.fillStyle = cssVar('--scene-bg');
  roundRect(ctx, 0, 0, W, HEIGHTS[tab], 14);
  ctx.fill();
  ({ orbits: drawOrbits, compare: drawCompare, sun: drawSunTab, moon: drawMoon, small: drawSmall, quiz: drawQuiz })[tab](ctx, S[tab]);
}

/* ---------- Tab 1: orbits ---------- */
const OC = { x: 300, y: 205 };
function rOrbit(st, d) { return st.scale === 'true' ? (d / 39.53) * 190 : 18 + 172 * Math.sqrt(d / 39.53); }
function angleOf(n, tDays) { return (TAU * tDays) / P[n].rev + n.length * 1.3; }
function drawOrbits(ctx, st) {
  spaceBg(ctx, 0, 0, W, HEIGHTS.orbits, STARS, 14);
  const { x: cx, y: cy } = OC;
  if (st.view === 'top') {
    // asteroid belt between Mars and Jupiter
    for (const b of BELT) { const r = rOrbit(st, b.r), a = b.a + (TAU * st.t) / (Y * b.r ** 1.5); ctx.fillStyle = 'rgba(190,180,160,0.55)'; ctx.fillRect(cx + r * Math.cos(a), cy - r * Math.sin(a), 1.2, 1.2); }
    for (const n of NAMES) {
      const r = rOrbit(st, P[n].d), a = angleOf(n, st.t);
      orbit(ctx, cx, cy, r, r, n === 'Pluto' ? 'rgba(160,180,230,0.25)' : SKY.orbit, n === 'Pluto' ? [3, 4] : []);
      const x = cx + r * Math.cos(a), y = cy - r * Math.sin(a), pr = n === 'Jupiter' || n === 'Saturn' ? 5 : n === 'Uranus' || n === 'Neptune' ? 4 : 3;
      if (n === 'Earth') drawEarth(ctx, x, y, 4); else drawPlanet(ctx, x, y, pr, COLOR(n), { ring: n === 'Saturn', lx: cx, ly: cy });
      if (st.scale === 'spread' || P[n].d > 4) sl(ctx, t(`pn.${n}`), x + 7, y - 7, { size: 9.5, align: 'left' });
    }
    drawSun(ctx, cx, cy, st.scale === 'true' ? 4 : 9);
    ctx.strokeStyle = SKY.line; ctx.fillStyle = SKY.line; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(cx, cy, 199, -0.95, -0.55); ctx.stroke(); arrow(ctx, cx + 199 * Math.cos(-0.9), cy + 199 * Math.sin(-0.9), cx + 199 * Math.cos(-1.0), cy + 199 * Math.sin(-1.0), 7);
    sl(ctx, t('or.direct'), cx + 150, cy - 175, { size: 10, align: 'left', color: SKY.line });
    if (st.scale === 'true') sl(ctx, t('or.inner'), cx, cy + 22, { size: 10, color: SKY.muted });
  } else {
    // edge-on: all orbits in almost the same plane (plane of the ecliptic)
    ctx.strokeStyle = 'rgba(255,209,102,0.5)'; ctx.setLineDash([5, 4]); ctx.beginPath(); ctx.moveTo(20, cy); ctx.lineTo(580, cy); ctx.stroke(); ctx.setLineDash([]);
    sl(ctx, t('or.ecliptic'), 24, cy - 12, { size: 11, align: 'left', color: SKY.line });
    for (const n of NAMES) {
      const r = rOrbit(st, P[n].d) * 1.4, a = angleOf(n, st.t), ry = r * Math.sin(P[n].inc * DEG);
      ctx.strokeStyle = SKY.orbit; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(cx, cy, r, Math.max(0.5, ry), 0, 0, TAU); ctx.stroke();
      const x = cx + r * Math.cos(a), y = cy - ry * Math.sin(a);
      drawPlanet(ctx, x, y, 3, COLOR(n), { ring: n === 'Saturn' });
    }
    drawSun(ctx, cx, cy, 7);
    sl(ctx, t('or.edgeNote'), 300, 300, { size: 11, color: SKY.muted });
    sl(ctx, t('or.plutoTilt'), cx, cy - rOrbit(st, 39.53) * 1.4 * Math.sin(17 * DEG) - 10, { size: 10, color: SKY.muted });
  }
  sl(ctx, t('or.days', { n: num(st.t / Y, 2) }), 14, 20, { size: 12, align: 'left' });
  updateBox(ctx, [t('upd.title'), t('upd.pluto')], 14, 362, 400);
}

/* ---------- Tab 2: compare ---------- */
function drawCompare(ctx, st) {
  spaceBg(ctx, 0, 0, W, HEIGHTS.compare, STARS, 14);
  const A = BODY(st.a), B = BODY(st.b), big = Math.max(A.R, B.R), k = 120 / big;
  const draw1 = (n, x) => {
    const r = Math.max(1.2, BODY(n).R * k), y = 165;
    if (n === 'Sun') drawSun(ctx, x, y, r); else if (n === 'Earth') drawEarth(ctx, x, y, r); else drawPlanet(ctx, x, y, r, COLOR(n), { ring: n === 'Saturn' });
    sl(ctx, t(`pn.${n}`), x, 300, { size: 14 });
    sl(ctx, `R = ${num(BODY(n).R, 0)} km`, x, 320, { size: 11, color: SKY.muted });
    if (r < 3) sl(ctx, t('cmp.tiny'), x, y + 16, { size: 10, color: SKY.muted });
  };
  draw1(st.a, 150); draw1(st.b, 420);
  sl(ctx, t('cmp.scale'), 300, 22, { size: 11, color: SKY.muted });
  // tank of water: a body lighter than water floats
  const tx = 470, ty = 340, tw = 116, th = 56;
  ctx.fillStyle = 'rgba(61,143,214,0.35)'; ctx.fillRect(tx, ty + 14, tw, th - 14);
  ctx.strokeStyle = '#9fb0d6'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(tx, ty + th); ctx.lineTo(tx + tw, ty + th); ctx.lineTo(tx + tw, ty); ctx.stroke();
  [[st.a, tx + 32], [st.b, tx + 84]].forEach(([n, x]) => {
    const rho = BODY(n).rho, y = rho < 1 ? ty + 14 - 2 + 8 * (rho - 0.5) : ty + th - 9;
    drawPlanet(ctx, x, y, 8, COLOR(n), { ring: n === 'Saturn' });
  });
  sl(ctx, t('cmp.water'), tx + tw / 2, ty - 10, { size: 10, color: SKY.muted });
  const outdated = [st.a, st.b].filter((n) => ['Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto', 'Earth'].includes(n));
  if (outdated.length) updateBox(ctx, [t('upd.title'), ...outdated.slice(0, 2).map((n) => t(`upd.${n}`))], 14, 346, 440);
}

/* ---------- Tab 3: the Sun ---------- */
const LAYERS = ['core', 'radiation', 'convection', 'photosphere', 'chromosphere', 'corona', 'wind'];
function drawSunTab(ctx, st) {
  spaceBg(ctx, 0, 0, W, HEIGHTS.sun, STARS, 14);
  const cx = 230, cy = 205, R = 130, hl = (k) => st.layer === k;
  // corona and solar wind
  const g = ctx.createRadialGradient(cx, cy, R, cx, cy, R * 1.55);
  g.addColorStop(0, `rgba(255,230,180,${hl('corona') ? 0.55 : 0.3})`); g.addColorStop(1, 'rgba(255,230,180,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, R * 1.55, 0, TAU); ctx.fill();
  for (let i = 0; i < 40; i++) {
    const a = (i * 2.399) % TAU, u = ((now * 0.25 + i * 0.137) % 1), r = R * 1.1 + u * 200;
    ctx.fillStyle = hl('wind') ? 'rgba(170,220,255,0.95)' : 'rgba(170,220,255,0.45)';
    ctx.beginPath(); ctx.arc(cx + r * Math.cos(a), cy + r * Math.sin(a), 1.6, 0, TAU); ctx.fill();
  }
  // chromosphere
  ctx.strokeStyle = hl('chromosphere') ? '#ff5a5a' : 'rgba(255,90,90,0.6)'; ctx.lineWidth = hl('chromosphere') ? 7 : 4;
  ctx.beginPath(); ctx.arc(cx, cy, R + 3, 0, TAU); ctx.stroke();
  // photosphere (surface) with sunspots
  ctx.fillStyle = '#ffb020'; ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(80,40,10,0.8)';
  for (const [a, d, s] of [[2.3, 0.75, 6], [2.5, 0.6, 4], [3.6, 0.82, 5]]) { ctx.beginPath(); ctx.arc(cx + d * R * Math.cos(a), cy + d * R * Math.sin(a), s, 0, TAU); ctx.fill(); }
  // cut-away quarter: convection zone, radiation zone, core
  ctx.save(); ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, R - 2, -Math.PI / 2, 0.35); ctx.closePath(); ctx.clip();
  ctx.fillStyle = hl('convection') ? '#ff8a30' : '#f07a20'; ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(255,220,150,0.7)'; ctx.lineWidth = 1.4;
  for (let i = 0; i < 9; i++) { const a = -Math.PI / 2 + i * 0.21 + 0.1; ctx.beginPath(); ctx.arc(cx + 0.85 * R * Math.cos(a), cy + 0.85 * R * Math.sin(a), 0.11 * R, 0, TAU); ctx.stroke(); }
  ctx.fillStyle = hl('radiation') ? '#ffd060' : '#f5c040'; ctx.beginPath(); ctx.arc(cx, cy, 0.7 * R, 0, TAU); ctx.fill();
  ctx.fillStyle = hl('core') ? '#ffffff' : '#fff2b0'; ctx.beginPath(); ctx.arc(cx, cy, 0.25 * R, 0, TAU); ctx.fill();
  ctx.restore();
  if (hl('photosphere')) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.stroke(); }
  // labels
  const tag = (k, x, y, tx, ty) => { ctx.strokeStyle = hl(k) ? '#fff' : SKY.muted; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(tx, ty); ctx.stroke(); sl(ctx, t(`sun.l.${k}`), tx + 4, ty, { size: 11, align: 'left', color: hl(k) ? '#fff' : SKY.muted }); };
  tag('core', cx + 0.15 * R, cy - 0.1 * R, 400, 120);
  tag('radiation', cx + 0.45 * R, cy - 0.25 * R, 400, 145);
  tag('convection', cx + 0.8 * R, cy - 0.3 * R, 400, 170);
  tag('photosphere', cx + R * Math.cos(0.5), cy + R * Math.sin(0.5), 400, 220);
  tag('chromosphere', cx + (R + 3) * Math.cos(0.7), cy + (R + 3) * Math.sin(0.7), 400, 245);
  tag('corona', cx + R * 1.3 * Math.cos(0.9), cy + R * 1.3 * Math.sin(0.9), 400, 270);
  tag('wind', cx + R * 1.5 * Math.cos(-0.9), cy + R * 1.5 * Math.sin(-0.9), 400, 70);
  sl(ctx, t('sun.spots'), cx - 0.9 * R, cy + 0.55 * R, { size: 10, align: 'right', color: SKY.muted });
  // Earth to the same scale (radius 109 times smaller)
  drawEarth(ctx, 520, 330, Math.max(1.2, R / 109));
  sl(ctx, t('sun.earthScale'), 520, 346, { size: 10, color: SKY.muted });
  // composition bar
  const bx = 400, by = 300, bw = 90;
  ctx.fillStyle = '#ffcf5c'; ctx.fillRect(bx, by, bw * 0.75, 14); ctx.fillStyle = '#7fb7ff'; ctx.fillRect(bx + bw * 0.75, by, bw * 0.25, 14);
  sl(ctx, t('sun.comp'), bx, by - 10, { size: 10, align: 'left', color: SKY.muted });
  sl(ctx, 'H 75 %', bx + 2, by + 26, { size: 10, align: 'left' }); sl(ctx, 'He 25 %', bx + bw, by + 26, { size: 10, align: 'right' });
  if (st.layer === 'core') updateBox(ctx, [t('upd.title'), t('upd.core')], 14, 362, 360);
}

/* ---------- Tab 4: Earth and Moon ---------- */
function drawMoon(ctx, st) {
  spaceBg(ctx, 0, 0, W, HEIGHTS.moon, STARS, 14);
  const ex = 200, ey = 190, R = 130, a = (TAU * st.day) / 27.3;
  orbit(ctx, ex, ey, R, R);
  drawEarth(ctx, ex, ey, 22);
  const mx = ex + R * Math.cos(a), my = ey - R * Math.sin(a), mr = 14;
  drawPlanet(ctx, mx, my, mr, '#c9ccd3');
  // a marked crater: turns with the Moon (once per revolution) or keeps its direction
  const rot = st.sync ? a + Math.PI : Math.PI; // direction of the crater from the Moon's centre
  const kx = mx + mr * 0.6 * Math.cos(rot), ky = my - mr * 0.6 * Math.sin(rot);
  ctx.fillStyle = '#c0392b'; ctx.beginPath(); ctx.arc(kx, ky, 3.5, 0, TAU); ctx.fill();
  sl(ctx, t('mn.crater'), 14, 24, { size: 11, align: 'left', color: '#ff8a7a' });
  sl(ctx, t('mn.day', { n: num(st.day, 1) }), ex, ey + R + 26, { size: 12 });
  // seen from the Earth: is the crater on the face turned towards us?
  const toEarth = a + Math.PI, c = Math.cos(rot - toEarth), s = Math.sin(rot - toEarth);
  ctx.fillStyle = '#05070d'; roundRect(ctx, 400, 80, 180, 180, 12); ctx.fill();
  drawPlanet(ctx, 490, 170, 60, '#c9ccd3');
  if (c > 0) { ctx.fillStyle = '#c0392b'; ctx.beginPath(); ctx.arc(490 - s * 60 * 0.6, 170, 9 * Math.max(0.3, c), 0, TAU); ctx.fill(); }
  sl(ctx, t('mn.seen'), 490, 66, { size: 12 });
  sl(ctx, t(c > 0.2 ? 'mn.visible' : 'mn.hidden'), 490, 282, { size: 11, color: c > 0.2 ? '#7fe08a' : '#ff8a7a' });
}

/* ---------- Tab 5: small bodies ---------- */
function drawSmall(ctx, st) {
  spaceBg(ctx, 0, 0, W, HEIGHTS.small, STARS, 14);
  if (st.mode === 'comet') return drawComet(ctx, st);
  if (st.mode === 'asteroids') {
    const cx = 300, cy = 200, s = 30; // px per AU
    for (const n of ['Mercury', 'Venus', 'Earth', 'Mars', 'Jupiter']) orbit(ctx, cx, cy, P[n].d * s, P[n].d * s);
    for (const b of BELT) { const a = b.a + (st.ast * 0.6) / b.r ** 1.5; ctx.fillStyle = 'rgba(200,190,170,0.8)'; ctx.beginPath(); ctx.arc(cx + b.r * s * Math.cos(a), cy - b.r * s * Math.sin(a), 0.9 + b.s * 0.4, 0, TAU); ctx.fill(); }
    drawSun(ctx, cx, cy, 7);
    for (const n of ['Mars', 'Jupiter']) { const a = (st.ast * 0.6) / P[n].d ** 1.5 + n.length; const x = cx + P[n].d * s * Math.cos(a), y = cy - P[n].d * s * Math.sin(a); drawPlanet(ctx, x, y, n === 'Jupiter' ? 7 : 4, COLOR(n), { lx: cx, ly: cy }); sl(ctx, t(`pn.${n}`), x + 9, y - 8, { size: 11, align: 'left' }); }
    sl(ctx, t('sm.belt'), 300, 24, { size: 13 });
    sl(ctx, t('sm.beltNote'), 300, 384, { size: 11, color: SKY.muted });
    return;
  }
  // meteoroid entering the atmosphere
  const m = METEOR[st.mass], ground = 330, top = 40, altY = (km) => ground - (km / 120) * (ground - top);
  const g = ctx.createLinearGradient(0, top, 0, ground); g.addColorStop(0, 'rgba(40,80,160,0.05)'); g.addColorStop(1, 'rgba(90,150,230,0.55)');
  ctx.fillStyle = g; ctx.fillRect(0, top, W, ground - top);
  ctx.fillStyle = '#5a4630'; ctx.fillRect(0, ground, W, HEIGHTS.small - ground);
  for (const km of [100, 80, 60, 40, 20]) { ctx.strokeStyle = 'rgba(255,255,255,0.15)'; ctx.beginPath(); ctx.moveTo(40, altY(km)); ctx.lineTo(W, altY(km)); ctx.stroke(); sl(ctx, `${km} km`, 8, altY(km), { size: 9.5, align: 'left', color: SKY.muted }); }
  const x0 = 560, y0 = top - 20, x1 = 200, y1 = ground, u = st.fall;
  const endU = m.ground ? 1 : (y0 - altY(m.stop)) / (y0 - y1);
  const uu = Math.min(u, endU), x = x0 + (x1 - x0) * uu, y = y0 + (y1 - y0) * uu;
  const hot = y > altY(110);
  if (hot) { // glowing trail
    const sx = x0 + (x1 - x0) * Math.max(0, uu - 0.25), sy = y0 + (y1 - y0) * Math.max(0, uu - 0.25);
    const tg = ctx.createLinearGradient(sx, sy, x, y); tg.addColorStop(0, 'rgba(255,200,80,0)'); tg.addColorStop(1, 'rgba(255,230,150,0.95)');
    ctx.strokeStyle = tg; ctx.lineWidth = st.mass === 'g' ? 2 : st.mass === 'kg' ? 4 : 7; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(x, y); ctx.stroke();
  }
  if (u < endU || m.ground) { ctx.fillStyle = hot ? '#ffe9a0' : '#8a7a68'; ctx.beginPath(); ctx.arc(x, y, st.mass === 'g' ? 2 : st.mass === 'kg' ? 3 : st.mass === 'kg100' ? 4.5 : 6, 0, TAU); ctx.fill(); }
  if (u >= endU) {
    if (m.crater) { ctx.fillStyle = '#2d2318'; ctx.beginPath(); ctx.ellipse(x1, ground + 4, 46, 12, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = '#7a6448'; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(x1, ground + 2, 52, 14, 0, Math.PI, TAU); ctx.stroke(); }
    sl(ctx, t(`sm.res.${st.mass}`), 300, 24, { size: 13, color: '#ffd166' });
  }
  if (m.crater && u >= endU) updateBox(ctx, [t('upd.title'), t('upd.crater')], 14, 352, 470);
}
function drawComet(ctx, st) {
  const c = COMETS[st.comet], s = 400 / (c.a * (1 + c.e)), sx = 90, sy = 200;
  // the planets' orbits (circles) for reference, to the same scale
  for (const n of NAMES) { const r = P[n].d * s; if (r > 4 && r < 520) { ctx.strokeStyle = SKY.orbit; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(sx, sy, r, 0, TAU); ctx.stroke(); if (r > 20 && r < 480) sl(ctx, t(`pn.${n}`), sx + r * Math.cos(-0.35) + 3, sy + r * Math.sin(-0.35), { size: 9, align: 'left', color: SKY.muted }); } }
  // comet orbit: Sun at the focus, perihelion on the left
  const a = c.a * s, b = a * Math.sqrt(1 - c.e * c.e);
  ctx.strokeStyle = 'rgba(160,220,255,0.5)'; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.ellipse(sx + c.a * c.e * s, sy, a, b, 0, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
  drawSun(ctx, sx, sy, 8);
  const q = keplerPos(c.a, c.e, st.M), x = sx - q.x * s, y = sy - q.y * s, r = q.r; // r in AU
  const ux = (x - sx) / Math.hypot(x - sx, y - sy), uy = (y - sy) / Math.hypot(x - sx, y - sy);
  const act = Math.max(0, Math.min(1, (3 - r) / 2.5)); // activity grows near the Sun
  if (act > 0) {
    const L = 30 + 150 * act;
    const gg = ctx.createLinearGradient(x, y, x + ux * L, y + uy * L); gg.addColorStop(0, 'rgba(120,180,255,0.9)'); gg.addColorStop(1, 'rgba(120,180,255,0)');
    ctx.strokeStyle = gg; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + ux * L, y + uy * L); ctx.stroke();
    // dust tail: curved, lagging behind the motion
    const q2 = keplerPos(c.a, c.e, st.M - 0.02), vx = x - (sx - q2.x * s), vy = y - (sy - q2.y * s), vn = Math.hypot(vx, vy) || 1;
    const dg = ctx.createLinearGradient(x, y, x + ux * L * 0.8 - (vx / vn) * L * 0.35, y + uy * L * 0.8 - (vy / vn) * L * 0.35); dg.addColorStop(0, 'rgba(255,220,120,0.85)'); dg.addColorStop(1, 'rgba(255,220,120,0)');
    ctx.strokeStyle = dg; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + ux * L * 0.5, y + uy * L * 0.5, x + ux * L * 0.8 - (vx / vn) * L * 0.35, y + uy * L * 0.8 - (vy / vn) * L * 0.35); ctx.stroke();
    const cg = ctx.createRadialGradient(x, y, 0, x, y, 4 + 10 * act); cg.addColorStop(0, 'rgba(230,245,255,0.95)'); cg.addColorStop(1, 'rgba(230,245,255,0)');
    ctx.fillStyle = cg; ctx.beginPath(); ctx.arc(x, y, 4 + 10 * act, 0, TAU); ctx.fill();
  }
  ctx.fillStyle = '#e8e8e8'; ctx.beginPath(); ctx.arc(x, y, 3, 0, TAU); ctx.fill();
  if (act < 0.3) sl(ctx, t('sm.comet'), x + 8, y - 10, { size: 11, align: 'left', color: '#a0dcff' });
  sl(ctx, t(`sm.c.${st.comet}`), 14, 20, { size: 12, align: 'left' });
  sl(ctx, t('sm.tailsLeg'), 14, 40, { size: 10.5, align: 'left', color: SKY.muted });
  updateBox(ctx, [t('upd.title'), t('upd.hale')], 300, 352, 286);
}

/* ---------- Tab 6: quiz ---------- */
function drawQuiz(ctx, st) {
  if (st.mode === 'cards') {
    const c = CARDS[st.deck[st.i]];
    if (!c) { label(ctx, t('qz.end', { ok: st.ok, total: st.total }), 300, 150, { size: 16, weight: 800 }); return; }
    note(ctx, t(`qz.src.${c.id.replace(/[a-z]+$/, '')}`), 300, 28, { size: 11 });
    wrap(ctx, t(`qz.q.${c.id}`), 300, 100, 520, 24, { size: 17 });
    if (st.picked != null) {
      const ok = st.picked === c.a;
      label(ctx, ok ? t('qz.right') : t('qz.wrong', { a: t(c.opts[c.a]) }), 300, 190, { size: 15, weight: 800, color: ok ? cssVar('--good') : cssVar('--bad') });
      wrap(ctx, t(`qz.why.${c.id}`), 300, 245, 540, 19, { size: 13, weight: 600, color: cssVar('--muted') });
    }
    return;
  }
  if (st.mode === 'rank') {
    label(ctx, t('rk.title'), 300, 26, { size: 15, weight: 800 });
    const done = st.rank.length === NAMES.length;
    st.rank.forEach((n, i) => {
      const x = 40 + i * 65, ok = done ? n === MASS_ORDER[i] : null, r = 6 + 2.2 * Math.log10(P[n].mE * 1000 + 1);
      drawPlanet(ctx, x, 120, r, COLOR(n), { ring: n === 'Saturn' });
      label(ctx, t(`pn.${n}`), x, 160, { size: 11, weight: 800, color: ok == null ? cssVar('--text') : ok ? cssVar('--good') : cssVar('--bad') });
      if (done) label(ctx, num(P[n].mE, P[n].mE < 1 ? 4 : 1), x, 178, { size: 10, weight: 600, color: cssVar('--muted') });
    });
    if (st.rank.length) { ctx.strokeStyle = cssVar('--muted'); ctx.fillStyle = cssVar('--muted'); ctx.lineWidth = 1.5; arrow(ctx, 30, 200, 40 + (st.rank.length - 1) * 65 + 10, 200, 7); note(ctx, t('rk.increasing'), 300, 216, { size: 11 }); }
    if (done) {
      const allOk = st.rank.every((n, i) => n === MASS_ORDER[i]);
      label(ctx, allOk ? t('rk.ok') : t('rk.wrong'), 300, 250, { size: 14, weight: 800, color: allOk ? cssVar('--good') : cssVar('--bad') });
      if (!allOk) note(ctx, MASS_ORDER.map((n) => t(`pn.${n}`)).join(' < '), 300, 278, { size: 11 });
      note(ctx, t('rk.unit'), 300, 300, { size: 10 });
    }
    return;
  }
  // Question 12
  label(ctx, t('q12.title'), 300, 40, { size: 15, weight: 800 });
  drawPlanet(ctx, 300, 150, 50, PLANET_COLORS.Jupiter);
  note(ctx, t('q12.data'), 300, 240, { size: 12 });
  note(ctx, t('q12.hint'), 300, 266, { size: 11 });
}

/* ================================================================
   Panels
   ================================================================ */
const controlsBody = document.getElementById('controls-body');
const measuresBody = document.getElementById('measures-body');
let ui = {};
let tableSig = '';
function measRows(dl, rows) { dl.replaceChildren(...rows.flatMap(([k, v]) => [el('dt', {}, k), el('dd', {}, v)])); }
function statusBox() { return el('p', { class: 'status', hidden: '' }); }
function showStatus(box, fb) { if (!fb) { box.hidden = true; return; } box.hidden = false; box.className = `status ${fb.type || ''}`; box.textContent = t(fb.key, fb.params); }
function hint(key) { return el('p', { class: 'muted', style: 'font-size:0.88rem;margin:10px 0 0', dataset: { i18n: key } }, t(key)); }
const btnRow = (...b) => el('div', { class: 'btn-row' }, b);
const resetBtn = (id) => btnRow(createButton({ labelKey: 'ui.reset', variant: 'ghost', onClick: () => resetTab(id) }));
function setLabel(btn, key) { if (btn && btn.dataset.i18n !== key) { btn.dataset.i18n = key; btn.textContent = t(key); } }
function dlOnly() { ui.dl = el('dl', { class: 'meas' }); measuresBody.append(ui.dl); }
function playBtn(st) { ui.play = createButton({ labelKey: st.run ? 'ctl.pause' : 'ctl.play', variant: 'primary', onClick: () => { st.run = !st.run; if (st.run && S.small === st && st.mode === 'meteor' && st.fall >= 1) st.fall = 0; refresh(); } }); return ui.play; }
const fmtRot = (h) => { const a = Math.abs(h); const s = a >= 48 ? `${num(a / 24, 2)} ${t('u.d')}` : `${Math.floor(a)} h ${String(Math.round((a % 1) * 60)).padStart(2, '0')} min`; return h < 0 ? `${s} (${t('cmp.retro')})` : s; };
const fmtRev = (d) => (d > 1000 ? `${num(d / Y, 2)} ${t('u.y')}` : `${num(d, 2)} ${t('u.d')}`);
const sci = (v, dec = 3) => { const e = Math.floor(Math.log10(v)); const m = v / 10 ** e; const SUP = { '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' }; return `${num(m, dec)} × 10${String(e).split('').map((c) => SUP[c]).join('')}`; };

/* ---------- Tab 1 ---------- */
function buildOrbits() {
  const st = S.orbits;
  controlsBody.append(
    createSegmented({ labelKey: 'ctl.view', options: [{ value: 'top', labelKey: 'or.top' }, { value: 'edge', labelKey: 'or.edge' }], value: st.view, onChange: (v) => { st.view = v; refresh(); } }).root,
    createSegmented({ labelKey: 'ctl.scale', options: [{ value: 'spread', labelKey: 'or.spread' }, { value: 'true', labelKey: 'or.true' }], value: st.scale, onChange: (v) => { st.scale = v; refresh(); } }).root,
    createSegmented({ labelKey: 'ctl.speed', options: [1, 30, 365, 3650].map((v) => ({ value: String(v), labelKey: `or.sp.${v}` })), value: String(st.speed), onChange: (v) => { st.speed = Number(v); } }).root,
    btnRow(playBtn(st)), hint('hint.orbits'), resetBtn('orbits'));
  dlOnly();
  ui.tableWrap = el('div', { class: 'table-scroll' }); ui.table = el('table', { class: 'data' }); ui.tableWrap.append(ui.table); measuresBody.append(ui.tableWrap);
}
function updateOrbits() {
  const st = S.orbits;
  setLabel(ui.play, st.run ? 'ctl.pause' : 'ctl.play');
  measRows(ui.dl, [[t('m.time'), `${num(st.t, 0)} ${t('u.d')} = ${num(st.t / Y, 2)} ${t('u.y')}`], ['1 AU', '150 × 10⁶ km'], [t('m.extent'), t('or.extent')], [t('m.motion'), t('or.directAll')]]);
  const sig = `orb${t('col.planet')}`;
  if (sig !== tableSig) {
    tableSig = sig;
    ui.table.replaceChildren(el('thead', {}, el('tr', {}, ['col.planet', 'col.dist', 'col.rev'].map((k) => el('th', {}, t(k))))),
      el('tbody', {}, NAMES.map((n) => el('tr', {}, [el('td', {}, t(`pn.${n}`)), el('td', {}, num(P[n].d, 2)), el('td', {}, fmtRev(P[n].rev))]))));
  }
}

/* ---------- Tab 2 ---------- */
const CHOICES = ['Sun', ...NAMES, 'Moon'];
function buildCompare() {
  const st = S.compare;
  controlsBody.append(
    createSegmented({ labelKey: 'ctl.bodyA', options: CHOICES.map((n) => ({ value: n, labelKey: `pn.${n}` })), value: st.a, onChange: (v) => { st.a = v; tableSig = ''; refresh(); } }).root,
    createSegmented({ labelKey: 'ctl.bodyB', options: CHOICES.map((n) => ({ value: n, labelKey: `pn.${n}` })), value: st.b, onChange: (v) => { st.b = v; tableSig = ''; refresh(); } }).root,
    hint('hint.compare'), resetBtn('compare'));
  ui.tableWrap = el('div', { class: 'table-scroll' }); ui.table = el('table', { class: 'data' }); ui.tableWrap.append(ui.table); measuresBody.append(ui.tableWrap);
  ui.dl = el('dl', { class: 'meas' }); measuresBody.append(ui.dl);
}
function updateCompare() {
  const st = S.compare, sig = st.a + st.b + t('col.qty');
  if (sig === tableSig) return;
  tableSig = sig;
  const row = (k, f) => el('tr', {}, [el('td', {}, t(k)), el('td', {}, f(st.a)), el('td', {}, f(st.b))]);
  const has = (n, k) => BODY(n)[k] != null;
  const rows = [
    row('cmp.dist', (n) => (P[n] ? `${num(P[n].d, 2)} AU` : n === 'Moon' ? t('cmp.moonDist') : '—')),
    row('cmp.rev', (n) => (P[n] ? fmtRev(P[n].rev) : n === 'Moon' ? `27.3 ${t('u.d')}` : '—')),
    row('cmp.rot', (n) => (has(n, 'rot') ? fmtRot(BODY(n).rot) : '—')),
    row('cmp.R', (n) => `${num(BODY(n).R, 0)} km`),
    row('cmp.vol', (n) => (P[n] ? num(P[n].vol, 2) : '—')),
    row('cmp.m', (n) => `${sci(BODY(n).m, BODY(n).m === 2e30 ? 0 : 3)} kg`),
    row('cmp.mE', (n) => num(BODY(n).mE, BODY(n).mE < 0.1 ? 4 : BODY(n).mE > 1000 ? 0 : 2)),
    row('cmp.rho', (n) => `${num(BODY(n).rho, 2)} g/cm³`),
    row('cmp.atm', (n) => t(`atm.${BODY(n).atm}`)),
    row('cmp.T', (n) => `${BODY(n).T} °C`),
    row('cmp.moons', (n) => (P[n] ? String(P[n].moons) : '—')),
    row('cmp.group', (n) => (P[n] ? t(['Mercury', 'Venus', 'Earth', 'Mars'].includes(n) ? 'cmp.inner' : n === 'Pluto' ? 'cmp.outerSolid' : 'cmp.outerGas') : '—')),
  ];
  ui.table.replaceChildren(el('thead', {}, el('tr', {}, [el('th', {}, t('col.qty')), el('th', {}, t(`pn.${st.a}`)), el('th', {}, t(`pn.${st.b}`))])), el('tbody', {}, rows));
  measRows(ui.dl, [[t('m.ratioR'), `R(${t(`pn.${st.a}`)}) / R(${t(`pn.${st.b}`)}) = ${num(BODY(st.a).R / BODY(st.b).R, BODY(st.a).R / BODY(st.b).R < 0.1 ? 4 : 2)}`], [t('m.source'), t('cmp.source')]]);
}

/* ---------- Tab 3 ---------- */
function buildSun() {
  const st = S.sun;
  controlsBody.append(createSegmented({ labelKey: 'ctl.layer', options: LAYERS.map((k) => ({ value: k, labelKey: `sun.l.${k}` })), value: st.layer, onChange: (v) => { st.layer = v; refresh(); } }).root, hint('hint.sun'));
  dlOnly();
  ui.layer = el('p', { class: 'status' }); measuresBody.append(ui.layer);
}
function updateSun() {
  const st = S.sun;
  measRows(ui.dl, [
    [t('sun.m'), `2 × 10³⁰ kg = 33 × 10⁴ ${t('sun.earths')}`], [t('sun.share'), '99.87 %'], [t('sun.R'), `696 × 10³ km = 109 × R(${t('pn.Earth')})`],
    [t('sun.rho'), '1.41 g/cm³'], [t('sun.Ts'), '5500 °C'], [t('sun.rot'), `27 ${t('u.d')}`], [t('sun.P'), t('sun.Pv')],
  ]);
  ui.layer.textContent = t(`sun.i.${st.layer}`);
}

/* ---------- Tab 4 ---------- */
function buildMoon() {
  const st = S.moon;
  controlsBody.append(
    createSegmented({ labelKey: 'ctl.moonRot', options: [{ value: 'sync', labelKey: 'mn.sync' }, { value: 'none', labelKey: 'mn.none' }], value: st.sync ? 'sync' : 'none', onChange: (v) => { st.sync = v === 'sync'; refresh(); } }).root,
    btnRow(playBtn(st)), hint('hint.moon'), resetBtn('moon'));
  dlOnly();
}
function updateMoon() {
  const st = S.moon;
  setLabel(ui.play, st.run ? 'ctl.pause' : 'ctl.play');
  measRows(ui.dl, [[t('mn.dist'), '380 × 10³ km'], [t('mn.periods'), `27.3 ${t('u.d')}`], [t('mn.R'), '1738 km ≈ ¼ R(Earth)'], [t('mn.m'), `7.35 × 10²² kg = ${t('mn.m81')}`], [t('mn.rho'), '3.34 g/cm³'], [t('mn.T'), '−80 °C → +100 °C'], [t('mn.atm'), t('atm.none')]]);
}

/* ---------- Tab 5 ---------- */
function buildSmall() {
  const st = S.small;
  controlsBody.append(createSegmented({ labelKey: 'ctl.object', options: ['comet', 'asteroids', 'meteor'].map((v) => ({ value: v, labelKey: `sm.m.${v}` })), value: st.mode, onChange: (v) => { st.mode = v; st.run = true; st.fall = 0; buildTab('small'); } }).root);
  if (st.mode === 'comet') controlsBody.append(createSegmented({ labelKey: 'ctl.comet', options: [{ value: 'halley', labelKey: 'sm.halley' }, { value: 'encke', labelKey: 'sm.encke' }], value: st.comet, onChange: (v) => { st.comet = v; st.M = 2.4; refresh(); } }).root);
  if (st.mode === 'meteor') controlsBody.append(createSegmented({ labelKey: 'ctl.mass', options: ['g', 'kg', 'kg100', 't'].map((v) => ({ value: v, labelKey: `sm.mass.${v}` })), value: st.mass, onChange: (v) => { st.mass = v; st.fall = 0; st.run = true; refresh(); } }).root);
  controlsBody.append(btnRow(playBtn(st)), hint(`hint.small.${st.mode}`), resetBtn('small'));
  dlOnly();
}
function updateSmall() {
  const st = S.small;
  setLabel(ui.play, st.run ? 'ctl.pause' : 'ctl.play');
  if (st.mode === 'comet') {
    const c = COMETS[st.comet], q = keplerPos(c.a, c.e, st.M);
    measRows(ui.dl, [[t('sm.period'), `${num(c.T, 1)} ${t('u.y')}`], [t('sm.distSun'), `${num(q.r, 1)} AU`], [t('sm.tails'), t(q.r < 3 ? 'sm.tailsOn' : 'sm.tailsOff')], [t('sm.parts'), t('sm.partsV')], [t('sm.others'), t('sm.othersV')]]);
  } else if (st.mode === 'asteroids') {
    measRows(ui.dl, [[t('sm.where'), t('sm.whereV')], [t('sm.size'), '1 km → 930 km'], [t('sm.shape'), t('sm.shapeV')]]);
  } else {
    measRows(ui.dl, [[t('sm.massM'), t(`sm.mass.${st.mass}`)], [t('m.result'), st.fall >= 1 || !st.run ? t(`sm.res.${st.mass}`) : '…'], [t('sm.rule'), t('sm.ruleV')]]);
  }
}

/* ---------- Tab 6 ---------- */
function buildQuiz() {
  const st = S.quiz;
  controlsBody.append(createSegmented({ labelKey: 'ctl.quiz', options: ['cards', 'rank', 'q12'].map((v) => ({ value: v, labelKey: `qz.m.${v}` })), value: st.mode, onChange: (v) => { st.mode = v; st.fb = null; buildTab('quiz'); } }).root);
  if (st.mode === 'cards') {
    const c = CARDS[st.deck[st.i]];
    ui.opts = el('div', { class: 'btn-row' });
    if (c) c.opts.forEach((k, i) => ui.opts.append(createButton({ labelKey: k, variant: 'secondary', onClick: () => { if (st.picked != null) return; st.picked = i; st.total++; if (i === c.a) st.ok++; refresh(); } })));
    ui.next = createButton({ labelKey: 'ctl.next', variant: 'primary', onClick: () => { if (st.picked == null) return; st.i++; st.picked = null; buildTab('quiz'); } });
    controlsBody.append(el('p', { style: 'margin:0 0 6px;font-weight:700', dataset: { i18n: 'qz.choose' } }, t('qz.choose')), ui.opts, btnRow(ui.next),
      createButton({ labelKey: 'ctl.newDeck', variant: 'ghost', onClick: () => { Object.assign(st, { deck: shuffle(CARDS.map((_, i) => i)), i: 0, picked: null, ok: 0, total: 0 }); buildTab('quiz'); } }), hint('hint.quiz.cards'));
    dlOnly();
  } else if (st.mode === 'rank') {
    ui.opts = el('div', { class: 'btn-row' });
    NAMES.forEach((n) => ui.opts.append(createButton({ labelKey: `pn.${n}`, variant: 'secondary', onClick: () => { if (!st.rank.includes(n)) st.rank.push(n); refresh(); } })));
    controlsBody.append(ui.opts, btnRow(createButton({ labelKey: 'ctl.undo', variant: 'ghost', onClick: () => { st.rank.pop(); refresh(); } }), createButton({ labelKey: 'ctl.again', variant: 'ghost', onClick: () => { st.rank = []; refresh(); } })), hint('hint.quiz.rank'));
    dlOnly();
  } else {
    controlsBody.append(hint('hint.quiz.q12'));
    dlOnly();
    ui.sheetWrap = el('div', { class: 'table-scroll' }); ui.sheet = el('table', { class: 'data' }); ui.sheetWrap.append(ui.sheet);
    ui.status = statusBox(); measuresBody.append(ui.sheetWrap, ui.status);
  }
}
function updateQuiz() {
  const st = S.quiz;
  if (st.mode === 'cards') {
    measRows(ui.dl, [[t('m.card'), `${Math.min(st.i + 1, CARDS.length)} / ${CARDS.length}`], [t('m.score'), `${st.ok} / ${st.total}`]]);
    if (ui.next) ui.next.disabled = st.picked == null;
    ui.opts?.querySelectorAll('button').forEach((b) => { b.disabled = st.picked != null; });
  } else if (st.mode === 'rank') {
    measRows(ui.dl, [[t('rk.chosen'), `${st.rank.length} / ${NAMES.length}`]]);
    ui.opts.querySelectorAll('button').forEach((b, i) => { b.disabled = st.rank.includes(NAMES[i]); });
  } else {
    measRows(ui.dl, [[t('q12.year'), `11.87 ${t('u.y')}`], [t('q12.day'), '9 h 55 min'], ['1 ' + t('u.yr1'), `365.26 ${t('u.d')}`]]);
    const sig = calcSig(st.work) + t('col.qty');
    if (sig !== tableSig) {
      tableSig = sig;
      ui.sheet.replaceChildren(el('thead', {}, el('tr', {}, [el('th', {}, t('col.qty')), el('th', {}, t('col.answer')), el('th', {}, '')])),
        el('tbody', {}, st.work.map((w, i) => el('tr', {}, [el('td', {}, t(`ws.q12.${w.key}`)),
          calcCell(w, 'v', { expected: w.expected, decimals: w.dec, tol: w.tol, disabled: i > 0 && !calcDone(st.work[i - 1], 'v'),
            onCheck: (res) => { st.fb = res === 'invalid' ? { type: 'warn', key: 'calcInvalid' } : res === 'wrong' ? { type: 'bad', key: `ws.q12.w.${w.key}` } : { type: 'good', key: 'fb.ok' }; refresh(); } }),
          el('td', {}, w.unit)]))));
    }
    showStatus(ui.status, st.fb);
  }
}

/* ---------- Tab switching ---------- */
const BUILD = { orbits: buildOrbits, compare: buildCompare, sun: buildSun, moon: buildMoon, small: buildSmall, quiz: buildQuiz };
const UPDATE = { orbits: updateOrbits, compare: updateCompare, sun: updateSun, moon: updateMoon, small: updateSmall, quiz: updateQuiz };
function buildTab(id) {
  controlsBody.replaceChildren(); measuresBody.replaceChildren();
  ui = {}; tableSig = '';
  BUILD[id]();
  loop.start();
  shell?.refreshActivity();
  refresh();
}
function updateMeasures() { if (shell && ui.dl) UPDATE[shell.tab](); }
function refresh() { updateMeasures(); requestDraw(); }
function resetTab(id) { S[id] = initialState(id); buildTab(id); }
onLangChange(() => { if (shell) buildTab(shell.tab); });
shell = initSim({
  strings,
  tabs: TABS.map((id) => ({ id, labelKey: `tab.${id}` })),
  initialTab: 'orbits',
  onTab: buildTab,
  activityKey: (tab) => (tab === 'small' ? `act.small.${S.small.mode}` : tab === 'quiz' ? `act.quiz.${S.quiz.mode}` : `act.${tab}`),
});
shell.start();
if (DEBUG) window.__sim = { get S() { return S; }, P, MASS_ORDER };
