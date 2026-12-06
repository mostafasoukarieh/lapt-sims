// Sec 2 S — Chapter 16: charging and discharging, capacitance, parallel plate capacitor and breakdown,
// stored energy, time constant on the oscilloscope, grouping of capacitors.
import strings from './strings.js';
import { initSim, DEBUG } from '../../../shared/sim-shell.js';
import { t, onLangChange, getLang } from '../../../shared/i18n.js';
import { num, qty, sci } from '../../../shared/format.js';
import { createButton, createSegmented, createSlider, el } from '../../../shared/controls.js';
import { setupCanvas, cssVar, onThemeChange, roundRect, font, arrow } from '../../../shared/draw.js';
import { createLoop } from '../../../shared/loop.js';
import { label } from '../../../shared/figures.js';
import { calcCell, calcSig, calcDone } from '../../../shared/calc-cell.js';
import { drawScope } from '../../../shared/oscilloscope.js';
import { drawLamp } from '../../../shared/circuit-draw.js';

const TAU2 = 2 * Math.PI;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const EPS0 = 8.85e-12;
const r2 = (x) => Math.round(x * 100) / 100;

const DIEL = {
  vac: { er: 1, Emax: 30e6 }, air: { er: 1.00059, Emax: 3e6 }, par: { er: 4.5, Emax: 15e6 },
  pyr: { er: 4.7, Emax: 14e6 }, mica: { er: 5.4, Emax: 100e6 }, por: { er: 6.5, Emax: 10e6 }, wat: { er: 80.4, Emax: 30e6 },
};
const DCOL = { vac: 'rgba(255,255,255,0)', air: 'rgba(200,225,255,0.25)', par: 'rgba(240,220,150,0.6)', pyr: 'rgba(170,220,210,0.45)', mica: 'rgba(200,170,120,0.55)', por: 'rgba(235,235,225,0.8)', wat: 'rgba(110,170,230,0.5)' };
const CAPX = { X1: 2.2, X2: 4.7, X3: 10 };

/* ================================================================
   State
   ================================================================ */
function initialState(tab) {
  switch (tab) {
    case 'charge': return { k: 0, E: 12, R: 100, C: 100, v: 0, tk: 0, hist: [], phase: 0, rows: [], fb: null };
    case 'capacitance': return { sc: 'lab', cap: 'X1', V: 10, rows: [], fb: null };
    case 'plane': return { sc: 'free', S: 100, d: 2, diel: 'air', V: 1000, al: 120, mica: 'air', spark: 0, rows: [], fb: null };
    case 'energy': return { sc: 'exp162', k: 1, U: 10, C: 400, v: 10, Wl: 0, tk: 0, mode: 'iso', dd: 1, rows: [], fb: null };
    case 'rc': return { sc: 'scope', R: 5, C: 0.1, f: 100, show: { tau: true }, R18: 'a', rows: [], fb: null };
    default: return { sc: 'par', C1: 2, C2: 4, C3: 6, V: 12, how: 'ser', fig: 'a', step: 'a', rows: [], fb: null };
  }
}
const TABS = ['charge', 'capacitance', 'plane', 'energy', 'rc', 'grouping'];
let S = Object.fromEntries(TABS.map((k) => [k, initialState(k)]));

/* ================================================================
   Canvas and loop
   ================================================================ */
const HEIGHTS = { charge: 420, capacitance: 360, plane: 380, energy: 380, rc: 380, grouping: 380 };
let shell;
let drawQueued = false;
let now = 0;
const canvas = document.getElementById('stage');
const view = setupCanvas(canvas, { width: 600, height: 380, maxHeightVh: () => (window.innerWidth < 880 ? 50 : 74), onResize: () => requestDraw() });
function requestDraw() { if (drawQueued) return; drawQueued = true; requestAnimationFrame(() => { drawQueued = false; draw(); }); }
onThemeChange(() => requestDraw());

const tauCh = (st) => st.R * 1e3 * st.C * 1e-6; // s
const iCh = (st) => (st.k === 1 ? (st.E - st.v) / (st.R * 1e3) : st.k === 2 ? -st.v / (st.R * 1e3) : 0); // A
const LAMP_R = 65, SLOW = 20;
const loop = createLoop({
  step(dt) {
    now += dt;
    if (!shell) return false;
    const tab = shell.tab, st = S[tab];
    if (tab === 'charge') {
      const tau = tauCh(st), sub = 10, h = dt / sub;
      for (let n = 0; n < sub; n++) {
        if (st.k === 1) st.v += ((st.E - st.v) / tau) * h; else if (st.k === 2) st.v += (-st.v / tau) * h;
      }
      st.tk += dt; st.phase += iCh(st) * dt * 4e4;
      const last = st.hist[st.hist.length - 1];
      if (!last || st.tk - last[0] >= 0.1) { st.hist.push([st.tk, st.v, iCh(st)]); if (st.hist.length > 1200) st.hist.shift(); }
    }
    if (tab === 'energy' && st.sc === 'exp162') {
      const h = dt / SLOW, C = st.C * 1e-6;
      if (st.k === 1) st.v += ((st.U - st.v) / (100 * C)) * h; // charging through 100 Ω (chosen)
      else { const i = st.v / LAMP_R; st.Wl += i * i * LAMP_R * h; st.v -= (i / C) * h; if (st.v < 1e-4) st.v = 0; }
      st.tk += dt;
    }
    if (tab === 'plane' && st.spark > 0) st.spark = Math.max(0, st.spark - dt);
    return true;
  },
  render() { draw(); updateMeasures(); },
});

/* ================================================================
   Drawing helpers
   ================================================================ */
function note(ctx, s, x, y, align = 'center', size = 11, color = cssVar('--muted'), weight = 700) { label(ctx, s, x, y, { size, weight, color, align, halo: color !== '#fff' }); }
const INK = () => cssVar('--text');
function wire(ctx, pts, color = INK(), w = 2) {
  ctx.strokeStyle = color; ctx.lineWidth = w; ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke();
}
function dot(ctx, x, y, r = 3.5, c = INK()) { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU2); ctx.fill(); }
// capacitor symbol: two plates perpendicular to a wire; horizontal wire (vertical plates) unless vert
function capSym(ctx, x, y, { vert = false, name = '', Q = null, charge = 0, w = 30, gap = 10, sub = '' } = {}) {
  ctx.strokeStyle = INK(); ctx.lineWidth = 3.4;
  ctx.beginPath();
  if (vert) { ctx.moveTo(x - w / 2, y - gap / 2); ctx.lineTo(x + w / 2, y - gap / 2); ctx.moveTo(x - w / 2, y + gap / 2); ctx.lineTo(x + w / 2, y + gap / 2); } else { ctx.moveTo(x - gap / 2, y - w / 2); ctx.lineTo(x - gap / 2, y + w / 2); ctx.moveTo(x + gap / 2, y - w / 2); ctx.lineTo(x + gap / 2, y + w / 2); }
  ctx.stroke();
  const n = Math.round(clamp(charge, 0, 1) * 5);
  for (let i = 0; i < n; i++) {
    const f = (i + 0.5) / 5 - 0.5;
    if (vert) { note(ctx, '+', x + f * w, y - gap / 2 - 7, 'center', 11, '#d6342c', 900); note(ctx, '−', x + f * w, y + gap / 2 + 7, 'center', 11, '#1f6fd1', 900); } else { note(ctx, '+', x - gap / 2 - 7, y + f * w, 'center', 11, '#d6342c', 900); note(ctx, '−', x + gap / 2 + 7, y + f * w, 'center', 11, '#1f6fd1', 900); }
  }
  if (name) note(ctx, name, vert ? x + w / 2 + 6 : x, vert ? y : y - w / 2 - 12, vert ? 'left' : 'center', 12, INK(), 800);
  if (Q != null) note(ctx, Q, vert ? x + w / 2 + 6 : x, vert ? y + 15 : y + w / 2 + 13, vert ? 'left' : 'center', 11, '#2e8b57', 800);
  if (sub) note(ctx, sub, vert ? x + w / 2 + 6 : x, vert ? y + 29 : y + w / 2 + 27, vert ? 'left' : 'center', 10, cssVar('--muted'));
}
function resistor(ctx, x, y, vert, name) {
  ctx.fillStyle = cssVar('--scene-bg'); ctx.strokeStyle = INK(); ctx.lineWidth = 2;
  if (vert) { ctx.fillRect(x - 7, y - 20, 14, 40); ctx.strokeRect(x - 7, y - 20, 14, 40); } else { ctx.fillRect(x - 20, y - 7, 40, 14); ctx.strokeRect(x - 20, y - 7, 40, 14); }
  if (name) note(ctx, name, vert ? x + 14 : x, vert ? y : y - 16, vert ? 'left' : 'center', 12, INK(), 800);
}
function cell(ctx, x, y, name) { // vertical cell, + on top
  ctx.strokeStyle = INK(); ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x - 14, y - 4); ctx.lineTo(x + 14, y - 4); ctx.stroke();
  ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(x - 7, y + 5); ctx.lineTo(x + 7, y + 5); ctx.stroke();
  note(ctx, '+', x - 22, y - 8, 'center', 12, '#d6342c', 900);
  if (name) note(ctx, name, x + 20, y, 'left', 12, INK(), 800);
}
function lcd(ctx, x, y, text, tag, color = '#2e8b57') {
  ctx.fillStyle = cssVar('--meter-body'); ctx.strokeStyle = color; ctx.lineWidth = 2.5; roundRect(ctx, x - 44, y - 22, 88, 44, 8); ctx.fill(); ctx.stroke();
  ctx.fillStyle = cssVar('--lcd-bg'); roundRect(ctx, x - 37, y - 12, 74, 26, 4); ctx.fill();
  ctx.fillStyle = cssVar('--lcd-ink'); ctx.font = '700 15px ui-monospace, Menlo, Consolas, monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, x, y + 2);
  ctx.fillStyle = color; roundRect(ctx, x - 12, y - 30, 24, 16, 8); ctx.fill(); note(ctx, tag, x, y - 22, 'center', 11, '#fff', 800);
}
// small plot in a box; series: [{ fn | pts, color }]
function plot(ctx, b, xMax, yMax, xLab, yLab, series, extra) {
  const X = (x) => b.x + (x / xMax) * b.w, Y = (y) => b.y + b.h - (y / yMax) * b.h;
  ctx.strokeStyle = cssVar('--border'); ctx.lineWidth = 1; ctx.fillStyle = cssVar('--muted'); ctx.font = font(10, 600);
  const sx = niceStep(xMax), sy = niceStep(yMax);
  ctx.textAlign = 'center'; ctx.textBaseline = 'top';
  for (let x = 0; x <= xMax + 1e-9; x += sx) { ctx.beginPath(); ctx.moveTo(X(x), b.y); ctx.lineTo(X(x), b.y + b.h); ctx.stroke(); ctx.fillText(num(x, sx < 1 ? 1 : 0), X(x), b.y + b.h + 3); }
  ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
  for (let y = 0; y <= yMax + 1e-9; y += sy) { ctx.beginPath(); ctx.moveTo(b.x, Y(y)); ctx.lineTo(b.x + b.w, Y(y)); ctx.stroke(); ctx.fillText(num(y, sy < 1 ? 1 : 0), b.x - 4, Y(y)); }
  ctx.strokeStyle = INK(); ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(b.x, b.y + b.h); ctx.lineTo(b.x + b.w, b.y + b.h); ctx.stroke();
  note(ctx, xLab, b.x + b.w, b.y + b.h + 22, 'right', 11, INK());
  note(ctx, yLab, b.x + 4, b.y - 9, 'left', 11, INK());
  ctx.save(); ctx.beginPath(); ctx.rect(b.x, b.y - 2, b.w + 2, b.h + 4); ctx.clip();
  for (const s of series) {
    ctx.strokeStyle = s.color; ctx.fillStyle = s.color; ctx.lineWidth = 2.4; ctx.setLineDash(s.dash || []);
    if (s.fn) { ctx.beginPath(); for (let i = 0; i <= 200; i++) { const x = (xMax * i) / 200; const y = s.fn(x); if (i) ctx.lineTo(X(x), Y(y)); else ctx.moveTo(X(x), Y(y)); } ctx.stroke(); }
    if (s.pts) { if (s.line !== false) { ctx.beginPath(); s.pts.forEach(([x, y], i) => (i ? ctx.lineTo(X(x), Y(y)) : ctx.moveTo(X(x), Y(y)))); ctx.stroke(); } if (s.dots) s.pts.forEach(([x, y]) => { ctx.beginPath(); ctx.arc(X(x), Y(y), 4, 0, TAU2); ctx.fill(); }); }
    ctx.setLineDash([]);
  }
  ctx.restore();
  extra?.(X, Y);
}
function niceStep(max, target = 5) { const raw = max / target, p = 10 ** Math.floor(Math.log10(raw)), m = raw / p; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * p; }
const dashed = (ctx, x1, y1, x2, y2, c = cssVar('--muted')) => { ctx.strokeStyle = c; ctx.lineWidth = 1.2; ctx.setLineDash([5, 4]); ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); ctx.setLineDash([]); };

function draw() {
  if (!shell) return;
  const tab = shell.tab;
  if (view.height !== HEIGHTS[tab]) view.setLogicalSize(600, HEIGHTS[tab]);
  const ctx = view.begin();
  ctx.fillStyle = cssVar('--scene-bg');
  roundRect(ctx, 0, 0, 600, HEIGHTS[tab], 14);
  ctx.fill();
  ({ charge: drawCharge, capacitance: drawCapacitance, plane: drawPlane, energy: drawEnergy, rc: drawRC, grouping: drawGrouping })[tab](ctx, S[tab]);
}

/* ---------- charging and discharging (Experiment 16.1) ---------- */
function galvano(ctx, x, y, frac) {
  ctx.fillStyle = cssVar('--meter-body'); ctx.strokeStyle = '#7b5bd6'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(x, y, 26, 0, TAU2); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = cssVar('--muted'); ctx.lineWidth = 1;
  for (let k = -4; k <= 4; k++) { const a = -Math.PI / 2 + (k * Math.PI) / 10; ctx.beginPath(); ctx.moveTo(x + 18 * Math.cos(a), y + 6 + 18 * Math.sin(a)); ctx.lineTo(x + 22 * Math.cos(a), y + 6 + 22 * Math.sin(a)); ctx.stroke(); }
  const a = -Math.PI / 2 + clamp(frac, -1, 1) * (Math.PI * 0.4);
  ctx.strokeStyle = '#d6342c'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, y + 6); ctx.lineTo(x + 21 * Math.cos(a), y + 6 + 21 * Math.sin(a)); ctx.stroke();
  note(ctx, 'G', x, y + 15, 'center', 10, '#7b5bd6', 900);
}
function electrons(ctx, pts, phase) {
  // pts: polyline; dots every 22 px shifted by phase
  let L = 0; const seg = [];
  for (let i = 1; i < pts.length; i++) { const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); seg.push([L, l, pts[i - 1], pts[i]]); L += l; }
  const off = ((phase % 22) + 22) % 22;
  ctx.fillStyle = '#1f6fd1';
  for (let s = off; s < L; s += 22) {
    const g = seg.find(([a, l]) => s >= a && s <= a + l); if (!g) continue;
    const f = (s - g[0]) / g[1]; ctx.beginPath(); ctx.arc(g[2][0] + (g[3][0] - g[2][0]) * f, g[2][1] + (g[3][1] - g[2][1]) * f, 3, 0, TAU2); ctx.fill();
  }
}
function drawCharge(ctx, st) {
  const top = 50, bot = 215, i = iCh(st), imax = st.E / (st.R * 1e3);
  // wires
  wire(ctx, [[80, 130], [80, top], [222, top]]); // cell + to contact 1
  wire(ctx, [[80, 140], [80, bot], [460, bot]]); // cell − to bottom
  wire(ctx, [[222, 120], [200, 120], [200, 145]]); wire(ctx, [[200, 185], [200, bot]]); // contact 2 → r₂ → bottom
  wire(ctx, [[290, 85], [460, 85], [460, 117]]); // pivot → G → A
  wire(ctx, [[460, 129], [460, 150]]); wire(ctx, [[460, 190], [460, bot]]);
  cell(ctx, 80, 134, `E = ${num(st.E, 0)} V`);
  resistor(ctx, 200, 165, true, 'r₂'); resistor(ctx, 460, 170, true, 'r₁');
  for (const [k, y] of [[1, top], [0, 85], [2, 120]]) { dot(ctx, 226, y); note(ctx, String(k), 214, y, 'right', 12, st.k === k ? '#d6342c' : cssVar('--muted'), 800); }
  dot(ctx, 290, 85); wire(ctx, [[290, 85], [229, st.k === 1 ? top : st.k === 2 ? 120 : 85]], INK(), 3);
  note(ctx, 'k', 292, 66, 'center', 13, INK(), 800);
  galvano(ctx, 370, 85, i / imax);
  capSym(ctx, 460, 123, { vert: true, gap: 12, w: 46, charge: st.v / 12 });
  note(ctx, 'A', 432, 108, 'center', 12, INK(), 800); note(ctx, 'B', 432, 140, 'center', 12, INK(), 800);
  note(ctx, `C = ${num(st.C, 0)} µF`, 432, 160, 'right', 11, INK());
  // voltmeter across the capacitor
  wire(ctx, [[460, 112], [520, 112], [520, 100]], cssVar('--muted'), 1.4); wire(ctx, [[460, 134], [580, 134], [580, 100]], cssVar('--muted'), 1.4);
  lcd(ctx, 550, 75, `${num(st.v, 2)} V`, 'V');
  note(ctx, `r = r₁ = r₂ = ${num(st.R, 0)} kΩ`, 300, 236, 'center', 11, cssVar('--muted'));
  // moving electrons (opposite to the conventional current)
  if (Math.abs(i) > imax * 0.01) {
    const pathC = [[80, top], [222, top], [290, 85], [460, 85], [460, 117]]; // charge: electrons leave A towards +
    const pathD = [[460, 129], [460, bot], [200, bot], [200, 120], [222, 120], [290, 85], [460, 85], [460, 117]];
    if (st.k === 1) { electrons(ctx, pathC, -st.phase); electrons(ctx, [[460, 129], [460, bot], [80, bot], [80, 140]], -st.phase); } else electrons(ctx, pathD, st.phase);
  }
  // graph of v and i since the switch moved
  const tau = tauCh(st), tMax = Math.max(6 * tau, 1), b = { x: 50, y: 270, w: 500, h: 120 };
  const pts = st.hist.filter(([tt]) => tt <= tMax);
  plot(ctx, b, tMax, Math.max(12, st.E), 't (s)', `${t('m.v').split(' = ')[0].split(' ').pop()} (V) · i`, [
    { pts: pts.map(([tt, v]) => [tt, v]), color: '#2e8b57' },
    { pts: pts.map(([tt, , ii]) => [tt, (ii / imax) * st.E]), color: '#7b5bd6' },
  ], (X, Y) => {
    note(ctx, 'v', b.x + b.w - 6, b.y + 8, 'right', 12, '#2e8b57', 800);
    note(ctx, `i (${num(imax * 1e6, 0)} µA ↔ ${num(st.E, 0)})`, b.x + b.w - 20, b.y + 22, 'right', 11, '#7b5bd6', 800);
    if (pts.length) { const [tt, v] = pts[pts.length - 1]; dot(ctx, X(tt), Y(v), 4, '#2e8b57'); }
  });
}

/* ---------- capacitance ---------- */
function capQ(st) { // µC
  if (st.sc === 'ex161') return 600;
  if (st.sc === 'ex4') return 100;
  return CAPX[st.cap] * st.V;
}
function drawCapacitance(ctx, st) {
  const V = st.sc === 'ex161' ? 600 : st.sc === 'ex4' ? 50 : st.V, Q = capQ(st);
  // generator, capacitor, coulombmeter
  ctx.fillStyle = '#5a6068'; roundRect(ctx, 20, 70, 110, 70, 8); ctx.fill();
  note(ctx, `${num(V, 0)} V`, 75, 100, 'center', 15, '#fff', 800); note(ctx, '+   −', 75, 126, 'center', 12, '#fff', 800);
  wire(ctx, [[55, 140], [55, 200], [140, 200]]); wire(ctx, [[95, 140], [95, 170], [230, 170], [230, 150]]);
  capSym(ctx, 230, 130, { vert: true, w: 60, gap: 14, charge: Math.min(1, Q / 100), name: st.sc === 'lab' ? `${t(`cap.${st.cap}`)}` : '' });
  note(ctx, st.sc === 'ex4' ? 'A (−)' : 'A', 196, 118, 'center', 12, INK(), 800); note(ctx, st.sc === 'ex4' ? 'B (+)' : 'B', 196, 145, 'center', 12, INK(), 800);
  wire(ctx, [[230, 110], [230, 60], [300, 60]]); wire(ctx, [[140, 200], [300, 200]]);
  lcd(ctx, 350, 130, `${num(Q, 1)} µC`, 'Q', '#b0469c');
  wire(ctx, [[300, 60], [350, 60], [350, 108]], cssVar('--muted'), 1.4); wire(ctx, [[300, 200], [350, 200], [350, 152]], cssVar('--muted'), 1.4);
  if (st.sc === 'ex161') note(ctx, 'Q = 6 × 10⁻⁴ C', 230, 250, 'center', 13, '#b0469c', 800);
  if (st.sc === 'ex4') note(ctx, `${t('sym.U')}_BA = 50 V · C = 2 µF`, 200, 250, 'center', 13, INK(), 800);
  if (st.sc !== 'lab') return;
  const b = { x: 420, y: 40, w: 160, h: 260 }, pts = { X1: [], X2: [], X3: [] };
  st.rows.forEach((r) => pts[r.cap].push([r.V, r.Q]));
  const cols = { X1: '#1f6fd1', X2: '#e07b00', X3: '#2e8b57' };
  plot(ctx, b, 20, 200, `${t('sym.U')} (V)`, 'Q (µC)', Object.keys(pts).map((k) => ({ pts: [[0, 0], ...pts[k].sort((a, c) => a[0] - c[0])], color: cols[k], dots: true, line: pts[k].length > 0 })), (X, Y) => {
    dot(ctx, X(st.V), Y(Q), 5, cols[st.cap]);
    Object.keys(cols).forEach((k, i) => note(ctx, t(`cap.${k}`), b.x + 8, b.y + 10 + i * 15, 'left', 11, cols[k], 800));
  });
}

/* ---------- parallel plate capacitor ---------- */
function planeC(st) { // farads
  if (st.sc === 'ex8') return EPS0 * 1e-2 / 1e-2;
  if (st.sc === 'var') return (EPS0 * (st.al * Math.PI / 180) * 0.01) / 2 / 0.002;
  return (EPS0 * DIEL[st.diel].er * st.S * 1e-4) / (st.d * 1e-3);
}
const ex15V = () => (getLang() === 'fr' ? { V: 1e6, dt: 5e-6, Vt: '10⁶ V', tt: '5 µs' } : { V: 1e8, dt: 5, Vt: '10⁸ V', tt: '5 s' });
function drawPlane(ctx, st) {
  if (st.sc === 'ex15') {
    const g = ctx.createLinearGradient(0, 0, 0, 380); g.addColorStop(0, '#5d6b7d'); g.addColorStop(1, '#b8c4d0'); ctx.fillStyle = g; ctx.fillRect(0, 0, 600, 380);
    ctx.fillStyle = '#4a4f57'; for (let i = 0; i < 9; i++) { ctx.beginPath(); ctx.arc(80 + i * 55, 70 + (i % 2) * 12, 50, 0, TAU2); ctx.fill(); }
    ctx.fillStyle = '#4c7a3a'; ctx.fillRect(0, 330, 600, 50);
    ctx.strokeStyle = '#fff6a0'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(300, 110); ctx.lineTo(280, 180); ctx.lineTo(310, 190); ctx.lineTo(285, 260); ctx.lineTo(315, 268); ctx.lineTo(295, 330); ctx.stroke();
    note(ctx, 'd = 400 m', 470, 220, 'center', 13, '#fff', 800); note(ctx, 'S = 10 km²', 470, 30, 'center', 13, '#fff', 800);
    note(ctx, `${t('sym.U')} = ${ex15V().Vt}`, 120, 220, 'center', 13, '#fff', 800);
    return;
  }
  if (st.sc === 'var') {
    const cx = 260, cy = 220, R = 140, a = (st.al * Math.PI) / 180;
    ctx.fillStyle = 'rgba(150,160,175,0.55)'; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, R, Math.PI, TAU2); ctx.closePath(); ctx.fill(); // fixed plate (upper half)
    ctx.fillStyle = 'rgba(224,123,0,0.35)'; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, R, TAU2 - a, TAU2 - a + Math.PI); ctx.closePath(); ctx.fill(); // moving plate
    ctx.fillStyle = 'rgba(46,139,87,0.5)'; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, R, TAU2 - a, TAU2); ctx.closePath(); ctx.fill(); // common area
    ctx.strokeStyle = INK(); ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(cx, cy, 34, TAU2 - a, TAU2); ctx.stroke();
    note(ctx, `α = ${num(st.al, 0)}°`, cx + 44 * Math.cos(-a / 2) + 20, cy + 44 * Math.sin(-a / 2) - 6, 'left', 12, INK(), 800); dot(ctx, cx, cy, 4);
    note(ctx, 'R = 10 cm · e = 2 mm', 470, 40, 'center', 12, INK(), 800);
    return;
  }
  const diel = st.sc === 'ex162' ? st.mica : st.sc === 'ex8' ? 'vac' : st.diel;
  const S = st.sc === 'free' ? st.S : 100, d = st.sc === 'free' ? st.d : 10;
  const Lp = 80 + Math.sqrt(S) * 14, gap = 20 + d * 14, cx = 230, cy = 190, y1 = cy - gap / 2, y2 = cy + gap / 2;
  ctx.fillStyle = DCOL[diel]; ctx.fillRect(cx - Lp / 2, y1, Lp, gap);
  const V = st.sc === 'free' ? st.V : st.sc === 'ex14' ? 10 : 0, E = V / (d * 1e-3), brk = st.sc === 'free' && E > DIEL[diel].Emax;
  if (V > 0) for (let k = 1; k < 8; k++) { const x = cx - Lp / 2 + (k * Lp) / 8; ctx.strokeStyle = 'rgba(224,123,0,0.55)'; ctx.fillStyle = ctx.strokeStyle; ctx.lineWidth = 1.4; arrow(ctx, x, y1 + 4, x, y2 - 4, 6); }
  for (const [y, s] of [[y1, '+'], [y2, '−']]) { ctx.fillStyle = '#8a8f96'; ctx.fillRect(cx - Lp / 2, y + (s === '+' ? -8 : 0), Lp, 8); if (V > 0) note(ctx, s, cx - Lp / 2 - 12, y, 'center', 16, s === '+' ? '#d6342c' : '#1f6fd1', 900); }
  if (brk || st.spark > 0) { ctx.strokeStyle = '#fff36a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(cx + 10, y1); ctx.lineTo(cx - 6, cy - 4); ctx.lineTo(cx + 12, cy + 2); ctx.lineTo(cx - 4, y2); ctx.stroke(); ctx.fillStyle = 'rgba(255,243,106,0.25)'; ctx.beginPath(); ctx.arc(cx, cy, 30, 0, TAU2); ctx.fill(); }
  ctx.strokeStyle = INK(); ctx.fillStyle = INK(); ctx.lineWidth = 1.3; arrow(ctx, cx + Lp / 2 + 18, cy, cx + Lp / 2 + 18, y1, 6); arrow(ctx, cx + Lp / 2 + 18, cy, cx + Lp / 2 + 18, y2, 6);
  note(ctx, `d = ${num(d, 1)} mm`, cx + Lp / 2 + 26, cy, 'left', 11, INK());
  note(ctx, `S = ${num(S, 0)} cm²`, cx, y1 - 22, 'center', 11, INK());
  note(ctx, t(`diel.${diel}`), cx, cy, 'center', 12, INK(), 800);
}

/* ---------- stored energy ---------- */
function drawEnergy(ctx, st) {
  if (st.sc === 'exp162') {
    const top = 70, bot = 260;
    ctx.fillStyle = '#5a6068'; roundRect(ctx, 20, 130, 90, 60, 8); ctx.fill(); note(ctx, `${num(st.U, 0)} V`, 65, 160, 'center', 14, '#fff', 800);
    wire(ctx, [[65, 130], [65, top], [215, top]]); wire(ctx, [[65, 190], [65, bot], [500, bot]]);
    dot(ctx, 220, top); dot(ctx, 220, 115); dot(ctx, 290, 92);
    note(ctx, '1', 208, top - 10, 'center', 12, st.k === 1 ? '#d6342c' : cssVar('--muted'), 800); note(ctx, '2', 208, 125, 'center', 12, st.k === 2 ? '#d6342c' : cssVar('--muted'), 800);
    wire(ctx, [[290, 92], [223, st.k === 1 ? top : 115]], INK(), 3);
    wire(ctx, [[290, 92], [360, 92], [360, 160]]); wire(ctx, [[360, 176], [360, bot]]);
    capSym(ctx, 360, 168, { vert: true, gap: 14, w: 50, charge: st.v / 12, name: `${num(st.C, 0)} µF` });
    wire(ctx, [[220, 115], [220, 150], [500, 150], [500, 175]]); wire(ctx, [[500, 225], [500, bot]]);
    const i = st.k === 2 ? st.v / LAMP_R : 0;
    drawLamp(ctx, { x: 500, y: 200, glow: clamp((i * i * LAMP_R) / 0.65, 0, 1) });
    lcd(ctx, 430, 40, `${num(i * 1000, 0)} mA`, 'mA', '#7b5bd6');
    lcd(ctx, 280, 220, `${num(st.v, 2)} V`, 'V');
    // energy bar
    const W0 = 0.5 * st.C * 1e-6 * st.U ** 2, W = 0.5 * st.C * 1e-6 * st.v ** 2, h = 200;
    ctx.strokeStyle = cssVar('--border'); ctx.strokeRect(560, 60, 24, h);
    ctx.fillStyle = '#2e8b57'; ctx.fillRect(560, 60 + h * (1 - W / W0), 24, (h * W) / W0);
    note(ctx, 'W', 572, 274, 'center', 12, '#2e8b57', 800);
    return;
  }
  if (st.sc === 'move') {
    const k = st.dd, iso = st.mode === 'iso', C = 1 / k, Q = iso ? 1 : C, V = iso ? k : 1, W = iso ? k : C;
    const gap = 30 * k, cx = 170, cy = 190;
    ctx.fillStyle = '#8a8f96'; ctx.fillRect(cx - 90, cy - gap / 2 - 8, 180, 8); ctx.fillRect(cx - 90, cy + gap / 2, 180, 8);
    const n = Math.round(6 * Q);
    for (let i = 0; i < n; i++) { const x = cx - 75 + (i * 150) / Math.max(1, n - 1); note(ctx, '+', x, cy - gap / 2 - 18, 'center', 12, '#d6342c', 900); note(ctx, '−', x, cy + gap / 2 + 18, 'center', 12, '#1f6fd1', 900); }
    if (!iso) { wire(ctx, [[cx + 90, cy - gap / 2 - 4], [300, cy - gap / 2 - 4], [300, cy - 20]]); wire(ctx, [[cx + 90, cy + gap / 2 + 4], [300, cy + gap / 2 + 4], [300, cy + 20]]); ctx.fillStyle = '#5a6068'; roundRect(ctx, 284, cy - 20, 32, 40, 5); ctx.fill(); note(ctx, 'V', 300, cy, 'center', 12, '#fff', 800); }
    const items = [['m.C0', C, '#1f6fd1'], ['m.Q0', Q, '#b0469c'], ['m.V0', V, '#e07b00'], ['m.W0', W, '#2e8b57']];
    items.forEach(([key, v, col], i) => {
      const x = 380 + i * 52, hb = 60 * v;
      ctx.fillStyle = col; ctx.fillRect(x, 300 - hb, 30, hb); dashed(ctx, x - 4, 240, x + 34, 240);
      note(ctx, t(key), x + 15, 314, 'center', 12, col, 800); note(ctx, `× ${num(v, 2)}`, x + 15, 300 - hb - 10, 'center', 10, col, 800);
    });
    return;
  }
  const data = energyData(st);
  capSym(ctx, 200, 190, { w: 110, gap: 26, charge: 1, name: `C = ${data.Ct}` });
  wire(ctx, [[187, 190], [110, 190], [110, 280], [300, 280], [300, 190], [213, 190]]);
  ctx.fillStyle = '#5a6068'; roundRect(ctx, 175, 262, 50, 36, 6); ctx.fill(); note(ctx, data.Vt, 200, 280, 'center', 12, '#fff', 800);
  if (st.sc === 'ex12') note(ctx, `W = ${num(1.5, 1)} J`, 420, 120, 'center', 16, '#2e8b57', 800);
}
function energyData(st) {
  if (st.sc === 'ex163') return { C: 5000e-6, V: 12, Ct: '5000 µF', Vt: '12 V' };
  if (st.sc === 'ex7') return { C: 5e-9, V: 9, Ct: '5 nF', Vt: '9 V' };
  return { C: 2e-6, V: Math.sqrt((2 * 1.5) / 2e-6), Ct: '2 µF', Vt: `${t('sym.U')} = ?` };
}

/* ---------- time constant ---------- */
function rcLevels(st) {
  const tau = st.R * 1e3 * st.C * 1e-6, T = 1 / st.f, h = T / 2, a = Math.exp(-h / tau), v1 = 1 / (1 + a), v0 = a / (1 + a);
  const vc = (tt) => { const p = ((tt % T) + T) % T; return p < h ? 1 - (1 - v0) * Math.exp(-p / tau) : v1 * Math.exp(-(p - h) / tau); };
  const vg = (tt) => (((tt % T) + T) % T < h ? 1 : 0);
  return { tau, T, h, vc, vg, v0, v1 };
}
function drawRC(ctx, st) {
  if (st.sc === 'scope') {
    const L = rcLevels(st), vb = st.f === 100 ? 1e-3 : 2e-4, sv = 0.2, d = 30, ox = 14, oy = 12;
    const lev = (v) => v / sv - 3;
    drawScope(ctx, { x: ox, y: oy, d, steady: true, small: true, curve: (x) => lev(L.vc(x * vb)), curve2: (x) => lev(L.vg(x * vb)), svLabel: `${num(0.2, 1)} V/div`, vbLabel: `${num(st.f === 100 ? 1 : 0.2, st.f === 100 ? 0 : 1)} ms/div` });
    if (st.show.tau && L.tau < L.h) {
      const sx = ox + 20, sy = oy + 18, my = sy + 4 * d, X = (tt) => sx + (tt / vb) * d, Y = (v) => my - lev(v) * d;
      const v63 = L.v0 + 0.63 * (1 - L.v0);
      dashed(ctx, X(0), Y(v63), X(L.tau), Y(v63), '#ffd54a'); dashed(ctx, X(L.tau), Y(v63), X(L.tau), Y(0), '#ffd54a');
      ctx.strokeStyle = '#ff7a7a'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(X(0), Y(L.v0)); ctx.lineTo(X(L.tau), Y(1)); ctx.stroke();
      note(ctx, 'τ', X(L.tau), Y(0) + 12, 'center', 13, '#ffd54a', 900); note(ctx, '63 %', X(L.tau) + 6, Y(v63) + 10, 'left', 11, '#ffd54a', 800);
    }
    // circuit sketch
    const bx = 400;
    ctx.fillStyle = '#5a6068'; roundRect(ctx, bx, 40, 90, 50, 8); ctx.fill(); note(ctx, `LFG ${st.f} Hz`, bx + 45, 58, 'center', 11, '#fff', 800); note(ctx, '⎍ 0–1 V', bx + 45, 76, 'center', 11, '#fff', 800);
    wire(ctx, [[bx + 90, 65], [530, 65], [530, 110]]); resistor(ctx, 530, 130, true, `${st.R} kΩ`); wire(ctx, [[530, 150], [530, 192]]);
    capSym(ctx, 530, 198, { vert: true, gap: 12, w: 34, name: `${num(st.C, 1)} µF` }); wire(ctx, [[530, 204], [530, 260], [bx + 10, 260], [bx + 10, 90]]);
    note(ctx, 'Y₁', bx + 70, 110, 'center', 11, cssVar('--scope-trace2'), 800); note(ctx, 'Y₂', 490, 200, 'center', 11, cssVar('--scope-trace'), 800);
    return;
  }
  const b = { x: 60, y: 40, w: 500, h: 280 };
  if (st.sc === 'ex18') {
    const R = st.R18 === 'a' ? 20e3 : 40e3, tau = R * 35e-6;
    plot(ctx, b, 8, 7, 't (s)', 'v_C (V)', [{ fn: (x) => 6 * (1 - Math.exp(-x / tau)), color: '#2e8b57' }, { fn: () => 6, color: cssVar('--muted'), dash: [5, 4] }], (X, Y) => {
      if (st.R18 === 'a') { dashed(ctx, X(0.7), Y(0), X(0.7), Y(3.78), '#d6342c'); dashed(ctx, X(0), Y(3.78), X(0.7), Y(3.78), '#d6342c'); dot(ctx, X(0.7), Y(3.78), 5, '#d6342c'); note(ctx, `(${num(0.7, 2)} s ; ${num(3.78, 2)} V)`, X(0.7) + 10, Y(3.78) + 14, 'left', 11, '#d6342c', 800); }
      note(ctx, st.R18 === 'a' ? 'R = ?' : 'R = 40 kΩ', X(7.6), Y(2), 'right', 13, INK(), 800);
    });
    return;
  }
  plot(ctx, b, 50, 7, 't (s)', 'u_C (V)', [{ fn: (x) => 6 * (1 - Math.exp(-x / 10)), color: '#2e8b57' }, { fn: () => 6, color: cssVar('--muted'), dash: [5, 4] }], (X, Y) => {
    ctx.strokeStyle = '#e07b00'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(X(0), Y(0)); ctx.lineTo(X(11.5), Y(6.9)); ctx.stroke();
    dashed(ctx, X(0), Y(3.78), X(10), Y(3.78), '#d6342c'); dashed(ctx, X(10), Y(0), X(10), Y(6), '#d6342c');
    note(ctx, num(3.78, 2), X(0) + 4, Y(3.78) - 10, 'left', 11, '#d6342c', 800);
  });
}

/* ---------- grouping ---------- */
function groupData(st) {
  const ser = (...c) => 1 / c.reduce((s, x) => s + 1 / x, 0), V = st.V;
  switch (st.sc) {
    case 'par': { const C = st.C1 + st.C2 + st.C3; return { C, V, caps: [[st.C1, st.C1 * V], [st.C2, st.C2 * V], [st.C3, st.C3 * V]] }; }
    case 'ser': { const C = ser(st.C1, st.C2, st.C3), Q = C * V; return { C, V, caps: [[st.C1, Q], [st.C2, Q], [st.C3, Q]] }; }
    case 'ex164': { const C = ser(6, ser(2, 2) + 3), V2 = 12, Q = C * V2, V4 = Q / 4; return { C, V: V2, caps: [[2, V4], [2, V4], [3, 3 * V4], [6, Q]] }; }
    case 'ex6': { const C = st.how === 'ser' ? ser(0.4, 0.6) : 1; return { C, V: 12, caps: st.how === 'ser' ? [[0.4, C * 12], [0.6, C * 12]] : [[0.4, 4.8], [0.6, 7.2]] }; }
    case 'ex16': { const C = st.how === 'ser' ? ser(2, 4) : 6, Q = C * 4.5; return { C, V: 4.5, caps: st.how === 'ser' ? [[2, Q], [4, Q]] : [[2, 9], [4, 18]] }; }
    case 'ex23': {
      if (st.fig === 'a') { const C = ser(10, 15), Q = C * 12; return { C, V: 12, caps: [[5, Q / 2], [5, Q / 2], [15, Q]] }; }
      return { C: 2.5 + 15, V: 12, caps: [[5, 30], [5, 30], [15, 180]] };
    }
    default: {
      if (st.step === 'a') return { C: 6, V: 12, caps: [[6, 72], [4, 0]] };
      return { C: 10, V: 7.2, caps: [[6, 43.2], [4, 28.8]] };
    }
  }
}
function drawGrouping(ctx, st) {
  const g = groupData(st), lab = (i, c, q) => ({ name: `C${'₁₂₃₄'[i]} = ${num(c, c < 1 ? 1 : 0)} µF`, Q: `Q = ${num(q, 1)} µC`, sub: `${t('sym.U')} = ${num(q / c, 2)} V`, charge: q / Math.max(1, ...g.caps.map(([, qq]) => qq)) });
  const src = (V, x1 = 80, x2 = 520, y = 340) => { wire(ctx, [[x1, 200], [x1, y], [280, y]]); wire(ctx, [[320, y], [x2, y], [x2, 200]]); ctx.fillStyle = '#5a6068'; roundRect(ctx, 270, y - 18, 60, 36, 6); ctx.fill(); note(ctx, `${num(V, 1)} V`, 300, y, 'center', 12, '#fff', 800); note(ctx, 'A', x1 - 12, 200, 'center', 13, INK(), 800); note(ctx, 'B', x2 + 12, 200, 'center', 13, INK(), 800); };
  const par = (xA, xB, ys, caps, off = 0) => { wire(ctx, [[xA, ys[0]], [xA, ys[ys.length - 1]]]); wire(ctx, [[xB, ys[0]], [xB, ys[ys.length - 1]]]); ys.forEach((y, i) => { const x = (xA + xB) / 2; wire(ctx, [[xA, y], [x - 6, y]]); wire(ctx, [[x + 6, y], [xB, y]]); capSym(ctx, x, y, lab(i + off, ...caps[i])); }); };
  const seri = (xs, y, caps, off = 0, x1, x2) => { wire(ctx, [[x1, y], [x2, y]]); xs.forEach((x, i) => { ctx.fillStyle = cssVar('--scene-bg'); ctx.fillRect(x - 5, y - 4, 10, 8); capSym(ctx, x, y, lab(i + off, ...caps[i])); }); };
  const c = g.caps;
  if (st.sc === 'par' || (st.how === 'par' && (st.sc === 'ex6' || st.sc === 'ex16'))) { par(150, 450, c.length === 3 ? [55, 165, 275] : [110, 270], c); src(g.V, 150, 450, 340); wire(ctx, [[80, 200], [150, 200]]); wire(ctx, [[450, 200], [520, 200]]); return; }
  if (st.sc === 'ser' || st.sc === 'ex6' || st.sc === 'ex16') { seri(c.length === 3 ? [160, 300, 440] : [220, 380], 200, c, 0, 80, 520); src(g.V); return; }
  // a branch between x1 and x2 at height y holding capacitors at positions xs
  const branch = (x1, x2, y, items) => { wire(ctx, [[x1, y], [x2, y]]); items.forEach(([x, i]) => { ctx.fillStyle = cssVar('--scene-bg'); ctx.fillRect(x - 5, y - 4, 10, 8); capSym(ctx, x, y, lab(i, ...c[i])); }); };
  if (st.sc === 'ex164') {
    wire(ctx, [[80, 200], [110, 200]]); wire(ctx, [[110, 110], [110, 280]]); wire(ctx, [[400, 110], [400, 280]]);
    branch(110, 400, 110, [[185, 0], [325, 1]]); branch(110, 400, 280, [[255, 2]]);
    branch(400, 520, 200, [[465, 3]]); src(g.V, 80, 520, 350);
    return;
  }
  if (st.sc === 'ex23') {
    if (st.fig === 'a') { branch(80, 230, 200, [[150, 2]]); wire(ctx, [[230, 120], [230, 280]]); wire(ctx, [[460, 120], [460, 280]]); branch(230, 460, 120, [[345, 0]]); branch(230, 460, 280, [[345, 1]]); branch(460, 520, 200, []); src(12, 80, 520, 350); }
    else { wire(ctx, [[80, 200], [110, 200]]); wire(ctx, [[110, 110], [110, 280]]); wire(ctx, [[490, 110], [490, 280]]); wire(ctx, [[490, 200], [520, 200]]); branch(110, 490, 110, [[220, 0], [380, 1]]); branch(110, 490, 280, [[300, 2]]); src(12, 80, 520, 350); }
    return;
  }
  // Exercise 24
  if (st.step === 'a') { capSym(ctx, 300, 200, lab(0, ...c[0])); wire(ctx, [[80, 200], [294, 200]]); wire(ctx, [[306, 200], [520, 200]]); src(12); capSym(ctx, 300, 90, { ...lab(1, ...c[1]), charge: 0 }); note(ctx, t('neutral'), 300, 55, 'center', 10); }
  else { par(180, 420, [130, 270], [c[0], c[1]]); }
}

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
const td = (s) => el('td', {}, s);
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
  const cell2 = calcCell(r, key, {
    expected: m, decimals: e ? 2 : dec, tol: Math.max(Math.abs(m) * rel, e ? 0.005 : 10 ** -dec / 2),
    disabled: prev ? !calcDone(r, prev) : false, onCheck: (res) => { st.fb = fbOf(res, okKey, badKey); refresh(); },
  });
  if (e) cell2.append(el('span', { class: 'muted', style: 'white-space:nowrap;font-size:0.9em' }, ` × 10${String(e).split('').map((c) => SUP[c]).join('')}`));
  return cell2;
}
const recordBtn = (fn) => createButton({ labelKey: 'ctl.record', variant: 'secondary', onClick: fn });
function sceneSeg(st, tab, list, onSet) {
  return seg('ctl.scene', list.map((k) => [k, `sc.${k}`]), st.sc, (v) => { st.sc = v; st.rows = []; st.fb = null; onSet?.(v); buildTab(tab); }).root;
}
const sciQ = (x, unit, sig = 3) => `${sci(x, sig)} ${unit}`;
const once = (st, row) => { if (!st.rows.length) st.rows.push(row); st.fb = null; refresh(); };

/* ---------- charge ---------- */
function buildCharge() {
  const st = S.charge;
  controlsBody.append(
    seg('ctl.k', [[0, 'k.0'], [1, 'k.1'], [2, 'k.2']], st.k, (v) => { st.k = +v; st.tk = 0; st.hist = []; refresh(); }).root,
    sl('ctl.E', 6, 12, 1, st.E, 'V', 0, (v) => { st.E = v; refresh(); }).root,
    sl('ctl.R', 50, 200, 10, st.R, 'kΩ', 0, (v) => { st.R = v; refresh(); }).root,
    sl('ctl.C', 50, 200, 10, st.C, 'µF', 0, (v) => { st.C = v; refresh(); }).root,
    el('p', { class: 'muted', style: 'margin:4px 0 8px;font-size:0.9em' }, t('note.slow')),
    btnRow(recordBtn(() => { if (st.k === 0) return; st.rows.push({ ph: st.k, t: Math.round(st.tk * 10) / 10, v: r2(st.v), E: st.E, R: st.R, C: st.C }); st.fb = null; refresh(); })), resetBtn('charge'));
  ui.dl = el('dl', { class: 'meas' });
  measuresBody.append(ui.dl, ...tableParts(st));
}
function updateCharge() {
  const st = S.charge, i = iCh(st), E = st.E;
  const state = st.k === 1 ? (E - st.v < 0.01 * E ? 'st.charged' : 'st.charging') : st.k === 2 ? (st.v < 0.01 * E ? 'st.empty' : 'st.discharging') : st.v > 0.01 ? 'st.held' : 'st.neutral';
  measRows(ui.dl, [[t('m.t'), qty(st.tk, 1, 's')], [t('m.v'), qty(st.v, 2, 'V')], [t('m.i'), qty(i * 1e6, 1, 'µA')], [t('m.qA'), qty(st.C * st.v, 0, 'µC')], [t('m.state'), t(state)],
    [t('m.law'), st.k ? t(st.k === 1 ? 'law.charge' : 'law.discharge') : '—']]);
  renderTable(st, ['col.phase', 'col.t', 'col.v', 'col.i', 'col.q'], (r) => {
    const ii = (r.ph === 1 ? (r.E - r.v) / r.R : r.v / r.R) * 1000; // µA (R in kΩ)
    return [td(t(r.ph === 1 ? 'ph.c' : 'ph.d')), td(num(r.t, 1)), td(num(r.v, 2)), cc(r, 'i', ii, 0.01, 'fb.iOk', 'fb.iWrong', st, null, 1), cc(r, 'q', r.C * r.v, 0.01, 'fb.qOk', 'fb.qWrong', st, 'i', 0)];
  });
}

/* ---------- capacitance ---------- */
function buildCapacitance() {
  const st = S.capacitance;
  controlsBody.append(sceneSeg(st, 'capacitance', ['lab', 'ex161', 'ex4']));
  if (st.sc === 'lab') controlsBody.append(
    seg('ctl.cap', [['X1', 'cap.X1'], ['X2', 'cap.X2'], ['X3', 'cap.X3']], st.cap, (v) => { st.cap = v; refresh(); }).root,
    sl('ctl.Vg', 0, 20, 1, st.V, 'V', 0, (v) => { st.V = v; refresh(); }).root);
  controlsBody.append(btnRow(recordBtn(() => {
    if (st.sc === 'lab') { if (st.V === 0) return; st.rows.push({ cap: st.cap, V: st.V, Q: r2(capQ(st)) }); st.fb = null; refresh(); } else once(st, { sc: st.sc });
  })), resetBtn('capacitance'));
  ui.dl = el('dl', { class: 'meas' });
  measuresBody.append(ui.dl, ...tableParts(st));
}
function updateCapacitance() {
  const st = S.capacitance;
  if (st.sc === 'lab') {
    measRows(ui.dl, [[t('ctl.Vg'), qty(st.V, 0, 'V')], [t('m.Q'), qty(capQ(st), 1, 'µC')], [t('m.CQV'), t('m.unknown')]]);
    renderTable(st, ['ctl.cap', 'col.Vg', 'col.Q', 'col.C'], (r) => [td(t(`cap.${r.cap}`)), td(num(r.V, 0)), td(num(r.Q, 1)), cc(r, 'C', r.Q / r.V, 0.01, 'fb.COk', 'fb.CWrong', st)]);
  } else if (st.sc === 'ex161') {
    measRows(ui.dl, [['', t('m.ex161')]]);
    renderTable(st, ['col.C'], (r) => [cc(r, 'C', 1, 0.01, 'fb.COk', 'fb.CWrong', st)]);
  } else {
    measRows(ui.dl, [['', t('m.ex4')]]);
    renderTable(st, ['col.qA'], (r) => [cc(r, 'q', -100, 0.01, 'fb.qAOk', 'fb.qAWrong', st, null, 0)]);
  }
}

/* ---------- parallel plates ---------- */
const DLIST = ['vac', 'air', 'par', 'pyr', 'mica', 'por', 'wat'];
function buildPlane() {
  const st = S.plane;
  controlsBody.append(sceneSeg(st, 'plane', ['free', 'ex162', 'ex8', 'ex14', 'ex15', 'var']));
  if (st.sc === 'free') controlsBody.append(
    sl('ctl.S', 10, 400, 10, st.S, 'cm²', 0, (v) => { st.S = v; refresh(); }).root,
    sl('ctl.d', 0.5, 10, 0.5, st.d, 'mm', 1, (v) => { st.d = v; refresh(); }).root,
    seg('ctl.diel', DLIST.map((k) => [k, `diel.${k}`]), st.diel, (v) => { st.diel = v; refresh(); }).root,
    sl('ctl.V', 0, 30000, 100, st.V, 'V', 0, (v) => { st.V = v; if (v / (st.d * 1e-3) > DIEL[st.diel].Emax) st.spark = 0.6; refresh(); }).root);
  if (st.sc === 'ex162') controlsBody.append(seg('ctl.mica', [['air', 'diel.air'], ['mica', 'diel.mica']], st.mica, (v) => { st.mica = v; refresh(); }).root);
  if (st.sc === 'var') controlsBody.append(sl('ctl.alpha', 0, 180, 10, st.al, '°', 0, (v) => { st.al = v; refresh(); }).root);
  controlsBody.append(btnRow(recordBtn(() => {
    if (st.sc === 'free') { st.rows.push({ S: st.S, d: st.d, diel: st.diel }); st.fb = null; refresh(); } else if (st.sc === 'var') { st.rows.push({ al: st.al }); st.fb = null; refresh(); } else once(st, { sc: st.sc });
  })), resetBtn('plane'));
  ui.dl = el('dl', { class: 'meas' });
  measuresBody.append(ui.dl, ...tableParts(st));
}
function updatePlane() {
  const st = S.plane, C = planeC(st);
  if (st.sc === 'free') {
    const D = DIEL[st.diel], E = st.V / (st.d * 1e-3), Vmax = D.Emax * st.d * 1e-3;
    measRows(ui.dl, [[t('m.er'), num(D.er, D.er === 1.00059 ? 5 : 1)], [t('m.Cp'), sciQ(C, 'F')], [t('m.Qp'), sciQ(C * st.V, 'C')], [t('m.Ef'), sciQ(E, 'V/m')],
      [t('m.Emax'), qty(D.Emax / 1e6, 0, 'MV/m')], [t('m.Vmax'), qty(Vmax, 0, 'V')], ['', E > D.Emax ? t('m.spark') : t('m.ok')]]);
    renderTable(st, ['col.S', 'col.d', 'col.er', 'col.Cp'], (r) => { const Cp = (EPS0 * DIEL[r.diel].er * r.S * 1e-4) / (r.d * 1e-3) * 1e12; return [td(num(r.S, 0)), td(num(r.d, 1)), td(num(DIEL[r.diel].er, r.diel === 'air' ? 5 : 1)), cc(r, 'C', Cp, 0.01, 'fb.CpOk', 'fb.CpWrong', st)]; });
  } else if (st.sc === 'ex162') {
    measRows(ui.dl, [['', t('m.ex162')], [t('m.er'), num(DIEL[st.mica].er, st.mica === 'air' ? 1 : 1)], [t('m.Cp'), qty(st.mica === 'air' ? 700 : 3780, 0, 'µF')]]);
    renderTable(st, ['col.Cmica'], (r) => [cc(r, 'C', 3780, 0.005, 'fb.ex162Ok', 'fb.ex162Wrong', st, null, 0)]);
  } else if (st.sc === 'ex8') {
    measRows(ui.dl, [[t('m.er'), '1'], [t('ctl.S'), '1 dm² = 10⁻² m²'], [t('ctl.d'), '1 cm = 10⁻² m']]);
    renderTable(st, ['col.Cp'], (r) => [cc(r, 'C', 8.85, 0.01, 'fb.CpOk', 'fb.CpWrong', st)]);
  } else if (st.sc === 'ex14') {
    measRows(ui.dl, [['', t('m.ex14')]]);
    renderTable(st, ['col.E', 'col.Qc', 'col.eps'], (r) => [cc(r, 'E', 1000, 0.005, 'fb.ex14Ok', 'fb.ex14Wrong', st, null, 0), cc(r, 'Q', 4e-10, 0.01, 'fb.ex14Ok', 'fb.ex14Wrong', st, 'E'), cc(r, 'e', 4e-11, 0.01, 'fb.ex14Ok', 'fb.ex14Wrong', st, 'Q')]);
  } else if (st.sc === 'ex15') {
    const X = ex15V(), C15 = (EPS0 * 1e7) / 400;
    measRows(ui.dl, [['', t('m.ex15', { V: X.Vt, t: X.tt })]]);
    renderTable(st, ['col.CF', 'col.Qc', 'col.I'], (r) => [cc(r, 'C', C15, 0.01, 'fb.ex15Ok', 'fb.ex15Wrong', st), cc(r, 'Q', C15 * X.V, 0.01, 'fb.ex15Ok', 'fb.ex15Wrong', st, 'C'), cc(r, 'I', (C15 * X.V) / X.dt, 0.01, 'fb.ex15Ok', 'fb.ex15Wrong', st, 'Q')]);
  } else {
    measRows(ui.dl, [['', t('m.var')], [t('m.Cp'), qty(C * 1e12, 1, 'pF')]]);
    renderTable(st, ['col.al', 'col.Cp'], (r) => { const Cp = (EPS0 * (r.al * Math.PI / 180) * 0.01) / 2 / 0.002 * 1e12; return [td(num(r.al, 0)), cc(r, 'C', Cp, 0.01, 'fb.CpOk', 'fb.CpWrong', st)]; });
  }
}

/* ---------- energy ---------- */
function buildEnergy() {
  const st = S.energy;
  controlsBody.append(sceneSeg(st, 'energy', ['exp162', 'ex163', 'ex7', 'ex12', 'move'], () => { st.k = 1; st.v = st.U; st.Wl = 0; }));
  if (st.sc === 'exp162') controlsBody.append(
    seg('ctl.k2', [[1, 'k2.1'], [2, 'k2.2']], st.k, (v) => { st.k = +v; if (st.k === 2) st.Wl = 0; refresh(); }).root,
    sl('ctl.Ue', 2, 12, 1, st.U, 'V', 0, (v) => { st.U = v; refresh(); }).root,
    sl('ctl.Ce', 100, 1000, 100, st.C, 'µF', 0, (v) => { st.C = v; refresh(); }).root);
  if (st.sc === 'move') controlsBody.append(
    seg('ctl.mode', [['iso', 'mode.iso'], ['con', 'mode.con']], st.mode, (v) => { st.mode = v; refresh(); }).root,
    sl('ctl.dd', 1, 3, 0.1, st.dd, '× d₀', 1, (v) => { st.dd = v; refresh(); }).root);
  if (st.sc !== 'move') controlsBody.append(btnRow(recordBtn(() => { if (st.sc === 'exp162') { st.rows.push({ C: st.C, U: st.U }); st.fb = null; refresh(); } else once(st, { sc: st.sc }); })));
  controlsBody.append(resetBtn('energy'));
  ui.dl = el('dl', { class: 'meas' });
  measuresBody.append(ui.dl);
  if (st.sc !== 'move') measuresBody.append(...tableParts(st));
}
function updateEnergy() {
  const st = S.energy;
  if (st.sc === 'exp162') {
    const C = st.C * 1e-6, W = 0.5 * C * st.v ** 2, on = st.k === 2 && st.v > 0.5;
    measRows(ui.dl, [[t('m.v').split(' = ')[0], qty(st.v, 2, 'V')], [t('m.W'), qty(W * 1000, 1, 'mJ')], [t('m.Wlamp'), qty(st.Wl * 1000, 1, 'mJ')], [t('m.lamp'), t(on ? 'lamp.on' : 'lamp.off')], ['', t('m.slow', { t: qty(5 * LAMP_R * C * 1000, 0, 'ms') })]]);
    renderTable(st, ['col.C', 'col.V', 'col.QmC', 'col.W'], (r) => [td(num(r.C, 0)), td(num(r.U, 0)), cc(r, 'Q', r.C * r.U, 0.005, 'fb.QOk', 'fb.QWrong', st, null, 0), cc(r, 'W', 0.5 * r.C * 1e-6 * r.U ** 2 * 1000, 0.01, 'fb.WOk', 'fb.WWrong', st, 'Q')]);
    return;
  }
  if (st.sc === 'move') {
    const k = st.dd, iso = st.mode === 'iso';
    measRows(ui.dl, [[t('m.var2'), ''], ['C', `× ${num(1 / k, 2)}`], ['Q', `× ${num(iso ? 1 : 1 / k, 2)}`], [t('sym.U'), `× ${num(iso ? k : 1, 2)}`], ['W', `× ${num(iso ? k : 1 / k, 2)}`]]);
    return;
  }
  const d = energyData(st), Q = d.C * d.V, W = 0.5 * d.C * d.V ** 2;
  measRows(ui.dl, [['', t(`m.${st.sc}`)]]);
  if (st.sc === 'ex12') renderTable(st, ['col.Qc', 'col.V'], (r) => [cc(r, 'Q', Q, 0.01, 'fb.ex12Ok', 'fb.ex12Wrong', st), cc(r, 'V', d.V, 0.01, 'fb.ex12Ok', 'fb.ex12Wrong', st, 'Q', 0)]);
  else renderTable(st, ['col.Qc', 'col.WJ'], (r) => [cc(r, 'Q', Q, 0.01, 'fb.QOk', 'fb.QWrong', st), cc(r, 'W', W, 0.01, 'fb.WOk', 'fb.WWrong', st, 'Q')]);
}

/* ---------- time constant ---------- */
function buildRC() {
  const st = S.rc;
  controlsBody.append(sceneSeg(st, 'rc', ['scope', 'ex18', 'ex19']));
  if (st.sc === 'scope') controlsBody.append(
    seg('ctl.Rr', [[5, 'R.5'], [10, 'R.10']], st.R, (v) => { st.R = +v; refresh(); }).root,
    seg('ctl.Cc', [[0.1, 'C.1'], [0.2, 'C.2']], st.C, (v) => { st.C = +v; refresh(); }).root,
    seg('ctl.f', [[100, 'f.100'], [500, 'f.500']], st.f, (v) => { st.f = +v; refresh(); }).root,
    el('div', { class: 'btn-row' }, [createButton({ labelKey: 'show.tau', variant: st.show.tau ? 'primary' : 'secondary', onClick: () => { st.show.tau = !st.show.tau; buildTab('rc'); } })]));
  if (st.sc === 'ex18') controlsBody.append(seg('ctl.R18', [['a', 'R18.a'], ['b', 'R18.b']], st.R18, (v) => { st.R18 = v; refresh(); }).root);
  controlsBody.append(btnRow(recordBtn(() => { if (st.sc === 'scope') { st.rows.push({ R: st.R, C: st.C }); st.fb = null; refresh(); } else once(st, { sc: st.sc }); })), resetBtn('rc'));
  ui.dl = el('dl', { class: 'meas' });
  measuresBody.append(ui.dl, ...tableParts(st));
}
function updateRC() {
  const st = S.rc;
  if (st.sc === 'scope') {
    const L = rcLevels(st);
    measRows(ui.dl, [[t('m.tau'), qty(L.tau * 1000, 1, 'ms')], [t('m.half'), qty(L.h * 1000, 1, 'ms')], ['', `${t('m.full')} : ${t(L.h > 5 * L.tau ? 'full.yes' : 'full.no')}`], ['', t('m.ch')]]);
    renderTable(st, ['col.RC', 'col.tau', 'col.t5'], (r) => [td(`${r.R} kΩ · ${num(r.C, 1)} µF`), cc(r, 'tau', r.R * r.C, 0.01, 'fb.tauOk', 'fb.tauWrong', st, null, 1), cc(r, 't5', 5 * r.R * r.C, 0.01, 'fb.tauOk', 'fb.tauWrong', st, 'tau', 1)]);
  } else if (st.sc === 'ex18') {
    measRows(ui.dl, [['', t('m.ex18')]]);
    renderTable(st, ['col.ratio', 'col.R18', 'col.t99'], (r) => [cc(r, 'k', 0.63, 0.01, 'fb.ex18Ok', 'fb.ex18Wrong', st), cc(r, 'R', 20, 0.01, 'fb.ex18Ok', 'fb.ex18Wrong', st, 'k', 0), cc(r, 't', 7, 0.01, 'fb.ex18Ok', 'fb.ex18Wrong', st, 'R', 1)]);
  } else {
    measRows(ui.dl, [['', t('m.ex19')]]);
    renderTable(st, ['col.tau19', 'col.C19'], (r) => [cc(r, 'tau', 10, 0.02, 'fb.ex19Ok', 'fb.ex19Wrong', st, null, 0), cc(r, 'C', 1000, 0.02, 'fb.ex19Ok', 'fb.ex19Wrong', st, 'tau', 0)]);
  }
}

/* ---------- grouping ---------- */
function buildGrouping() {
  const st = S.grouping;
  controlsBody.append(sceneSeg(st, 'grouping', ['par', 'ser', 'ex164', 'ex6', 'ex16', 'ex23', 'ex24'], (v) => { st.how = v === 'ex16' ? 'par' : 'ser'; }));
  if (st.sc === 'par' || st.sc === 'ser') controlsBody.append(
    sl('ctl.C1', 1, 10, 1, st.C1, 'µF', 0, (v) => { st.C1 = v; refresh(); }).root,
    sl('ctl.C2', 1, 10, 1, st.C2, 'µF', 0, (v) => { st.C2 = v; refresh(); }).root,
    sl('ctl.C3', 1, 10, 1, st.C3, 'µF', 0, (v) => { st.C3 = v; refresh(); }).root,
    sl('ctl.VAB', 1, 24, 1, st.V, 'V', 0, (v) => { st.V = v; refresh(); }).root);
  if (st.sc === 'ex6' || st.sc === 'ex16') controlsBody.append(seg('ctl.how', [['ser', 'how.ser'], ['par', 'how.par']], st.how, (v) => { st.how = v; refresh(); }).root);
  if (st.sc === 'ex23') controlsBody.append(seg('ctl.fig', [['a', 'fig.a'], ['b', 'fig.b']], st.fig, (v) => { st.fig = v; refresh(); }).root);
  if (st.sc === 'ex24') controlsBody.append(seg('ctl.step', [['a', 'step.a'], ['b', 'step.b']], st.step, (v) => { st.step = v; refresh(); }).root);
  controlsBody.append(btnRow(recordBtn(() => {
    const row = { sc: st.sc, C1: st.C1, C2: st.C2, C3: st.C3, V: st.V, how: st.how, fig: st.fig, step: st.step };
    if (['ex164'].includes(st.sc) && st.rows.length) return;
    if (st.rows.some((r) => r.sc === st.sc && r.how === st.how && r.fig === st.fig && r.step === st.step && !['par', 'ser'].includes(st.sc))) return;
    st.rows.push(row); st.fb = null; refresh();
  })), resetBtn('grouping'));
  ui.dl = el('dl', { class: 'meas' });
  measuresBody.append(ui.dl, ...tableParts(st));
}
function updateGrouping() {
  const st = S.grouping, g = groupData(st), Q = g.C * g.V;
  const each = g.caps.map(([c, q], i) => `C${'₁₂₃₄'[i]}: ${num(q, 1)} µC, ${num(q / c, 2)} V`).join(' · ');
  const W = g.caps.reduce((s, [c, q]) => s + (q * q) / (2 * c), 0);
  measRows(ui.dl, [[t('m.Ceq'), qty(g.C, 2, 'µF')], [t('m.Qtot'), qty(Q, 1, 'µC')], [t('m.Wtot'), qty(W, 1, 'µJ')], [t('m.each'), each]]);
  const sc = st.sc, ser = (...c) => 1 / c.reduce((s, x) => s + 1 / x, 0);
  if (sc === 'par' || sc === 'ser') {
    renderTable(st, ['col.caps', 'col.Ceq', 'col.Qt'], (r) => { const C = r.sc === 'par' ? r.C1 + r.C2 + r.C3 : ser(r.C1, r.C2, r.C3); return [td(`${r.C1} ; ${r.C2} ; ${r.C3} µF · ${r.V} V`), cc(r, 'C', C, 0.01, 'fb.CeqOk', 'fb.CeqWrong', st), cc(r, 'Q', C * r.V, 0.01, 'fb.QgOk', 'fb.QgWrong', st, 'C', 1)]; });
  } else if (sc === 'ex164') renderTable(st, ['col.Ceq'], (r) => [cc(r, 'C', 2.4, 0.01, 'fb.CeqOk', 'fb.CeqWrong', st)]);
  else if (sc === 'ex6') renderTable(st, ['ctl.how', 'col.Ceq'], (r) => [td(t(`how.${r.how}`)), cc(r, 'C', r.how === 'ser' ? 0.24 : 1, 0.01, 'fb.CeqOk', 'fb.CeqWrong', st)]);
  else if (sc === 'ex16') renderTable(st, ['ctl.how', 'col.Qt', 'col.Wmu'], (r) => { const C = r.how === 'ser' ? 4 / 3 : 6; return [td(t(`how.${r.how}`)), cc(r, 'Q', C * 4.5, 0.01, 'fb.QgOk', 'fb.QgWrong', st, null, 1), cc(r, 'W', 0.5 * C * 4.5 ** 2, 0.01, 'fb.WOk', 'fb.WWrong', st, 'Q', 2)]; });
  else if (sc === 'ex23') renderTable(st, ['ctl.fig', 'col.Q1', 'col.Q3'], (r) => [td(r.fig), cc(r, 'Q1', r.fig === 'a' ? 36 : 30, 0.01, 'fb.QgOk', 'fb.QgWrong', st, null, 0), cc(r, 'Q3', r.fig === 'a' ? 72 : 180, 0.01, 'fb.QgOk', 'fb.QgWrong', st, 'Q1', 0)]);
  else renderTable(st, ['ctl.step', 'col.Vp', 'col.Q1', 'col.Q2'], (r) => r.step === 'a'
    ? [td(t('step.a')), td('12'), cc(r, 'Q1', 72, 0.01, 'fb.ex24Ok', 'fb.ex24Wrong', st, null, 0), td('0')]
    : [td(t('step.b')), cc(r, 'V', 7.2, 0.01, 'fb.ex24Ok', 'fb.ex24Wrong', st, null, 1), cc(r, 'Q1', 43.2, 0.01, 'fb.ex24Ok', 'fb.ex24Wrong', st, 'V', 1), cc(r, 'Q2', 28.8, 0.01, 'fb.ex24Ok', 'fb.ex24Wrong', st, 'Q1', 1)]);
}

/* ---------- tabs ---------- */
const BUILD = { charge: buildCharge, capacitance: buildCapacitance, plane: buildPlane, energy: buildEnergy, rc: buildRC, grouping: buildGrouping };
const UPDATE = { charge: updateCharge, capacitance: updateCapacitance, plane: updatePlane, energy: updateEnergy, rc: updateRC, grouping: updateGrouping };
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
function resetTab(id) { S[id] = initialState(id); buildTab(id); }

onLangChange(() => { if (shell) buildTab(shell.tab); });

shell = initSim({
  strings,
  tabs: TABS.map((id) => ({ id, labelKey: `tab.${id}` })),
  initialTab: 'charge',
  onTab: buildTab,
});
shell.start();

if (DEBUG) window.__sim = { get S() { return S; }, groupData, rcLevels, planeC };
