// Sec 3 GS-LS — Chapter 19: Radioactivity (whole chapter, SG and SV).
import strings from './strings.js';
import { initSim, DEBUG } from '../../../shared/sim-shell.js';
import { t, onLangChange } from '../../../shared/i18n.js';
import { num, qty, sci } from '../../../shared/format.js';
import { createButton, createSegmented, createSlider, el } from '../../../shared/controls.js';
import { setupCanvas, cssVar, onThemeChange, roundRect, arrow } from '../../../shared/draw.js';
import { createLoop } from '../../../shared/loop.js';
import { label } from '../../../shared/figures.js';
import { calcCell, calcSig, calcDone } from '../../../shared/calc-cell.js';
import { SYM, sup, sub, nuclide, drawNucleus } from '../../../shared/nuclide.js';

const TAU = 2 * Math.PI;
const W = 600;
const TABS = ['gamma', 'decays', 'alphaE', 'random', 'law', 'family'];
const HEIGHTS = { gamma: 420, decays: 440, alphaE: 400, random: 420, law: 420, family: 440 };
// constants of the book (Applications 19.1 and 19.2)
const H = 6.63e-34, C0 = 3e8, MEV = 1.6e-13, U_MEV = 931.5, U_KG = 1.6605e-27;

// Figure 19.1 a: levels of ²⁴Mg (MeV). 5.22 and 4.12: book; 1.37: chosen (the scan is not readable).
const MG = [0, 1.37, 4.12, 5.22];
// decays of the book (19.4–19.6) and two more examples
const DECAYS = {
  Ra226: { Z: 88, A: 226, type: 'alpha' }, U238: { Z: 92, A: 238, type: 'alpha' },
  Bi210: { Z: 83, A: 210, type: 'betaM' }, C14: { Z: 6, A: 14, type: 'betaM' },
  N13: { Z: 7, A: 13, type: 'betaP' }, P30: { Z: 15, A: 30, type: 'betaP' },
};
const daughter = (d) => (d.type === 'alpha' ? { Z: d.Z - 2, A: d.A - 4 } : d.type === 'betaM' ? { Z: d.Z + 1, A: d.A } : { Z: d.Z - 1, A: d.A });
// Application 19.2
const M_RA = 225.9770, M_RN = 221.9702, M_HE = 4.0015;
// periods of the book's table, in their unit, and their value in seconds
const YEAR = 365.25 * 86400;
const NUCLIDES = {
  N16: { Z: 7, A: 16, p: 'betaM', T: 7.2, unit: 's', s: 1 },
  Ne19: { Z: 10, A: 19, p: 'betaP', T: 18, unit: 's', s: 1 },
  P30: { Z: 15, A: 30, p: 'betaP', T: 3.1, unit: 'min', s: 60 },
  Pb214: { Z: 82, A: 214, p: 'betaM', T: 26.8, unit: 'min', s: 60 },
  La140: { Z: 57, A: 140, p: 'betaM', T: 40, unit: 'h', s: 3600 },
  Po210: { Z: 84, A: 210, p: 'alpha', T: 140, unit: 'd', s: 86400 },
  H3: { Z: 1, A: 3, p: 'betaM', T: 12.3, unit: 'y', s: YEAR },
  C14: { Z: 6, A: 14, p: 'betaM', T: 5.7e3, unit: 'y', s: YEAR },
};
// uranium–radium family (Figure 19.4): each step and its decay
const FAMILY = [[92, 238], [90, 234], [91, 234], [92, 234], [90, 230], [88, 226], [86, 222], [84, 218], [82, 214], [83, 214], [84, 214], [82, 210], [83, 210], [84, 210], [82, 206]];
const stepType = (k) => (FAMILY[k + 1][0] < FAMILY[k][0] ? 'alpha' : 'betaM');
const RATE = 0.56; // counts per second of the Geiger counter (chosen: mean 5.6 for 10 s)

function initialState(tab) {
  switch (tab) {
    case 'gamma': return { hi: 3, lo: 2, anim: -1, rows: [], fb: null };
    case 'decays': return { key: 'Ra226', gamma: false, anim: -1, rows: [], fb: null };
    case 'alphaE': return { eg: 0.6, rows: [], fb: null };
    case 'random': return { win: 10, t: -1, count: 0, flash: 0, data: [], rows: [], fb: null };
    case 'law': return { key: 'Pb214', N0: 400, tau: 0, run: false, alive: null, hist: [], rows: [], fb: null };
    default: return { k: 0, nA: 0, nB: 0, fb: null, auto: false, tAuto: 0 };
  }
}
let S = Object.fromEntries(TABS.map((k) => [k, initialState(k)]));

/* ================================================================
   Canvas and loop
   ================================================================ */
let shell;
let drawQueued = false;
const canvas = document.getElementById('stage');
const view = setupCanvas(canvas, { width: W, height: 420, maxHeightVh: () => (window.innerWidth < 880 ? 54 : 78), onResize: () => requestDraw() });
function requestDraw() {
  if (drawQueued) return;
  drawQueued = true;
  requestAnimationFrame(() => { drawQueued = false; draw(); });
}
onThemeChange(() => requestDraw());
let seed = 7;
const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
function poisson(mean) { let k = 0, p = Math.exp(-mean), s = p; const u = rand(); while (u > s && k < 60) { k++; p *= mean / k; s += p; } return k; }

function newSample(st) { st.alive = new Uint8Array(st.N0).fill(1); st.tau = 0; st.hist = [[0, st.N0]]; }
const nAlive = (st) => (st.alive ? st.alive.reduce((a, b) => a + b, 0) : st.N0);

const loop = createLoop({
  step(dt) {
    if (!shell) return false;
    const tab = shell.tab, st = S[tab];
    if (tab === 'gamma' || tab === 'decays') { if (st.anim < 0) return false; st.anim += dt; if (st.anim > 3) { st.anim = -1; return false; } return true; }
    if (tab === 'random') {
      if (st.flash > 0) st.flash = Math.max(0, st.flash - dt);
      if (st.t < 0) return st.flash > 0;
      st.t += dt;
      if (rand() < RATE * dt) { st.count++; st.flash = 0.12; }
      if (st.t >= st.win) { st.data.push(st.count); st.t = -1; refreshSoon(); }
      return true;
    }
    if (tab === 'law') {
      if (!st.run) return false;
      if (!st.alive) newSample(st);
      const dtau = dt / 3, p = 1 - Math.pow(0.5, dtau); // 1 period every 3 s
      for (let i = 0; i < st.alive.length; i++) if (st.alive[i] && rand() < p) st.alive[i] = 0;
      st.tau += dtau;
      const last = st.hist[st.hist.length - 1];
      if (st.tau - last[0] >= 0.05) st.hist.push([st.tau, nAlive(st)]);
      if (st.tau >= 6) { st.run = false; refreshSoon(); }
      return true;
    }
    if (tab === 'family' && st.auto) {
      st.tAuto += dt;
      if (st.tAuto > 0.9) { st.tAuto = 0; if (st.k < FAMILY.length - 1) doStep(st, stepType(st.k)); else st.auto = false; refreshSoon(); }
      return st.auto;
    }
    return false;
  },
  render() { draw(); updateMeasures(); },
});
let soon = false;
function refreshSoon() { if (soon) return; soon = true; setTimeout(() => { soon = false; if (shell) buildControlsState(); refresh(); }, 0); }

/* ================================================================
   Drawing
   ================================================================ */
const ink = (ctx, w = 2) => { ctx.strokeStyle = cssVar('--text'); ctx.fillStyle = cssVar('--text'); ctx.lineWidth = w; };
const muted = (ctx, key, x, y, align = 'center', params) => label(ctx, t(key, params), x, y, { size: 11, weight: 600, color: cssVar('--muted'), align });
const GCOL = 'rgb(46,160,90)';
function wave(ctx, x0, y0, len, color, phase) {
  ctx.strokeStyle = color; ctx.lineWidth = 2.2; ctx.beginPath();
  for (let s = 0; s <= len; s += 1.2) { const y = 6 * Math.sin((Math.PI * s) / len) * Math.sin(s / 2.2 + phase); if (s === 0) ctx.moveTo(x0 + s, y0 + y); else ctx.lineTo(x0 + s, y0 + y); }
  ctx.stroke();
  ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(x0 + len + 8, y0); ctx.lineTo(x0 + len, y0 - 4); ctx.lineTo(x0 + len, y0 + 4); ctx.closePath(); ctx.fill();
}
const PSYM = { alpha: '⁴₂He', betaM: '⁰₋₁e', betaP: '⁰₁e' };
const PCOL = { alpha: 'rgb(214,120,30)', betaM: 'rgb(47,116,200)', betaP: 'rgb(200,60,160)' };

function draw() {
  if (!shell) return;
  const tab = shell.tab;
  if (view.height !== HEIGHTS[tab]) view.setLogicalSize(W, HEIGHTS[tab]);
  const ctx = view.begin();
  ctx.fillStyle = cssVar('--scene-bg');
  roundRect(ctx, 0, 0, W, HEIGHTS[tab], 14);
  ctx.fill();
  ({ gamma: drawGamma, decays: drawDecays, alphaE: drawAlphaE, random: drawRandom, law: drawLaw, family: drawFamily })[tab](ctx, S[tab]);
}

/* ---------- Tab 1: nuclear energy levels and γ rays (19.3) ---------- */
function drawGamma(ctx, st) {
  const x0 = 100, x1 = 300, yb = 380, k = 60;
  label(ctx, t('ga.levels'), (x0 + x1) / 2, 26, { size: 13, weight: 800 });
  MG.forEach((E, i) => {
    const y = yb - E * k, on = i === st.hi || i === st.lo;
    ctx.strokeStyle = on ? cssVar('--text') : cssVar('--muted'); ctx.lineWidth = on ? 2.6 : 1.4;
    ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke();
    label(ctx, qty(E, 2, 'MeV'), x1 + 8, y, { size: 11, weight: 700, align: 'left' });
    label(ctx, i === 0 ? t('ga.ground') : `E${i}`, x0 - 8, y, { size: 11, weight: 700, align: 'right' });
  });
  // excitation arrow from the ground state and the γ transition
  ctx.strokeStyle = 'rgba(127,127,127,0.6)'; ctx.fillStyle = 'rgba(127,127,127,0.6)'; ctx.lineWidth = 1.5; ctx.setLineDash([4, 3]);
  arrow(ctx, x0 + 40, yb, x0 + 40, yb - MG[st.hi] * k, 7); ctx.setLineDash([]);
  muted(ctx, 'ga.excite', x0 + 46, yb - 14, 'left');
  ctx.strokeStyle = GCOL; ctx.fillStyle = GCOL; ctx.lineWidth = 3;
  arrow(ctx, x0 + 150, yb - MG[st.hi] * k, x0 + 150, yb - MG[st.lo] * k, 9);
  // nucleus emitting a γ photon
  const cx = 440, cy = 200;
  drawNucleus(ctx, cx, cy, 12, 12, 7);
  label(ctx, '²⁴₁₂Mg', cx, cy + 56, { size: 14, weight: 800 });
  if (st.anim >= 0) {
    const d = st.anim * 70;
    if (st.anim < 2.2) wave(ctx, cx + 30 + d * 0.6, cy - 20 - d * 0.5, 50, GCOL, -st.anim * 25);
    label(ctx, 'γ', cx + 60 + d * 0.6, cy - 44 - d * 0.5, { size: 15, weight: 800, color: GCOL });
  }
  ctx.fillStyle = cssVar('--surface-2'); roundRect(ctx, 392, 296, 196, 84, 10); ctx.fill();
  ['ga.props1', 'ga.props2', 'ga.props3'].forEach((k, i) => label(ctx, t(k), 490, 314 + i * 24, { size: 10, weight: 700, halo: false }));
}

/* ---------- Tab 2: α, β⁻, β⁺ decays (19.4–19.6) and penetrating power ---------- */
function drawDecays(ctx, st) {
  const d = DECAYS[st.key], dd = daughter(d), done = st.rows.some((r) => r.key === st.key && calcDone(r, 'A') && calcDone(r, 'Z'));
  const a = st.anim, emitted = a >= 0;
  const cx = 150, cy = 140, r = d.A > 100 ? 3.2 : 7;
  drawNucleus(ctx, cx, cy, emitted ? dd.Z : d.Z, emitted ? dd.A - dd.Z : d.A - d.Z, r);
  label(ctx, emitted ? t('de.daughter') : t('de.parent'), cx, cy + (d.A > 100 ? 66 : 50), { size: 12, weight: 800 });
  if (emitted) {
    const x = cx + 60 + a * 150, y = cy - a * 40, col = PCOL[d.type];
    if (d.type === 'alpha') { drawNucleus(ctx, x, y, 2, 2, 6); }
    else { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, 5, 0, TAU); ctx.fill(); }
    label(ctx, t(`de.p.${d.type}`), x, y - 18, { size: 12, weight: 800, color: col });
    if (d.type !== 'alpha') { // (anti)neutrino
      const xn = cx + 60 + a * 170, yn = cy + a * 45;
      ctx.strokeStyle = cssVar('--muted'); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(xn, yn, 4, 0, TAU); ctx.stroke();
      label(ctx, d.type === 'betaM' ? t('de.antinu') : t('de.nu'), xn, yn + 16, { size: 11, weight: 700, color: cssVar('--muted') });
    }
    if (st.gamma && a > 0.8) wave(ctx, cx + 40 + (a - 0.8) * 120, cy + 50, 46, GCOL, -a * 25);
  }
  // equation
  const Y = done ? nuclide(dd.Z, dd.A) : '?';
  const parts = [nuclide(d.Z, d.A), '→', Y, '+', PSYM[d.type]];
  if (d.type === 'betaM') parts.push('+', '⁰₀ν̄'); else if (d.type === 'betaP') parts.push('+', '⁰₀ν');
  if (st.gamma) parts.push('+', 'γ');
  label(ctx, parts.join(' '), W / 2, 252, { size: 20, weight: 800 });
  if (!done) muted(ctx, 'de.find', W / 2, 280);
  // penetrating power
  const py = 330, sheets = [[300, 4, '#efe6cf', 'de.paper'], [400, 10, '#b9c3cc', 'de.alu'], [500, 26, '#6d7680', 'de.lead']];
  sheets.forEach(([x, w, c, k]) => { ctx.fillStyle = c; ctx.fillRect(x, py - 30, w, 100); label(ctx, t(k), x + w / 2, py + 84, { size: 10, weight: 700 }); });
  const beams = [['alpha', 300, 'α'], ['betaM', 400, 'β'], ['gamma', 600, 'γ']];
  beams.forEach(([k, stop, s], i) => {
    const y = py - 14 + i * 30, on = (k === 'gamma' && st.gamma) || k === d.type || (k === 'betaM' && d.type === 'betaP');
    const col = k === 'gamma' ? GCOL : PCOL[k];
    ctx.globalAlpha = on ? 1 : 0.3;
    ctx.strokeStyle = col; ctx.lineWidth = on ? 3 : 2;
    ctx.beginPath(); ctx.moveTo(60, y); ctx.lineTo(stop, y); ctx.stroke();
    if (k === 'gamma') { ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.moveTo(526, y); ctx.lineTo(590, y); ctx.stroke(); ctx.setLineDash([]); }
    label(ctx, s, 46, y, { size: 14, weight: 800, color: col });
    ctx.globalAlpha = 1;
  });
  muted(ctx, 'de.penNote', 170, py + 84);
}

/* ---------- Tab 3: energy of the α decay (Application 19.2) ---------- */
function drawAlphaE(ctx, st) {
  const dm = M_RA - (M_RN + M_HE), E = dm * U_MEV, Ea = E - st.eg;
  label(ctx, '²²⁶₈₈Ra → ²²²₈₆Rn + ⁴₂He + γ', W / 2, 30, { size: 18, weight: 800 });
  // mass bars (difference drawn 400 times larger)
  const yb = 330, hMax = 220, zoom = 400, base = M_RN + M_HE;
  const h1 = hMax, h2 = hMax - dm * zoom * (hMax / 30);
  ctx.fillStyle = 'rgba(200,85,43,0.85)'; ctx.fillRect(60, yb - h1, 70, h1);
  ctx.fillStyle = 'rgba(125,137,148,0.85)'; ctx.fillRect(170, yb - h2, 70, h2 * (M_RN / base));
  ctx.fillStyle = PCOL.alpha; ctx.fillRect(170, yb - h2, 70, h2 * (M_HE / base) + 2);
  ctx.strokeStyle = cssVar('--good'); ctx.setLineDash([4, 3]); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(60, yb - h1); ctx.lineTo(260, yb - h1); ctx.stroke(); ctx.setLineDash([]);
  ink(ctx, 1.5); ctx.beginPath(); ctx.moveTo(262, yb - h1); ctx.lineTo(262, yb - h2); ctx.stroke();
  label(ctx, 'Δm', 270, yb - (h1 + h2) / 2, { size: 13, weight: 800, align: 'left', color: cssVar('--good') });
  label(ctx, 'Ra', 95, yb + 14, { size: 12, weight: 800 }); label(ctx, 'Rn + He', 205, yb + 14, { size: 12, weight: 800 });
  label(ctx, `${num(M_RA, 4)} u`, 95, yb - h1 - 12, { size: 11, weight: 800 });
  label(ctx, `${num(base, 4)} u`, 205, yb - h2 - 12, { size: 11, weight: 800 });
  muted(ctx, 'ae.zoom', 160, yb + 36);
  // energy shared between the α particle and the γ photon
  const x0 = 360, bw = 200, sc = bw / 5;
  label(ctx, t('ae.share'), x0 + bw / 2, 90, { size: 12, weight: 800 });
  ctx.fillStyle = cssVar('--surface-2'); ctx.fillRect(x0, 110, bw, 40);
  ctx.fillStyle = PCOL.alpha; ctx.fillRect(x0, 110, Math.max(0, Ea) * sc, 40);
  ctx.fillStyle = GCOL; ctx.fillRect(x0 + Math.max(0, Ea) * sc, 110, st.eg * sc, 40);
  ink(ctx, 1); ctx.strokeRect(x0, 110, E * sc, 40);
  label(ctx, t('ae.Ealpha'), x0 + (Ea * sc) / 2, 130, { size: 11, weight: 800, color: '#fff', halo: false });
  if (st.eg > 0.15) label(ctx, 'Eγ', x0 + Ea * sc + (st.eg * sc) / 2, 130, { size: 11, weight: 800, color: '#fff', halo: false });
  label(ctx, `Eγ = ${qty(st.eg, 1, 'MeV')}`, x0 + bw / 2, 172, { size: 12, weight: 800, color: GCOL });
  muted(ctx, 'ae.recoil', x0 + bw / 2, 196);
  ctx.fillStyle = cssVar('--surface-2'); roundRect(ctx, x0 - 10, 230, bw + 20, 100, 10); ctx.fill();
  label(ctx, t('ae.cons1'), x0 + bw / 2, 256, { size: 12, weight: 800, halo: false });
  label(ctx, t('ae.cons2'), x0 + bw / 2, 282, { size: 12, weight: 800, halo: false });
  muted(ctx, 'ae.data', x0 + bw / 2, 310);
}

/* ---------- Tab 4: random character (19.9), Geiger–Müller counter ---------- */
function drawRandom(ctx, st) {
  // source, detector tube and counter
  ctx.fillStyle = '#6d7680'; roundRect(ctx, 30, 90, 50, 40, 6); ctx.fill();
  label(ctx, t('ra.source'), 55, 146, { size: 11, weight: 700 });
  ctx.fillStyle = 'rgba(214,52,44,0.9)'; ctx.beginPath(); ctx.arc(80, 110, 5, 0, TAU); ctx.fill();
  ctx.fillStyle = cssVar('--metal'); roundRect(ctx, 150, 96, 120, 28, 12); ctx.fill();
  label(ctx, t('ra.tube'), 210, 146, { size: 11, weight: 700 });
  if (st.flash > 0) { ctx.strokeStyle = 'rgba(214,52,44,0.9)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(86, 110); ctx.lineTo(150, 108 + (rand() - 0.5) * 10); ctx.stroke(); }
  ink(ctx, 2); ctx.beginPath(); ctx.moveTo(270, 110); ctx.lineTo(320, 110); ctx.stroke();
  ctx.fillStyle = cssVar('--surface-2'); roundRect(ctx, 320, 60, 240, 110, 12); ctx.fill(); ink(ctx, 1.5); roundRect(ctx, 320, 60, 240, 110, 12); ctx.stroke();
  ctx.fillStyle = '#1d2a1f'; roundRect(ctx, 340, 76, 120, 50, 6); ctx.fill();
  ctx.font = '700 34px ui-monospace, monospace'; ctx.textAlign = 'right'; ctx.textBaseline = 'middle'; ctx.fillStyle = st.flash > 0 ? '#9bff9b' : '#5fe35f';
  ctx.fillText(String(st.t < 0 && !st.data.length ? 0 : st.t < 0 ? st.data[st.data.length - 1] : st.count).padStart(3, '0'), 452, 102);
  label(ctx, t('ra.counter'), 440, 146, { size: 11, weight: 700, halo: false });
  label(ctx, st.t < 0 ? t('ra.ready') : qty(st.t, 1, 's'), 510, 100, { size: 12, weight: 800, halo: false });
  // histogram
  const gx = 60, gy = 210, gw = 500, gh = 170, kMax = 16;
  const counts = new Array(kMax + 1).fill(0);
  for (const v of st.data) counts[Math.min(kMax, v)]++;
  const cMax = Math.max(5, ...counts);
  ink(ctx, 1.2); ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx, gy + gh); ctx.lineTo(gx + gw, gy + gh); ctx.stroke();
  const bw = gw / (kMax + 1);
  counts.forEach((c, k) => {
    if (c) { ctx.fillStyle = cssVar('--s1'); ctx.fillRect(gx + k * bw + 3, gy + gh - (c / cMax) * gh, bw - 6, (c / cMax) * gh); label(ctx, String(c), gx + k * bw + bw / 2, gy + gh - (c / cMax) * gh - 9, { size: 10, weight: 800 }); }
    label(ctx, String(k), gx + k * bw + bw / 2, gy + gh + 12, { size: 10, weight: 600, halo: false });
  });
  label(ctx, t('ra.xAxis'), gx + gw, gy + gh + 28, { size: 10, weight: 700, align: 'right', halo: false });
  label(ctx, t('ra.yAxis'), gx, gy - 12, { size: 10, weight: 700, align: 'left', halo: false });
}

/* ---------- Tab 5: law of radioactive decay, activity, period (19.10–19.12) ---------- */
function drawLaw(ctx, st) {
  const nu = NUCLIDES[st.key];
  // the sample: dots
  const n0 = st.N0, cols = Math.ceil(Math.sqrt(n0 * 1.1)), cell = Math.min(230 / cols, 12);
  const ox = 20, oy = 60;
  for (let i = 0; i < n0; i++) {
    const alive = !st.alive || st.alive[i];
    ctx.fillStyle = alive ? 'rgba(200,53,43,0.9)' : 'rgba(127,127,127,0.25)';
    ctx.beginPath(); ctx.arc(ox + (i % cols) * cell + cell / 2, oy + Math.floor(i / cols) * cell + cell / 2, Math.max(1.6, cell * 0.36), 0, TAU); ctx.fill();
  }
  label(ctx, `${nuclide(nu.Z, nu.A)} · T = ${num(nu.T, nu.T < 100 ? 1 : 0)} ${t(`u.${nu.unit}`)}`, 135, 30, { size: 13, weight: 800 });
  muted(ctx, 'la.legend', 135, 330);
  // graph N(t)
  const gx = 300, gy = 50, gw = 280, gh = 270, X = (tau) => gx + (tau / 6) * gw, Y = (n) => gy + gh - (n / n0) * gh;
  ink(ctx, 1.2); ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx, gy + gh); ctx.lineTo(gx + gw, gy + gh); ctx.stroke();
  for (let k = 0; k <= 6; k++) {
    ctx.strokeStyle = 'rgba(127,127,127,0.2)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(X(k), gy); ctx.lineTo(X(k), gy + gh); ctx.stroke();
    label(ctx, k ? `${k}T` : '0', X(k), gy + gh + 12, { size: 10, weight: 700, halo: false });
  }
  for (const f of [1, 0.5, 0.25, 0.125]) { ctx.strokeStyle = 'rgba(127,127,127,0.2)'; ctx.beginPath(); ctx.moveTo(gx, Y(f * n0)); ctx.lineTo(gx + gw, Y(f * n0)); ctx.stroke(); label(ctx, f === 1 ? 'N0' : `N0/${1 / f}`, gx - 4, Y(f * n0), { size: 10, weight: 700, align: 'right', halo: false }); }
  ctx.strokeStyle = cssVar('--s1'); ctx.setLineDash([5, 4]); ctx.lineWidth = 1.5; ctx.beginPath();
  for (let tau = 0; tau <= 6.001; tau += 0.05) { const y = Y(n0 * Math.pow(0.5, tau)); if (tau === 0) ctx.moveTo(X(tau), y); else ctx.lineTo(X(tau), y); }
  ctx.stroke(); ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(200,53,43,0.9)';
  for (const [tau, n] of st.hist) { ctx.beginPath(); ctx.arc(X(tau), Y(n), 2.4, 0, TAU); ctx.fill(); }
  ink(ctx, 1); ctx.beginPath(); ctx.moveTo(X(st.tau), gy); ctx.lineTo(X(st.tau), gy + gh); ctx.stroke();
  label(ctx, 'N', gx, gy - 12, { size: 11, weight: 800, align: 'left', halo: false });
  label(ctx, 't', gx + gw, gy + gh + 28, { size: 11, weight: 800, align: 'right', halo: false });
  label(ctx, t('la.theory'), gx + gw - 4, gy + 10, { size: 10, weight: 700, align: 'right', color: cssVar('--s1') });
  label(ctx, `t = ${num(st.tau * nu.T, nu.T * st.tau < 10 ? 2 : 1)} ${t(`u.${nu.unit}`)}  ·  N = ${nAlive(st)}`, W / 2, 380, { size: 14, weight: 800 });
}

/* ---------- Tab 6: the uranium–radium family (19.13, Figure 19.4) ---------- */
const FG = { x: 70, y: 40, w: 460, h: 330, z0: 80, z1: 93, n0: 122, n1: 148 };
const fX = (z) => FG.x + ((z - FG.z0) / (FG.z1 - FG.z0)) * FG.w, fY = (n) => FG.y + FG.h - ((n - FG.n0) / (FG.n1 - FG.n0)) * FG.h;
function drawFamily(ctx, st) {
  ctx.strokeStyle = 'rgba(127,127,127,0.18)'; ctx.lineWidth = 1;
  for (let z = FG.z0; z <= FG.z1; z++) { ctx.beginPath(); ctx.moveTo(fX(z), FG.y); ctx.lineTo(fX(z), FG.y + FG.h); ctx.stroke(); if (z < FG.z1) { label(ctx, String(z), fX(z), FG.y + FG.h + 12, { size: 10, weight: 700, halo: false }); label(ctx, SYM[z], fX(z), FG.y + FG.h + 26, { size: 10, weight: 600, halo: false, color: cssVar('--muted') }); } }
  for (let n = FG.n0; n <= FG.n1; n += 2) { ctx.beginPath(); ctx.moveTo(FG.x, fY(n)); ctx.lineTo(FG.x + FG.w, fY(n)); ctx.stroke(); label(ctx, String(n), FG.x - 6, fY(n), { size: 10, weight: 600, align: 'right', halo: false }); }
  label(ctx, 'N', FG.x - 30, FG.y, { size: 12, weight: 800, halo: false });
  label(ctx, 'Z', FG.x + FG.w + 12, FG.y + FG.h + 12, { size: 12, weight: 800, halo: false });
  for (let k = 0; k < st.k; k++) {
    const [z1, a1] = FAMILY[k], [z2, a2] = FAMILY[k + 1], ty = stepType(k);
    ctx.strokeStyle = PCOL[ty]; ctx.fillStyle = PCOL[ty]; ctx.lineWidth = 2.5;
    const xa = fX(z1), ya = fY(a1 - z1), xb = fX(z2), yb = fY(a2 - z2), L = Math.hypot(xb - xa, yb - ya), ux = (xb - xa) / L, uy = (yb - ya) / L;
    arrow(ctx, xa + ux * 8, ya + uy * 8, xb - ux * 8, yb - uy * 8, 7);
  }
  FAMILY.forEach(([z, a], k) => {
    if (k > st.k) return;
    const on = k === st.k, x = fX(z), y = fY(a - z);
    ctx.fillStyle = k === FAMILY.length - 1 ? cssVar('--good') : on ? cssVar('--s4') : cssVar('--text');
    ctx.beginPath(); ctx.arc(x, y, on ? 7 : 5, 0, TAU); ctx.fill();
    if (on) { ctx.strokeStyle = cssVar('--text'); ctx.lineWidth = 1.5; ctx.stroke(); }
    label(ctx, `${sup(a)}${SYM[z]}`, x + 8, y - 11, { size: on ? 12 : 10, weight: 800, align: 'left' });
  });
  // legend
  ctx.fillStyle = cssVar('--scene-bg'); roundRect(ctx, FG.x + 10, 50, 150, 60, 8); ctx.fill();
  ctx.strokeStyle = PCOL.alpha; ctx.fillStyle = PCOL.alpha; ctx.lineWidth = 2.5; arrow(ctx, FG.x + 44, 60, FG.x + 24, 76, 7);
  label(ctx, t('fa.alpha'), FG.x + 52, 68, { size: 11, weight: 700, align: 'left' });
  ctx.strokeStyle = PCOL.betaM; ctx.fillStyle = PCOL.betaM; arrow(ctx, FG.x + 24, 88, FG.x + 44, 98, 7);
  label(ctx, t('fa.beta'), FG.x + 52, 94, { size: 11, weight: 700, align: 'left' });
  if (st.k === FAMILY.length - 1) label(ctx, t('fa.end'), W / 2, 420, { size: 13, weight: 800, color: cssVar('--good') });
  else label(ctx, t('fa.which', { x: nuclide(...FAMILY[st.k]) }), W / 2, 420, { size: 13, weight: 800 });
}

/* ================================================================
   Controls and measurements
   ================================================================ */
const controlsBody = document.getElementById('controls-body');
const measuresBody = document.getElementById('measures-body');
let ui = {};
let tableSig = '';
function measRows(dl, rows) { dl.replaceChildren(...rows.flatMap(([k, v]) => [el('dt', {}, k), el('dd', {}, v)])); }
function showStatus(box, fb) {
  if (!fb) { box.hidden = true; return; }
  box.hidden = false; box.className = `status ${fb.type || ''}`; box.textContent = t(fb.key, fb.params);
}
function hint(key) { return el('p', { class: 'muted', style: 'font-size:0.88rem;margin:10px 0 0', dataset: { i18n: key } }, t(key)); }
const btnRow = (...b) => el('div', { class: 'btn-row' }, b);
const resetBtn = (id) => btnRow(createButton({ labelKey: 'ui.reset', variant: 'ghost', onClick: () => resetTab(id) }));
const fbOf = (res, okKey, badKey) => (res === 'invalid' ? { type: 'warn', key: 'calcInvalid' } : res === 'wrong' ? { type: 'bad', key: badKey } : { type: 'good', key: okKey });
const relTol = (v, p, min = 1e-9) => Math.max(Math.abs(v) * p, min);
function dlOnly() { ui.dl = el('dl', { class: 'meas' }); measuresBody.append(ui.dl); }
function tableBlock(st) {
  dlOnly();
  ui.tableWrap = el('div', { class: 'table-scroll' });
  ui.table = el('table', { class: 'data' });
  ui.tableWrap.append(ui.table);
  ui.clear = el('div', { class: 'btn-row', style: 'margin-top:8px' }, [createButton({ labelKey: 'ctl.clearTable', variant: 'ghost', onClick: () => { st.rows = []; st.fb = null; refresh(); } })]);
  ui.status = el('p', { class: 'status', hidden: '' });
  measuresBody.append(ui.tableWrap, ui.clear, ui.status);
}
function renderTable(st, rows, cols, rowFn) {
  const sig = calcSig(rows) + rows.length + cols.join();
  if (sig !== tableSig) {
    ui.table.replaceChildren(el('thead', {}, el('tr', {}, cols.map((k) => el('th', {}, t(k))))), el('tbody', {}, rows.map(rowFn)));
    tableSig = sig;
  }
  ui.tableWrap.hidden = rows.length === 0;
  ui.clear.hidden = ui.tableWrap.hidden;
  showStatus(ui.status, st.fb);
}
const cell = (st, r, key, expected, decimals, tol, okKey, badKey, disabled = false) =>
  calcCell(r, key, { expected, decimals, tol, disabled, onCheck: (res) => { st.fb = fbOf(res, okKey, badKey); refresh(); } });
const td = (v) => el('td', {}, v);
const recordBtn = (fn, key = 'ctl.record') => createButton({ labelKey: key, variant: 'secondary', onClick: fn });
const seg = (st, key, prop, opts, after) => createSegmented({ labelKey: key, options: opts, value: st[prop], onChange: (v) => { st[prop] = v; after?.(); refresh(); } }).root;
function setLabel(btn, key) { if (btn && btn.dataset.i18n !== key) { btn.dataset.i18n = key; btn.textContent = t(key); } }

/* ---------- Tab 1 ---------- */
function buildGamma() {
  const st = S.gamma;
  controlsBody.append(
    seg(st, 'ctl.hi', 'hi', [1, 2, 3].map((i) => ({ value: i, labelKey: `lv.${i}` })), () => { if (st.lo >= st.hi) st.lo = st.hi - 1; st.anim = -1; buildTab('gamma'); }),
    seg(st, 'ctl.lo', 'lo', [0, 1, 2].filter((i) => i < st.hi).map((i) => ({ value: i, labelKey: `lv.${i}` })), () => { st.anim = -1; }),
    btnRow(createButton({ labelKey: 'ctl.emit', variant: 'primary', onClick: () => { st.anim = 0; loop.start(); } }), recordBtn(() => { st.rows.push({ hi: st.hi, lo: st.lo }); st.fb = null; refresh(); })),
    hint('hint.gamma'), resetBtn('gamma'));
  tableBlock(st);
}
function updateGamma() {
  const st = S.gamma;
  measRows(ui.dl, [[t('m.Ei'), qty(MG[st.hi], 2, 'MeV')], [t('m.Ef'), qty(MG[st.lo], 2, 'MeV')], [t('m.h'), '6.63 × 10⁻³⁴ J·s'.replace('6.63', num(6.63, 2))]]);
  renderTable(st, st.rows, ['col.trans', 'col.EMeV', 'col.EJ', 'col.lam'], (r) => {
    const E = MG[r.hi] - MG[r.lo], EJ = E * MEV, lam = (H * C0) / EJ;
    return el('tr', {}, [td(`${num(MG[r.hi], 2)} → ${num(MG[r.lo], 2)}`),
      cell(st, r, 'e', E, 2, 0.006, 'fb.EOk', 'fb.EWrong'),
      cell(st, r, 'j', EJ * 1e13, 3, relTol(EJ * 1e13, 0.006), 'fb.EJOk', 'fb.EJWrong', !calcDone(r, 'e')),
      cell(st, r, 'l', lam * 1e12, 3, relTol(lam * 1e12, 0.012), 'fb.lamOk', 'fb.lamWrong', !calcDone(r, 'j'))]);
  });
}

/* ---------- Tab 2 ---------- */
function buildDecays() {
  const st = S.decays;
  controlsBody.append(
    seg(st, 'ctl.parent', 'key', Object.keys(DECAYS).map((k) => ({ value: k, labelKey: `nk.${k}` })), () => { st.anim = -1; }),
    seg(st, 'ctl.gamma', 'gamma', [{ value: false, labelKey: 'de.noGamma' }, { value: true, labelKey: 'de.withGamma' }]),
    btnRow(createButton({ labelKey: 'ctl.decay', variant: 'primary', onClick: () => { st.anim = 0; loop.start(); } }), recordBtn(() => { st.rows.push({ key: st.key }); st.fb = null; refresh(); })),
    hint('hint.decays'), resetBtn('decays'));
  tableBlock(st);
}
function updateDecays() {
  const st = S.decays, d = DECAYS[st.key];
  measRows(ui.dl, [[t('m.parent'), nuclide(d.Z, d.A)], [t('m.type'), t(`de.t.${d.type}`)], [t('m.particle'), PSYM[d.type]]]);
  renderTable(st, st.rows, ['col.parent', 'col.particle', 'col.Ad', 'col.Zd'], (r) => {
    const dd = DECAYS[r.key], y = daughter(dd);
    return el('tr', {}, [td(nuclide(dd.Z, dd.A)), td(PSYM[dd.type]),
      cell(st, r, 'A', y.A, 0, 0.01, 'fb.AOk', 'fb.AWrong'),
      cell(st, r, 'Z', y.Z, 0, 0.01, 'fb.ZOk', 'fb.ZWrong', !calcDone(r, 'A'))]);
  });
}

/* ---------- Tab 3 ---------- */
function buildAlphaE() {
  const st = S.alphaE;
  controlsBody.append(
    createSlider({ labelKey: 'ctl.eg', min: 0, max: 1, step: 0.1, value: st.eg, unit: 'MeV', decimals: 1, onInput: (v) => { st.eg = v; refresh(); } }).root,
    btnRow(recordBtn(() => { st.rows.push({ eg: st.eg }); st.fb = null; refresh(); })), hint('hint.alphaE'), resetBtn('alphaE'));
  tableBlock(st);
}
function updateAlphaE() {
  const st = S.alphaE;
  measRows(ui.dl, [[t('m.mRa'), `${num(M_RA, 4)} u`], [t('m.mRn'), `${num(M_RN, 4)} u`], [t('m.mHe'), `${num(M_HE, 4)} u`], [t('m.u'), `${num(931.5, 1)} MeV/c² = ${num(1.6605, 4)} × 10⁻²⁷ kg`]]);
  renderTable(st, st.rows, ['col.eg', 'col.dm', 'col.E', 'col.Ea', 'col.va'], (r) => {
    const dm = M_RA - (M_RN + M_HE), E = dm * U_MEV, Ea = E - r.eg, v = Math.sqrt((2 * Ea * MEV) / (M_HE * U_KG)) / 1e7;
    return el('tr', {}, [td(num(r.eg, 1)),
      cell(st, r, 'd', dm, 4, 0.00006, 'fb.dmOk', 'fb.dmWrong'),
      cell(st, r, 'E', E, 3, relTol(E, 0.004), 'fb.EdOk', 'fb.EdWrong', !calcDone(r, 'd')),
      cell(st, r, 'a', Ea, 3, 0.02, 'fb.EaOk', 'fb.EaWrong', !calcDone(r, 'E')),
      cell(st, r, 'v', v, 2, relTol(v, 0.03), 'fb.vOk', 'fb.vWrong', !calcDone(r, 'a'))]);
  });
}

/* ---------- Tab 4 ---------- */
function buildRandom() {
  const st = S.random;
  ui.start = createButton({ labelKey: 'ctl.start', variant: 'primary', onClick: () => { if (st.t < 0) { st.t = 0; st.count = 0; loop.start(); buildControlsState(); refresh(); } } });
  ui.quick = createButton({ labelKey: 'ctl.quick', variant: 'secondary', onClick: () => { for (let i = 0; i < 10; i++) st.data.push(poisson(RATE * st.win)); refresh(); } });
  controlsBody.append(
    seg(st, 'ctl.win', 'win', [{ value: 5, labelKey: 'ra.w5' }, { value: 10, labelKey: 'ra.w10' }], () => { st.data = []; st.rows = []; st.t = -1; }),
    btnRow(ui.start, ui.quick),
    btnRow(recordBtn(() => { if (st.data.length < 10) { st.fb = { type: 'warn', key: 'fb.need10' }; } else { st.rows.push({ n: st.data.length, sum: st.data.reduce((a, b) => a + b, 0) }); st.fb = null; } refresh(); }, 'ctl.recMean'),
      createButton({ labelKey: 'ctl.clearData', variant: 'ghost', onClick: () => { st.data = []; st.rows = []; st.fb = null; refresh(); } })),
    hint('hint.random'), resetBtn('random'));
  tableBlock(st);
}
function updateRandom() {
  const st = S.random;
  if (ui.start) ui.start.disabled = st.t >= 0;
  const last = st.data.length ? st.data[st.data.length - 1] : null;
  measRows(ui.dl, [[t('m.nMeas'), String(st.data.length)], [t('m.last'), last === null ? '—' : String(last)], [t('m.min'), st.data.length ? `${Math.min(...st.data)} / ${Math.max(...st.data)}` : '—']]);
  renderTable(st, st.rows, ['col.n', 'col.sum', 'col.mean'], (r) => el('tr', {}, [td(String(r.n)), td(String(r.sum)), cell(st, r, 'm', r.sum / r.n, 2, 0.02, 'fb.meanOk', 'fb.meanWrong')]));
}

/* ---------- Tab 5 ---------- */
function buildLaw() {
  const st = S.law;
  ui.play = createButton({ labelKey: 'ctl.play', variant: 'primary', onClick: () => { if (st.tau >= 6) newSample(st); st.run = !st.run; loop.start(); buildControlsState(); refresh(); } });
  controlsBody.append(
    seg(st, 'ctl.nuclide', 'key', Object.keys(NUCLIDES).map((k) => ({ value: k, labelKey: `nk.${k}` })), () => { st.run = false; st.alive = null; st.tau = 0; st.hist = [[0, st.N0]]; st.rows = []; }),
    seg(st, 'ctl.N0', 'N0', [100, 400, 1000].map((n) => ({ value: n, labelKey: `n0.${n}` })), () => { st.run = false; st.alive = null; st.tau = 0; st.hist = [[0, st.N0]]; st.rows = []; }),
    btnRow(ui.play, createButton({ labelKey: 'ctl.newSample', variant: 'ghost', onClick: () => { st.run = false; newSample(st); buildControlsState(); refresh(); } })),
    btnRow(recordBtn(() => { st.rows.push({ tau: st.tau, N: nAlive(st) }); st.fb = null; refresh(); })),
    hint('hint.law'), resetBtn('law'));
  tableBlock(st);
}
function updateLaw() {
  const st = S.law, nu = NUCLIDES[st.key], lam = Math.LN2 / (nu.T * nu.s), N = nAlive(st);
  measRows(ui.dl, [[t('m.T'), `${num(nu.T, nu.T < 100 ? 1 : 0)} ${t(`u.${nu.unit}`)}`], [t('m.p'), t(`de.t.${nu.p}`)], [t('m.lam'), `${sci(lam, 3)} s⁻¹`], [t('m.N'), String(N)], [t('m.A'), `${sci(lam * N, 3)} Bq`]]);
  renderTable(st, st.rows, ['col.t', 'col.Nm', 'col.ratio', 'col.Nth'], (r) => {
    const n = r.tau, Nth = st.N0 / Math.pow(2, n);
    return el('tr', {}, [td(`${num(r.tau * nu.T, r.tau * nu.T < 10 ? 2 : 1)} ${t(`u.${nu.unit}`)}`), td(String(r.N)),
      cell(st, r, 'n', n, 2, 0.012, 'fb.nOk', 'fb.nWrong'),
      cell(st, r, 'N', Nth, 0, Math.max(1.01, Nth * 0.01), 'fb.NthOk', 'fb.NthWrong', !calcDone(r, 'n'))]);
  });
}

/* ---------- Tab 6 ---------- */
function doStep(st, type) {
  if (st.k >= FAMILY.length - 1) return;
  if (type !== stepType(st.k)) { st.fb = { type: 'bad', key: 'fb.wrongDecay', params: { x: nuclide(...FAMILY[st.k]), y: nuclide(...FAMILY[st.k + 1]) } }; return; }
  st.k += 1; if (type === 'alpha') st.nA++; else st.nB++;
  st.fb = st.k === FAMILY.length - 1 ? { type: 'good', key: 'fb.familyEnd' } : { type: 'good', key: 'fb.stepOk', params: { y: nuclide(...FAMILY[st.k]) } };
}
function buildFamily() {
  const st = S.family;
  ui.auto = createButton({ labelKey: 'ctl.auto', variant: 'ghost', onClick: () => { st.auto = !st.auto; st.tAuto = 0; loop.start(); buildControlsState(); } });
  controlsBody.append(
    btnRow(createButton({ labelKey: 'ctl.alpha', variant: 'primary', onClick: () => { doStep(st, 'alpha'); refresh(); } }), createButton({ labelKey: 'ctl.beta', variant: 'primary', onClick: () => { doStep(st, 'betaM'); refresh(); } })),
    btnRow(ui.auto), hint('hint.family'), resetBtn('family'));
  dlOnly();
  ui.status = el('p', { class: 'status', hidden: '' });
  measuresBody.append(ui.status);
}
function updateFamily() {
  const st = S.family;
  measRows(ui.dl, [[t('m.current'), nuclide(...FAMILY[st.k])], [t('m.step'), `${st.k} / ${FAMILY.length - 1}`], [t('m.nA'), String(st.nA)], [t('m.nB'), String(st.nB)]]);
  showStatus(ui.status, st.fb);
}

function buildControlsState() {
  if (!shell) return;
  if (shell.tab === 'law') setLabel(ui.play, S.law.run ? 'ctl.pause' : 'ctl.play');
  if (shell.tab === 'family') setLabel(ui.auto, S.family.auto ? 'ctl.stopAuto' : 'ctl.auto');
}

/* ---------- Tab switching ---------- */
function buildTab(id) {
  controlsBody.replaceChildren();
  measuresBody.replaceChildren();
  ui = {};
  tableSig = '';
  ({ gamma: buildGamma, decays: buildDecays, alphaE: buildAlphaE, random: buildRandom, law: buildLaw, family: buildFamily })[id]();
  buildControlsState();
  loop.start();
  shell?.refreshActivity();
  refresh();
}
function updateMeasures() {
  if (!shell || !ui.dl) return;
  ({ gamma: updateGamma, decays: updateDecays, alphaE: updateAlphaE, random: updateRandom, law: updateLaw, family: updateFamily })[shell.tab]();
}
function refresh() { updateMeasures(); requestDraw(); }
function resetTab(id) { S[id] = initialState(id); buildTab(id); }
onLangChange(() => { if (shell) buildTab(shell.tab); });

shell = initSim({
  strings,
  tabs: TABS.map((id) => ({ id, labelKey: `tab.${id}` })),
  initialTab: 'gamma',
  onTab: buildTab,
});
shell.start();

if (DEBUG) window.__sim = { get S() { return S; }, poisson };
void sub;
