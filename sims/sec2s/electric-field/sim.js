// Sec 2 S — Chapter 15: Coulomb's law, field of a point charge, superposition, lines and spectrum,
// uniform field, work of the electric force and electric potential energy.
import strings from './strings.js';
import { initSim, DEBUG } from '../../../shared/sim-shell.js';
import { t, onLangChange } from '../../../shared/i18n.js';
import { num, qty, sci } from '../../../shared/format.js';
import { createButton, createSegmented, createSlider, el } from '../../../shared/controls.js';
import { setupCanvas, cssVar, onThemeChange, roundRect, font, arrow } from '../../../shared/draw.js';
import { createLoop } from '../../../shared/loop.js';
import { label } from '../../../shared/figures.js';
import { calcCell, calcSig, calcDone } from '../../../shared/calc-cell.js';

const TAU2 = 2 * Math.PI;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const hyp = Math.hypot;
const DEG = Math.PI / 180;
const K = 9e9, E0 = 1.6e-19, GG = 6.67e-11, ME = 9.11e-31, MP = 1.67e-27, G = 9.8;
const snap = (x, s = 0.5) => Math.round(x / s) * s;
const r2 = (x) => Math.round(x * 100) / 100;

/* ================================================================
   Particles
   ================================================================ */
const PART = {
  proton: { qe: 1, key: 'p.proton', sym: 'p⁺' },
  electron: { qe: -1, key: 'p.electron', sym: 'e⁻' },
  he: { qe: 2, key: 'p.he', sym: 'He²⁺' },
  cu: { qe: 2, key: 'p.cu', sym: 'Cu²⁺' },
  so4: { qe: -2, key: 'p.so4', sym: 'SO₄²⁻' },
  q3e: { qe: -3, key: 'p.q3e', sym: '−3e' },
  custom: { qe: null, key: 'p.custom', sym: 'q' },
};
const chargeOf = (st) => (st.part === 'custom' ? st.qn * 1e-9 : PART[st.part].qe * E0);

/* ================================================================
   State
   ================================================================ */
function initialState(tab) {
  switch (tab) {
    case 'coulomb': return { sc: 'free', qA: 20, qB: -10, xA: 10, xB: 24, ph: 0, tr: 0, rows: [], fb: null };
    case 'field': return { sc: 'point', Q: 5, sign: 1, mx: 8, my: -4, q: 2, show: { u: true, map: false, q: false }, rows: [], fb: null };
    case 'superpos': return { sc: 'two', A: { x: -5, y: 0, q: 10 }, B: { x: 5, y: 0, q: -10 }, M: { x: 2, y: 5 }, cs: 'a', show: { par: true, lines: false, nul: false, qp: false }, rows: [], fb: null };
    case 'spectrum': return { sc: 'plates', on: false, sign: 1, show: { lines: false }, grains: null, rows: [], fb: null };
    case 'uniform': return { sc: 'uplates', U: 500, d: 5, part: 'proton', qn: 20, mx: 2, my: 0.5, show: { vecs: true, equi: false }, rows: [], fb: null };
    default: return { sc: 'wfree', U: 400, part: 'proton', path: 'straight', P: { x: 3, y: 2 }, Q: { x: 12, y: 7 }, u: 0, run: false, pre: 'ex16', Uc: 9, partC: 'electron', rows: [], fb: null };
  }
}
const TABS = ['coulomb', 'field', 'superpos', 'spectrum', 'uniform', 'work'];
let S = Object.fromEntries(TABS.map((k) => [k, initialState(k)]));

/* ================================================================
   Canvas and loop
   ================================================================ */
const HEIGHTS = { coulomb: 340, field: 400, superpos: 420, spectrum: 400, uniform: 400, work: 400 };
let shell;
let drawQueued = false;
let now = 0;
const canvas = document.getElementById('stage');
canvas.style.touchAction = 'none';
const view = setupCanvas(canvas, { width: 600, height: 340, maxHeightVh: () => (window.innerWidth < 880 ? 50 : 74), onResize: () => requestDraw() });
function requestDraw() { if (drawQueued) return; drawQueued = true; requestAnimationFrame(() => { drawQueued = false; draw(); }); }
onThemeChange(() => requestDraw());

const loop = createLoop({
  step(dt) {
    now += dt;
    if (!shell) return false;
    const tab = shell.tab, st = S[tab];
    if (tab === 'coulomb' && st.sc === 'spheres' && st.ph === 1) { st.tr += dt; if (st.tr >= 3) { st.ph = 2; refresh(); } }
    if (tab === 'spectrum') stepGrains(st, dt);
    if (tab === 'work' && st.run) { st.u = Math.min(1, st.u + dt / 3); if (st.u >= 1) st.run = false; }
    return true;
  },
  render() { draw(); updateMeasures(); },
});

/* ================================================================
   Drawing helpers
   ================================================================ */
const CMPX = 30; // 1 cm of the drawing for the vector scales
const C = { E: '#e07b00', EA: '#1f9e89', EB: '#b0469c', F: '#7b5bd6', W: '#2e8b57', pos: '#d6342c', neg: '#1f6fd1' };
function note(ctx, s, x, y, align = 'center', size = 11, color = cssVar('--muted'), weight = 700) { label(ctx, s, x, y, { size, weight, color, align, halo: color !== '#fff' }); }
function vec(ctx, x, y, dx, dy, color, name, width = 2.6) {
  if (hyp(dx, dy) < 2) return;
  ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = width;
  arrow(ctx, x, y, x + dx, y + dy, 9);
  if (name) { const L = hyp(dx, dy); note(ctx, name, x + dx + (dx / L) * 14, y + dy + (dy / L) * 14, 'center', 12, color, 800); }
}
function dashed(ctx, x1, y1, x2, y2, color = cssVar('--muted'), w = 1.2) {
  ctx.strokeStyle = color; ctx.lineWidth = w; ctx.setLineDash([5, 4]);
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); ctx.setLineDash([]);
}
function dimLine(ctx, x1, y1, x2, y2, txt, color = cssVar('--text'), off = 12) {
  ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = 1.3;
  const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
  if (hyp(x2 - x1, y2 - y1) > 14) { arrow(ctx, mx, my, x1, y1, 6); arrow(ctx, mx, my, x2, y2, 6); }
  const L = hyp(x2 - x1, y2 - y1) || 1, nx = -(y2 - y1) / L, ny = (x2 - x1) / L;
  note(ctx, txt, mx + nx * off, my + ny * off, 'center', 11, color);
}
function charge(ctx, x, y, q, name, r = 13, unknown = false) {
  const col = unknown ? '#8a8f96' : q > 0 ? C.pos : q < 0 ? C.neg : '#8a8f96';
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r);
  g.addColorStop(0, '#fff'); g.addColorStop(0.35, col); g.addColorStop(1, col);
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU2); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.font = font(r > 10 ? 15 : 11, 800); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(unknown ? '?' : q > 0 ? '+' : q < 0 ? '−' : '0', x, y + 1);
  if (name) note(ctx, name, x, y - r - 11, 'center', 12, cssVar('--text'), 800);
}
function pointM(ctx, x, y, name = 'M') {
  ctx.strokeStyle = cssVar('--text'); ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x - 6, y - 6); ctx.lineTo(x + 6, y + 6); ctx.moveTo(x + 6, y - 6); ctx.lineTo(x - 6, y + 6); ctx.stroke();
  if (name) note(ctx, name, x - 12, y + 14, 'center', 12, cssVar('--text'), 800);
}
// "nice" scale value s such that the longest vector is about `target` px long: 1 cm (30 px) ↔ s
function niceScale(maxV, target = 100) {
  if (!(maxV > 0)) return 1;
  const raw = (maxV * CMPX) / target, e = Math.floor(Math.log10(raw)), f = raw / 10 ** e;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * 10 ** e;
}
const scaleTxt = (s, unit) => t('scale', { s: `${sci(s, 1)} ${unit}` });
function sciQ(x, unit, sig = 3) { return `${sci(x, sig)} ${unit}`; }

// field of point charges (px coordinates, arbitrary units); dim 3 → 1/r², dim 2 → 1/r (line charges of the 2-D spectrum)
function fieldAt(chs, x, y, dim = 3) {
  let ex = 0, ey = 0;
  for (const c of chs) {
    const dx = x - c.x, dy = y - c.y, r = Math.max(hyp(dx, dy), 1);
    const f = c.q / r ** dim;
    ex += f * dx; ey += f * dy;
  }
  return [ex, ey];
}
function traceLine(chs, x, y, dir, dim, box, stopR = 11) {
  const pts = [[x, y]];
  let end = null;
  for (let i = 0; i < 900; i++) {
    const [ex, ey] = fieldAt(chs, x, y, dim), L = hyp(ex, ey);
    if (L === 0) break;
    x += (dir * 3 * ex) / L; y += (dir * 3 * ey) / L;
    pts.push([x, y]);
    if (x < box[0] || x > box[2] || y < box[1] || y > box[3]) break;
    const hit = chs.find((c) => hyp(x - c.x, y - c.y) < stopR && (dir > 0 ? c.q < 0 : c.q > 0));
    if (hit) { end = hit; break; }
  }
  return { pts, end, dir };
}
function fieldLines(chs, dim, box, perUnit) {
  const qmax = Math.max(...chs.map((c) => Math.abs(c.q)));
  const lines = [];
  for (const c of chs) {
    if (c.q === 0) continue;
    const n = Math.max(4, Math.round((perUnit * Math.abs(c.q)) / qmax)), dir = c.q > 0 ? 1 : -1;
    for (let i = 0; i < n; i++) {
      const a = (i + 0.5) * (TAU2 / n);
      const ln = traceLine(chs, c.x + 13 * Math.cos(a), c.y + 13 * Math.sin(a), dir, dim, box);
      if (dir < 0 && ln.end && ln.end.q > 0) continue; // already drawn from the positive charge
      lines.push(ln);
    }
  }
  return lines;
}
function drawLines(ctx, lines, color = 'rgba(224,123,0,0.55)') {
  ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = 1.4;
  for (const ln of lines) {
    if (ln.pts.length < 3) continue;
    ctx.beginPath(); ln.pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke();
    const k = Math.min(ln.pts.length - 2, Math.max(1, Math.floor(ln.pts.length * 0.4)));
    const [x1, y1] = ln.pts[k], [x2, y2] = ln.pts[k + 1], dx = (x2 - x1) * ln.dir, dy = (y2 - y1) * ln.dir, L = hyp(dx, dy) || 1;
    const ux = dx / L, uy = dy / L, cx = (x1 + x2) / 2, cy = (y1 + y2) / 2;
    ctx.beginPath(); ctx.moveTo(cx + ux * 6, cy + uy * 6); ctx.lineTo(cx - ux * 4 - uy * 4, cy - uy * 4 + ux * 4); ctx.lineTo(cx - ux * 4 + uy * 4, cy - uy * 4 - ux * 4); ctx.closePath(); ctx.fill();
  }
}

function draw() {
  if (!shell) return;
  const tab = shell.tab;
  if (view.height !== HEIGHTS[tab]) view.setLogicalSize(600, HEIGHTS[tab]);
  const ctx = view.begin();
  ctx.fillStyle = cssVar('--scene-bg');
  roundRect(ctx, 0, 0, 600, HEIGHTS[tab], 14);
  ctx.fill();
  ({ coulomb: drawCoulomb, field: drawField, superpos: drawSuper, spectrum: drawSpectrum, uniform: drawUniform, work: drawWork })[tab](ctx, S[tab]);
}

/* ---------- Coulomb ---------- */
const CL = { y: 170, k: 15, x0: 15 };
const clX = (x) => CL.x0 + x * CL.k;
function coulombF(st) { const r = Math.abs(st.xB - st.xA) / 100; return (K * Math.abs(st.qA * st.qB) * 1e-18) / (r * r); }
function drawCoulomb(ctx, st) {
  if (st.sc === 'free') {
    const xa = clX(st.xA), xb = clX(st.xB), F = coulombF(st), s = niceScale(F, 110), L = (F / s) * CMPX;
    ctx.strokeStyle = cssVar('--border'); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(10, CL.y); ctx.lineTo(590, CL.y); ctx.stroke();
    const sAB = Math.sign(xb - xa) || 1, rep = st.qA * st.qB > 0;
    if (F > 0) {
      vec(ctx, xb, CL.y, sAB * (rep ? 1 : -1) * L, 0, C.F, '', 3);
      vec(ctx, xa, CL.y, -sAB * (rep ? 1 : -1) * L, 0, C.F, '', 3);
      note(ctx, 'F(A→B)', xb + sAB * (rep ? 1 : -1) * L * 0.6, CL.y + 24, 'center', 12, C.F, 800);
      note(ctx, 'F(B→A)', xa - sAB * (rep ? 1 : -1) * L * 0.6, CL.y + 24, 'center', 12, C.F, 800);
    }
    charge(ctx, xa, CL.y, st.qA, `A (${num(st.qA, 0)} nC)`);
    charge(ctx, xb, CL.y, st.qB, `B (${num(st.qB, 0)} nC)`);
    dimLine(ctx, xa, CL.y + 50, xb, CL.y + 50, `r = ${qty(Math.abs(st.xB - st.xA), 1, 'cm')}`, cssVar('--text'), sAB * 14);
    // ruler
    ctx.strokeStyle = cssVar('--muted'); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(CL.x0, 290); ctx.lineTo(clX(38), 290); ctx.stroke();
    ctx.font = font(9, 600); ctx.fillStyle = cssVar('--muted'); ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    for (let c = 0; c <= 38; c++) { const x = clX(c); ctx.beginPath(); ctx.moveTo(x, 290); ctx.lineTo(x, c % 5 ? 294 : 299); ctx.stroke(); if (c % 5 === 0) ctx.fillText(String(c), x, 301); }
    note(ctx, 'cm', clX(38) + 4, 306, 'left', 9);
    if (F > 0) note(ctx, scaleTxt(s, 'N'), 590, 20, 'right', 11, C.F);
    return;
  }
  if (st.sc === 'hyd') {
    const xp = 200, xe = 400, y = 170;
    ctx.strokeStyle = 'rgba(31,111,209,0.25)'; ctx.setLineDash([4, 4]); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(xp, y, xe - xp, 0, TAU2); ctx.stroke(); ctx.setLineDash([]);
    const Fe = (K * E0 * E0) / (5e-11) ** 2, s = niceScale(Fe, 90), L = (Fe / s) * CMPX;
    vec(ctx, xe, y, -L, 0, C.F, 'F_e', 3); vec(ctx, xp, y, L, 0, C.F, 'F_e', 3);
    charge(ctx, xp, y, 1, 'p', 16); charge(ctx, xe, y, -1, 'e', 9);
    dimLine(ctx, xp, y + 40, xe, y + 40, 'r = 50 pm', cssVar('--text'), 14);
    note(ctx, scaleTxt(s, 'N'), 590, 20, 'right', 11, C.F);
    note(ctx, t('m.hydNote'), 300, 290, 'center', 11, cssVar('--muted'));
    return;
  }
  // two spheres (Exercise 20): before 1 m apart, contact, after 0.5 m apart; 1 m ↔ 400 px
  const y = 170, R = 20;
  let x1, x2;
  if (st.ph === 0) { x1 = 100; x2 = 500; } else if (st.ph === 2) { x1 = 200; x2 = 400; } else {
    const t1 = st.tr;
    if (t1 < 1.2) { const u = t1 / 1.2; x1 = 100 + (300 - R - 100) * u; x2 = 500 - (500 - 300 - R) * u; } else if (t1 < 1.8) { x1 = 300 - R; x2 = 300 + R; } else { const u = (t1 - 1.8) / 1.2; x1 = 280 - 80 * u; x2 = 320 + 80 * u; }
  }
  const touching = st.ph === 1 && st.tr >= 1.2 && st.tr < 1.8;
  for (const [x, nm] of [[x1, '1'], [x2, '2']]) {
    const g = ctx.createRadialGradient(x - 7, y - 7, 2, x, y, R);
    g.addColorStop(0, '#fff'); g.addColorStop(1, '#9aa0a8'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, R, 0, TAU2); ctx.fill();
    ctx.fillStyle = '#5a6068'; ctx.fillRect(x - 2, y + R, 4, 50); ctx.fillRect(x - 16, y + R + 50, 32, 6);
    note(ctx, st.ph === 2 ? `q′ = ?` : `q${nm === '1' ? '₁' : '₂'} = ?`, x, y - R - 14, 'center', 12, cssVar('--text'), 800);
  }
  if (touching) { ctx.strokeStyle = '#ffd54a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(300, y, 8, 0, TAU2); ctx.stroke(); }
  if (st.ph !== 1) {
    const F = st.ph === 0 ? 0.027 : 0.036, s = 0.01, L = (F / s) * CMPX, att = st.ph === 0;
    vec(ctx, x1, y, (att ? 1 : -1) * L, 0, C.F, '', 3); vec(ctx, x2, y, (att ? -1 : 1) * L, 0, C.F, '', 3);
    note(ctx, `${att ? 'F' : 'F′'} = ${qty(F, 3, 'N')}`, 300, y - 60, 'center', 13, C.F, 800);
    note(ctx, scaleTxt(s, 'N'), 590, 20, 'right', 11, C.F);
    dimLine(ctx, x1, y + 100, x2, y + 100, st.ph === 0 ? 'd = 1 m' : 'd′ = 50 cm', cssVar('--text'), 14);
    pointM(ctx, 300, y, 'I');
  }
  note(ctx, t(st.ph === 0 ? 'sph.before' : st.ph === 1 ? 'sph.touch' : 'sph.after'), 300, 318, 'center', 12, cssVar('--text'));
}

/* ---------- field of a point charge ---------- */
const FD = { ox: 300, oy: 200, k: 20 };
const fdPx = (x, y) => [FD.ox + x * FD.k, FD.oy - y * FD.k];
const fieldQ = (st) => (st.sc === 'ex9' ? 4 * st.sign : st.Q);
function drawField(ctx, st) {
  const Q = fieldQ(st), [mx, my] = fdPx(st.mx, st.my), r = hyp(st.mx, st.my), E = (K * Math.abs(Q) * 1e-9) / (r / 100) ** 2;
  const s = niceScale(E, 100), ux = (mx - FD.ox) / (r * FD.k), uy = (my - FD.oy) / (r * FD.k), sg = Math.sign(Q);
  if (st.show.map && Q !== 0) {
    for (let gx = 30; gx < 600; gx += 45) for (let gy = 25; gy < 400; gy += 45) {
      const dx = (gx - FD.ox) / FD.k, dy = (FD.oy - gy) / FD.k, rr = hyp(dx, dy);
      if (rr < 1.2) continue;
      const Eg = (K * Math.abs(Q) * 1e-9) / (rr / 100) ** 2, L = Math.min(38, (Eg / s) * CMPX);
      vec(ctx, gx, gy, ((sg * (gx - FD.ox)) / (rr * FD.k)) * L, ((sg * (gy - FD.oy)) / (rr * FD.k)) * L, 'rgba(224,123,0,0.35)', '', 1.6);
    }
  }
  dashed(ctx, FD.ox, FD.oy, mx, my, cssVar('--muted'));
  charge(ctx, FD.ox, FD.oy, Q, `O (Q = ${num(Q, 0)} nC)`, 15);
  if (st.show.u) { vec(ctx, FD.ox + ux * 22, FD.oy + uy * 22, ux * 34, uy * 34, cssVar('--text'), 'u', 2); }
  pointM(ctx, mx, my);
  if (Q !== 0) vec(ctx, mx, my, sg * ux * (E / s) * CMPX, sg * uy * (E / s) * CMPX, C.E, 'E', 3);
  note(ctx, `r = ${qty(r, 2, 'cm')}`, (FD.ox + mx) / 2 + 14 * uy, (FD.oy + my) / 2 - 14 * ux, 'center', 11, cssVar('--text'));
  note(ctx, scaleTxt(s, 'V/m'), 590, 18, 'right', 11, C.E);
  if (st.show.q && st.sc === 'point' && st.q !== 0) {
    const F = Math.abs(st.q) * 1e-9 * E, sF = niceScale(F, 70), d = Math.sign(st.q) * sg;
    charge(ctx, mx, my, st.q, '', 8);
    vec(ctx, mx, my, d * ux * (F / sF) * CMPX, d * uy * (F / sF) * CMPX, C.F, 'F', 3);
    note(ctx, scaleTxt(sF, 'N'), 590, 36, 'right', 11, C.F);
  }
  // cm grid marks
  ctx.fillStyle = cssVar('--muted'); ctx.font = font(9, 600); ctx.textAlign = 'center'; ctx.textBaseline = 'top';
  for (let c = -14; c <= 14; c += 2) { const x = FD.ox + c * FD.k; ctx.fillRect(x, 392, 1, 6); if (c % 4 === 0) ctx.fillText(String(c), x, 380); }
}

/* ---------- superposition ---------- */
const SP = { ox: 300, oy: 215, k: 20 };
const spPx = (p) => [SP.ox + p.x * SP.k, SP.oy - p.y * SP.k];
function spCharges(st) {
  if (st.sc === 'fig1518') return { A: { x: -5, y: 0, q: 10 }, B: { x: 5, y: 0, q: 10 }, M: { x: 0, y: st.cs === 'a' ? 0 : st.cs === 'b' ? 4 : -4 } };
  if (st.sc === 'ex19') return { A: { x: -5, y: 0, q: -20 }, B: { x: 5, y: 0, q: 40 }, M: { x: 1.4, y: 4.8 } };
  return { A: st.A, B: st.B, M: st.M };
}
function fieldOf(c, M) { // SI vector at M from charge c (positions in cm, q in nC)
  const dx = (M.x - c.x) / 100, dy = (M.y - c.y) / 100, r = Math.max(hyp(dx, dy), 1e-4), f = (K * c.q * 1e-9) / (r * r * r);
  return [f * dx, f * dy, Math.abs(f) * r, r * 100];
}
function nullPoint(A, B) {
  const d = hyp(B.x - A.x, B.y - A.y), a = Math.sqrt(Math.abs(A.q)), b = Math.sqrt(Math.abs(B.q));
  if (A.q === 0 || B.q === 0 || d === 0) return null;
  let s;
  if (A.q * B.q > 0) s = (d * a) / (a + b);
  else if (Math.abs(a - b) < 1e-9) return null;
  else s = a < b ? (-d * a) / (b - a) : (d * a) / (a - b);
  return { s, d, between: A.q * B.q > 0, x: A.x + ((B.x - A.x) * s) / d, y: A.y + ((B.y - A.y) * s) / d };
}
let linesCache = { key: '', lines: [] };
function drawSuper(ctx, st) {
  const { A, B, M } = spCharges(st), H = HEIGHTS.superpos;
  const [ax, ay] = spPx(A), [bx, by] = spPx(B), [mx, my] = spPx(M);
  if (st.show.lines) {
    const key = JSON.stringify([A, B]);
    if (key !== linesCache.key) linesCache = { key, lines: fieldLines([{ x: ax, y: ay, q: A.q }, { x: bx, y: by, q: B.q }], 3, [0, 0, 600, H], 14) };
    drawLines(ctx, linesCache.lines);
  }
  if (st.sc === 'ex152' || st.sc === 'q152' || st.sc === 'fig1518') { // perpendicular bisector
    dashed(ctx, (ax + bx) / 2, 10, (ax + bx) / 2, H - 10, 'rgba(0,0,0,0.2)');
  }
  dashed(ctx, ax, ay, bx, by, 'rgba(0,0,0,0.25)');
  const [eax, eay, EA] = fieldOf(A, M), [ebx, eby, EB] = fieldOf(B, M), ex = eax + ebx, ey = eay + eby, E = hyp(ex, ey);
  const s = niceScale(Math.max(EA, EB, E), 110), k = CMPX / s;
  dashed(ctx, ax, ay, mx, my, 'rgba(0,0,0,0.15)'); dashed(ctx, bx, by, mx, my, 'rgba(0,0,0,0.15)');
  charge(ctx, ax, ay, A.q, `${st.sc === 'ex19' || st.sc === 'null' ? 'q₁' : 'A'} (${num(A.q, 0)} nC)`);
  charge(ctx, bx, by, B.q, `${st.sc === 'ex19' || st.sc === 'null' ? 'q₂' : 'B'} (${num(B.q, 0)} nC)`);
  pointM(ctx, mx, my, st.sc === 'ex19' ? 'A' : 'M');
  if (st.show.par && EA > 0 && EB > 0) {
    dashed(ctx, mx + eax * k, my - eay * k, mx + ex * k, my - ey * k, 'rgba(0,0,0,0.35)');
    dashed(ctx, mx + ebx * k, my - eby * k, mx + ex * k, my - ey * k, 'rgba(0,0,0,0.35)');
  }
  vec(ctx, mx, my, eax * k, -eay * k, C.EA, st.sc === 'ex19' ? 'E₁' : 'E_A', 2.4);
  vec(ctx, mx, my, ebx * k, -eby * k, C.EB, st.sc === 'ex19' ? 'E₂' : 'E_B', 2.4);
  vec(ctx, mx, my, ex * k, -ey * k, C.E, 'E', 3.2);
  if (E < 1e-6 * Math.max(EA, 1)) note(ctx, 'E = 0', mx + 30, my - 16, 'left', 12, C.E, 800);
  if (st.show.qp && E > 0) {
    const L = Math.max(40, Math.min(90, E * k));
    charge(ctx, mx, my, -1, '', 7);
    vec(ctx, mx, my, (-ex / E) * L, (ey / E) * L, C.F, 'F′', 3);
  }
  if (st.show.nul) {
    const n = nullPoint(A, B);
    if (n) { const [nx, ny] = spPx(n); ctx.strokeStyle = '#d6342c'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(nx, ny, 7, 0, TAU2); ctx.stroke(); note(ctx, 'E = 0', nx, ny + 20, 'center', 12, '#d6342c', 800); }
  }
  note(ctx, scaleTxt(s, 'V/m'), 590, 18, 'right', 11, C.E);
  if (st.sc === 'ex19') { note(ctx, '8 cm', (ax + mx) / 2 - 14, (ay + my) / 2, 'right', 11, cssVar('--text')); note(ctx, '6 cm', (bx + mx) / 2 + 14, (by + my) / 2, 'left', 11, cssVar('--text')); note(ctx, '10 cm', (ax + bx) / 2, ay + 18, 'center', 11, cssVar('--text')); }
}

/* ---------- lines and spectrum ---------- */
const DISH = { x: 30, y: 30, w: 540, h: 340 };
function specElectrodes(st) {
  switch (st.sc) {
    case 'plates': {
      const ch = [];
      for (let i = 0; i <= 24; i++) { const y = 95 + (i * 210) / 24; ch.push({ x: 200, y, q: 1 }, { x: 400, y, q: -1 }); }
      return ch;
    }
    case 'rod': return [{ x: 300, y: 200, q: 1 }];
    case 'pair': return [{ x: 200, y: 200, q: 1 }, { x: 400, y: 200, q: -1 }];
    case 'same': return [{ x: 200, y: 200, q: 1 }, { x: 400, y: 200, q: 1 }];
    default: return [{ x: 300, y: 200, q: st.sign }];
  }
}
function seeded(n) { let s = n; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; }
function makeGrains(st) {
  const rnd = seeded(12345), chs = specElectrodes(st), out = [];
  while (out.length < 950) {
    const x = DISH.x + 8 + rnd() * (DISH.w - 16), y = DISH.y + 8 + rnd() * (DISH.h - 16);
    if (st.sc === 'plates' && (Math.abs(x - 200) < 9 || Math.abs(x - 400) < 9) && y > 85 && y < 315) continue;
    if (st.sc !== 'plates' && chs.some((c) => hyp(x - c.x, y - c.y) < 16)) continue;
    const [ex, ey] = fieldAt(chs, x, y, 2), L = hyp(ex, ey);
    out.push({ x, y, a: rnd() * Math.PI, tgt: Math.atan2(ey, ex), w: L });
  }
  const ws = out.map((g) => g.w).sort((a, b) => a - b), wmed = ws[ws.length >> 1] || 1;
  out.forEach((g) => { g.w = Math.min(1, (g.w / wmed) * 0.8); });
  return out;
}
function stepGrains(st, dt) {
  if (!st.on || !st.grains) return;
  for (const g of st.grains) {
    let d = ((g.tgt - g.a) % Math.PI + Math.PI) % Math.PI; if (d > Math.PI / 2) d -= Math.PI;
    g.a += d * Math.min(1, dt * 2.2 * (0.1 + g.w));
  }
}
let specCache = { key: '', lines: [] };
function drawSpectrum(ctx, st) {
  // dish of castor oil
  ctx.fillStyle = '#d7b45a'; roundRect(ctx, DISH.x - 8, DISH.y - 8, DISH.w + 16, DISH.h + 16, 18); ctx.fill();
  ctx.fillStyle = '#ecd28a'; roundRect(ctx, DISH.x, DISH.y, DISH.w, DISH.h, 12); ctx.fill();
  const chs = specElectrodes(st);
  if (st.sc !== 'single') {
    if (!st.grains) st.grains = makeGrains(st);
    ctx.strokeStyle = '#fffaf0'; ctx.lineWidth = 2; ctx.lineCap = 'round';
    ctx.beginPath();
    for (const g of st.grains) { const c = Math.cos(g.a) * 4, s = Math.sin(g.a) * 4; ctx.moveTo(g.x - c, g.y - s); ctx.lineTo(g.x + c, g.y + s); }
    ctx.stroke(); ctx.lineCap = 'butt';
  }
  if (st.show.lines || st.sc === 'single') {
    const key = st.sc + st.sign;
    if (key !== specCache.key) {
      const src = st.sc === 'plates' ? chs : chs;
      let lines;
      if (st.sc === 'plates') {
        lines = [];
        for (let i = 0; i < 12; i++) { const y = 100 + (i + 0.5) * (200 / 12); lines.push(traceLine(src, 210, y, 1, 2, [DISH.x, DISH.y, DISH.x + DISH.w, DISH.y + DISH.h], 9)); }
      } else lines = fieldLines(src, 2, [DISH.x, DISH.y, DISH.x + DISH.w, DISH.y + DISH.h], st.sc === 'single' ? 16 : 18);
      specCache = { key, lines };
    }
    drawLines(ctx, specCache.lines, st.sc === 'single' ? 'rgba(224,123,0,0.85)' : 'rgba(180,70,0,0.75)');
  }
  // electrodes
  if (st.sc === 'plates') {
    for (const [x, q] of [[200, 1], [400, -1]]) {
      ctx.fillStyle = '#8a8f96'; ctx.fillRect(x - 5, 85, 10, 230);
      note(ctx, q > 0 ? '+' : '−', x, 70, 'center', 18, q > 0 ? C.pos : C.neg, 900);
      ctx.strokeStyle = '#444'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x, 85); ctx.lineTo(x, 40); ctx.lineTo(300 + (q > 0 ? -40 : 40), 40); ctx.stroke();
    }
    ctx.fillStyle = st.on ? '#2e8b57' : '#5a6068'; roundRect(ctx, 255, 14, 90, 36, 6); ctx.fill();
    note(ctx, `HT ${t(st.on ? 'volt.on' : 'volt.off')}`, 300, 32, 'center', 10, '#fff');
  } else if (st.sc !== 'single') {
    for (const c of chs) charge(ctx, c.x, c.y, st.on || st.sc === 'single' ? c.q : 0, '', 10);
    if (st.sc === 'rod') { ctx.strokeStyle = '#444'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(300, 190); ctx.lineTo(300, 14); ctx.stroke(); note(ctx, t('sc.rod').split(' (')[0], 310, 20, 'left', 10, cssVar('--text')); }
  } else charge(ctx, 300, 200, st.sign, '', 14);
}

/* ---------- uniform field ---------- */
const UF = { x1: 80, x2: 520, cy: 205, k: 30 };
function ufE(st) { return st.sc === 'ex8' ? 2e4 : st.sc === 'ex11' ? 200 : st.U / (st.d / 100); }
function ufGap(st) { const d = st.sc === 'uplates' ? st.d : 5; return [UF.cy - (d * UF.k) / 2, UF.cy + (d * UF.k) / 2, d]; }
function drawUniform(ctx, st) {
  if (st.sc === 'ex24') {
    // proton between horizontal plates, the lower plate positive (E upward)
    for (const [y, q] of [[80, -1], [330, 1]]) { ctx.fillStyle = '#8a8f96'; ctx.fillRect(UF.x1, y - 5, UF.x2 - UF.x1, 10); note(ctx, q > 0 ? '+' : '−', UF.x1 - 16, y, 'center', 18, q > 0 ? C.pos : C.neg, 900); }
    for (let x = 120; x < 520; x += 80) vec(ctx, x, 300, 0, -190, 'rgba(224,123,0,0.35)', '', 1.6);
    note(ctx, 'E', 132, 110, 'left', 13, C.E, 800);
    charge(ctx, 300, 205, 1, 'p', 10);
    vec(ctx, 300, 215, 0, 70, '#2e8b57', 'm g', 3); vec(ctx, 300, 195, 0, -70, C.F, 'F = e E', 3);
    note(ctx, `m g = ${sciQ(MP * G, 'N')}`, 590, 20, 'right', 12, '#2e8b57', 800);
    return;
  }
  const [yA, yB, d] = ufGap(st), E = ufE(st), U = st.sc === 'uplates' ? st.U : E * d / 100, down = U >= 0;
  for (const [y, nm, top] of [[yA, 'A', true], [yB, 'B', false]]) {
    ctx.fillStyle = '#8a8f96'; ctx.fillRect(UF.x1, y + (top ? -10 : 0), UF.x2 - UF.x1, 10);
    const pos = (top && down) || (!top && !down);
    note(ctx, `${nm} ${U === 0 ? '' : pos ? '+' : '−'}`, UF.x1 - 20, y + (top ? -5 : 5), 'center', 14, U === 0 ? cssVar('--text') : pos ? C.pos : C.neg, 900);
  }
  // generator
  ctx.strokeStyle = '#444'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(UF.x2, yA - 5); ctx.lineTo(560, yA - 5); ctx.lineTo(560, yB + 5); ctx.lineTo(UF.x2, yB + 5); ctx.stroke();
  ctx.fillStyle = cssVar('--scene-bg'); ctx.fillRect(545, UF.cy - 22, 30, 44); ctx.strokeRect(545, UF.cy - 22, 30, 44);
  note(ctx, `${num(U, 0)} V`, 560, UF.cy, 'center', 10, cssVar('--text'), 800);
  if (st.show.equi && U !== 0) {
    for (let i = 1; i < 4; i++) { const y = yA + ((yB - yA) * i) / 4; dashed(ctx, UF.x1, y, UF.x2, y, 'rgba(46,139,87,0.6)'); note(ctx, `${num(U * (1 - i / 4), 0)} V`, UF.x1 + 6, y - 8, 'left', 10, '#2e8b57'); }
    note(ctx, `V_B = 0`, UF.x1 + 6, yB - 10, 'left', 10, '#2e8b57');
  }
  const s = niceScale(Math.abs(E), Math.min(70, (yB - yA) * 0.7)), L = (Math.abs(E) / s) * CMPX * (down ? 1 : -1);
  if (st.show.vecs && E !== 0) for (let x = 130; x < 500; x += 90) for (const f of [0.3, 0.7]) { const y0 = yA + (yB - yA) * f - L / 2; vec(ctx, x, y0, 0, L, 'rgba(224,123,0,0.5)', '', 2); }
  note(ctx, scaleTxt(s, 'V/m'), 590, 16, 'right', 11, C.E);
  const mx = UF.x1 + 40 + st.mx * UF.k, my = yA + (yB - yA) * st.my;
  const q = chargeOf(st), F = Math.abs(q) * Math.abs(E);
  if (E !== 0 && q !== 0) {
    const sF = niceScale(F, 70), dir = Math.sign(q) * (down ? 1 : -1);
    vec(ctx, mx, my, 0, dir * (F / sF) * CMPX, C.F, 'F', 3.2);
    note(ctx, scaleTxt(sF, 'N'), 590, 34, 'right', 11, C.F);
  }
  if (E !== 0) vec(ctx, mx + 22, my - L / 2, 0, L, C.E, 'E', 2.6);
  charge(ctx, mx, my, Math.sign(q), PART[st.part].sym, 10);
  dimLine(ctx, UF.x2 - 30, yA, UF.x2 - 30, yB, `d = ${qty(d, 1, 'cm')}`, cssVar('--text'), -16);
}

/* ---------- work and potential energy ---------- */
const WK = { xA: 60, xB: 540, y0: 360, k: 30, d: 16 };
const wkPx = (p) => [WK.xA + p.x * WK.k, WK.y0 - p.y * WK.k];
function pathPt(st, P, Q, u) {
  if (st.path === 'straight') return { x: P.x + (Q.x - P.x) * u, y: P.y + (Q.y - P.y) * u };
  if (st.path === 'broken') {
    const Cx = clamp((P.x + Q.x) / 2 + 4, 0.5, 15.5), Cy = clamp(Math.max(P.y, Q.y) + 2.5, 0.5, 10.5);
    if (u < 0.5) { const v = u * 2; return { x: P.x + (Cx - P.x) * v, y: P.y + (Cy - P.y) * v }; }
    const v = (u - 0.5) * 2; return { x: Cx + (Q.x - Cx) * v, y: Cy + (Q.y - Cy) * v };
  }
  const Cx = clamp((P.x + Q.x) / 2 - 6, 0.5, 15.5), Cy = clamp(Math.min(P.y, Q.y) - 1, 0.3, 10.5);
  return { x: (1 - u) ** 2 * P.x + 2 * (1 - u) * u * Cx + u * u * Q.x, y: (1 - u) ** 2 * P.y + 2 * (1 - u) * u * Cy + u * u * Q.y };
}
// ex15: metres, E = 2000 i
const X15 = { ox: 70, oy: 370, k: 45 };
const x15Px = (p) => [X15.ox + p.x * X15.k, X15.oy - p.y * X15.k];
function workData(st) {
  if (st.sc === 'ex15') {
    const P = { x: 4, y: 6 }, Q = { x: 1, y: 1 }, E = 2000, q = -E0, Vpq = E * (Q.x - P.x);
    const cur = pathPt(st, P, Q, st.u);
    return { P, Q, E, q, Vpq, W: q * Vpq, Wrun: q * E * (cur.x - P.x), cur, qe: -1 };
  }
  if (st.sc === 'cross') {
    const qe = PART[st.partC].qe, E = st.Uc / (WK.d / 100), P = { x: 0.4, y: 5 }, Q = { x: 15.6, y: 5 };
    const cur = { x: P.x + (Q.x - P.x) * st.u, y: 5 };
    return { P, Q, E, q: qe * E0, qe, Vpq: st.Uc, W: qe * E0 * st.Uc, Wrun: qe * E0 * st.Uc * st.u, cur };
  }
  const qe = PART[st.part].qe, E = st.U / (WK.d / 100), Vpq = E * ((st.Q.x - st.P.x) / 100);
  const cur = pathPt(st, st.P, st.Q, st.u);
  return { P: st.P, Q: st.Q, E, q: qe * E0, qe, Vpq, W: qe * E0 * Vpq, Wrun: qe * E0 * E * ((cur.x - st.P.x) / 100), cur };
}
function drawWork(ctx, st) {
  const wd = workData(st);
  if (st.sc === 'ex15') {
    ctx.strokeStyle = 'rgba(0,0,0,0.08)'; ctx.lineWidth = 1;
    for (let i = 0; i <= 7; i++) { const [x] = x15Px({ x: i, y: 0 }), [, y] = x15Px({ x: 0, y: i }); ctx.beginPath(); ctx.moveTo(x, X15.oy); ctx.lineTo(x, X15.oy - 7 * X15.k); ctx.moveTo(X15.ox, y); ctx.lineTo(X15.ox + 7 * X15.k, y); ctx.stroke(); }
    ctx.strokeStyle = cssVar('--text'); ctx.fillStyle = cssVar('--text'); ctx.lineWidth = 1.4;
    arrow(ctx, X15.ox, X15.oy, X15.ox + 7.4 * X15.k, X15.oy, 7); arrow(ctx, X15.ox, X15.oy, X15.ox, X15.oy - 7.4 * X15.k, 7);
    ctx.font = font(10, 600); ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    for (let i = 1; i <= 7; i++) { ctx.fillText(String(i), X15.ox + i * X15.k, X15.oy + 4); ctx.textAlign = 'right'; ctx.fillText(String(i), X15.ox - 5, X15.oy - i * X15.k - 6); ctx.textAlign = 'center'; }
    note(ctx, 'x (m)', X15.ox + 7.4 * X15.k, X15.oy - 14, 'center', 11, cssVar('--text')); note(ctx, 'y (m)', X15.ox + 24, X15.oy - 7.4 * X15.k, 'left', 11, cssVar('--text'));
    for (let i = 0; i < 4; i++) vec(ctx, 420, 70 + i * 80, 120, 0, 'rgba(224,123,0,0.45)', '', 1.8);
    note(ctx, 'E = 2000 i (V/m)', 480, 50, 'center', 12, C.E, 800);
    const [px, py] = x15Px(wd.P), [qx, qy] = x15Px(wd.Q);
    drawPath(ctx, st, wd.P, wd.Q, x15Px);
    pointM(ctx, px, py, 'M'); pointM(ctx, qx, qy, 'N');
    const [cx, cy] = x15Px(wd.cur); charge(ctx, cx, cy, -1, '', 8);
    vec(ctx, cx, cy, -40, 0, C.F, 'F', 2.6);
    return;
  }
  // plates A (left) and B (right), field along +x if V_AB > 0
  const U = st.sc === 'cross' ? st.Uc : st.U;
  for (const [x, nm, left] of [[WK.xA, 'A', true], [WK.xB, 'B', false]]) {
    ctx.fillStyle = '#8a8f96'; ctx.fillRect(x + (left ? -10 : 0), 40, 10, 330);
    const pos = (left && U > 0) || (!left && U < 0);
    note(ctx, `${nm} ${U === 0 ? '' : pos ? '+' : '−'}`, x + (left ? -5 : 5), 26, 'center', 14, U === 0 ? cssVar('--text') : pos ? C.pos : C.neg, 900);
  }
  if (U !== 0) for (let y = 70; y < 370; y += 60) vec(ctx, U > 0 ? 80 : 520, y, U > 0 ? 440 : -440, 0, 'rgba(224,123,0,0.25)', '', 1.4);
  note(ctx, 'E', U >= 0 ? 515 : 85, 58, 'center', 13, C.E, 800);
  for (let i = 2; i < 16; i += 2) { // equipotentials, V_B = 0
    const x = WK.xA + i * WK.k; dashed(ctx, x, 44, x, 366, 'rgba(46,139,87,0.45)');
    note(ctx, `${num(U * (1 - i / 16), 0)} V`, x, 380, 'center', 9, '#2e8b57');
  }
  note(ctx, `${num(U, 0)} V`, WK.xA, 380, 'center', 9, '#2e8b57'); note(ctx, '0 V', WK.xB, 380, 'center', 9, '#2e8b57');
  if (st.sc === 'wfree') {
    drawPath(ctx, st, wd.P, wd.Q, wkPx);
    const [px, py] = wkPx(wd.P), [qx, qy] = wkPx(wd.Q); pointM(ctx, px, py, 'P'); pointM(ctx, qx, qy, 'Q');
  }
  const [cx, cy] = wkPx(wd.cur), sym = PART[st.sc === 'cross' ? st.partC : st.part].sym;
  charge(ctx, cx, cy, wd.qe, '', 9); note(ctx, sym, cx, cy - 20, 'center', 11, cssVar('--text'), 800);
  if (U !== 0) vec(ctx, cx, cy, Math.sign(wd.qe * U) * 44, 0, C.F, 'F', 2.6);
}
function drawPath(ctx, st, P, Q, px) {
  ctx.strokeStyle = cssVar('--primary'); ctx.lineWidth = 2.5; ctx.setLineDash([7, 5]); ctx.beginPath();
  for (let i = 0; i <= 60; i++) { const p = pathPt(st, P, Q, i / 60), [x, y] = px(p); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); }
  ctx.stroke(); ctx.setLineDash([]);
}

/* ================================================================
   Dragging
   ================================================================ */
let drag = null;
function pick(p) {
  const tab = shell.tab, st = S[tab], near = (x, y, r = 24) => hyp(p.x - x, p.y - y) < r;
  if (tab === 'coulomb' && st.sc === 'free') { if (near(clX(st.xB), CL.y)) return 'B'; if (near(clX(st.xA), CL.y)) return 'A'; }
  if (tab === 'field') { const [mx, my] = fdPx(st.mx, st.my); if (near(mx, my, 30)) return 'M'; }
  if (tab === 'superpos' && !['fig1518', 'ex19'].includes(st.sc)) {
    const [mx, my] = spPx(st.M); if (near(mx, my, 26)) return 'M';
    if (st.sc === 'two' || st.sc === 'null') { const [ax, ay] = spPx(st.A), [bx, by] = spPx(st.B); if (near(ax, ay)) return 'A'; if (near(bx, by)) return 'B'; }
  }
  if (tab === 'uniform' && st.sc !== 'ex24') { const [yA, yB] = ufGap(st), mx = UF.x1 + 40 + st.mx * UF.k, my = yA + (yB - yA) * st.my; if (near(mx, my, 30)) return 'M'; }
  if (tab === 'work' && st.sc === 'wfree' && !st.run) { const [qx, qy] = wkPx(st.Q), [px, py] = wkPx(st.P); if (near(qx, qy)) return 'Q'; if (near(px, py)) return 'P'; }
  return null;
}
function moveDrag(p) {
  const tab = shell.tab, st = S[tab];
  if (tab === 'coulomb') {
    const x = clamp(snap((p.x - CL.x0) / CL.k), 0, 38), other = drag === 'A' ? st.xB : st.xA;
    if (Math.abs(x - other) >= 1) { if (drag === 'A') st.xA = x; else st.xB = x; }
  } else if (tab === 'field') {
    const x = clamp(snap((p.x - FD.ox) / FD.k), -14, 14), y = clamp(snap((FD.oy - p.y) / FD.k), -9, 9);
    if (hyp(x, y) >= 1) { st.mx = x; st.my = y; }
  } else if (tab === 'superpos') {
    const x = clamp(snap((p.x - SP.ox) / SP.k), -14, 14), y = clamp(snap((SP.oy - p.y) / SP.k), -9.5, 9.5);
    let tgt = st[drag];
    if ((st.sc === 'ex152' || st.sc === 'q152') && drag === 'M') { st.M = { x: 0, y }; return refresh(); }
    const others = ['A', 'B', 'M'].filter((k) => k !== drag).map((k) => st[k]);
    if (others.every((o) => hyp(o.x - x, o.y - y) >= 1)) { tgt.x = x; tgt.y = y; }
  } else if (tab === 'uniform') {
    const [yA, yB] = ufGap(st);
    st.mx = clamp(snap((p.x - UF.x1 - 40) / UF.k), 0, 12); st.my = clamp((p.y - yA) / (yB - yA), 0.12, 0.88);
  } else if (tab === 'work') {
    const pt = { x: clamp(snap((p.x - WK.xA) / WK.k), 0.5, 15.5), y: clamp(snap((WK.y0 - p.y) / WK.k), 0.5, 10.5) };
    st[drag] = pt; st.u = 0;
  }
  refresh();
}
canvas.addEventListener('pointerdown', (ev) => {
  if (!shell) return;
  const p = view.toLogical(ev);
  drag = pick(p);
  if (drag) { canvas.setPointerCapture(ev.pointerId); moveDrag(p); }
});
canvas.addEventListener('pointermove', (ev) => { if (drag) moveDrag(view.toLogical(ev)); });
const endDrag = () => { drag = null; };
canvas.addEventListener('pointerup', endDrag);
canvas.addEventListener('pointercancel', endDrag);

/* ================================================================
   Controls and measurements
   ================================================================ */
const controlsBody = document.getElementById('controls-body');
const measuresBody = document.getElementById('measures-body');
let ui = {};
let tableSig = '';
function measRows(dl, rows) { dl.replaceChildren(...rows.flatMap(([k, v]) => [el('dt', {}, k), el('dd', {}, v)])); }
function statusBox() { return el('p', { class: 'status', hidden: '' }); }
function showStatus(box2, fb) { if (!fb) { box2.hidden = true; return; } box2.hidden = false; box2.className = `status ${fb.type || ''}`; box2.textContent = t(fb.key, fb.params); }
const btnRow = (...b) => el('div', { class: 'btn-row' }, b);
const resetBtn = (id) => btnRow(createButton({ labelKey: 'ui.reset', variant: 'ghost', onClick: () => resetTab(id) }));
const seg = (labelKey, opts, value, onChange) => createSegmented({ labelKey, options: opts.map(([v, k]) => ({ value: String(v), labelKey: k })), value: String(value), onChange });
const fbOf = (res, okKey, badKey) => (res === 'invalid' ? { type: 'warn', key: 'calcInvalid' } : res === 'wrong' ? { type: 'bad', key: badKey } : { type: 'good', key: okKey });
const sl = (labelKey, min, max, step, value, unit, decimals, onInput) => createSlider({ labelKey, min, max, step, value, unit, decimals, onInput });
const hint = (key) => el('p', { class: 'muted', style: 'margin:4px 0 8px;font-size:0.9em' }, t(key));
function tableParts(st) {
  ui.table = el('table', { class: 'data' });
  ui.clear = el('div', { class: 'btn-row', style: 'margin-top:8px' }, [createButton({ labelKey: 'ctl.clearTable', variant: 'ghost', onClick: () => { st.rows = []; st.fb = null; refresh(); } })]);
  ui.status = statusBox();
  return [ui.table, ui.clear, ui.status];
}
function renderTable(st, cols, cells) {
  const sig = calcSig(st.rows) + st.rows.length + cols.join();
  if (sig !== tableSig) {
    ui.table.replaceChildren(el('thead', {}, el('tr', {}, cols.map((k) => el('th', {}, t(k))))), el('tbody', {}, st.rows.map((r) => el('tr', {}, cells(r)))));
    tableSig = sig;
  }
  ui.table.hidden = st.rows.length === 0;
  ui.clear.hidden = ui.table.hidden;
  showStatus(ui.status, st.fb);
}
// Calc cell for a result that may be very large or very small: the student types the number in front of × 10ⁿ.
const SUP = { '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };
function sciParts(x) {
  const a = Math.abs(x);
  if (a === 0 || (a >= 0.01 && a < 1e5)) return { m: x, e: 0 };
  let e = Math.floor(Math.log10(a)), m = x / 10 ** e;
  if (Math.abs(Number(m.toFixed(2))) >= 10) { e += 1; m /= 10; }
  return { m, e };
}
function cc(r, key, x, rel, okKey, badKey, st, prev, dec = 2) {
  const { m, e } = sciParts(x);
  const td = calcCell(r, key, {
    expected: m, decimals: e ? 2 : dec, tol: Math.max(Math.abs(m) * rel, e ? 0.005 : 10 ** -dec / 2),
    disabled: prev ? !calcDone(r, prev) : false, onCheck: (res) => { st.fb = fbOf(res, okKey, badKey); refresh(); },
  });
  if (e) td.append(el('span', { class: 'muted', style: 'white-space:nowrap;font-size:0.9em' }, ` × 10${String(e).split('').map((c) => SUP[c]).join('')}`));
  return td;
}
const recordBtn = (fn) => createButton({ labelKey: 'ctl.record', variant: 'secondary', onClick: fn });
function sceneSeg(st, tab, list, onSet) {
  return seg('ctl.scene', list.map((k) => [k, `sc.${k}`]), st.sc, (v) => { st.sc = v; st.rows = []; st.fb = null; onSet?.(v); buildTab(tab); }).root;
}
function toggles(st, tab, keys) {
  return el('div', { class: 'ctl' }, [el('div', { class: 'ctl-head' }, el('span', { class: 'ctl-label' }, t('ctl.show'))),
    btnRow(...keys.map((k) => createButton({ labelKey: `show.${k}`, variant: st.show[k] ? 'primary' : 'secondary', onClick: () => { st.show[k] = !st.show[k]; buildTab(tab); } })))]);
}
const td = (s) => el('td', {}, s);

/* ---------- Coulomb ---------- */
function buildCoulomb() {
  const st = S.coulomb;
  controlsBody.append(sceneSeg(st, 'coulomb', ['free', 'hyd', 'spheres'], () => { st.ph = 0; st.tr = 0; }));
  if (st.sc === 'free') controlsBody.append(hint('hintDrag'),
    sl('ctl.qA', -50, 50, 5, st.qA, 'nC', 0, (v) => { st.qA = v; refresh(); }).root,
    sl('ctl.qB', -50, 50, 5, st.qB, 'nC', 0, (v) => { st.qB = v; refresh(); }).root,
    btnRow(recordBtn(() => { st.rows.push({ sc: 'free', qA: st.qA, qB: st.qB, r: Math.abs(st.xB - st.xA) }); st.fb = null; refresh(); })));
  if (st.sc === 'hyd') controlsBody.append(btnRow(recordBtn(() => { if (!st.rows.length) st.rows.push({ sc: 'hyd' }); st.fb = null; refresh(); })));
  if (st.sc === 'spheres') controlsBody.append(btnRow(
    createButton({ labelKey: st.ph === 2 ? 'ctl.again' : 'ctl.contact', variant: 'primary', onClick: () => { if (st.ph === 2) { st.ph = 0; } else if (st.ph === 0) { st.ph = 1; st.tr = 0; } buildTab('coulomb'); } }),
    recordBtn(() => { if (!st.rows.length) st.rows.push({ sc: 'spheres' }); st.fb = null; refresh(); })));
  controlsBody.append(resetBtn('coulomb'));
  ui.dl = el('dl', { class: 'meas' });
  measuresBody.append(ui.dl, ...tableParts(st));
}
function updateCoulomb() {
  const st = S.coulomb;
  if (st.sc === 'free') {
    const F = coulombF(st);
    measRows(ui.dl, [[t('m.r'), qty(Math.abs(st.xB - st.xA), 1, 'cm')], [t('m.F'), sciQ(F, 'N')], [t('m.kind'), F === 0 ? '—' : t(st.qA * st.qB > 0 ? 'repulsion' : 'attraction')]]);
    renderTable(st, ['col.qA', 'col.qB', 'col.r', 'col.F'], (r) => {
      const F2 = (K * Math.abs(r.qA * r.qB) * 1e-18) / (r.r / 100) ** 2;
      return [td(num(r.qA, 0)), td(num(r.qB, 0)), td(num(r.r, 1)), cc(r, 'F', F2, 0.01, 'fb.FOk', 'fb.FWrong', st)];
    });
    return;
  }
  if (st.sc === 'hyd') {
    const Fe = (K * E0 * E0) / 25e-22, Fg = (GG * ME * MP) / 25e-22;
    measRows(ui.dl, [[t('m.r'), '50 pm = 5 × 10⁻¹¹ m'], [t('m.Fe'), sciQ(Fe, 'N')], [t('m.Fg'), sciQ(Fg, 'N')], ['', t('m.hydNote')]]);
    renderTable(st, ['col.Fe', 'col.Fg', 'col.ratio'], (r) => [cc(r, 'Fe', Fe, 0.012, 'fb.hydOk', 'fb.hydWrong', st), cc(r, 'Fg', Fg, 0.012, 'fb.hydOk', 'fb.hydWrong', st, 'Fe'), cc(r, 'ratio', Fe / Fg, 0.02, 'fb.hydOk', 'fb.hydWrong', st, 'Fg')]);
    return;
  }
  measRows(ui.dl, [[t('m.qs'), t('m.unknown')], ['', t(st.ph === 0 ? 'sph.before' : st.ph === 1 ? 'sph.touch' : 'sph.after')]]);
  renderTable(st, ['col.prod', 'col.qp', 'col.EI'], (r) => [cc(r, 'p', 3e-12, 0.01, 'fb.sphOk', 'fb.sphWrong', st), cc(r, 'q', 1, 0.01, 'fb.sphOk', 'fb.sphWrong', st, 'p'), cc(r, 'E', 1.44e5, 0.01, 'fb.sphOk', 'fb.sphWrong', st, 'q')]);
}

/* ---------- field of a charge ---------- */
function buildField() {
  const st = S.field;
  controlsBody.append(sceneSeg(st, 'field', ['point', 'ex9'], (v) => { if (v === 'ex9') { st.mx = 4; st.my = 0; st.show.q = false; } }), hint('hintDrag'));
  if (st.sc === 'point') controlsBody.append(sl('ctl.Q', -10, 10, 1, st.Q, 'nC', 0, (v) => { st.Q = v; refresh(); }).root);
  else controlsBody.append(seg('ctl.sign', [[1, 'sign.pos'], [-1, 'sign.neg']], st.sign, (v) => { st.sign = +v; refresh(); }).root);
  controlsBody.append(toggles(st, 'field', st.sc === 'point' ? ['u', 'map', 'q'] : ['u', 'map']));
  if (st.sc === 'point' && st.show.q) controlsBody.append(sl('ctl.q', -5, 5, 1, st.q, 'nC', 0, (v) => { st.q = v; refresh(); }).root);
  controlsBody.append(btnRow(recordBtn(() => { st.rows.push({ Q: fieldQ(st), r: r2(hyp(st.mx, st.my)), q: st.sc === 'point' && st.show.q ? st.q : null }); st.fb = null; refresh(); })), resetBtn('field'));
  ui.dl = el('dl', { class: 'meas' });
  measuresBody.append(ui.dl, ...tableParts(st));
}
function updateField() {
  const st = S.field, Q = fieldQ(st), r = hyp(st.mx, st.my), E = (K * Math.abs(Q) * 1e-9) / (r / 100) ** 2;
  const rows = [[t('m.rM'), qty(r, 2, 'cm')], [t('m.E'), sciQ(E, 'V/m')], [t('m.type'), Q === 0 ? '—' : t(Q > 0 ? 'centrifugal' : 'centripetal')]];
  if (st.sc === 'point' && st.show.q && st.q !== 0) rows.push([t('m.Fq'), sciQ(Math.abs(st.q) * 1e-9 * E, 'N')], [t('m.Fdir'), t(st.q > 0 ? 'sameDir' : 'oppDir')]);
  measRows(ui.dl, rows);
  renderTable(st, ['col.Q', 'col.rM', 'col.E', 'col.q', 'col.Fq'], (rw) => {
    const E2 = (K * Math.abs(rw.Q) * 1e-9) / (rw.r / 100) ** 2;
    return [td(num(rw.Q, 0)), td(num(rw.r, 2)), cc(rw, 'E', E2, 0.01, 'fb.EOk', 'fb.EWrong', st), td(rw.q == null ? '—' : num(rw.q, 0)),
      rw.q == null || rw.q === 0 ? td('—') : cc(rw, 'F', Math.abs(rw.q) * 1e-9 * E2, 0.01, 'fb.FqOk', 'fb.FqWrong', st, 'E')];
  });
}

/* ---------- superposition ---------- */
const SP_PRESET = {
  two: () => ({ A: { x: -5, y: 0, q: 10 }, B: { x: 5, y: 0, q: -10 }, M: { x: 2, y: 5 } }),
  ex152: () => ({ A: { x: -5, y: 0, q: 10 }, B: { x: 5, y: 0, q: 10 }, M: { x: 0, y: 5 } }),
  q152: () => ({ A: { x: -5, y: 0, q: 10 }, B: { x: 5, y: 0, q: -10 }, M: { x: 0, y: 5 } }),
  null: () => ({ A: { x: -6, y: 0, q: 10 }, B: { x: 6, y: 0, q: 40 }, M: { x: 0, y: 5 } }),
};
function buildSuper() {
  const st = S.superpos;
  controlsBody.append(sceneSeg(st, 'superpos', ['two', 'ex152', 'q152', 'fig1518', 'ex19', 'null'], (v) => {
    if (SP_PRESET[v]) Object.assign(st, SP_PRESET[v]());
    st.show.nul = v === 'null'; st.show.qp = v === 'fig1518' ? st.show.qp : false;
  }));
  if (st.sc === 'two' || st.sc === 'null') controlsBody.append(hint('hintDrag'),
    sl('ctl.q1', -50, 50, 5, st.A.q, 'nC', 0, (v) => { st.A.q = v; refresh(); }).root,
    sl('ctl.q2', -50, 50, 5, st.B.q, 'nC', 0, (v) => { st.B.q = v; refresh(); }).root);
  if (st.sc === 'ex152' || st.sc === 'q152') controlsBody.append(hint('hintDrag'), seg('ctl.sign', [[1, 'sign.pos'], [-1, 'sign.neg']], Math.sign(st.A.q), (v) => { st.A.q = 10 * +v; st.B.q = (st.sc === 'ex152' ? 10 : -10) * +v; refresh(); }).root);
  if (st.sc === 'fig1518') controlsBody.append(seg('ctl.case', [['a', 'case.a'], ['b', 'case.b'], ['c', 'case.c']], st.cs, (v) => { st.cs = v; refresh(); }).root);
  controlsBody.append(toggles(st, 'superpos', st.sc === 'fig1518' ? ['par', 'lines', 'qp'] : ['par', 'lines', 'nul']));
  controlsBody.append(btnRow(recordBtn(() => {
    const { A, B, M } = spCharges(st);
    if (st.sc === 'ex19') { if (!st.rows.some((r) => r.sc === 'ex19')) st.rows.push({ sc: 'ex19' }); } else {
      const [ax, ay] = fieldOf(A, M), [bx, by] = fieldOf(B, M), EA = hyp(ax, ay), EB = hyp(bx, by);
      const ang = EA && EB ? Math.round((Math.acos(clamp((ax * bx + ay * by) / (EA * EB), -1, 1)) / DEG) * 10) / 10 : 0;
      st.rows.push({ sc: st.sc, qA: A.q, qB: B.q, rA: r2(hyp(M.x - A.x, M.y - A.y)), rB: r2(hyp(M.x - B.x, M.y - B.y)), ang });
    }
    st.fb = null; refresh();
  })), resetBtn('superpos'));
  ui.dl = el('dl', { class: 'meas' });
  measuresBody.append(ui.dl, ...tableParts(st));
}
function updateSuper() {
  const st = S.superpos, { A, B, M } = spCharges(st);
  const [ax, ay, EA] = fieldOf(A, M), [bx, by, EB] = fieldOf(B, M), E = hyp(ax + bx, ay + by);
  const ang = EA && EB ? Math.acos(clamp((ax * bx + ay * by) / (EA * EB), -1, 1)) / DEG : 0;
  const rows = [[t('m.EA'), sciQ(EA, 'V/m')], [t('m.EB'), sciQ(EB, 'V/m')], [t('m.angle'), `${num(ang, 1)}°`], [t('m.Eres'), sciQ(E, 'V/m')]];
  if (st.sc === 'ex19') rows.push([t('m.Fex19'), sciQ(10e-9 * E, 'N')]);
  if (st.show.nul || st.sc === 'null') {
    const n = nullPoint(A, B);
    rows.push([t('m.null'), n ? t(n.between ? 'm.nullBetween' : 'm.nullOut', { d: num(Math.abs(n.s), 2) }) : t('m.noNull')]);
  }
  measRows(ui.dl, rows);
  if (st.sc === 'ex19') {
    const E1 = (K * 20e-9) / 0.0064, E2 = (K * 40e-9) / 0.0036, Er = hyp(E1, E2);
    renderTable(st, ['col.E1', 'col.E2', 'col.Eres', 'col.Fres'], (r) => [cc(r, 'E1', E1, 0.01, 'fb.E12Ok', 'fb.E12Wrong', st), cc(r, 'E2', E2, 0.01, 'fb.E12Ok', 'fb.E12Wrong', st, 'E1'),
      cc(r, 'E', Er, 0.01, 'fb.EresOk', 'fb.EresWrong', st, 'E2'), cc(r, 'F', 10e-9 * Er, 0.01, 'fb.FresOk', 'fb.FresWrong', st, 'E')]);
    return;
  }
  renderTable(st, ['col.pos', 'col.E1', 'col.E2', 'col.Eres'], (r) => {
    const E1 = (K * Math.abs(r.qA) * 1e-9) / (r.rA / 100) ** 2, E2 = (K * Math.abs(r.qB) * 1e-9) / (r.rB / 100) ** 2;
    const Er = Math.sqrt(Math.max(0, E1 * E1 + E2 * E2 + 2 * E1 * E2 * Math.cos(r.ang * DEG)));
    return [td([`${num(r.qA, 0)} ; ${num(r.qB, 0)} nC`, el('br'), el('small', { class: 'muted' }, `r = ${num(r.rA, 2)} ; ${num(r.rB, 2)} cm · ${num(r.ang, 1)}°`)]),
      cc(r, 'E1', E1, 0.01, 'fb.E12Ok', 'fb.E12Wrong', st), cc(r, 'E2', E2, 0.01, 'fb.E12Ok', 'fb.E12Wrong', st, 'E1'), cc(r, 'E', Er, 0.015, 'fb.EresOk', 'fb.EresWrong', st, 'E2')];
  });
}

/* ---------- spectrum ---------- */
function buildSpectrum() {
  const st = S.spectrum;
  controlsBody.append(sceneSeg(st, 'spectrum', ['plates', 'rod', 'pair', 'same', 'single'], () => { st.grains = null; st.on = false; specCache.key = ''; }));
  if (st.sc === 'single') controlsBody.append(seg('ctl.sign', [[1, 'sign.pos'], [-1, 'sign.neg']], st.sign, (v) => { st.sign = +v; refresh(); }).root);
  else controlsBody.append(seg('ctl.voltage', [[0, 'volt.off'], [1, 'volt.on']], st.on ? 1 : 0, (v) => {
    st.on = v === '1';
    if (!st.on && st.grains) { const rnd = seeded(777 + Math.floor(now * 10)); st.grains.forEach((g) => { g.a = rnd() * Math.PI; }); }
    refresh();
  }).root, toggles(st, 'spectrum', ['lines']));
  controlsBody.append(resetBtn('spectrum'));
  ui.dl = el('dl', { class: 'meas' });
  measuresBody.append(ui.dl);
}
function updateSpectrum() {
  const st = S.spectrum;
  if (st.sc === 'single') { measRows(ui.dl, [[t('m.lines'), t(st.sign > 0 ? 'lines.out' : 'lines.in')], [t('m.type'), t(st.sign > 0 ? 'centrifugal' : 'centripetal')], ['', t('m.linesNote')]]); return; }
  const g = !st.on ? 'g.random' : st.sc === 'plates' ? 'g.parallel' : st.sc === 'rod' ? 'g.radial' : 'g.curved';
  measRows(ui.dl, [[t('m.grains'), t(g)], ['', t('m.linesNote')]]);
}

/* ---------- uniform ---------- */
function buildUniform() {
  const st = S.uniform;
  controlsBody.append(sceneSeg(st, 'uniform', ['uplates', 'ex8', 'ex11', 'ex24'], (v) => { if (v === 'ex8') st.part = 'custom'; if (v === 'ex11') st.part = 'cu'; if (v === 'uplates' && st.part === 'custom') st.part = 'proton'; }));
  if (st.sc === 'uplates') controlsBody.append(
    sl('ctl.U', -1000, 1000, 50, st.U, 'V', 0, (v) => { st.U = v; refresh(); }).root,
    sl('ctl.d', 2, 10, 0.5, st.d, 'cm', 1, (v) => { st.d = v; refresh(); }).root,
    seg('ctl.part', [['proton', 'p.proton'], ['electron', 'p.electron'], ['cu', 'p.cu'], ['so4', 'p.so4'], ['custom', 'p.custom']], st.part, (v) => { st.part = v; buildTab('uniform'); }).root);
  if (st.sc === 'uplates' && st.part === 'custom') controlsBody.append(sl('ctl.q', -50, 50, 5, st.qn, 'nC', 0, (v) => { st.qn = v; refresh(); }).root);
  if (st.sc === 'ex11') controlsBody.append(seg('ctl.part', [['cu', 'p.cu'], ['so4', 'p.so4']], st.part, (v) => { st.part = v; refresh(); }).root);
  if (st.sc !== 'ex24') controlsBody.append(hint('hintDrag'), toggles(st, 'uniform', ['vecs', 'equi']));
  controlsBody.append(btnRow(recordBtn(() => {
    if (st.sc === 'ex24') { if (!st.rows.length) st.rows.push({ sc: 'ex24' }); } else {
      const [, , d] = ufGap(st);
      st.rows.push({ sc: st.sc, U: st.sc === 'uplates' ? st.U : ufE(st) * d / 100, d, part: st.sc === 'ex8' ? 'custom' : st.part, q: st.sc === 'ex8' ? 20e-9 : chargeOf(st) });
    }
    st.fb = null; refresh();
  })), resetBtn('uniform'));
  ui.dl = el('dl', { class: 'meas' });
  measuresBody.append(ui.dl, ...tableParts(st));
}
function updateUniform() {
  const st = S.uniform;
  if (st.sc === 'ex8') st.qn = 20;
  if (st.sc === 'ex24') {
    const Ereq = (MP * G) / E0;
    measRows(ui.dl, [[t('m.weight'), sciQ(MP * G, 'N')], [t('m.E24'), sciQ(Ereq, 'V/m')]]);
    renderTable(st, ['col.E24'], (r) => [cc(r, 'E', Ereq, 0.01, 'fb.E24Ok', 'fb.E24Wrong', st)]);
    return;
  }
  const E = ufE(st), q = chargeOf(st), U = st.sc === 'uplates' ? st.U : E * ufGap(st)[2] / 100;
  const rows = [[t('m.Eu'), sciQ(Math.abs(E), 'V/m')], [t('m.dir'), U === 0 ? '—' : t(U > 0 ? 'm.dirTxt' : 'm.dirTxtRev')]];
  if (q !== 0) rows.push([t('m.Fu'), sciQ(Math.abs(q * E), 'N')], [t('m.Fdir2'), t(q > 0 ? 'sameDir' : 'oppDir')]);
  measRows(ui.dl, rows);
  renderTable(st, ['col.U', 'col.d', 'col.Eu', 'col.part', 'col.Fu'], (r) => {
    const E2 = Math.abs(r.U) / (r.d / 100);
    return [td(num(r.U, 0)), td(num(r.d, 1)), cc(r, 'E', E2, 0.01, 'fb.EuOk', 'fb.EuWrong', st, null, 0),
      td(r.part === 'custom' ? `q = ${num(r.q * 1e9, 0)} nC` : t(PART[r.part].key)), r.q === 0 ? td('—') : cc(r, 'F', Math.abs(r.q) * E2, 0.01, 'fb.FuOk', 'fb.FuWrong', st, 'E')];
  });
}

/* ---------- work ---------- */
const PRESETS = { ex16: ['electron', 9], ex16c: ['he', 9], ex17: ['proton', 100], ex25: ['so4', 500], ex26: ['q3e', 600] };
function buildWork() {
  const st = S.work;
  controlsBody.append(sceneSeg(st, 'work', ['wfree', 'ex15', 'cross'], () => { st.u = 0; st.run = false; }));
  if (st.sc === 'wfree') controlsBody.append(hint('hintPQ'),
    sl('ctl.U', -1000, 1000, 50, st.U, 'V', 0, (v) => { st.U = v; refresh(); }).root,
    seg('ctl.part', [['proton', 'p.proton'], ['electron', 'p.electron'], ['he', 'p.he'], ['so4', 'p.so4']], st.part, (v) => { st.part = v; st.u = 0; refresh(); }).root);
  if (st.sc !== 'cross') controlsBody.append(seg('ctl.path', [['straight', 'path.straight'], ['broken', 'path.broken'], ['curve', 'path.curve']], st.path, (v) => { st.path = v; st.u = 0; st.run = false; refresh(); }).root);
  if (st.sc === 'cross') {
    ui.Uc = sl('ctl.U', 0, 1000, 1, st.Uc, 'V', 0, (v) => { st.Uc = v; st.u = 0; refresh(); });
    ui.partC = seg('ctl.part', [['electron', 'p.electron'], ['proton', 'p.proton'], ['he', 'p.he'], ['so4', 'p.so4'], ['q3e', 'p.q3e']], st.partC, (v) => { st.partC = v; st.u = 0; refresh(); });
    controlsBody.append(seg('ctl.preset', Object.keys(PRESETS).map((k) => [k, `pre.${k}`]), st.pre, (v) => { st.pre = v; [st.partC, st.Uc] = PRESETS[v]; st.u = 0; buildTab('work'); }).root, ui.partC.root, ui.Uc.root);
  }
  controlsBody.append(btnRow(createButton({ labelKey: 'ctl.go', variant: 'primary', onClick: () => { st.u = 0; st.run = true; } }), recordBtn(() => {
    const wd = workData(st);
    st.rows.push({ sc: st.sc, V: st.sc === 'wfree' ? r2(wd.Vpq) : wd.Vpq, qe: wd.qe, sym: PART[st.sc === 'cross' ? st.partC : st.sc === 'ex15' ? 'electron' : st.part].sym });
    st.fb = null; refresh();
  })), resetBtn('work'));
  ui.dl = el('dl', { class: 'meas' });
  measuresBody.append(ui.dl, ...tableParts(st));
}
function updateWork() {
  const st = S.work, wd = workData(st), Wev = wd.qe * wd.Vpq;
  const kind = Math.abs(wd.W) < 1e-30 ? 'zero' : wd.W > 0 ? 'motive' : 'resistive';
  const rows = [];
  if (st.sc === 'cross') rows.push([t('m.VAB'), qty(st.Uc, 0, 'V')]); else rows.push([t(st.sc === 'ex15' ? 'm.VMN' : 'm.VPQ'), qty(wd.Vpq, st.sc === 'ex15' ? 0 : 1, 'V')]);
  rows.push([t('m.Wrun'), `${sciQ(wd.Wrun, 'J')} = ${num(wd.Wrun / E0, 1)} eV`], [t('m.W'), `${sciQ(wd.W, 'J')} (${t(kind)})`], [t('m.Wev'), qty(Wev, 1, 'eV')], [t('m.dEp'), sciQ(-wd.W, 'J')], ['', t('m.indep')]);
  if (st.sc === 'cross' && st.pre === 'ex17') rows.push(['', t('m.Fex17')]);
  measRows(ui.dl, rows);
  if (st.sc === 'wfree') {
    renderTable(st, ['col.part', 'col.VPQ', 'col.W'], (r) => [td(r.sym), cc(r, 'V', r.V, 0.01, 'fb.VOk', 'fb.VWrong', st, null, 1), cc(r, 'W', r.qe * E0 * r.V, 0.01, 'fb.WOk', 'fb.WWrong', st, 'V')]);
  } else if (st.sc === 'ex15') {
    renderTable(st, ['col.VMN', 'col.W', 'col.dEpJ'], (r) => [cc(r, 'V', r.V, 0.005, 'fb.VOk', 'fb.VWrong', st, null, 0), cc(r, 'W', r.qe * E0 * r.V, 0.01, 'fb.WOk', 'fb.WWrong', st, 'V'), cc(r, 'Ep', -r.qe * E0 * r.V, 0.01, 'fb.dEpOk', 'fb.dEpWrong', st, 'W')]);
  } else {
    renderTable(st, ['col.part', 'col.U', 'col.Wev', 'col.W', 'col.dEp'], (r) => [td(r.sym), td(num(r.V, 0)), cc(r, 'ev', r.qe * r.V, 0.005, 'fb.WevOk', 'fb.WevWrong', st, null, 0),
      cc(r, 'W', r.qe * E0 * r.V, 0.01, 'fb.WOk', 'fb.WWrong', st, 'ev'), cc(r, 'Ep', -r.qe * r.V, 0.005, 'fb.dEpOk', 'fb.dEpWrong', st, 'W', 0)]);
  }
}

/* ---------- tabs ---------- */
const BUILD = { coulomb: buildCoulomb, field: buildField, superpos: buildSuper, spectrum: buildSpectrum, uniform: buildUniform, work: buildWork };
const UPDATE = { coulomb: updateCoulomb, field: updateField, superpos: updateSuper, spectrum: updateSpectrum, uniform: updateUniform, work: updateWork };
function buildTab(id) {
  controlsBody.replaceChildren();
  measuresBody.replaceChildren();
  ui = {};
  tableSig = '';
  BUILD[id]();
  loop.start();
  refresh();
}
function updateMeasures() { if (shell && ui.dl) UPDATE[shell.tab](); }
function refresh() { updateMeasures(); requestDraw(); }
function resetTab(id) { S[id] = initialState(id); linesCache.key = ''; specCache.key = ''; buildTab(id); }

onLangChange(() => { if (shell) buildTab(shell.tab); });

shell = initSim({
  strings,
  tabs: TABS.map((id) => ({ id, labelKey: `tab.${id}` })),
  initialTab: 'coulomb',
  onTab: buildTab,
});
shell.start();

if (DEBUG) window.__sim = { get S() { return S; }, workData, spCharges, fieldOf, nullPoint };
