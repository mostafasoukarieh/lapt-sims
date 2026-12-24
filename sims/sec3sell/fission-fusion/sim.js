// Sec 3 SE-LH — Chapter 5: Stimulated nuclear reactions: fission and fusion.
// Owner decision (11 Nov 2026): an "absorb some neutrons" control shows a controlled vs a runaway chain reaction;
// the book does not say how the control is done (Info panel).
import strings from './strings.js';
import { initSim, DEBUG } from '../../../shared/sim-shell.js';
import { t, onLangChange } from '../../../shared/i18n.js';
import { num, qty, sci } from '../../../shared/format.js';
import { createButton, createSegmented, createSlider, el } from '../../../shared/controls.js';
import { setupCanvas, cssVar, onThemeChange, roundRect, arrow } from '../../../shared/draw.js';
import { createLoop } from '../../../shared/loop.js';
import { label } from '../../../shared/figures.js';
import { calcCell, calcSig, calcDone } from '../../../shared/calc-cell.js';
import { SYM, sup, drawNucleus, ball } from '../../../shared/nuclide.js';

const TAU = 2 * Math.PI;
const W = 600;
const TABS = ['defect', 'fission', 'chain', 'plant', 'fusion', 'classify'];
const HEIGHTS = { defect: 380, fission: 360, chain: 400, plant: 380, fusion: 400, classify: 300 };
const rand = Math.random;
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

/* ================================================================
   Book data
   ================================================================ */
const U_KG = 1.660e-27; // 1 u (book)
const EV_J = 1.602e-19; // 1 eV (book)
const C = 3e8;
const M_N = 1.675e-27; // mass of the neutron in kg (for ½ m v², chosen)
// terms of an equation: [Z, A, coefficient, symbol override]
const n1 = (c = 1) => [0, 1, c, 'n'];
const eM = (c = 1) => [-1, 0, c, 'e'];
const eP = (c = 1) => [1, 0, c, 'e'];
// reactions with masses (Solved Problems 1 and 3, Question 8)
const DEFECT = {
  sp1: { left: [n1(), [92, 235, 1]], right: [[39, 94, 1], [53, 139, 1], n1(3)], masses: [['n', 1.008], ['U235', 235.044], ['Y94', 93.905], ['I139', 138.905]], before: 1.008 + 235.044, after: 93.905 + 138.905 + 3 * 1.008, pow: { kg: -28, J: -11 } },
  sp3: { left: [[1, 2, 1], [1, 3, 1]], right: [[2, 4, 1], n1()], masses: [['H2', 2.013], ['H3', 3.015], ['He4', 4.002], ['n', 1.008]], before: 2.013 + 3.015, after: 4.002 + 1.008, pow: { kg: -29, J: -12 } },
  // Question 8: the book prints ¹⁴²₅₈La, but Z = 58 is cerium and the masses give ¹⁴²Ce (misprint)
  q8: { left: [n1(), [92, 235, 1]], right: [[40, 91, 1], [58, 142, 1], [0, 1, 'x', 'n'], [-1, 0, 'y', 'e']], masses: [['n', 1.008], ['U235', 235.044], ['Zr91', 90.905], ['Ce142', 141.909]], before: 1.008 + 235.044, after: 90.905 + 141.909 + 3 * 1.008, pow: { kg: -28, J: -11 }, x: 3, y: 6 },
};
// fission of uranium 235 (p.54)
const FISSIONS = { sr: [[38, 94], [54, 140], 2], br: [[35, 85], [57, 148], 3], kr: [[36, 91], [56, 142], 3] };
const V_OK = [1.2, 2.8]; // km/s: "around 2 km/s" (0.02 eV) → fission
// fusion reactions of the hydrogen isotopes (p.56)
const FUSIONS = { dd1: { a: [1, 2], b: [1, 2], p: [[1, 3], [1, 1]] }, dd2: { a: [1, 2], b: [1, 2], p: [[2, 3], [0, 1]] }, dt: { a: [1, 2], b: [1, 3], p: [[2, 4], [0, 1]] } };
// Solved Problem 2
const SP2 = { mu: 235.044 * U_KG, E1: 200 };
// cards "fission, fusion or natural radioactivity?" (Question 5 and the book's examples)
const CARDS = [
  { l: [[1, 2, 1], [1, 3, 1]], r: [[2, 4, 1], n1()], a: 'fusion', src: 'q5a' },
  { l: [[11, 24, 1]], r: [[12, 24, 1], eM()], a: 'natural', src: 'q5b' },
  { l: [n1(), [92, 235, 1]], r: [[35, 85, 1], [57, 148, 1], n1(3)], a: 'fission', src: 'q5c' },
  { l: [[15, 30, 1]], r: [[14, 30, 1], eP()], a: 'natural', src: 'q5d' },
  { l: [[92, 235, 1]], r: [[90, 231, 1], [2, 4, 1]], a: 'natural', src: 'q5e' },
  { l: [n1(), [92, 235, 1]], r: [[38, 94, 1], [54, 140, 1], n1(2)], a: 'fission', src: 'ex' },
  { l: [n1(), [92, 235, 1]], r: [[36, 91, 1], [56, 142, 1], n1(3)], a: 'fission', src: 'ex' },
  { l: [[1, 2, 1], [1, 2, 1]], r: [[1, 3, 1], [1, 1, 1]], a: 'fusion', src: 'ex' },
  { l: [[1, 2, 1], [1, 2, 1]], r: [[2, 3, 1], n1()], a: 'fusion', src: 'ex' },
];

/* ---------- worksheets (calc cells): [key, expected, tolerance, power of ten or null, unit] ---------- */
function steps(id) {
  const d = DEFECT[id];
  const dm = d.before - d.after, kg = dm * U_KG, J = kg * C * C, MeV = J / (EV_J * 1e6);
  const s = [];
  if (id === 'q8') s.push(['x', 3, 0.1, null, ''], ['y', 6, 0.1, null, '']);
  s.push(['dmU', dm, 0.0006, null, 'u'], ['dmKg', kg / 10 ** d.pow.kg, 0.004, d.pow.kg, 'kg'], ['dE', J / 10 ** d.pow.J, 0.004, d.pow.J, 'J'],
    // the book gives 16.743 MeV in Solved Problem 3 (2.689 × 10⁻¹² J ÷ 1.602 × 10⁻¹³ = 16.79): both accepted
    ['MeV', MeV, id === 'sp3' ? 0.06 : 0.25, null, 'MeV']);
  if (id === 'q8') { const N = 1e-3 / (235.044 * U_KG); s.push(['E1g', (N * J) / 1e10, 0.01, 10, 'J']); }
  return s.map(([key, expected, tol, pow, unit]) => ({ key, expected, tol, pow, unit }));
}
const SP2_STEPS = (() => {
  const x = 1 / SP2.mu, EMeV = SP2.E1 * x, EJ = EMeV * 1e6 * EV_J;
  return [['mu', SP2.mu / 1e-25, 0.002, -25, 'kg'], ['x', x / 1e24, 0.004, 24, ''], ['EMeV', EMeV / 1e26, 0.006, 26, 'MeV'], ['EJ', EJ / 1e13, 0.006, 13, 'J']]
    .map(([key, expected, tol, pow, unit]) => ({ key, expected, tol, pow, unit }));
})();

/* ================================================================
   State
   ================================================================ */
function newChain() {
  const nuc = [];
  for (let i = 0; i < 16; i++) for (let j = 0; j < 9; j++) nuc.push({ x: 50 + i * 33.3 + (j % 2) * 8, y: 52 + j * 30, alive: true, t: 0 });
  return { nuc, neu: [], absorbed: [], frags: [], fissions: 0, born: 0, lost: 0 };
}
function initialState(tab) {
  switch (tab) {
    case 'defect': return { r: 'sp1', work: Object.fromEntries(Object.keys(DEFECT).map((k) => [k, steps(k).map((s) => ({ ...s }))])), fb: null };
    case 'fission': return { v: 2, prod: 'random', anim: -1, out: null, f: 'sr', rows: [], fb: null };
    case 'chain': return { p: 0, run: false, ...newChain() };
    case 'plant': return { run: true, enr: 3, work: SP2_STEPS.map((s) => ({ ...s })), fb: null };
    case 'fusion': return { r: 'dt', T: 20, anim: -1, out: null };
    default: return { deck: shuffle(CARDS.map((_, i) => i)), i: 0, picked: null, ok: 0, total: 0 };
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
const view = setupCanvas(canvas, { width: W, height: 380, maxHeightVh: () => (window.innerWidth < 880 ? 50 : 76), onResize: () => requestDraw() });
function requestDraw() {
  if (drawQueued) return;
  drawQueued = true;
  requestAnimationFrame(() => { drawQueued = false; draw(); });
}
onThemeChange(() => requestDraw());
const loop = createLoop({
  step(dt) {
    now += dt;
    if (!shell) return false;
    const st = S[shell.tab];
    if (shell.tab === 'fission' && st.anim >= 0) { st.anim += dt; if (st.anim > 4.5) st.anim = 4.5; }
    if (shell.tab === 'fusion' && st.anim >= 0) { st.anim += dt; if (st.anim > 4) st.anim = 4; }
    if (shell.tab === 'chain') stepChain(st, dt);
    return true;
  },
  render() { draw(); updateMeasures(); },
});

/* ---------- chain reaction ---------- */
const BOX = { x: 20, y: 30, w: 560, h: 290 };
const NSPEED = 130;
function addNeutrons(st, x, y, k) {
  for (let i = 0; i < k; i++) {
    const a = rand() * TAU;
    st.born++;
    // the chosen fraction of the neutrons released is absorbed (not able to cause a fission)
    if (rand() < st.p / 100) { st.absorbed.push({ x: x + Math.cos(a) * 14, y: y + Math.sin(a) * 14, t: 0 }); continue; }
    if (st.neu.length < 300) st.neu.push({ x: x + Math.cos(a) * 9, y: y + Math.sin(a) * 9, vx: Math.cos(a) * NSPEED, vy: Math.sin(a) * NSPEED, age: 0 });
  }
}
function stepChain(st, dt) {
  st.absorbed.forEach((a) => { a.t += dt; });
  st.absorbed = st.absorbed.filter((a) => a.t < 1.2);
  st.frags.forEach((f) => { f.t += dt; });
  st.frags = st.frags.filter((f) => f.t < 1.5);
  if (!st.run) return;
  const keep = [];
  for (const n of st.neu) {
    n.x += n.vx * dt; n.y += n.vy * dt; n.age += dt;
    if (n.x < BOX.x || n.x > BOX.x + BOX.w || n.y < BOX.y || n.y > BOX.y + BOX.h) { st.lost++; continue; }
    let hit = null;
    if (n.age > 0.12) for (const u of st.nuc) if (u.alive && (u.x - n.x) ** 2 + (u.y - n.y) ** 2 < 100) { hit = u; break; }
    if (hit) {
      hit.alive = false; st.fissions++;
      st.frags.push({ x: hit.x, y: hit.y, a: rand() * TAU, t: 0 });
      addNeutrons(st, hit.x, hit.y, rand() < 0.5 ? 2 : 3);
    } else keep.push(n);
  }
  st.neu = keep;
  if (!st.neu.length && !st.absorbed.length) st.run = false;
}

/* ================================================================
   Drawing helpers
   ================================================================ */
function note(ctx, s, x, y, o = {}) { label(ctx, s, x, y, { size: 12, weight: 600, color: cssVar('--muted'), ...o }); }
// nuclide symbol: A up-left, Z down-left of the element symbol; returns its width
function drawSymbol(ctx, x, y, Z, A, size, color = cssVar('--text'), sym = null) {
  ctx.save();
  ctx.fillStyle = color; ctx.textBaseline = 'middle';
  const s = sym ?? SYM[Z] ?? '?';
  ctx.font = `700 ${Math.round(size * 0.5)}px system-ui, sans-serif`;
  const wi = Math.max(ctx.measureText(String(A)).width, ctx.measureText(String(Z)).width);
  ctx.textAlign = 'right';
  ctx.fillText(String(A), x + wi, y - size * 0.42);
  ctx.fillText(String(Z), x + wi, y + size * 0.42);
  ctx.font = `800 ${size}px system-ui, sans-serif`;
  ctx.textAlign = 'left'; ctx.fillText(s, x + wi + 2, y);
  const w = wi + 2 + ctx.measureText(s).width;
  ctx.restore();
  return w;
}
function textW(ctx, s, size, weight = 800) { ctx.save(); ctx.font = `${weight} ${size}px system-ui, sans-serif`; const w = ctx.measureText(s).width; ctx.restore(); return w; }
// an equation centred on cx; a coefficient that is a letter (x, y) is drawn in blue
function drawEq(ctx, left, right, cx, y, size, hide = {}) {
  const parts = [];
  const add = (terms) => terms.forEach((tm, i) => { if (i) parts.push({ op: '+' }); parts.push({ tm }); });
  add(left); parts.push({ arrow: true }); add(right);
  const meas = (p) => {
    if (p.op) return textW(ctx, ' + ', size * 0.8);
    if (p.arrow) return size * 1.8;
    const [Z, A, c, s] = p.tm;
    const coef = c === 1 ? '' : String(hide[c] ?? c);
    return (coef ? textW(ctx, coef, size * 0.8) + 4 : 0) + drawSymbolW(ctx, Z, A, size, s);
  };
  const total = parts.reduce((s, p) => s + meas(p), 0);
  let x = cx - total / 2;
  for (const p of parts) {
    const w = meas(p);
    if (p.op) label(ctx, '+', x + w / 2, y, { size: size * 0.8, weight: 800, halo: false });
    else if (p.arrow) { ctx.strokeStyle = cssVar('--text'); ctx.fillStyle = cssVar('--text'); ctx.lineWidth = 2; arrow(ctx, x + 6, y, x + w - 6, y, 8); }
    else {
      const [Z, A, c, s] = p.tm;
      let xx = x;
      if (c !== 1) {
        const coef = String(hide[c] ?? c), isLetter = typeof c === 'string' && hide[c] == null;
        label(ctx, coef, xx, y, { size: size * 0.8, weight: 800, align: 'left', color: isLetter ? cssVar('--brand-blue') : cssVar('--text'), halo: false });
        xx += textW(ctx, coef, size * 0.8) + 4;
      }
      drawSymbol(ctx, xx, y, Z, A, size, cssVar('--text'), s);
    }
    x += w;
  }
}
function drawSymbolW(ctx, Z, A, size, sym) {
  const s = sym ?? SYM[Z] ?? '?';
  return Math.max(textW(ctx, String(A), Math.round(size * 0.5), 700), textW(ctx, String(Z), Math.round(size * 0.5), 700)) + 2 + textW(ctx, s, size);
}
function neutron(ctx, x, y, r = 4) { ball(ctx, x, y, r, false); }
const R_OF = (A) => 2.2 * Math.sqrt(A) * 1.05;
function nucleusAt(ctx, x, y, Z, A) { if (A <= 4) drawNucleus(ctx, x, y, Z, A - Z, 10); else drawNucleus(ctx, x, y, Z, A - Z, A > 60 ? 2.2 : 4); }
const nucR = (A) => (A <= 4 ? 10 * 1.05 * Math.sqrt(A) : A > 60 ? R_OF(A) : 4 * 1.05 * Math.sqrt(A));
function flash(ctx, x, y, r, a) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(255,230,120,${a})`); g.addColorStop(1, 'rgba(255,170,40,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
}

function draw() {
  if (!shell) return;
  const tab = shell.tab;
  if (view.height !== HEIGHTS[tab]) view.setLogicalSize(W, HEIGHTS[tab]);
  const ctx = view.begin();
  ctx.fillStyle = cssVar('--scene-bg');
  roundRect(ctx, 0, 0, W, HEIGHTS[tab], 14);
  ctx.fill();
  ({ defect: drawDefect, fission: drawFission, chain: drawChain, plant: drawPlant, fusion: drawFusion, classify: drawClassify })[tab](ctx, S[tab]);
}

/* ---------- Tab 1: mass defect ---------- */
function drawDefect(ctx, st) {
  const d = DEFECT[st.r], work = st.work[st.r];
  const hide = st.r === 'q8' ? { x: calcDone(work[0], 'v') ? 3 : undefined, y: calcDone(work[1], 'v') ? 6 : undefined } : {};
  if (hide.x == null) delete hide.x;
  if (hide.y == null) delete hide.y;
  drawEq(ctx, d.left, d.right, W / 2, 46, 26, hide);
  if (st.r === 'q8') note(ctx, t('df.q8note'), W / 2, 84, { size: 11 });
  // balance: the "before" pan is heavier
  const cx = 300, cy = 170, L = 170, tilt = 0.07;
  ctx.fillStyle = cssVar('--metal');
  ctx.beginPath(); ctx.moveTo(cx - 40, 330); ctx.lineTo(cx + 40, 330); ctx.lineTo(cx + 8, cy); ctx.lineTo(cx - 8, cy); ctx.closePath(); ctx.fill();
  const lx = cx - L * Math.cos(tilt), ly = cy + L * Math.sin(tilt), rx = cx + L * Math.cos(tilt), ry = cy - L * Math.sin(tilt);
  ctx.strokeStyle = cssVar('--wire'); ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(rx, ry); ctx.stroke();
  ctx.fillStyle = cssVar('--wire'); ctx.beginPath(); ctx.arc(cx, cy, 6, 0, TAU); ctx.fill();
  const pan = (x, y, title, mass, color) => {
    ctx.strokeStyle = cssVar('--muted'); ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 60, y + 60); ctx.moveTo(x, y); ctx.lineTo(x + 60, y + 60); ctx.stroke();
    ctx.fillStyle = color; ctx.beginPath(); ctx.ellipse(x, y + 62, 70, 10, 0, 0, TAU); ctx.fill();
    label(ctx, title, x, y + 90, { size: 13, weight: 800 });
    label(ctx, `${num(mass, 3)} u`, x, y + 112, { size: 15, weight: 800, color });
  };
  pan(lx, ly, t('df.before'), d.before, cssVar('--brand-blue'));
  pan(rx, ry, t('df.after'), d.after, cssVar('--brand-red'));
  note(ctx, t('df.lighter'), rx, ry + 136, { size: 11 });
  label(ctx, 'ΔE = Δm c²', cx, 120, { size: 16, weight: 800, color: cssVar('--warn') });
  note(ctx, t('df.energyTo'), cx, 352, { size: 11 });
}

/* ---------- Tab 2: fission of one nucleus ---------- */
const FI = { cx: 330, cy: 160 };
function outcome(v) { return v < V_OK[0] ? 'bounce' : v > V_OK[1] ? 'through' : 'fission'; }
function drawFission(ctx, st) {
  const R = R_OF(235), { cx, cy } = FI, a = st.anim, v = st.v;
  const sp = 40 + 45 * v; // px per second on the screen
  const x0 = 40, contact = cx - R - 5, tHit = (contact - x0) / sp;
  note(ctx, t('fi.speed', { v: num(v, 1) }), 120, 30, { size: 12, weight: 800, color: cssVar('--text') });
  if (a < 0) {
    nucleusAt(ctx, cx, cy, 92, 235); neutron(ctx, x0, cy, 6);
    label(ctx, '²³⁵₉₂U', cx, cy + R + 18, { size: 14, weight: 800 });
    label(ctx, t('fi.neutron'), x0 + 4, cy - 20, { size: 11, weight: 800, align: 'left' });
  } else if (a < tHit || st.out !== 'fission') {
    const out = st.out;
    let nx;
    if (a < tHit) nx = x0 + sp * a;
    else if (out === 'bounce') nx = contact - sp * (a - tHit);
    else nx = contact + sp * (a - tHit);
    nucleusAt(ctx, cx, cy, 92, 235);
    label(ctx, '²³⁵₉₂U', cx, cy + R + 18, { size: 14, weight: 800 });
    if (out === 'through' && a >= tHit) { ctx.globalAlpha = 0.9; }
    neutron(ctx, nx, cy, 6); ctx.globalAlpha = 1;
    if (a >= tHit) label(ctx, t(`fi.out.${out}`), W / 2, 280, { size: 14, weight: 800, color: cssVar('--bad') });
  } else {
    const d = Math.min(1, (a - tHit) / 1.4), [f1, f2, k] = FISSIONS[st.f];
    if (d < 0.25) flash(ctx, cx, cy, 70, 1 - d * 3);
    nucleusAt(ctx, cx - 20 - d * 150, cy - d * 50, f1[0], f1[1]);
    nucleusAt(ctx, cx + 20 + d * 150, cy + d * 50, f2[0], f2[1]);
    for (let i = 0; i < k; i++) { const ang = -Math.PI / 2 + (i - (k - 1) / 2) * 0.9; neutron(ctx, cx + Math.cos(ang) * d * 120, cy + Math.sin(ang) * d * 110, 5); }
    if (d > 0.3) {
      label(ctx, `${sup(f1[1])}${SYM[f1[0]]}`, cx - 20 - d * 150, cy - d * 50 + 34, { size: 13, weight: 800 });
      label(ctx, `${sup(f2[1])}${SYM[f2[0]]}`, cx + 20 + d * 150, cy + d * 50 + 36, { size: 13, weight: 800 });
      label(ctx, t('fi.energy'), cx, cy + 8, { size: 13, weight: 800, color: cssVar('--warn') });
    }
    if (d >= 1) drawEq(ctx, [n1(), [92, 235, 1]], [[f1[0], f1[1], 1], [f2[0], f2[1], 1], n1(k)], W / 2, 290, 20);
  }
  note(ctx, t('fi.rule'), W / 2, 338, { size: 11 });
}

/* ---------- Tab 3: chain reaction ---------- */
function drawChain(ctx, st) {
  ctx.fillStyle = 'rgba(120,130,150,0.10)'; ctx.strokeStyle = cssVar('--border'); ctx.lineWidth = 1.5;
  roundRect(ctx, BOX.x, BOX.y, BOX.w, BOX.h, 10); ctx.fill(); ctx.stroke();
  note(ctx, t('ch.block'), BOX.x + 8, 16, { size: 11, align: 'left' });
  for (const u of st.nuc) if (u.alive) drawNucleus(ctx, u.x, u.y, 4, 5, 2.4);
  for (const f of st.frags) {
    const d = Math.min(1, f.t * 1.5) * 9;
    ctx.globalAlpha = Math.max(0, 1 - f.t / 1.5);
    flash(ctx, f.x, f.y, 16, 0.8);
    ctx.fillStyle = cssVar('--brand-red');
    ctx.beginPath(); ctx.arc(f.x + Math.cos(f.a) * d, f.y + Math.sin(f.a) * d, 4, 0, TAU); ctx.arc(f.x - Math.cos(f.a) * d, f.y - Math.sin(f.a) * d, 4, 0, TAU); ctx.fill();
    ctx.globalAlpha = 1;
  }
  for (const n of st.neu) neutron(ctx, n.x, n.y, 3.5);
  ctx.strokeStyle = cssVar('--bad'); ctx.lineWidth = 2;
  for (const a of st.absorbed) {
    ctx.globalAlpha = Math.max(0, 1 - a.t / 1.2);
    ctx.beginPath(); ctx.moveTo(a.x - 4, a.y - 4); ctx.lineTo(a.x + 4, a.y + 4); ctx.moveTo(a.x + 4, a.y - 4); ctx.lineTo(a.x - 4, a.y + 4); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  // legend
  const y = 352;
  drawNucleus(ctx, 34, y, 4, 5, 2.4); note(ctx, t('ch.u235'), 48, y, { size: 11, align: 'left' });
  neutron(ctx, 170, y, 4); note(ctx, t('ch.neutron'), 180, y, { size: 11, align: 'left' });
  ctx.strokeStyle = cssVar('--bad'); ctx.beginPath(); ctx.moveTo(276, y - 4); ctx.lineTo(284, y + 4); ctx.moveTo(284, y - 4); ctx.lineTo(276, y + 4); ctx.stroke();
  note(ctx, t('ch.absorbed'), 292, y, { size: 11, align: 'left' });
  flash(ctx, 450, y, 12, 0.9); note(ctx, t('ch.fission'), 466, y, { size: 11, align: 'left' });
  note(ctx, t('ch.assume'), W / 2, 384, { size: 10 });
}

/* ---------- Tab 4: nuclear power plant ---------- */
function drawPlant(ctx, st) {
  const run = st.run, ph = now;
  // reactor vessel with fuel rods
  ctx.fillStyle = cssVar('--metal'); roundRect(ctx, 30, 70, 120, 170, 18); ctx.fill();
  ctx.fillStyle = 'rgba(61,143,214,0.35)'; roundRect(ctx, 40, 90, 100, 140, 10); ctx.fill();
  for (let i = 0; i < 6; i++) {
    const glow = run ? 0.55 + 0.35 * Math.sin(ph * 3 + i) : 0.15;
    ctx.fillStyle = `rgba(255,${120 + i * 8},40,${glow})`; ctx.fillRect(50 + i * 15, 110, 8, 100);
  }
  label(ctx, t('pl.reactor'), 90, 56, { size: 12, weight: 800 });
  note(ctx, t('pl.fuel'), 90, 256, { size: 10 });
  // pipes and steam
  ctx.strokeStyle = cssVar('--wire'); ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(150, 110); ctx.lineTo(250, 110); ctx.lineTo(250, 120); ctx.stroke();
  ctx.strokeStyle = cssVar('--water'); ctx.beginPath(); ctx.moveTo(250, 220); ctx.lineTo(150, 220); ctx.stroke();
  if (run) for (let k = 0; k < 6; k++) {
    const u = (ph * 0.5 + k / 6) % 1;
    ctx.fillStyle = 'rgba(230,236,245,0.95)'; ctx.strokeStyle = cssVar('--muted'); ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(150 + u * 100, 110, 5, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = cssVar('--water'); ctx.beginPath(); ctx.arc(250 - u * 100, 220, 4, 0, TAU); ctx.fill();
  }
  note(ctx, t('pl.steam'), 200, 92, { size: 10 });
  note(ctx, t('pl.water'), 200, 240, { size: 10 });
  // turbine
  ctx.fillStyle = cssVar('--device'); ctx.strokeStyle = cssVar('--border'); ctx.lineWidth = 1.5;
  roundRect(ctx, 250, 110, 90, 110, 10); ctx.fill(); ctx.stroke();
  const ang = run ? ph * 6 : 0;
  ctx.strokeStyle = cssVar('--text'); ctx.lineWidth = 3;
  for (let i = 0; i < 6; i++) { const a = ang + (i * TAU) / 6; ctx.beginPath(); ctx.moveTo(295, 165); ctx.lineTo(295 + Math.cos(a) * 34, 165 + Math.sin(a) * 34); ctx.stroke(); }
  label(ctx, t('pl.turbine'), 295, 98, { size: 12, weight: 800 });
  // shaft and generator
  ctx.strokeStyle = cssVar('--wire'); ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(340, 165); ctx.lineTo(380, 165); ctx.stroke();
  ctx.fillStyle = cssVar('--brand-blue'); roundRect(ctx, 380, 130, 80, 70, 10); ctx.fill();
  label(ctx, 'G', 420, 165, { size: 22, weight: 800, color: '#fff', halo: false });
  label(ctx, t('pl.generator'), 420, 116, { size: 12, weight: 800 });
  // line to the town
  ctx.strokeStyle = run ? cssVar('--warn') : cssVar('--muted'); ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(460, 165); ctx.lineTo(510, 165); ctx.lineTo(510, 120); ctx.lineTo(540, 120); ctx.stroke();
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = cssVar('--device'); ctx.fillRect(528 + i * 18, 128 - i * 10, 16, 40 + i * 10);
    ctx.fillStyle = run ? 'rgba(255,205,60,0.95)' : 'rgba(80,80,80,0.5)';
    for (let j = 0; j < 3; j++) ctx.fillRect(532 + i * 18, 134 - i * 10 + j * 11, 7, 6);
  }
  label(ctx, t('pl.town'), 555, 186, { size: 12, weight: 800 });
  label(ctx, t('pl.chainLabel'), 300, 286, { size: 13, weight: 800, color: cssVar('--brand-blue') });
  // fuel: uranium 238 enriched with 2–4 % of uranium 235
  const bx = 90, by = 330, bw = 420, bh = 22, f = st.enr / 100;
  ctx.fillStyle = cssVar('--metal'); ctx.fillRect(bx, by, bw * (1 - f), bh);
  ctx.fillStyle = cssVar('--hot'); ctx.fillRect(bx + bw * (1 - f), by, bw * f, bh);
  label(ctx, `²³⁸U: ${num(100 - st.enr, 1)} %`, bx + 8, by + bh / 2, { size: 12, weight: 800, align: 'left', color: '#fff', halo: false });
  label(ctx, `²³⁵U: ${num(st.enr, 1)} %`, bx + bw + 6, by + bh / 2, { size: 12, weight: 800, align: 'left', color: cssVar('--hot') });
  note(ctx, t('pl.fuelBar'), 300, by - 12, { size: 11 });
}

/* ---------- Tab 5: fusion ---------- */
const KE_OF_T = (T) => 0.1 * (T / 100); // MeV; book: about 0.1 MeV ↔ about 100 million degrees
function drawFusion(ctx, st) {
  const f = FUSIONS[st.r], ke = KE_OF_T(st.T), fuse = st.out === 'fuse', a = st.anim;
  const cy = 140, ra = nucR(f.a[1]), rb = nucR(f.b[1]);
  label(ctx, t('fu.temp', { T: num(st.T, 0) }), 300, 24, { size: 13, weight: 800 });
  const sideA = 80, sideB = 520, meet = 300;
  if (a < 0) {
    nucleusAt(ctx, sideA, cy, ...f.a); nucleusAt(ctx, sideB, cy, ...f.b);
  } else {
    // approach in 1.2 s, then fuse or turn back; closest distance larger when the nuclei are slower
    const dmin = fuse ? ra + rb : Math.min(200, (ra + rb) * (0.1 / Math.max(ke, 0.005)));
    const tA = 1.2;
    let gap;
    if (a < tA) gap = (sideB - sideA) - ((sideB - sideA) - dmin) * Math.sin((a / tA) * Math.PI / 2);
    else if (!fuse) gap = dmin + ((sideB - sideA) - dmin) * Math.min(1, (a - tA) / tA) ** 2;
    else gap = ra + rb;
    if (!fuse || a < tA) {
      nucleusAt(ctx, meet - gap / 2, cy, ...f.a); nucleusAt(ctx, meet + gap / 2, cy, ...f.b);
      if (!fuse && a > tA * 0.8) label(ctx, t('fu.repel'), 300, cy + 50, { size: 13, weight: 800, color: cssVar('--bad') });
    } else {
      const d = Math.min(1, (a - tA) / 1.2);
      if (d < 0.3) flash(ctx, meet, cy, 90, 1 - d * 3);
      const [p1, p2] = f.p;
      nucleusAt(ctx, meet - d * 150, cy - d * 40, p1[0], p1[1]);
      if (p2[0] === 0) neutron(ctx, meet + d * 190, cy + d * 50, 10); else nucleusAt(ctx, meet + d * 190, cy + d * 50, p2[0], p2[1]);
      if (d > 0.4) label(ctx, st.r === 'dt' ? t('fu.energy17') : t('fu.energy'), meet, cy + 8, { size: 13, weight: 800, color: cssVar('--warn') });
    }
  }
  const [p1, p2] = f.p;
  drawEq(ctx, [[...f.a, 1], [...f.b, 1]], [[p1[0], p1[1], 1, p1[0] === 0 ? 'n' : null], [p2[0], p2[1], 1, p2[0] === 0 ? 'n' : null]], W / 2, 220, 20);
  // 1 kg of fuel compared with petroleum (Solved Problems 2 and 3)
  const y0 = 266;
  label(ctx, t('fu.compare'), 300, y0, { size: 12, weight: 800 });
  const bar = (y, key, val, tons, color) => {
    const w = (val / 5.5e14) * 250;
    ctx.fillStyle = color; ctx.fillRect(160, y - 9, w, 18);
    label(ctx, t(key), 152, y, { size: 11, weight: 800, align: 'right' });
    label(ctx, t('fu.tons', { n: num(tons, 0) }), 166 + w, y, { size: 11, weight: 700, align: 'left', color: cssVar('--muted') });
  };
  bar(y0 + 28, 'fu.fission1kg', 8.2e13, 2000, cssVar('--brand-blue'));
  bar(y0 + 56, 'fu.fusion1kg', 5.5e14, 15000, cssVar('--hot'));
  // Update note (owner rule for out-of-date book facts)
  ctx.fillStyle = 'rgba(214,120,30,0.12)'; roundRect(ctx, 20, 350, 560, 40, 8); ctx.fill();
  label(ctx, t('fu.update1'), 30, 362, { size: 11, weight: 800, align: 'left', color: cssVar('--warn'), halo: false });
  label(ctx, t('fu.update2'), 30, 378, { size: 11, weight: 700, align: 'left', color: cssVar('--warn'), halo: false });
}

/* ---------- Tab 6: fission, fusion or natural radioactivity ---------- */
function drawClassify(ctx, st) {
  const c = CARDS[st.deck[st.i]];
  if (!c) { label(ctx, t('cl.end', { ok: st.ok, total: st.total }), 300, 140, { size: 16, weight: 800 }); return; }
  label(ctx, t('cl.ask'), 300, 34, { size: 14, weight: 800 });
  note(ctx, t(`cl.src.${c.src}`), 300, 58, { size: 11 });
  drawEq(ctx, c.l, c.r, 300, 140, 30);
  if (st.picked) {
    const ok = st.picked === c.a;
    label(ctx, t(ok ? 'cl.right' : 'cl.wrong', { a: t(`cl.${c.a}`) }), 300, 214, { size: 15, weight: 800, color: ok ? cssVar('--good') : cssVar('--bad') });
    note(ctx, t(`why.${c.a}`), 300, 246, { size: 12 });
  }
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
function showStatus(box, fb) {
  if (!fb) { box.hidden = true; return; }
  box.hidden = false; box.className = `status ${fb.type || ''}`; box.textContent = t(fb.key, fb.params);
}
function hint(key) { return el('p', { class: 'muted', style: 'font-size:0.88rem;margin:10px 0 0', dataset: { i18n: key } }, t(key)); }
const btnRow = (...b) => el('div', { class: 'btn-row' }, b);
const resetBtn = (id) => btnRow(createButton({ labelKey: 'ui.reset', variant: 'ghost', onClick: () => resetTab(id) }));
function setLabel(btn, key) { if (btn && btn.dataset.i18n !== key) { btn.dataset.i18n = key; btn.textContent = t(key); } }
function dlOnly() { ui.dl = el('dl', { class: 'meas' }); measuresBody.append(ui.dl); }
const decOf = (w) => (w.pow != null || w.unit === 'u' ? 3 : w.unit === 'MeV' ? (w.tol < 0.1 ? 2 : 1) : 0);
const powTxt = (p) => (p == null ? '' : `× 10${sup(p)}`);

// a worksheet: one row per step, each step unlocked when the previous one is right
function sheetBlock() {
  ui.sheetWrap = el('div', { class: 'table-scroll' });
  ui.sheet = el('table', { class: 'data' });
  ui.sheetWrap.append(ui.sheet);
  ui.status = statusBox();
  measuresBody.append(ui.sheetWrap, ui.status);
}
function renderSheet(st, work, prefix) {
  const sig = calcSig(work) + prefix;
  if (sig !== tableSig) {
    tableSig = sig;
    ui.sheet.replaceChildren(
      el('thead', {}, el('tr', {}, [el('th', {}, t('col.qty')), el('th', {}, t('col.answer')), el('th', {}, '')])),
      el('tbody', {}, work.map((w, i) => el('tr', {}, [
        el('td', {}, t(`${prefix}.${w.key}`)),
        calcCell(w, 'v', { expected: w.expected, decimals: decOf(w), tol: w.tol, disabled: i > 0 && !calcDone(work[i - 1], 'v'),
          onCheck: (res) => { st.fb = res === 'invalid' ? { type: 'warn', key: 'calcInvalid' } : res === 'wrong' ? { type: 'bad', key: `${prefix}.w.${w.key}` } : { type: 'good', key: 'fb.ok' }; refresh(); } }),
        el('td', {}, [powTxt(w.pow), w.unit].filter(Boolean).join(' ')),
      ]))));
  }
  showStatus(ui.status, st.fb);
}

/* ---------- Tab 1 ---------- */
function buildDefect() {
  const st = S.defect;
  controlsBody.append(
    createSegmented({ labelKey: 'ctl.reaction', options: Object.keys(DEFECT).map((v) => ({ value: v, labelKey: `df.r.${v}` })), value: st.r, onChange: (v) => { st.r = v; st.fb = null; refresh(); } }).root,
    hint('hint.defect'), resetBtn('defect'));
  dlOnly(); sheetBlock();
}
function updateDefect() {
  const st = S.defect, d = DEFECT[st.r];
  measRows(ui.dl, [...d.masses.map(([k, m]) => [t(`mass.${k}`), `${num(m, 3)} u`]), ['1 u', `${num(1.66, 3)} × 10⁻²⁷ kg`], ['1 eV', `${num(1.602, 3)} × 10⁻¹⁹ J`], ['c', '3 × 10⁸ m/s']]);
  renderSheet(st, st.work[st.r], `ws.${st.r === 'q8' ? 'q8' : 'r'}`);
}

/* ---------- Tab 2 ---------- */
function buildFission() {
  const st = S.fission;
  controlsBody.append(
    createSlider({ labelKey: 'ctl.speed', min: 0.2, max: 6, step: 0.1, value: st.v, decimals: 1, unit: 'km/s', onInput: (v) => { st.v = v; st.anim = -1; refresh(); } }).root,
    createSegmented({ labelKey: 'ctl.products', options: ['random', ...Object.keys(FISSIONS)].map((v) => ({ value: v, labelKey: `fi.p.${v}` })), value: st.prod, onChange: (v) => { st.prod = v; } }).root,
    btnRow(
      createButton({ labelKey: 'ctl.fire', variant: 'primary', onClick: () => {
        st.out = outcome(st.v); st.f = st.prod === 'random' ? Object.keys(FISSIONS)[Math.floor(rand() * 3)] : st.prod; st.anim = 0;
        st.rows.push({ v: st.v, ke: keV(st.v), out: st.out }); refresh();
      } })),
    hint('hint.fission'), resetBtn('fission'));
  dlOnly();
  ui.tableWrap = el('div', { class: 'table-scroll' }); ui.table = el('table', { class: 'data' }); ui.tableWrap.append(ui.table);
  measuresBody.append(ui.tableWrap);
}
const keV = (v) => (0.5 * M_N * (v * 1000) ** 2) / EV_J; // kinetic energy in eV
function updateFission() {
  const st = S.fission;
  measRows(ui.dl, [[t('m.speed'), qty(st.v, 1, 'km/s')], [t('m.ke'), qty(keV(st.v), 3, 'eV')], [t('m.needed'), t('fi.needed')]]);
  const sig = `${st.rows.length}${t('col.v')}`;
  if (sig !== tableSig) {
    tableSig = sig;
    ui.table.replaceChildren(el('thead', {}, el('tr', {}, ['col.v', 'col.ke', 'col.result'].map((k) => el('th', {}, t(k))))),
      el('tbody', {}, st.rows.map((r) => el('tr', {}, [el('td', {}, num(r.v, 1)), el('td', {}, num(r.ke, 3)), el('td', {}, t(`fi.res.${r.out}`))]))));
  }
  ui.tableWrap.hidden = st.rows.length === 0;
}

/* ---------- Tab 3 ---------- */
function buildChain() {
  const st = S.chain;
  ui.go = createButton({ labelKey: 'ctl.sendNeutron', variant: 'primary', onClick: () => {
    if (!st.nuc.some((u) => u.alive)) Object.assign(st, newChain());
    st.neu.push({ x: BOX.x + 4, y: BOX.y + BOX.h / 2, vx: NSPEED, vy: 0, age: 1 }); st.born++; st.run = true; refresh();
  } });
  controlsBody.append(
    createSlider({ labelKey: 'ctl.absorb', min: 0, max: 80, step: 5, value: st.p, unit: '%', onInput: (v) => { st.p = v; refresh(); } }).root,
    btnRow(ui.go, createButton({ labelKey: 'ctl.newBlock', variant: 'secondary', onClick: () => { Object.assign(st, newChain(), { run: false }); refresh(); } })),
    hint('hint.chain'), resetBtn('chain'));
  dlOnly();
}
function updateChain() {
  const st = S.chain, k = 2.5 * (1 - st.p / 100);
  const regime = k > 1.15 ? 'runaway' : k >= 0.85 ? 'steady' : 'dies';
  measRows(ui.dl, [
    [t('m.fissions'), String(st.fissions)],
    [t('m.inFlight'), String(st.neu.length)],
    [t('m.energy'), `${qty(st.fissions * 200, 0, 'MeV')} = ${sci(st.fissions * 200 * 1e6 * EV_J, 3)} J`],
    [t('m.perFission'), `2.5 × (1 − ${num(st.p, 0)} %) = ${num(k, 2)}`],
    [t('m.regime'), t(`ch.${regime}`)],
  ]);
}

/* ---------- Tab 4 ---------- */
function buildPlant() {
  const st = S.plant;
  ui.go = createButton({ labelKey: st.run ? 'ctl.stop' : 'ctl.run', variant: 'primary', onClick: () => { st.run = !st.run; refresh(); } });
  controlsBody.append(btnRow(ui.go),
    createSlider({ labelKey: 'ctl.enr', min: 2, max: 4, step: 0.5, value: st.enr, decimals: 1, unit: '%', onInput: (v) => { st.enr = v; refresh(); } }).root,
    hint('hint.plant'), resetBtn('plant'));
  dlOnly(); sheetBlock();
}
function updatePlant() {
  const st = S.plant;
  setLabel(ui.go, st.run ? 'ctl.stop' : 'ctl.run');
  measRows(ui.dl, [[t('m.sp2'), t('pl.sp2')], [t('mass.U235'), `${num(235.044, 3)} u`], ['1 u', `${num(1.66, 3)} × 10⁻²⁷ kg`], [t('m.E1'), '200 MeV'], ['1 eV', `${num(1.602, 3)} × 10⁻¹⁹ J`], [t('m.petrol'), t('pl.petrol')]]);
  renderSheet(st, st.work, 'ws.sp2');
}

/* ---------- Tab 5 ---------- */
function buildFusion() {
  const st = S.fusion;
  controlsBody.append(
    createSegmented({ labelKey: 'ctl.reaction', options: Object.keys(FUSIONS).map((v) => ({ value: v, labelKey: `fu.r.${v}` })), value: st.r, onChange: (v) => { st.r = v; st.anim = -1; refresh(); } }).root,
    createSlider({ labelKey: 'ctl.temp', min: 10, max: 200, step: 10, value: st.T, unit: t('fu.million'), onInput: (v) => { st.T = v; st.anim = -1; refresh(); } }).root,
    btnRow(createButton({ labelKey: 'ctl.collide', variant: 'primary', onClick: () => { st.out = KE_OF_T(st.T) >= 0.1 - 1e-9 ? 'fuse' : 'repel'; st.anim = 0; refresh(); } })),
    hint('hint.fusion'), resetBtn('fusion'));
  dlOnly();
}
function updateFusion() {
  const st = S.fusion;
  const res = st.anim < 0 ? '—' : t(`fu.res.${st.out}`);
  measRows(ui.dl, [[t('m.temp'), `${num(st.T, 0)} ${t('fu.million')}`], [t('m.keNuc'), qty(KE_OF_T(st.T), 2, 'MeV')], [t('m.needed'), t('fu.needed')], [t('m.result'), res], [t('m.where'), t('fu.where')]]);
}

/* ---------- Tab 6 ---------- */
function buildClassify() {
  const st = S.classify;
  ui.opts = el('div', { class: 'btn-row' });
  ['fission', 'fusion', 'natural'].forEach((a) => ui.opts.append(createButton({ labelKey: `cl.${a}`, variant: 'secondary', onClick: () => {
    const c = CARDS[st.deck[st.i]];
    if (!c || st.picked) return;
    st.picked = a; st.total++; if (a === c.a) st.ok++; refresh();
  } })));
  ui.next = createButton({ labelKey: 'ctl.next', variant: 'primary', onClick: () => { if (!st.picked) return; st.i++; st.picked = null; refresh(); } });
  controlsBody.append(el('p', { style: 'margin:0 0 6px;font-weight:700', dataset: { i18n: 'cl.choose' } }, t('cl.choose')), ui.opts, btnRow(ui.next),
    createButton({ labelKey: 'ctl.newDeck', variant: 'ghost', onClick: () => resetTab('classify') }), hint('hint.classify'));
  dlOnly();
}
function updateClassify() {
  const st = S.classify;
  measRows(ui.dl, [[t('m.card'), `${Math.min(st.i + 1, CARDS.length)} / ${CARDS.length}`], [t('m.score'), `${st.ok} / ${st.total}`]]);
  ui.next.disabled = !st.picked;
  ui.opts.querySelectorAll('button').forEach((b) => { b.disabled = !!st.picked || st.i >= CARDS.length; });
}

/* ---------- Tab switching ---------- */
function buildTab(id) {
  controlsBody.replaceChildren();
  measuresBody.replaceChildren();
  ui = {};
  tableSig = '';
  ({ defect: buildDefect, fission: buildFission, chain: buildChain, plant: buildPlant, fusion: buildFusion, classify: buildClassify })[id]();
  loop.start();
  shell?.refreshActivity();
  refresh();
}
function updateMeasures() {
  if (!shell || !ui.dl) return;
  ({ defect: updateDefect, fission: updateFission, chain: updateChain, plant: updatePlant, fusion: updateFusion, classify: updateClassify })[shell.tab]();
}
function refresh() { updateMeasures(); requestDraw(); }
function resetTab(id) { S[id] = initialState(id); buildTab(id); }
onLangChange(() => { if (shell) buildTab(shell.tab); });
shell = initSim({
  strings,
  tabs: TABS.map((id) => ({ id, labelKey: `tab.${id}` })),
  initialTab: 'defect',
  onTab: buildTab,
});
shell.start();
if (DEBUG) window.__sim = { get S() { return S; }, steps, SP2_STEPS };
