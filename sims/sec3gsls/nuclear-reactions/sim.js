// Sec 3 GS-LS — Chapter 20: Provoked nuclear reactions. Built as cards (owner, 12 Nov 2026):
// one card per topic with its rule, a diagram and one small interactive element.
import strings from './strings.js';
import { initSim, DEBUG } from '../../../shared/sim-shell.js';
import { t, onLangChange } from '../../../shared/i18n.js';
import { num, qty, sci } from '../../../shared/format.js';
import { createButton, createSegmented, createSlider, el } from '../../../shared/controls.js';
import { setupCanvas, cssVar, onThemeChange, roundRect, arrow } from '../../../shared/draw.js';
import { createLoop } from '../../../shared/loop.js';
import { label } from '../../../shared/figures.js';
import { calcCell, calcSig, calcDone } from '../../../shared/calc-cell.js';
import { nuclide, drawNucleus, ball } from '../../../shared/nuclide.js';

const TAU = 2 * Math.PI;
const W = 600;
const TABS = ['conservation', 'fission', 'chain', 'fusion', 'waste', 'dose'];
const HEIGHTS = { conservation: 420, fission: 420, chain: 440, fusion: 420, waste: 420, dose: 420 };
const U_MEV = 931.5;
// Application 20.1 (book)
const AM = { mAm: 241.00460, mNp: 236.99705, mA: 4.00151, ekNp: 0.093, ekA: 5.5 };
// first provoked nuclear reactions (20.3): projectile + target → product + particle
const TRANS = {
  ruth: { target: [7, 14], proj: [2, 4], prod: [8, 17], out: [1, 1], outKey: 'p' },
  joliot: { target: [13, 27], proj: [2, 4], prod: [15, 30], out: [0, 1], outKey: 'n' },
};
// fission reactions of uranium 235 given in the book
const FISSION = { sr: { f1: [38, 94], f2: [54, 140], n: 2, e: 0 }, mo: { f1: [42, 95], f2: [57, 139], n: 2, e: 7 } };
// fusion: masses (u) — mp, mn, ⁴He: book (Ch.18); ²H, ³H: nuclear masses from tables (chosen)
const M = { p: 1.00728, n: 1.00866, d: 2.01355, tr: 3.01550, he4: 4.00150 };
const FUSION = {
  pn: { a: 'p', b: 'n', prods: ['d'], gamma: true, dm: M.p + M.n - M.d },
  dt: { a: 'd', b: 'tr', prods: ['he4', 'n'], gamma: false, dm: M.d + M.tr - M.he4 - M.n },
};
// 20.5: waste of short and long period (book)
const WASTE = [
  ['Cs137', 55, 137, 30, 'short'], ['Sr90', 38, 90, 30, 'short'], ['Co60', 27, 60, 5, 'short'], ['Fe55', 26, 55, 2.5, 'short'],
  ['Np237', 93, 237, 2e6, 'long'], ['Pu239', 94, 239, 2.4e4, 'long'], ['Am243', 95, 243, 7400, 'long'], ['Am241', 95, 241, 430, 'long'],
];
// 20.6: quality factors (book)
const QF = { gamma: 1, beta: 1, neutron: 10, alpha: 20 };

function initialState(tab) {
  switch (tab) {
    case 'conservation': return { mode: 'am', anim: -1, rows: [], fb: null };
    case 'fission': return { key: 'sr', slow: true, anim: -1, rows: [], fb: null };
    case 'chain': return { k: 2, gen: 0, counts: [1], seed: 11 };
    case 'fusion': return { key: 'dt', lgT: 8, anim: -1, rows: [], fb: null };
    case 'waste': return { lgt: 1 };
    default: return { rad: 'gamma', D: 0.02, rows: [], fb: null };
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

const loop = createLoop({
  step(dt) {
    if (!shell) return false;
    const st = S[shell.tab];
    if (st.anim === undefined || st.anim < 0) return false;
    if (st.anim >= 4) return false;
    st.anim = Math.min(4, st.anim + dt);
    return st.anim < 4;
  },
  render() { draw(); updateMeasures(); },
});

/* ================================================================
   Drawing helpers
   ================================================================ */
const ink = (ctx, w = 2) => { ctx.strokeStyle = cssVar('--text'); ctx.fillStyle = cssVar('--text'); ctx.lineWidth = w; };
const muted = (ctx, key, x, y, align = 'center', params) => label(ctx, t(key, params), x, y, { size: 11, weight: 600, color: cssVar('--muted'), align });
function rule(ctx, key, h = 46) {
  ctx.fillStyle = 'rgba(29,95,199,0.10)'; roundRect(ctx, 12, 10, W - 24, h, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(29,95,199,0.45)'; ctx.lineWidth = 1.2; roundRect(ctx, 12, 10, W - 24, h, 10); ctx.stroke();
  const lines = t(key).split('\n');
  let size = 12;
  ctx.font = `800 ${size}px system-ui, sans-serif`;
  const wMax = Math.max(...lines.map((s) => ctx.measureText(s).width));
  if (wMax > W - 44) size = Math.max(8.5, (size * (W - 44)) / wMax);
  lines.forEach((s, i) => label(ctx, s, W / 2, 10 + (h * (i + 0.5)) / lines.length, { size, weight: 800, halo: false }));
}
const GCOL = 'rgb(46,160,90)', NCOL = '#8a96a2';
function neutron(ctx, x, y, r = 5) { ball(ctx, x, y, r, false); }
function proton(ctx, x, y, r = 5) { ball(ctx, x, y, r, true); }
function gammaWave(ctx, x0, y0, len, phase) {
  ctx.strokeStyle = GCOL; ctx.lineWidth = 2; ctx.beginPath();
  for (let s = 0; s <= len; s += 1.2) { const y = 5 * Math.sin((Math.PI * s) / len) * Math.sin(s / 2 + phase); if (s === 0) ctx.moveTo(x0 + s, y0 + y); else ctx.lineTo(x0 + s, y0 + y); }
  ctx.stroke();
}
function nucleusAt(ctx, x, y, Z, A) { drawNucleus(ctx, x, y, Z, A - Z, A > 60 ? 2.6 : A > 10 ? 5 : 6.5); }
const R_OF = (A) => (A > 60 ? 2.6 : A > 10 ? 5 : 6.5) * 1.05 * Math.sqrt(A);
// a wobbling, elongated nucleus (liquid drop)
function drop(ctx, x, y, R, e, color) {
  ctx.fillStyle = color; ctx.beginPath();
  for (let k = 0; k <= 80; k++) {
    const a = (k / 80) * TAU, r = R * (1 + e * Math.cos(2 * a)) / Math.sqrt(1 + e * 0.5), w = e > 0.55 ? 1 - 0.6 * (e - 0.55) * Math.exp(-((Math.cos(a)) ** 2) * 8) : 1;
    const xx = x + r * Math.cos(a), yy = y + r * Math.sin(a) * w;
    if (k === 0) ctx.moveTo(xx, yy); else ctx.lineTo(xx, yy);
  }
  ctx.closePath(); ctx.fill();
}

function draw() {
  if (!shell) return;
  const tab = shell.tab;
  if (view.height !== HEIGHTS[tab]) view.setLogicalSize(W, HEIGHTS[tab]);
  const ctx = view.begin();
  ctx.fillStyle = cssVar('--scene-bg');
  roundRect(ctx, 0, 0, W, HEIGHTS[tab], 14);
  ctx.fill();
  ({ conservation: drawConservation, fission: drawFission, chain: drawChain, fusion: drawFusion, waste: drawWaste, dose: drawDose })[tab](ctx, S[tab]);
}

/* ---------- Card 1: conservation laws, Application 20.1, first provoked nuclear reactions ---------- */
function drawConservation(ctx, st) {
  rule(ctx, 'co.rule');
  const a = st.anim;
  if (st.mode === 'am') {
    const cx = 150, cy = 170;
    const after = a >= 0.4;
    nucleusAt(ctx, cx, cy, after ? 93 : 95, after ? 237 : 241);
    label(ctx, after ? '²³⁷₉₃Np' : '²⁴¹₉₅Am', cx, cy + 70, { size: 14, weight: 800 });
    if (after) {
      const d = Math.min(1, (a - 0.4) / 1.6);
      nucleusAt(ctx, cx + 70 + d * 190, cy - d * 50, 2, 4);
      label(ctx, 'α', cx + 70 + d * 190, cy - d * 50 - 22, { size: 14, weight: 800, color: 'rgb(214,120,30)' });
      if (a > 1) gammaWave(ctx, cx + 40 + Math.min(1.2, a - 1) * 60, cy + 40 + Math.min(1.2, a - 1) * 40, 50, -a * 20);
    }
    // energy bars: before / after (rest energies above a common base, differences enlarged)
    const x0 = 330, yb = 330, sc = 20; // 1 MeV = 20 px
    const dE = (AM.mAm - AM.mNp - AM.mA) * U_MEV;
    const parts = [['ek.np', AM.ekNp, '#8a6fc2'], ['ek.a', AM.ekA, 'rgb(214,120,30)'], ['ek.g', dE - AM.ekNp - AM.ekA, GCOL]];
    ctx.fillStyle = 'rgba(200,85,43,0.85)'; ctx.fillRect(x0, yb - dE * sc - 30, 70, dE * sc + 30);
    label(ctx, 'm(Am) c²', x0 + 35, yb + 14, { size: 11, weight: 800 });
    ctx.fillStyle = 'rgba(125,137,148,0.85)'; ctx.fillRect(x0 + 110, yb - 30, 70, 30);
    let y = yb - 30;
    for (const [k, v, c] of parts) { ctx.fillStyle = c; ctx.fillRect(x0 + 110, y - v * sc, 70, Math.max(1.5, v * sc)); y -= v * sc; }
    label(ctx, '(m′ c²)', x0 + 145, yb - 15, { size: 10, weight: 700, color: '#fff', halo: false });
    label(ctx, t('co.after'), x0 + 145, yb + 14, { size: 11, weight: 800 });
    label(ctx, t('ek.a'), x0 + 186, yb - 30 - (AM.ekNp + AM.ekA / 2) * sc, { size: 10, weight: 800, align: 'left', color: 'rgb(214,120,30)' });
    label(ctx, t('ek.np') + ' + ' + t('ek.g'), x0 + 186, yb - 30 - dE * sc - 4, { size: 10, weight: 800, align: 'left', color: cssVar('--muted') });
    muted(ctx, 'co.barsNote', x0 + 90, yb + 34);
    muted(ctx, 'co.amData', W / 2, 400);
  } else {
    const tr = TRANS[st.mode], done = st.rows.some((r) => r.mode === st.mode && calcDone(r, 'A') && calcDone(r, 'Z'));
    const cx = 330, cy = 180, hit = a >= 0 ? Math.min(1, a / 1.2) : 0;
    nucleusAt(ctx, cx, cy, ...(a >= 1.2 ? [tr.prod[0], tr.prod[1]] : [tr.target[0], tr.target[1]]));
    if (a < 1.2) nucleusAt(ctx, 60 + hit * (cx - 60 - 30), cy, 2, 4);
    if (a >= 1.2) { const d = Math.min(1, (a - 1.2) / 1.5); if (tr.outKey === 'p') proton(ctx, cx + 40 + d * 200, cy - d * 70, 6); else neutron(ctx, cx + 40 + d * 200, cy - d * 70, 6); label(ctx, t(`pa.${tr.outKey}`), cx + 40 + d * 200, cy - d * 70 - 18, { size: 12, weight: 800 }); }
    label(ctx, t(`co.${st.mode}`), W / 2, 76, { size: 13, weight: 800 });
    const Y = done ? nuclide(...tr.prod) : '?';
    const out = tr.outKey === 'p' ? '¹₁H' : '¹₀n';
    label(ctx, `${nuclide(...tr.target)} + ⁴₂He → ${Y} + ${out}`, W / 2, 300, { size: 20, weight: 800 });
    if (st.mode === 'joliot') label(ctx, done ? t('co.joliot2') : '', W / 2, 336, { size: 14, weight: 800, color: cssVar('--muted') });
    if (!done) muted(ctx, 'co.find', W / 2, 336);
  }
}

/* ---------- Card 2: nuclear fission (20.3) ---------- */
function drawFission(ctx, st) {
  rule(ctx, 'fi.rule');
  const f = FISSION[st.key], a = st.anim, cx = 300, cy = 190;
  const R = R_OF(235);
  if (a < 0 || a < 1) {
    // neutron arriving
    const nx = a < 0 ? 60 : 60 + (cx - R - 60) * Math.min(1, a);
    if (!st.slow && a >= 0.85) { /* fast neutron goes through */ }
    nucleusAt(ctx, cx, cy, 92, 235);
    neutron(ctx, nx, cy, 6);
    label(ctx, t(st.slow ? 'fi.slowN' : 'fi.fastN'), nx, cy - 20, { size: 11, weight: 800 });
    label(ctx, '²³⁵₉₂U', cx, cy + R + 18, { size: 14, weight: 800 });
  } else if (!st.slow) {
    nucleusAt(ctx, cx, cy, 92, 235);
    const nx = cx + R + (a - 1) * 160;
    neutron(ctx, nx, cy - (a - 1) * 60, 6);
    label(ctx, t('fi.noCapture'), W / 2, 340, { size: 13, weight: 800, color: cssVar('--bad') });
  } else if (a < 2.2) {
    const e = Math.min(0.9, (a - 1) * 0.9);
    drop(ctx, cx, cy, R, e, 'rgba(200,85,43,0.85)');
    label(ctx, '²³⁶₉₂U*', cx, cy + R + 22, { size: 14, weight: 800 });
    muted(ctx, 'fi.excited', cx, cy - R - 22);
  } else {
    const d = Math.min(1, (a - 2.2) / 1.2);
    nucleusAt(ctx, cx - 50 - d * 140, cy - d * 20, ...f.f1);
    nucleusAt(ctx, cx + 55 + d * 140, cy + d * 20, ...f.f2);
    label(ctx, nuclide(...f.f1), cx - 50 - d * 140, cy - d * 20 + R_OF(f.f1[1]) + 16, { size: 13, weight: 800 });
    label(ctx, nuclide(...f.f2), cx + 55 + d * 140, cy + d * 20 + R_OF(f.f2[1]) + 16, { size: 13, weight: 800 });
    for (let k = 0; k < f.n; k++) neutron(ctx, cx + (k ? 1 : -1) * d * 90, cy - 20 - d * 55, 6);
    if (d > 0.3) gammaWave(ctx, cx - 10, cy + 60 + d * 40, 60, -a * 20);
  }
  const eq = `²³⁵₉₂U + ¹₀n → ${nuclide(...f.f1)} + ${nuclide(...f.f2)} + ${f.n} ¹₀n${f.e ? ` + ${f.e} ⁰₋₁e (+ ${f.e} ν̄)` : ''}`;
  label(ctx, eq, W / 2, 372, { size: 15, weight: 800 });
  muted(ctx, 'fi.energyNote', W / 2, 402);
}

/* ---------- Card 3: chain reaction ---------- */
function drawChain(ctx, st) {
  rule(ctx, 'ch.rule');
  const gens = st.counts.length, gx = 40, gy = 80, gw = 330, rowH = 36;
  for (let g = 0; g < Math.min(gens, 9); g++) {
    const n = st.counts[g], show = Math.min(n, 60), y = gy + g * rowH;
    label(ctx, `${g}`, gx - 16, y + 10, { size: 10, weight: 700, color: cssVar('--muted') });
    for (let i = 0; i < show; i++) { const x = gx + (i + 0.5) * Math.min(14, gw / show); ctx.fillStyle = 'rgba(200,85,43,0.9)'; ctx.beginPath(); ctx.arc(x, y + 10, Math.min(5, gw / show / 2.4), 0, TAU); ctx.fill(); }
    if (n > show) label(ctx, `+ ${n - show}`, gx + gw + 6, y + 10, { size: 10, weight: 700, align: 'left' });
  }
  label(ctx, t('ch.gen'), gx - 16, gy - 10, { size: 10, weight: 700, align: 'left', color: cssVar('--muted') });
  // bar chart (log) of the fissions per generation
  const bx = 420, bw = 160, by = 80, bh = 300;
  ink(ctx, 1); ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx, by + bh); ctx.lineTo(bx + bw, by + bh); ctx.stroke();
  const maxLog = 6;
  st.counts.slice(0, 12).forEach((n, g) => {
    const h = n > 0 ? ((Math.log10(n) + 0.3) / (maxLog + 0.3)) * bh : 0;
    ctx.fillStyle = 'rgba(200,85,43,0.85)'; ctx.fillRect(bx + 4 + g * 13, by + bh - Math.min(bh, h), 10, Math.min(bh, h));
  });
  for (let e = 0; e <= maxLog; e += 2) label(ctx, `10${['⁰', '', '²', '', '⁴', '', '⁶'][e]}`, bx - 4, by + bh - ((e + 0.3) / (maxLog + 0.3)) * bh, { size: 9, weight: 600, align: 'right', halo: false });
  label(ctx, t('ch.barTitle'), bx + bw / 2, by - 12, { size: 10, weight: 800 });
  const kind = st.k < 0.97 ? 'ch.dies' : st.k <= 1.03 ? 'ch.controlled' : 'ch.explosive';
  label(ctx, t(kind), W / 2, 412, { size: 13, weight: 800, color: st.k < 0.97 ? cssVar('--muted') : st.k <= 1.03 ? cssVar('--good') : cssVar('--bad') });
}

/* ---------- Card 4: nuclear fusion (20.4) ---------- */
function drawFusion(ctx, st) {
  rule(ctx, 'fu.rule');
  const r = FUSION[st.key], T = 10 ** st.lgT, ok = T >= 5e7, a = st.anim, cy = 180;
  const sym = { p: '¹₁H', n: '¹₀n', d: '²₁H', tr: '³₁H', he4: '⁴₂He' };
  const draw1 = (k, x, y) => { if (k === 'p') proton(ctx, x, y, 7); else if (k === 'n') neutron(ctx, x, y, 7); else if (k === 'd') nucleusAt(ctx, x, y, 1, 2); else if (k === 'tr') nucleusAt(ctx, x, y, 1, 3); else nucleusAt(ctx, x, y, 2, 4); };
  if (a < 0) { draw1(r.a, 120, cy); draw1(r.b, 480, cy); }
  else if (a < 1.2) {
    const reach = ok ? 1 : 0.55; const u = Math.min(1, a / 1.2) * reach;
    draw1(r.a, 120 + u * 165, cy); draw1(r.b, 480 - u * 165, cy);
  } else if (!ok) {
    const u = 0.55 - Math.min(0.55, (a - 1.2) / 1.4);
    draw1(r.a, 120 + u * 165, cy); draw1(r.b, 480 - u * 165, cy);
    label(ctx, t('fu.repel'), W / 2, 260, { size: 13, weight: 800, color: cssVar('--bad') });
  } else {
    const d = Math.min(1, (a - 1.2) / 1.3);
    if (a < 1.5) { ctx.fillStyle = 'rgba(255,200,60,0.6)'; ctx.beginPath(); ctx.arc(300, cy, 40, 0, TAU); ctx.fill(); }
    r.prods.forEach((k, i) => draw1(k, 300 + (i ? 1 : -1) * d * (r.prods.length > 1 ? 150 : 0), cy + (i ? -1 : 1) * d * 30));
    if (r.gamma) gammaWave(ctx, 320 + d * 120, cy - 40 - d * 30, 50, -a * 20);
    label(ctx, t('fu.fused'), W / 2, 260, { size: 13, weight: 800, color: cssVar('--good') });
  }
  const lhs = `${sym[r.a]} + ${sym[r.b]}`, rhs = r.prods.map((k) => sym[k]).join(' + ') + (r.gamma ? ' + γ' : '');
  label(ctx, `${lhs} → ${rhs}`, W / 2, 312, { size: 20, weight: 800 });
  label(ctx, `T = ${sci(T, 2)} K`, W / 2, 80, { size: 13, weight: 800, color: ok ? cssVar('--bad') : cssVar('--text') });
  muted(ctx, 'fu.compare', W / 2, 356);
  muted(ctx, 'fu.compare2', W / 2, 376);
}

/* ---------- Card 5: nuclear waste (20.5) ---------- */
function drawWaste(ctx, st) {
  rule(ctx, 'wa.rule');
  const tY = 10 ** st.lgt;
  label(ctx, `t = ${tY < 1000 ? num(tY, tY < 10 ? 1 : 0) : sci(tY, 2)} ${t('u.y')}`, W / 2, 76, { size: 14, weight: 800 });
  WASTE.forEach(([k, Z, A, T, kind], i) => {
    const y = 100 + i * 36 + (kind === 'long' ? 20 : 0), frac = Math.pow(0.5, tY / T);
    label(ctx, nuclide(Z, A), 70, y + 10, { size: 13, weight: 800, align: 'right' });
    label(ctx, `T = ${T < 1000 ? num(T, T % 1 ? 1 : 0) : sci(T, 2)} ${t('u.y')}`, 80, y + 10, { size: 10, weight: 700, align: 'left', color: cssVar('--muted') });
    ctx.fillStyle = cssVar('--surface-2'); ctx.fillRect(190, y, 300, 20);
    ctx.fillStyle = kind === 'short' ? 'rgba(47,116,200,0.85)' : 'rgba(214,120,30,0.85)'; ctx.fillRect(190, y, 300 * frac, 20);
    label(ctx, frac > 0.001 ? `${num(frac * 100, frac > 0.1 ? 0 : 1)} %` : `< ${num(0.1, 1)} %`, 500, y + 10, { size: 11, weight: 800, align: 'left' });
  });
  label(ctx, t('wa.short'), 190, 92, { size: 11, weight: 800, align: 'left', color: 'rgb(47,116,200)' });
  label(ctx, t('wa.long'), 190, 256, { size: 11, weight: 800, align: 'left', color: 'rgb(214,120,30)' });
  muted(ctx, 'wa.left', 340, 410);
}

/* ---------- Card 6: effects of radiation on living things (20.6) ---------- */
function drawDose(ctx, st) {
  rule(ctx, 'do.rule');
  const ED = st.D * QF[st.rad];
  // person receiving radiation
  const px = 120, py = 240;
  ctx.fillStyle = cssVar('--skin'); ctx.beginPath(); ctx.arc(px, py - 90, 20, 0, TAU); ctx.fill();
  roundRect(ctx, px - 26, py - 66, 52, 90, 14); ctx.fill();
  ctx.fillRect(px - 22, py + 20, 16, 70); ctx.fillRect(px + 6, py + 20, 16, 70);
  const col = { gamma: GCOL, beta: 'rgb(47,116,200)', neutron: NCOL, alpha: 'rgb(214,120,30)' }[st.rad];
  for (let k = 0; k < 5; k++) { ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = 2.5; arrow(ctx, 260, py - 80 + k * 30, 160, py - 70 + k * 22, 8); }
  label(ctx, t(`ra.${st.rad}`), 280, py - 100, { size: 13, weight: 800, color: col, align: 'left' });
  // scale of equivalent dose (log): 0.001 … 100 Sv
  const sx0 = 300, sx1 = 570, sy = 280, X = (v) => sx0 + ((Math.log10(v) + 3) / 5) * (sx1 - sx0);
  ink(ctx, 1); ctx.beginPath(); ctx.moveTo(sx0, sy); ctx.lineTo(sx1, sy); ctx.stroke();
  for (let e = -3; e <= 2; e++) { ink(ctx, 1); ctx.beginPath(); ctx.moveTo(X(10 ** e), sy - 4); ctx.lineTo(X(10 ** e), sy + 4); ctx.stroke(); label(ctx, `10${['⁻³', '⁻²', '⁻¹', '⁰', '¹', '²'][e + 3]}`, X(10 ** e), sy + 16, { size: 10, weight: 600, halo: false }); }
  label(ctx, 'ED (Sv)', sx1, sy + 34, { size: 10, weight: 800, align: 'right', halo: false });
  ctx.fillStyle = 'rgba(217,138,30,0.25)'; ctx.fillRect(X(0.05), sy - 26, X(10) - X(0.05), 20);
  ctx.fillStyle = 'rgba(214,52,44,0.35)'; ctx.fillRect(X(10), sy - 26, sx1 - X(10), 20);
  ctx.fillStyle = 'rgba(217,138,30,0.5)'; ctx.fillRect(sx0 - 40, sy + 56, 12, 12);
  label(ctx, t('do.blood'), sx0 - 22, sy + 62, { size: 10, weight: 700, align: 'left' });
  ctx.fillStyle = 'rgba(214,52,44,0.6)'; ctx.fillRect(sx0 - 40, sy + 76, 12, 12);
  label(ctx, t('do.death'), sx0 - 22, sy + 82, { size: 10, weight: 700, align: 'left', color: cssVar('--bad') });
  const v = Math.max(1e-3, Math.min(100, ED));
  ctx.fillStyle = cssVar('--text'); ctx.beginPath(); ctx.moveTo(X(v), sy + 2); ctx.lineTo(X(v) - 7, sy + 44); ctx.lineTo(X(v) + 7, sy + 44); ctx.closePath(); ctx.fill();
  label(ctx, `QF = ${QF[st.rad]}`, 440, 120, { size: 14, weight: 800 });
  label(ctx, `D = ${qty(st.D, 3, 'Gy')}`, 440, 150, { size: 14, weight: 800 });
  muted(ctx, 'do.note', W / 2, 400);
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
const recordBtn = (fn) => createButton({ labelKey: 'ctl.record', variant: 'secondary', onClick: fn });
const seg = (st, key, prop, opts, after) => createSegmented({ labelKey: key, options: opts, value: st[prop], onChange: (v) => { st[prop] = v; after?.(); refresh(); } }).root;
const go = (st, key) => createButton({ labelKey: key, variant: 'primary', onClick: () => { st.anim = 0; loop.start(); } });

/* ---------- Card 1 ---------- */
function buildConservation() {
  const st = S.conservation;
  controlsBody.append(
    seg(st, 'ctl.case', 'mode', ['am', 'ruth', 'joliot'].map((v) => ({ value: v, labelKey: `co.m.${v}` })), () => { st.anim = -1; buildTab('conservation'); }),
    btnRow(go(st, st.mode === 'am' ? 'ctl.disintegrate' : 'ctl.bombard'), recordBtn(() => { st.rows.push({ mode: st.mode }); st.fb = null; refresh(); })),
    hint(st.mode === 'am' ? 'hint.am' : 'hint.trans'), resetBtn('conservation'));
  tableBlock(st);
}
function updateConservation() {
  const st = S.conservation;
  if (st.mode === 'am') {
    measRows(ui.dl, [[t('m.mAm'), `${num(AM.mAm, 5)} u`], [t('m.mNp'), `${num(AM.mNp, 5)} u`], [t('m.mA'), `${num(AM.mA, 5)} u`], [t('m.ekNp'), qty(AM.ekNp, 3, 'MeV')], [t('m.ekA'), qty(AM.ekA, 1, 'MeV')]]);
  } else {
    const tr = TRANS[st.mode];
    measRows(ui.dl, [[t('m.target'), nuclide(...tr.target)], [t('m.proj'), '⁴₂He (α)'], [t('m.out'), t(`pa.${tr.outKey}`)]]);
  }
  const rows = st.rows.filter((r) => r.mode === st.mode);
  if (st.mode === 'am') {
    renderTable(st, rows, ['col.case', 'col.dm', 'col.dE', 'col.Eg'], (r) => {
      const dm = AM.mAm - AM.mNp - AM.mA, dE = dm * U_MEV, Eg = Math.round(dE * 100) / 100 - AM.ekNp - AM.ekA; // book: 5.63 − 0.093 − 5.5
      return el('tr', {}, [td('²⁴¹Am'),
        cell(st, r, 'd', dm * 1e3, 2, 0.006, 'fb.dmOk', 'fb.dmWrong'),
        cell(st, r, 'E', dE, 2, 0.012, 'fb.dEOk', 'fb.dEWrong', !calcDone(r, 'd')),
        cell(st, r, 'g', Eg, 3, 0.006, 'fb.EgOk', 'fb.EgWrong', !calcDone(r, 'E'))]);
    });
  } else {
    renderTable(st, rows, ['col.reaction', 'col.A', 'col.Z'], (r) => {
      const tr = TRANS[r.mode];
      return el('tr', {}, [td(`${nuclide(...tr.target)} + α`), cell(st, r, 'A', tr.prod[1], 0, 0.01, 'fb.AOk', 'fb.AWrong'), cell(st, r, 'Z', tr.prod[0], 0, 0.01, 'fb.ZOk', 'fb.ZWrong', !calcDone(r, 'A'))]);
    });
  }
}

/* ---------- Card 2 ---------- */
function buildFission() {
  const st = S.fission;
  controlsBody.append(
    seg(st, 'ctl.fission', 'key', [{ value: 'sr', labelKey: 'fi.sr' }, { value: 'mo', labelKey: 'fi.mo' }], () => { st.anim = -1; }),
    seg(st, 'ctl.neutron', 'slow', [{ value: true, labelKey: 'fi.slow' }, { value: false, labelKey: 'fi.fast' }], () => { st.anim = -1; }),
    btnRow(go(st, 'ctl.send'), recordBtn(() => { st.rows.push({ key: st.key }); st.fb = null; refresh(); })), hint('hint.fission'), resetBtn('fission'));
  tableBlock(st);
}
function updateFission() {
  const st = S.fission;
  measRows(ui.dl, [[t('m.EBU'), qty(7.6, 1, 'MeV')], [t('m.EBf'), qty(8.5, 1, 'MeV')]]);
  renderTable(st, st.rows, ['col.fission', 'col.nn', 'col.Ef'], (r) => {
    const f = FISSION[r.key], n = 236 - f.f1[1] - f.f2[1];
    return el('tr', {}, [td(`${nuclide(...f.f1)} + ${nuclide(...f.f2)}`),
      cell(st, r, 'n', n, 0, 0.01, 'fb.nnOk', 'fb.nnWrong'),
      cell(st, r, 'E', 235 * (8.5 - 7.6), 0, 6, 'fb.EfOk', 'fb.EfWrong', !calcDone(r, 'n'))]);
  });
}

/* ---------- Card 3 ---------- */
let rs = 11;
const rnd = () => ((rs = (rs * 16807) % 2147483647) / 2147483647);
function nextGen(st) {
  const n = st.counts[st.counts.length - 1];
  if (n === 0 || st.counts.length >= 12) return;
  let next;
  if (n > 2000) next = Math.round(n * st.k);
  else { next = 0; for (let i = 0; i < n; i++) { const base = Math.floor(st.k), frac = st.k - base; next += base + (rnd() < frac ? 1 : 0); } }
  st.counts.push(next);
}
function buildChain() {
  const st = S.chain;
  const restart = () => { st.counts = [1]; rs = 11; };
  controlsBody.append(
    createSlider({ labelKey: 'ctl.k', min: 0.5, max: 3, step: 0.1, value: st.k, decimals: 1, onInput: (v) => { st.k = v; restart(); refresh(); } }).root,
    btnRow(createButton({ labelKey: 'ctl.nextGen', variant: 'primary', onClick: () => { nextGen(st); refresh(); } }), createButton({ labelKey: 'ctl.allGen', variant: 'secondary', onClick: () => { for (let i = 0; i < 12; i++) nextGen(st); refresh(); } })),
    btnRow(createButton({ labelKey: 'ctl.restart', variant: 'ghost', onClick: () => { restart(); refresh(); } })),
    hint('hint.chain'), resetBtn('chain'));
  dlOnly();
}
function updateChain() {
  const st = S.chain, last = st.counts[st.counts.length - 1], tot = st.counts.reduce((a, b) => a + b, 0);
  measRows(ui.dl, [[t('m.gen'), String(st.counts.length - 1)], [t('m.fissions'), String(last)], [t('m.total'), String(tot)], [t('m.energy'), `≈ ${sci(tot * 200, 2)} MeV`]]);
}

/* ---------- Card 4 ---------- */
function buildFusion() {
  const st = S.fusion;
  controlsBody.append(
    seg(st, 'ctl.reaction', 'key', [{ value: 'dt', labelKey: 'fu.dt' }, { value: 'pn', labelKey: 'fu.pn' }], () => { st.anim = -1; }),
    createSlider({ labelKey: 'ctl.lgT', min: 6, max: 9, step: 0.1, value: st.lgT, decimals: 1, onInput: (v) => { st.lgT = v; st.anim = -1; refresh(); } }).root,
    btnRow(go(st, 'ctl.collide'), recordBtn(() => { st.rows.push({ key: st.key }); st.fb = null; refresh(); })), hint('hint.fusion'), resetBtn('fusion'));
  tableBlock(st);
}
function updateFusion() {
  const st = S.fusion, r = FUSION[st.key];
  const masses = { p: 'mp', n: 'mn', d: 'md', tr: 'mt', he4: 'mHe' };
  const used = [...new Set([r.a, r.b, ...r.prods])];
  measRows(ui.dl, [[t('m.T'), `${sci(10 ** st.lgT, 2)} K`], ...used.map((k) => [t(`m.${masses[k]}`), `${num(M[k], 5)} u`])]);
  renderTable(st, st.rows, ['col.reaction', 'col.dmf', 'col.Efu'], (row) => {
    const rr = FUSION[row.key];
    return el('tr', {}, [td(t(`fu.${row.key}`)),
      cell(st, row, 'd', rr.dm, 5, 0.00003, 'fb.dmfOk', 'fb.dmfWrong'),
      cell(st, row, 'E', rr.dm * U_MEV, 2, relTol(rr.dm * U_MEV, 0.01), 'fb.EfuOk', 'fb.EfuWrong', !calcDone(row, 'd'))]);
  });
}

/* ---------- Card 5 ---------- */
function buildWaste() {
  const st = S.waste;
  controlsBody.append(createSlider({ labelKey: 'ctl.lgt', min: 0, max: 6, step: 0.1, value: st.lgt, decimals: 1, onInput: (v) => { st.lgt = v; refresh(); } }).root, hint('hint.waste'), resetBtn('waste'));
  dlOnly();
}
function updateWaste() {
  const st = S.waste, tY = 10 ** st.lgt;
  measRows(ui.dl, [[t('m.t'), `${tY < 1000 ? num(tY, tY < 10 ? 1 : 0) : sci(tY, 2)} ${t('u.y')}`], [t('m.storage'), t('wa.storage')]]);
}

/* ---------- Card 6 ---------- */
function buildDose() {
  const st = S.dose;
  controlsBody.append(
    seg(st, 'ctl.rad', 'rad', ['gamma', 'beta', 'neutron', 'alpha'].map((v) => ({ value: v, labelKey: `ra.${v}` }))),
    createSlider({ labelKey: 'ctl.D', min: 0.001, max: 1, step: 0.001, value: st.D, unit: 'Gy', decimals: 3, onInput: (v) => { st.D = v; refresh(); } }).root,
    btnRow(recordBtn(() => { st.rows.push({ rad: st.rad, D: st.D }); st.fb = null; refresh(); })), hint('hint.dose'), resetBtn('dose'));
  tableBlock(st);
}
function updateDose() {
  const st = S.dose;
  measRows(ui.dl, [[t('m.QF'), String(QF[st.rad])], [t('m.Dg'), qty(st.D, 3, 'Gy')]]);
  renderTable(st, st.rows, ['col.rad', 'col.D', 'col.Drad', 'col.ED', 'col.rem'], (r) => {
    const ED = r.D * QF[r.rad];
    return el('tr', {}, [td(t(`ra.${r.rad}`)), td(num(r.D, 3)),
      cell(st, r, 'r', r.D * 100, 1, 0.051, 'fb.radOk', 'fb.radWrong'),
      cell(st, r, 'e', ED, 3, 0.0006, 'fb.EDOk', 'fb.EDWrong', !calcDone(r, 'r')),
      cell(st, r, 'm', ED * 100, 1, 0.051, 'fb.remOk', 'fb.remWrong', !calcDone(r, 'e'))]);
  });
}

/* ---------- Tab switching ---------- */
function buildTab(id) {
  controlsBody.replaceChildren();
  measuresBody.replaceChildren();
  ui = {};
  tableSig = '';
  ({ conservation: buildConservation, fission: buildFission, chain: buildChain, fusion: buildFusion, waste: buildWaste, dose: buildDose })[id]();
  shell?.refreshActivity();
  refresh();
}
function updateMeasures() {
  if (!shell || !ui.dl) return;
  ({ conservation: updateConservation, fission: updateFission, chain: updateChain, fusion: updateFusion, waste: updateWaste, dose: updateDose })[shell.tab]();
}
function refresh() { updateMeasures(); requestDraw(); }
function resetTab(id) { S[id] = initialState(id); if (id === 'chain') rs = 11; buildTab(id); }
onLangChange(() => { if (shell) buildTab(shell.tab); });

shell = initSim({
  strings,
  tabs: TABS.map((id) => ({ id, labelKey: `tab.${id}` })),
  initialTab: 'conservation',
  activityKey: (tab) => (tab === 'conservation' ? `act.conservation.${S.conservation.mode === 'am' ? 'am' : 'trans'}` : `act.${tab}`),
  onTab: buildTab,
});
shell.start();

if (DEBUG) window.__sim = { get S() { return S; } };
