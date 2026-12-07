// Sec 2 S — Chapter 18: Oersted, straight wire, loop and flat coil, solenoid, Helmholtz coils, coils and magnets.
import strings from './strings.js';
import { initSim, DEBUG } from '../../../shared/sim-shell.js';
import { t, onLangChange } from '../../../shared/i18n.js';
import { num, qty, sci } from '../../../shared/format.js';
import { createButton, createSegmented, createSlider, el } from '../../../shared/controls.js';
import { setupCanvas, cssVar, onThemeChange, roundRect, font, arrow } from '../../../shared/draw.js';
import { createLoop } from '../../../shared/loop.js';
import { label } from '../../../shared/figures.js';
import { calcCell, calcSig, calcDone } from '../../../shared/calc-cell.js';
import { drawBar, drawCompass } from '../../../shared/magnet-draw.js';

const TAU2 = 2 * Math.PI, DEG = Math.PI / 180, PI = Math.PI;
const MU0 = 4 * PI * 1e-7, BH = 2e-5;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const hyp = Math.hypot;
const r2 = (x) => Math.round(x * 100) / 100;

/* ================================================================
   Physics
   ================================================================ */
const Bwire = (I, dm) => (2e-7 * Math.abs(I)) / dm;
const Bloop = (N, I, Rm, xm) => (MU0 * N * Math.abs(I) * Rm * Rm) / (2 * (Rm * Rm + xm * xm) ** 1.5);
function Bsol(N, I, Lm, xm, a = 0.02) { const n = N / Lm, x1 = xm + Lm / 2, x2 = xm - Lm / 2; return ((MU0 * n * Math.abs(I)) / 2) * (x1 / hyp(x1, a) - x2 / hyp(x2, a)); }
// Biot–Savart for a coil of axis x at x0 (radius R, N turns, current I), at the point (x, y, 0); returns [Bx, By]
function coilB(x0, R, N, I, x, y) {
  let bx = 0, by = 0; const n = 72, k = (MU0 * N * I) / (4 * PI);
  for (let i = 0; i < n; i++) {
    const p = (i + 0.5) * (TAU2 / n), cy = R * Math.cos(p), cz = R * Math.sin(p);
    const dly = -R * Math.sin(p) * (TAU2 / n), dlz = R * Math.cos(p) * (TAU2 / n);
    const rx = x - x0, ry = y - cy, rz = -cz, r3 = (rx * rx + ry * ry + rz * rz) ** 1.5 + 1e-18;
    // dl × r with dl = (0, dly, dlz)
    bx += k * (dly * rz - dlz * ry) / r3; by += k * (dlz * rx) / r3;
  }
  return [bx, by];
}
// 2-D cross-section: line currents (I > 0 out of the page ⊙), field (−I dy, I dx)/r²
function field2D(cur, x, y) {
  let bx = 0, by = 0;
  for (const c of cur) { const dx = x - c.x, dy = y - c.y, d2 = dx * dx + dy * dy + 30; bx += (-c.I * dy) / d2; by += (c.I * dx) / d2; }
  return [bx, by];
}
// screen version (y down): out of the page ⊙ gives an anticlockwise circle on the screen
const field2Ds = (cur, x, y) => { const [bx, by] = field2D(cur.map((c) => ({ x: c.x, y: -c.y, I: c.I })), x, -y); return [bx, -by]; };
function traceClosed(cur, starts, box, stopNear) {
  const lines = [];
  for (const [sx, sy] of starts) {
    let x = sx, y = sy; const pts = [[x, y]];
    for (let i = 0; i < 2400; i++) {
      const [bx, by] = field2Ds(cur, x, y), L = hyp(bx, by); if (!L) break;
      const mx = x + (1.25 * bx) / L, my = y + (1.25 * by) / L, [cx2, cy2] = field2Ds(cur, mx, my), L2 = hyp(cx2, cy2) || 1;
      x += (2.5 * cx2) / L2; y += (2.5 * cy2) / L2; pts.push([x, y]);
      if (x < box[0] || x > box[2] || y < box[1] || y > box[3]) break;
      if (i > 40 && hyp(x - sx, y - sy) < 3) { pts.push([sx, sy]); break; }
      if (stopNear && cur.some((c) => hyp(x - c.x, y - c.y) < stopNear)) break;
    }
    lines.push(pts);
  }
  return lines;
}
function drawLines(ctx, lines, color = 'rgba(224,123,0,0.7)', arrows = 2) {
  ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = 1.4;
  for (const pts of lines) {
    if (pts.length < 6) continue;
    ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke();
    for (let a = 1; a <= arrows; a++) {
      const k = Math.floor((pts.length * a) / (arrows + 1)), [x1, y1] = pts[k], [x2, y2] = pts[Math.min(k + 1, pts.length - 1)], L = hyp(x2 - x1, y2 - y1) || 1, ux = (x2 - x1) / L, uy = (y2 - y1) / L;
      ctx.beginPath(); ctx.moveTo(x1 + ux * 6, y1 + uy * 6); ctx.lineTo(x1 - ux * 4 - uy * 4, y1 - uy * 4 + ux * 4); ctx.lineTo(x1 - ux * 4 + uy * 4, y1 - uy * 4 - ux * 4); ctx.closePath(); ctx.fill();
    }
  }
}
function seeded(n) { let s = n; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; }
function makeFilings(fieldFn, box, skip, n = 1000) {
  const rnd = seeded(777), out = []; let guard = 0;
  while (out.length < n && guard++ < 30000) {
    const x = box[0] + rnd() * (box[2] - box[0]), y = box[1] + rnd() * (box[3] - box[1]);
    if (skip(x, y)) continue;
    const [bx, by] = fieldFn(x, y), B = hyp(bx, by);
    if (rnd() > Math.min(1, B * 25)) continue;
    out.push([x, y, Math.atan2(by, bx)]);
  }
  return out;
}
function drawFilings(ctx, f) { ctx.strokeStyle = cssVar('--text'); ctx.globalAlpha = 0.5; ctx.lineWidth = 1.3; ctx.beginPath(); for (const [x, y, a] of f) { const c = Math.cos(a) * 3.5, s = Math.sin(a) * 3.5; ctx.moveTo(x - c, y - s); ctx.lineTo(x + c, y + s); } ctx.stroke(); ctx.globalAlpha = 1; }

/* ================================================================
   State
   ================================================================ */
function initialState(tab) {
  switch (tab) {
    case 'oersted': return { on: false, sense: 1, I: 2, rows: [], fb: null };
    case 'wire': return { sc: 'wire', I: 5, sense: 1, s2: 'same', px: 380, py: 160, show: { filings: true, lines: false, vecs: false }, rows: [], fb: null };
    case 'loop': return { sc: 'coil', N: 50, R: 20, I: 2, sense: 1, x: 0, show: { lines: true, filings: false, graph: true }, rows: [], fb: null };
    case 'solenoid': return { sc: 'sol', N: 500, L: 50, I: 2, sense: 1, x: 0, on: true, I14: 20, show: { lines: true, filings: false }, rows: [], fb: null };
    case 'helmholtz': return { sc: 'hh', R: 10, N: 100, I: 2, d: 10, same: true, d18: 6.5, px: 300, py: 175, rows: [], fb: null };
    default: return { sc: 'face', sense: 1, sense2: 1, pole: 'N', on: true, core: true, ang: 0, w: 0, bell: 0, rows: [], fb: null };
  }
}
const TABS = ['oersted', 'wire', 'loop', 'solenoid', 'helmholtz', 'faces'];
let S = Object.fromEntries(TABS.map((k) => [k, initialState(k)]));

/* ================================================================
   Canvas and loop
   ================================================================ */
const HEIGHTS = { oersted: 360, wire: 400, loop: 400, solenoid: 400, helmholtz: 400, faces: 360 };
let shell;
let drawQueued = false;
let now = 0;
const canvas = document.getElementById('stage');
canvas.style.touchAction = 'none';
const view = setupCanvas(canvas, { width: 600, height: 380, maxHeightVh: () => (window.innerWidth < 880 ? 50 : 74), onResize: () => requestDraw() });
function requestDraw() { if (drawQueued) return; drawQueued = true; requestAnimationFrame(() => { drawQueued = false; draw(); }); }
onThemeChange(() => requestDraw());
let needle = 0, needleW = 0;
const loop = createLoop({
  step(dt) {
    now += dt;
    if (!shell) return false;
    const st = S[shell.tab];
    if (shell.tab === 'oersted') { const tgt = oeAngle(st); needleW += (-12 * Math.sin(needle - tgt) - 2.5 * needleW) * dt; needle += needleW * dt; }
    if (shell.tab === 'faces') {
      const F = facesForce(st); st.w += (-8 * st.ang + 3 * F - 1.5 * st.w) * dt; st.ang += st.w * dt;
      if (st.sc === 'em' && st.on) st.bell += dt;
    }
    return true;
  },
  render() { draw(); updateMeasures(); },
});

/* ================================================================
   Drawing helpers
   ================================================================ */
function note(ctx, s, x, y, align = 'center', size = 11, color = cssVar('--muted'), weight = 700) { label(ctx, s, x, y, { size, weight, color, align, halo: color !== '#fff' }); }
const INK = () => cssVar('--text');
const CB = '#e07b00', CU = '#c47a3a';
function vec(ctx, x, y, dx, dy, color, name, width = 2.6) {
  if (hyp(dx, dy) < 2) return;
  ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = width; arrow(ctx, x, y, x + dx, y + dy, 9);
  if (name) { const L = hyp(dx, dy); note(ctx, name, x + dx + (dx / L) * 14, y + dy + (dy / L) * 14, 'center', 12, color, 800); }
}
const dashed = (ctx, x1, y1, x2, y2, c = cssVar('--muted')) => { ctx.strokeStyle = c; ctx.lineWidth = 1.2; ctx.setLineDash([5, 4]); ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); ctx.setLineDash([]); };
// wire seen end-on: ⊙ (out) or ⊗ (in)
function endOn(ctx, x, y, out, r = 9) {
  ctx.fillStyle = CU; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU2); ctx.fill(); ctx.strokeStyle = '#5a3a1a'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.strokeStyle = '#fff';
  if (out) { ctx.beginPath(); ctx.arc(x, y, r * 0.3, 0, TAU2); ctx.fill(); } else { ctx.lineWidth = 2; const k = r * 0.5; ctx.beginPath(); ctx.moveTo(x - k, y - k); ctx.lineTo(x + k, y + k); ctx.moveTo(x + k, y - k); ctx.lineTo(x - k, y + k); ctx.stroke(); }
}
function tesla(ctx, x, y, text) {
  ctx.fillStyle = cssVar('--meter-body'); ctx.strokeStyle = '#7b5bd6'; ctx.lineWidth = 2.5; roundRect(ctx, x - 58, y - 22, 116, 44, 8); ctx.fill(); ctx.stroke();
  ctx.fillStyle = cssVar('--lcd-bg'); roundRect(ctx, x - 51, y - 12, 102, 26, 4); ctx.fill();
  ctx.fillStyle = cssVar('--lcd-ink'); ctx.font = '700 14px ui-monospace, Menlo, Consolas, monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, x, y + 2);
  ctx.fillStyle = '#7b5bd6'; roundRect(ctx, x - 10, y - 30, 20, 16, 8); ctx.fill(); note(ctx, 'T', x, y - 22, 'center', 11, '#fff', 800);
}
const teslaTxt = (B) => (B >= 1e-3 ? `${num(B * 1e3, 2)} mT` : `${num(B * 1e6, 2)} µT`);
function probe(ctx, x, y, mx, my) { ctx.strokeStyle = '#7b5bd6'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(mx, my); ctx.stroke(); ctx.fillStyle = '#7b5bd6'; ctx.beginPath(); ctx.arc(x, y, 6, 0, TAU2); ctx.fill(); note(ctx, 'P', x + 10, y - 12, 'left', 12, '#7b5bd6', 800); }
function plot(ctx, b, xMin, xMax, yMax, xLab, yLab, fn, marker) {
  const X = (x) => b.x + ((x - xMin) / (xMax - xMin)) * b.w, Y = (y) => b.y + b.h - (y / yMax) * b.h;
  ctx.strokeStyle = cssVar('--border'); ctx.lineWidth = 1; ctx.strokeRect(b.x, b.y, b.w, b.h);
  ctx.strokeStyle = INK(); ctx.beginPath(); ctx.moveTo(X(0), b.y); ctx.lineTo(X(0), b.y + b.h); ctx.stroke();
  ctx.strokeStyle = CB; ctx.lineWidth = 2; ctx.beginPath();
  for (let i = 0; i <= 160; i++) { const x = xMin + ((xMax - xMin) * i) / 160, y = fn(x); if (i) ctx.lineTo(X(x), Y(y)); else ctx.moveTo(X(x), Y(y)); }
  ctx.stroke();
  if (marker != null) { ctx.fillStyle = '#7b5bd6'; ctx.beginPath(); ctx.arc(X(marker), Y(fn(marker)), 4, 0, TAU2); ctx.fill(); }
  note(ctx, xLab, b.x + b.w - 2, b.y + b.h + 10, 'right', 10, INK()); note(ctx, yLab, b.x + 4, b.y + 8, 'left', 10, INK());
}

function draw() {
  if (!shell) return;
  const tab = shell.tab;
  if (view.height !== HEIGHTS[tab]) view.setLogicalSize(600, HEIGHTS[tab]);
  const ctx = view.begin();
  ctx.fillStyle = cssVar('--scene-bg'); roundRect(ctx, 0, 0, 600, HEIGHTS[tab], 14); ctx.fill();
  ({ oersted: drawOersted, wire: drawWire, loop: drawLoop, solenoid: drawSol, helmholtz: drawHH, faces: drawFaces })[tab](ctx, S[tab]);
}

/* ---------- Oersted ---------- */
const oeB = (st) => (st.on ? Bwire(st.I, 0.01) : 0);
// needle angle measured from the north towards the east (screen: clockwise); current northward (sense 1) above → north pole to the west
function oeAngle(st) { return st.on ? -st.sense * Math.atan2(oeB(st), BH) : 0; }
function drawOersted(ctx, st) {
  const cx = 220, cy = 190;
  ctx.fillStyle = cssVar('--surface'); ctx.beginPath(); ctx.arc(cx, cy, 120, 0, TAU2); ctx.fill(); ctx.strokeStyle = cssVar('--border'); ctx.stroke();
  note(ctx, 'N', cx, 52, 'center', 13, INK(), 800); note(ctx, 'S', cx, 330, 'center', 13, INK(), 800); note(ctx, 'E', cx + 134, cy, 'center', 12, INK(), 800); note(ctx, 'W', cx - 134, cy, 'center', 12, INK(), 800);
  drawCompass(ctx, cx, cy, needle - PI / 2, 100);
  // wire above the needle along the meridian
  ctx.strokeStyle = CU; ctx.globalAlpha = 0.85; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(cx, 20); ctx.lineTo(cx, 345); ctx.stroke(); ctx.globalAlpha = 1;
  if (st.on) for (const y of [80, 300]) { ctx.fillStyle = '#d6342c'; const d = st.sense > 0 ? -1 : 1; ctx.beginPath(); ctx.moveTo(cx, y + d * 12); ctx.lineTo(cx - 7, y - d * 4); ctx.lineTo(cx + 7, y - d * 4); ctx.closePath(); ctx.fill(); }
  note(ctx, 'I', cx + 14, 80, 'left', 13, '#d6342c', 800);
  // side view: wire end-on above the needle
  const sx = 470, sy = 150;
  ctx.strokeStyle = cssVar('--border'); ctx.strokeRect(sx - 100, sy - 110, 200, 220);
  if (st.on) { ctx.strokeStyle = 'rgba(224,123,0,0.6)'; ctx.lineWidth = 1.3; for (const r of [22, 40, 60]) { ctx.beginPath(); ctx.arc(sx, sy - 30, r, 0, TAU2); ctx.stroke(); } }
  endOn(ctx, sx, sy - 30, st.sense > 0, 9);
  ctx.fillStyle = cssVar('--metal'); ctx.fillRect(sx - 3, sy + 30, 6, 40); ctx.beginPath(); ctx.ellipse(sx, sy + 30, 45, 6, 0, 0, TAU2); ctx.fillStyle = 'rgba(214,52,44,0.6)'; ctx.fill();
  note(ctx, st.sense > 0 ? '⊙ I → N' : '⊗ I → S', sx, sy + 92, 'center', 11, INK(), 800);
  // circuit
  ctx.fillStyle = st.on ? '#2e8b57' : '#5a6068'; roundRect(ctx, 400, 290, 140, 40, 8); ctx.fill();
  note(ctx, `${t('ctl.switch')}: ${t(st.on ? 'sw.closed' : 'sw.open')}`, 470, 310, 'center', 11, '#fff', 800);
}

/* ---------- straight wire ---------- */
const WP = { cx: 220, cy: 200, k: 9 }; // px per cm
function wireCur(st) {
  if (st.sc === 'ex10') return [{ x: 210, y: 200, I: 1 }, { x: 390, y: 200, I: st.s2 === 'same' ? 1 : -1 }];
  if (st.sc === 'ex15') return [{ x: 156, y: 200, I: 1 }, { x: 444, y: 200, I: -1 }];
  return [{ x: WP.cx, y: WP.cy, I: st.sense }];
}
let wCache = { key: '', fil: [], lines: [] };
function wireGeom(st) {
  const cur = wireCur(st), key = JSON.stringify(cur);
  if (wCache.key === key) return wCache;
  const starts = cur.length === 1 ? [20, 40, 65, 95, 130, 170].map((r) => [cur[0].x + r, cur[0].y]) : cur.flatMap((c) => [18, 40, 70].map((r) => [c.x + r * 0.7, c.y - r * 0.7])).concat([[300, 60], [300, 340], [300, 20]]);
  wCache = { key, fil: makeFilings((x, y) => field2Ds(cur, x, y), [20, 20, 580, 380], (x, y) => cur.some((c) => hyp(x - c.x, y - c.y) < 12), 1100), lines: traceClosed(cur, starts, [0, 0, 600, 400]) };
  return wCache;
}
function drawWire(ctx, st) {
  const g = wireGeom(st), cur = wireCur(st);
  if (st.sc === 'wire' || st.sc === 'ex4') {
    ctx.fillStyle = 'rgba(205,170,120,0.35)'; ctx.fillRect(WP.cx - 180, WP.cy - 180, 360, 360);
  }
  if (st.show.filings) drawFilings(ctx, g.fil);
  if (st.show.lines || st.sc !== 'wire') drawLines(ctx, g.lines, 'rgba(224,123,0,0.55)', 1);
  for (const c of cur) endOn(ctx, c.x, c.y, c.I > 0, 10);
  if (st.sc === 'wire' || st.sc === 'ex4') {
    const px = st.sc === 'ex4' ? WP.cx + 5 * WP.k : st.px, py = st.sc === 'ex4' ? WP.cy : st.py, dpx = hyp(px - WP.cx, py - WP.cy), dcm = dpx / WP.k;
    const I = st.sc === 'ex4' ? 0.5 : st.I, B = Bwire(I, dcm / 100);
    dashed(ctx, WP.cx, WP.cy, px, py);
    const ux = (px - WP.cx) / dpx, uy = (py - WP.cy) / dpx, s = st.sc === 'ex4' ? 1 : st.sense; // ⊙ → anticlockwise on the screen
    vec(ctx, px, py, s * uy * 50, -s * ux * 50, CB, 'B', 3);
    if (st.show.vecs) for (let i = 0; i < 8; i++) { const a = (i * TAU2) / 8, x = WP.cx + dpx * Math.cos(a), y = WP.cy + dpx * Math.sin(a); vec(ctx, x, y, s * Math.sin(a) * 30, -s * Math.cos(a) * 30, 'rgba(224,123,0,0.6)', '', 2); }
    probe(ctx, px, py, 520, 340); tesla(ctx, 520, 350, teslaTxt(B));
    note(ctx, `d = ${qty(dcm, 1, 'cm')}`, (WP.cx + px) / 2, (WP.cy + py) / 2 - 12, 'center', 11, INK(), 800);
    return;
  }
  const mx = 300, my = 200;
  ctx.fillStyle = INK(); ctx.beginPath(); ctx.arc(mx, my, 4, 0, TAU2); ctx.fill(); note(ctx, 'M', mx + 8, my + 14, 'left', 12, INK(), 800);
  if (st.sc === 'ex10') {
    const s2 = st.s2 === 'same' ? 1 : -1;
    vec(ctx, mx, my, 0, -50, '#1f9e89', 'B₁', 2.4); vec(ctx, mx + 6, my, 0, -50 * -s2, '#b0469c', 'B₂', 2.4);
    note(ctx, '20 cm', 300, 230, 'center', 11, INK()); note(ctx, 'I₁', 210, 180, 'center', 12, INK(), 800); note(ctx, 'I₂', 390, 180, 'center', 12, INK(), 800);
    return;
  }
  // Exercise 15: top view, meridian horizontal (south on the left)
  dashed(ctx, 40, my, 560, my, INK()); note(ctx, 'S', 30, my, 'center', 12, INK(), 800); note(ctx, 'N', 572, my, 'center', 12, INK(), 800);
  note(ctx, 'O₁', 156, my + 22, 'center', 12, INK(), 800); note(ctx, 'O₂', 444, my + 22, 'center', 12, INK(), 800); note(ctx, '16 cm', 300, my + 40, 'center', 11, INK());
  const k = 2.5e6;
  vec(ctx, mx, my, BH * k, 0, '#1f9e89', 'B_h', 2.4); vec(ctx, mx, my, 0, -2e-5 * k, '#b0469c', 'B', 2.4); vec(ctx, mx, my, BH * k, -2e-5 * k, CB, 'B_t', 3);
  drawCompass(ctx, mx, my, -PI / 4, 26);
}

/* ---------- loop and flat coil ---------- */
const LP = { cx: 300, cy: 175, Rp: 100 };
function loopParams(st) { return st.sc === 'ex181' ? { N: 100, R: 40, I: 0.2 } : st.sc === 'ex18a' ? { N: 98, R: 6.5, I: 3 } : { N: st.N, R: st.R, I: st.I }; }
let lCache = { key: '', lines: [], fil: [] };
function loopGeom(sense) {
  if (lCache.key === String(sense)) return lCache;
  const cur = [{ x: LP.cx, y: LP.cy - LP.Rp, I: sense }, { x: LP.cx, y: LP.cy + LP.Rp, I: -sense }];
  const starts = [12, 30, 55, 80].flatMap((d) => [[LP.cx, LP.cy - LP.Rp + d], [LP.cx, LP.cy + LP.Rp - d]]).concat([25, 50].flatMap((d) => [[LP.cx, LP.cy - LP.Rp - d], [LP.cx, LP.cy + LP.Rp + d]]));
  lCache = { key: String(sense), cur, lines: traceClosed(cur, starts, [0, 0, 600, 400]), fil: makeFilings((x, y) => field2Ds(cur, x, y), [10, 10, 590, 340], (x, y) => cur.some((c) => hyp(x - c.x, y - c.y) < 12), 900) };
  return lCache;
}
function drawLoop(ctx, st) {
  if (st.sc === 'ex18a') {
    const b = { x: 80, y: 40, w: 440, h: 270 }, X = (I) => b.x + (I / 7) * b.w, Y = (B) => b.y + b.h - (B / 7) * b.h;
    ctx.strokeStyle = cssVar('--border'); ctx.lineWidth = 1;
    for (let i = 0; i <= 7; i++) { ctx.beginPath(); ctx.moveTo(X(i), b.y); ctx.lineTo(X(i), b.y + b.h); ctx.moveTo(b.x, Y(i)); ctx.lineTo(b.x + b.w, Y(i)); ctx.stroke(); note(ctx, String(i), X(i), b.y + b.h + 12, 'center', 10); note(ctx, String(i), b.x - 10, Y(i), 'right', 10); }
    note(ctx, 'I (A)', b.x + b.w, b.y + b.h + 28, 'right', 11, INK()); note(ctx, 'B₁ (mT)', b.x, b.y - 12, 'left', 11, INK());
    const data = [[1, 0.9], [2, 1.9], [3, 2.9], [4, 3.8], [5, 4.7], [6, 5.7]];
    ctx.strokeStyle = CB; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(X(0), Y(0)); ctx.lineTo(X(6.8), Y(6.8 * 0.95)); ctx.stroke();
    ctx.fillStyle = '#7b5bd6'; for (const [I, B] of data) { ctx.beginPath(); ctx.arc(X(I), Y(B), 4.5, 0, TAU2); ctx.fill(); }
    return;
  }
  const p = loopParams(st), g = loopGeom(st.sense);
  if (st.show.filings) drawFilings(ctx, g.fil);
  if (st.show.lines) drawLines(ctx, g.lines, 'rgba(224,123,0,0.6)', 2);
  ctx.strokeStyle = CU; ctx.lineWidth = 4; ctx.beginPath(); ctx.ellipse(LP.cx, LP.cy, 16, LP.Rp, 0, 0, TAU2); ctx.stroke();
  endOn(ctx, LP.cx, LP.cy - LP.Rp, st.sense > 0); endOn(ctx, LP.cx, LP.cy + LP.Rp, st.sense < 0);
  dashed(ctx, 30, LP.cy, 570, LP.cy, INK());
  const k = LP.Rp / p.R, xs = st.sc === 'coil' ? st.x : 0, px = LP.cx + xs * k;
  note(ctx, st.sense > 0 ? 'N' : 'S', LP.cx + 34, LP.cy - 30, 'center', 16, st.sense > 0 ? '#d6342c' : '#1f6fd1', 900);
  note(ctx, st.sense > 0 ? 'S' : 'N', LP.cx - 34, LP.cy - 30, 'center', 16, st.sense > 0 ? '#1f6fd1' : '#d6342c', 900);
  vec(ctx, LP.cx, LP.cy, st.sense * 50, 0, CB, 'B', 3);
  note(ctx, `R = ${qty(p.R, 1, 'cm')} · N = ${p.N} · I = ${qty(p.I, 1, 'A')}`, 20, 20, 'left', 11, INK(), 800);
  const B = Bloop(p.N, p.I, p.R / 100, xs / 100);
  probe(ctx, px, LP.cy, 520, 300); tesla(ctx, 520, 300, teslaTxt(B));
  if (st.show.graph) plot(ctx, { x: 30, y: 320, w: 400, h: 70 }, -3 * p.R, 3 * p.R, Bloop(p.N, p.I, p.R / 100, 0) * 1.1, 'x (cm)', 'B', (x) => Bloop(p.N, p.I, p.R / 100, x / 100), xs);
}

/* ---------- solenoid ---------- */
const SP = { cx: 300, cy: 170, Lp: 300, Rp: 55 };
function solParams(st) {
  return { ex182: { N: 2400, L: 60, I: 10 }, ex5: { N: 500, L: 50, I: 2 }, ex13: { N: 200, L: 80, I: 1 }, ex14: { N: 200, L: 25.12, I: st.I14 / 1000 } }[st.sc] || { N: st.N, L: st.L, I: st.I };
}
let sCache = { key: '', lines: [], fil: [] };
function solGeom(sense) {
  if (sCache.key === String(sense)) return sCache;
  const cur = [], n = 14;
  for (let i = 0; i < n; i++) { const x = SP.cx - SP.Lp / 2 + (i + 0.5) * (SP.Lp / n); cur.push({ x, y: SP.cy - SP.Rp, I: sense }, { x, y: SP.cy + SP.Rp, I: -sense }); }
  const starts = [-34, -20, -7, 7, 20, 34].map((d) => [SP.cx - SP.Lp / 2 + 25, SP.cy + d]);
  sCache = { key: String(sense), cur, lines: traceClosed(cur, starts, [-600, -600, 1200, 1000]), fil: makeFilings((x, y) => field2Ds(cur, x, y), [10, 10, 590, 390], (x, y) => cur.some((c) => hyp(x - c.x, y - c.y) < 9), 1100) };
  return sCache;
}
function topNeedle(ctx, cx, cy, axisAng, Bs, sense, label2) {
  // top view: solenoid axis at angle axisAng (0 = along the meridian, north up), needle follows B_h + B
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(axisAng);
  ctx.strokeStyle = CU; ctx.lineWidth = 3; for (let i = -6; i <= 6; i++) { ctx.beginPath(); ctx.ellipse(0, i * 14, 46, 6, 0, 0, TAU2); ctx.stroke(); }
  ctx.restore();
  const bx = Math.sin(axisAng) * sense * Bs, by = Math.cos(axisAng) * sense * Bs + BH; // components east, north
  const a = Math.atan2(bx, by);
  drawCompass(ctx, cx, cy, a - PI / 2, 34);
  dashed(ctx, cx, cy - 120, cx, cy + 120); note(ctx, 'N', cx, cy - 130, 'center', 12, INK(), 800);
  if (label2) note(ctx, label2, cx, cy + 140, 'center', 12, INK(), 800);
  return a;
}
function drawSol(ctx, st) {
  if (st.sc === 'ex13' || st.sc === 'ex14' || st.sc === 'ex17') {
    const p = solParams(st), on = st.sc !== 'ex13' || st.on;
    const Bs = st.sc === 'ex17' ? MU0 * 5000 * 0.01 : on ? (MU0 * p.N * p.I) / (p.L / 100) : 0;
    const a = topNeedle(ctx, 260, 200, st.sc === 'ex13' ? 0 : PI / 2, Bs, st.sense, '');
    const k = st.sc === 'ex13' ? 0.15e6 : 2.5e6;
    const bx = (st.sc === 'ex13' ? 0 : st.sense * Bs) * k, by = (st.sc === 'ex13' ? st.sense * Bs : 0) * k;
    vec(ctx, 470, 220, 0, -BH * k, '#1f9e89', 'B_h', 2.4); vec(ctx, 470, 220, bx, -by, '#b0469c', 'B', 2.4);
    note(ctx, `${num(Math.abs(a) / DEG, 1)}°`, 300, 120, 'left', 13, cssVar('--accent'), 800);
    return;
  }
  if (st.sc === 'ex16') {
    const cx = 300, cy = 200;
    ctx.strokeStyle = CU; ctx.lineWidth = 2; for (let i = 0; i < 18; i++) { const x = 80 + i * 26; ctx.beginPath(); ctx.ellipse(x, cy, 6, 130, 0, 0, TAU2); ctx.stroke(); }
    ctx.strokeStyle = '#7b5bd6'; for (let i = 0; i < 6; i++) { const y = cy - 40 + i * 16; ctx.beginPath(); ctx.ellipse(cx, y, 34, 5, 0, 0, TAU2); ctx.stroke(); }
    note(ctx, 'S₁', 70, 50, 'center', 13, CU, 800); note(ctx, 'S₂', cx + 50, cy - 50, 'left', 13, '#7b5bd6', 800);
    const B1 = MU0 * 2000, B2 = (MU0 * 400) / 0.05, k = 9000;
    vec(ctx, cx, cy, B1 * k, 0, '#1f9e89', 'B₁', 2.4); vec(ctx, cx, cy, 0, -B2 * k, '#b0469c', 'B₂', 2.4); vec(ctx, cx, cy, B1 * k, -B2 * k, CB, 'B', 3);
    return;
  }
  const p = solParams(st), g = solGeom(st.sense);
  if (st.show.filings) drawFilings(ctx, g.fil);
  if (st.show.lines) drawLines(ctx, g.lines, 'rgba(224,123,0,0.6)', 2);
  for (const c of g.cur) endOn(ctx, c.x, c.y, c.I > 0, 7);
  dashed(ctx, 20, SP.cy, 580, SP.cy, INK());
  note(ctx, st.sense > 0 ? 'N' : 'S', SP.cx + SP.Lp / 2 + 20, SP.cy - 20, 'center', 16, st.sense > 0 ? '#d6342c' : '#1f6fd1', 900);
  note(ctx, st.sense > 0 ? 'S' : 'N', SP.cx - SP.Lp / 2 - 20, SP.cy - 20, 'center', 16, st.sense > 0 ? '#1f6fd1' : '#d6342c', 900);
  const k = SP.Lp / p.L, xs = st.sc === 'sol' ? st.x : 0, px = SP.cx + xs * k;
  const B = Bsol(p.N, p.I, p.L / 100, xs / 100);
  probe(ctx, clamp(px, 10, 590), SP.cy, 520, 300); tesla(ctx, 520, 300, teslaTxt(B));
  note(ctx, `ℓ = ${qty(p.L, 1, 'cm')} · N = ${p.N} · I = ${qty(p.I, 2, 'A')}`, 20, 20, 'left', 11, INK(), 800);
  plot(ctx, { x: 30, y: 320, w: 400, h: 70 }, -p.L, p.L, Bsol(p.N, p.I, p.L / 100, 0) * 1.1, 'x (cm)', 'B', (x) => Bsol(p.N, p.I, p.L / 100, x / 100), xs);
}

/* ---------- Helmholtz ---------- */
function hhParams(st) { return st.sc === 'ex18b' ? { R: 6.5, N: 98, I: 3, d: st.d18, same: true } : { R: st.R, N: st.N, I: st.I, d: st.d, same: st.same }; }
function hhB(p, xm, ym) {
  const R = p.R / 100, d = p.d / 100;
  const [a1, b1] = coilB(-d / 2, R, p.N, p.I, xm, ym), [a2, b2] = coilB(d / 2, R, p.N, p.same ? p.I : -p.I, xm, ym);
  return [a1 + a2, b1 + b2];
}
const HP = { cx: 300, cy: 175 };
function drawHH(ctx, st) {
  const p = hhParams(st), k = 100 / p.R; // px per cm (radius = 100 px)
  for (const s of [-1, 1]) {
    const x = HP.cx + (s * p.d * k) / 2;
    ctx.strokeStyle = CU; ctx.lineWidth = 5; ctx.beginPath(); ctx.ellipse(x, HP.cy, 18, 100, 0, 0, TAU2); ctx.stroke();
    const up = s < 0 || p.same; endOn(ctx, x, HP.cy - 100, up); endOn(ctx, x, HP.cy + 100, !up);
  }
  dashed(ctx, 20, HP.cy, 580, HP.cy, INK()); ctx.fillStyle = INK(); ctx.beginPath(); ctx.arc(HP.cx, HP.cy, 3, 0, TAU2); ctx.fill(); note(ctx, 'O', HP.cx - 8, HP.cy + 12, 'center', 11, INK(), 800);
  const xm = (st.sc === 'hh' ? (st.px - HP.cx) / k : 0) / 100, ym = (st.sc === 'hh' ? (HP.cy - st.py) / k : 0) / 100;
  const [bx, by] = hhB(p, xm, ym), B = hyp(bx, by);
  if (st.sc === 'hh') { probe(ctx, st.px, st.py, 520, 300); vec(ctx, st.px, st.py, (bx / (B || 1)) * 36, (-by / (B || 1)) * 36, CB, 'B', 2.6); }
  tesla(ctx, 520, 300, teslaTxt(B));
  note(ctx, `R = ${qty(p.R, 1, 'cm')} · d = ${qty(p.d, 1, 'cm')} · N = ${p.N} · I = ${qty(p.I, 1, 'A')}`, 20, 20, 'left', 11, INK(), 800);
  const B0 = Math.abs(hhB(p, 0, 0)[0]) || 1e-9;
  plot(ctx, { x: 30, y: 320, w: 400, h: 70 }, -2 * p.R, 2 * p.R, B0 * 1.6, 'x (cm)', 'B', (x) => Math.abs(hhB(p, x / 100, 0)[0]), st.sc === 'hh' ? xm * 100 : 0);
}

/* ---------- coils and magnets ---------- */
function facesForce(st) {
  if (st.sc === 'magcoil') { const coilRight = st.sense > 0 ? 'N' : 'S'; return coilRight === st.pole ? -1 : 1; } // +: towards the magnet (attraction)
  if (st.sc === 'coilcoil') return st.sense === st.sense2 ? 1 : -1;
  return 0;
}
function faceLetter(ctx, x, y, isN, size = 60) {
  note(ctx, isN ? 'N' : 'S', x, y, 'center', size, isN ? '#d6342c' : '#1f6fd1', 900);
  // arrows at the ends of the letter: anticlockwise for N, clockwise for S
  const r = size * 0.75; ctx.strokeStyle = isN ? '#d6342c' : '#1f6fd1'; ctx.fillStyle = ctx.strokeStyle; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(x, y, r, isN ? -0.3 : PI + 0.3, isN ? -1.6 : PI + 1.6, isN); ctx.stroke();
}
function coilFront(ctx, x, y, R, ccw) {
  ctx.strokeStyle = CU; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(x, y, R, 0, TAU2); ctx.stroke();
  ctx.fillStyle = '#d6342c';
  for (let i = 0; i < 4; i++) { const a = (i * TAU2) / 4 + PI / 4, px = x + R * Math.cos(a), py = y + R * Math.sin(a), tx = ccw ? Math.sin(a) : -Math.sin(a), ty = ccw ? -Math.cos(a) : Math.cos(a); ctx.beginPath(); ctx.moveTo(px + tx * 10, py + ty * 10); ctx.lineTo(px - tx * 4 - ty * 6, py - ty * 4 + tx * 6); ctx.lineTo(px - tx * 4 + ty * 6, py - ty * 4 - tx * 6); ctx.closePath(); ctx.fill(); }
}
function drawFaces(ctx, st) {
  if (st.sc === 'face') {
    coilFront(ctx, 200, 180, 110, st.sense > 0);
    faceLetter(ctx, 200, 180, st.sense > 0);
    // observer
    note(ctx, '👁', 470, 180, 'center', 40, INK());
    dashed(ctx, 330, 180, 440, 180);
    return;
  }
  if (st.sc === 'magcoil' || st.sc === 'coilcoil') {
    const px = 200, py = 40, L = 160, a = st.ang * 0.7, cx = px + L * Math.sin(a), cy = py + L * Math.cos(a);
    ctx.strokeStyle = INK(); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(cx, cy - 60); ctx.stroke();
    ctx.fillStyle = '#5a6068'; ctx.fillRect(px - 60, py - 8, 120, 8);
    ctx.strokeStyle = CU; ctx.lineWidth = 6; ctx.beginPath(); ctx.ellipse(cx, cy, 14, 60, 0, 0, TAU2); ctx.stroke();
    endOn(ctx, cx, cy - 60, st.sense > 0, 7); endOn(ctx, cx, cy + 60, st.sense < 0, 7);
    note(ctx, st.sense > 0 ? 'N' : 'S', cx + 30, cy, 'center', 16, st.sense > 0 ? '#d6342c' : '#1f6fd1', 900);
    note(ctx, st.sense > 0 ? 'S' : 'N', cx - 30, cy, 'center', 16, st.sense > 0 ? '#1f6fd1' : '#d6342c', 900);
    if (st.sc === 'magcoil') drawBar(ctx, 420, cy, st.pole === 'N' ? PI : 0, 180, 40);
    else {
      const x2 = 400; ctx.strokeStyle = CU; ctx.lineWidth = 6; ctx.beginPath(); ctx.ellipse(x2, 200, 14, 60, 0, 0, TAU2); ctx.stroke();
      endOn(ctx, x2, 140, st.sense2 > 0, 7); endOn(ctx, x2, 260, st.sense2 < 0, 7);
      note(ctx, st.sense2 > 0 ? 'S' : 'N', x2 - 30, 200, 'center', 16, st.sense2 > 0 ? '#1f6fd1' : '#d6342c', 900);
      note(ctx, st.sense2 > 0 ? 'N' : 'S', x2 + 30, 200, 'center', 16, st.sense2 > 0 ? '#d6342c' : '#1f6fd1', 900);
    }
    return;
  }
  // electromagnet and bell
  const on = st.on, core = st.core;
  ctx.fillStyle = core ? '#9aa0a8' : 'rgba(0,0,0,0)'; ctx.fillRect(120, 150, 180, 40);
  ctx.strokeStyle = CU; ctx.lineWidth = 3; for (let i = 0; i < 12; i++) { ctx.beginPath(); ctx.ellipse(130 + i * 15, 170, 5, 32, 0, 0, TAU2); ctx.stroke(); }
  const vib = on && core ? Math.sin(st.bell * 60) * 6 : 0;
  ctx.fillStyle = '#5a6068'; ctx.fillRect(330 + vib, 90, 12, 160); // armature
  ctx.fillStyle = '#c9a13a'; ctx.beginPath(); ctx.arc(420, 120, 50, PI, 0); ctx.fill(); ctx.fillRect(370, 118, 100, 8); // bell
  ctx.strokeStyle = '#5a6068'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(336 + vib, 100); ctx.lineTo(400 + vib, 110); ctx.stroke();
  if (on && core) note(ctx, '🔔', 420, 60, 'center', 26, INK());
  ctx.fillStyle = on ? '#2e8b57' : '#5a6068'; roundRect(ctx, 120, 280, 180, 40, 8); ctx.fill();
  note(ctx, `${t('ctl.switch')}: ${t(on ? 'sw.closed' : 'sw.open')}`, 210, 300, 'center', 11, '#fff', 800);
  if (on) { const L = core ? 120 : 30; vec(ctx, 210, 125, L * (core ? 1 : 1), 0, CB, 'B', 3); }
}

/* ================================================================
   Dragging
   ================================================================ */
let drag = null;
function pick(p) {
  const tab = shell.tab, st = S[tab], near = (x, y, r = 28) => hyp(p.x - x, p.y - y) < r;
  if (tab === 'wire' && st.sc === 'wire' && near(st.px, st.py)) return 'P';
  if (tab === 'loop' && st.sc === 'coil' && Math.abs(p.y - LP.cy) < 26) return 'x';
  if (tab === 'solenoid' && st.sc === 'sol' && Math.abs(p.y - SP.cy) < 26) return 'xs';
  if (tab === 'helmholtz' && st.sc === 'hh' && near(st.px, st.py, 34)) return 'H';
  return null;
}
function moveDrag(p) {
  const st = S[shell.tab];
  if (drag === 'P') { const d = hyp(p.x - WP.cx, p.y - WP.cy); if (d >= 2 * WP.k && d <= 19 * WP.k) { st.px = p.x; st.py = p.y; } }
  if (drag === 'x') { const k = LP.Rp / st.R; st.x = clamp(Math.round(((p.x - LP.cx) / k) * 2) / 2, -3 * st.R, 3 * st.R); }
  if (drag === 'xs') { const k = SP.Lp / st.L; st.x = clamp(Math.round((p.x - SP.cx) / k), -st.L, st.L); }
  if (drag === 'H') { st.px = clamp(p.x, 30, 570); st.py = clamp(p.y, 60, 290); }
  refresh();
}
canvas.addEventListener('pointerdown', (ev) => { if (!shell) return; const p = view.toLogical(ev); drag = pick(p); if (drag) { canvas.setPointerCapture(ev.pointerId); moveDrag(p); } });
canvas.addEventListener('pointermove', (ev) => { if (drag) moveDrag(view.toLogical(ev)); });
canvas.addEventListener('pointerup', () => { drag = null; });
canvas.addEventListener('pointercancel', () => { drag = null; });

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
const hint = (key) => el('p', { class: 'muted', style: 'margin:4px 0 8px;font-size:0.9em' }, t(key));
function tableParts(st) {
  ui.table = el('table', { class: 'data' });
  ui.clear = el('div', { class: 'btn-row', style: 'margin-top:8px' }, [createButton({ labelKey: 'ctl.clearTable', variant: 'ghost', onClick: () => { st.rows = []; st.fb = null; refresh(); } })]);
  ui.status = statusBox();
  return [ui.table, ui.clear, ui.status];
}
function renderTable(st, cols, cells) {
  const sig = calcSig(st.rows) + st.rows.length + cols.join();
  if (sig !== tableSig) { ui.table.replaceChildren(el('thead', {}, el('tr', {}, cols.map((k) => el('th', {}, t(k))))), el('tbody', {}, st.rows.map((r) => el('tr', {}, cells(r))))); tableSig = sig; }
  ui.table.hidden = st.rows.length === 0; ui.clear.hidden = ui.table.hidden; showStatus(ui.status, st.fb);
}
const SUP = { '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };
function sciParts(x) { const a = Math.abs(x); if (a === 0 || (a >= 0.1 && a < 1e5)) return { m: x, e: 0 }; let e = Math.floor(Math.log10(a)), m = x / 10 ** e; if (Math.abs(Number(m.toFixed(2))) >= 10) { e += 1; m /= 10; } return { m, e }; }
function cc(r, key, x, rel, okKey, badKey, st, prev, dec = 2) {
  const { m, e } = sciParts(x);
  const c = calcCell(r, key, { expected: m, decimals: e ? 2 : dec, tol: Math.max(Math.abs(m) * rel, e ? 0.005 : 10 ** -dec / 2), disabled: prev ? !calcDone(r, prev) : false, onCheck: (res) => { st.fb = fbOf(res, okKey, badKey); refresh(); } });
  if (e) c.append(el('span', { class: 'muted', style: 'white-space:nowrap;font-size:0.9em' }, ` × 10${String(e).split('').map((ch) => SUP[ch]).join('')}`));
  return c;
}
const recordBtn = (fn) => createButton({ labelKey: 'ctl.record', variant: 'secondary', onClick: fn });
function sceneSeg(st, tab, list, onSet) { return seg('ctl.scene', list.map((k) => [k, `sc.${k}`]), st.sc, (v) => { st.sc = v; st.rows = []; st.fb = null; onSet?.(v); buildTab(tab); }).root; }
function toggles(st, tab, keys) {
  return el('div', { class: 'ctl' }, [el('div', { class: 'ctl-head' }, el('span', { class: 'ctl-label' }, t('ctl.show'))),
    btnRow(...keys.map((k) => createButton({ labelKey: `show.${k}`, variant: st.show[k] ? 'primary' : 'secondary', onClick: () => { st.show[k] = !st.show[k]; buildTab(tab); } })))]);
}
const senseSeg = (st, key = 'sense', label2 = 'ctl.sense') => seg(label2, [[1, 'sense.a'], [-1, 'sense.b']], st[key], (v) => { st[key] = +v; refresh(); }).root;
const once = (st, row) => { if (!st.rows.length) st.rows.push(row); st.fb = null; refresh(); };
const sciQ = (x, unit) => `${sci(x, 3)} ${unit}`;

/* ---------- Oersted ---------- */
function buildOersted() {
  const st = S.oersted;
  controlsBody.append(seg('ctl.switch', [[0, 'sw.open'], [1, 'sw.closed']], st.on ? 1 : 0, (v) => { st.on = v === '1'; refresh(); }).root, senseSeg(st),
    sl('ctl.I', 0.5, 5, 0.5, st.I, 'A', 1, (v) => { st.I = v; refresh(); }).root,
    btnRow(recordBtn(() => { if (!st.on) return; st.rows.push({ I: st.I, dev: Math.round((Math.atan2(oeB(st), BH) / DEG) * 10) / 10 }); st.fb = null; refresh(); })), resetBtn('oersted'));
  ui.dl = el('dl', { class: 'meas' });
  measuresBody.append(ui.dl, ...tableParts(st));
}
function updateOersted() {
  const st = S.oersted, B = oeB(st), a = Math.atan2(B, BH) / DEG;
  measRows(ui.dl, [['', t('m.oe')], [t('m.Bw'), st.on ? sciQ(B, 'T') : '0'], [t('m.dev'), st.on ? `${num(a, 1)}° : ${t(st.sense > 0 ? 'dev.W' : 'dev.E')}` : t('dev.none')]]);
  renderTable(st, ['col.I', 'col.B', 'col.dev'], (r) => [td(num(r.I, 1)), cc(r, 'B', Bwire(r.I, 0.01), 0.01, 'fb.oeOk', 'fb.oeWrong', st), cc(r, 'a', Math.atan2(Bwire(r.I, 0.01), BH) / DEG, 0.01, 'fb.oeOk', 'fb.oeWrong', st, 'B', 1)]);
}

/* ---------- wire ---------- */
function buildWire() {
  const st = S.wire;
  controlsBody.append(sceneSeg(st, 'wire', ['wire', 'ex4', 'ex10', 'ex15']));
  if (st.sc === 'wire') controlsBody.append(hint('hintProbe'), sl('ctl.I', 0.5, 10, 0.5, st.I, 'A', 1, (v) => { st.I = v; refresh(); }).root, senseSeg(st), toggles(st, 'wire', ['filings', 'lines', 'vecs']));
  if (st.sc === 'ex10') controlsBody.append(seg('ctl.sense2', [['same', 'same'], ['opp', 'opp']], st.s2, (v) => { st.s2 = v; refresh(); }).root);
  if (st.sc === 'ex4' || st.sc === 'ex10' || st.sc === 'ex15') controlsBody.append(toggles(st, 'wire', ['filings']));
  controlsBody.append(btnRow(recordBtn(() => {
    if (st.sc === 'wire') { const d = r2(hyp(st.px - WP.cx, st.py - WP.cy) / WP.k); st.rows.push({ I: st.I, d }); st.fb = null; refresh(); }
    else if (st.sc === 'ex10') { if (!st.rows.some((r) => r.s2 === st.s2)) st.rows.push({ s2: st.s2 }); st.fb = null; refresh(); } else once(st, { sc: st.sc });
  })), resetBtn('wire'));
  ui.dl = el('dl', { class: 'meas' });
  measuresBody.append(ui.dl, ...tableParts(st));
}
function updateWire() {
  const st = S.wire;
  if (st.sc === 'wire' || st.sc === 'ex4') {
    const d = st.sc === 'ex4' ? 5 : hyp(st.px - WP.cx, st.py - WP.cy) / WP.k, I = st.sc === 'ex4' ? 0.5 : st.I;
    measRows(ui.dl, [[t('m.dist'), qty(d, 2, 'cm')], [t('m.Bp'), sciQ(Bwire(I, d / 100), 'T')], [t('m.dir'), t('dir.wire')]]);
    renderTable(st, ['col.I', 'col.d', 'col.B'], (r) => { const I2 = r.sc === 'ex4' ? 0.5 : r.I, d2 = r.sc === 'ex4' ? 5 : r.d; return [td(num(I2, 1)), td(num(d2, 2)), cc(r, 'B', Bwire(I2, d2 / 100), 0.01, 'fb.wOk', 'fb.wWrong', st)]; });
  } else if (st.sc === 'ex10') {
    const B1 = Bwire(1, 0.1);
    measRows(ui.dl, [[t('m.B12'), `${sciQ(B1, 'T')} ; ${sciQ(B1, 'T')}`], [t('m.Bres'), st.s2 === 'same' ? '0' : sciQ(2 * B1, 'T')]]);
    renderTable(st, ['col.case', 'col.B'], (r) => [td(t(r.s2)), cc(r, 'B', r.s2 === 'same' ? 0 : 2 * B1, 0.01, 'fb.w10Ok', 'fb.w10Wrong', st, null, 1)]);
  } else {
    measRows(ui.dl, [[t('m.B12'), `${sciQ(1e-5, 'T')} ; ${sciQ(1e-5, 'T')}`], [t('m.Bh'), sciQ(BH, 'T')], [t('m.needle'), '45°'], [t('m.Bres'), sciQ(Math.SQRT2 * 2e-5, 'T')]]);
    renderTable(st, ['col.Bw', 'col.al', 'col.Bt'], (r) => [cc(r, 'B', 2e-5, 0.01, 'fb.w15Ok', 'fb.w15Wrong', st), cc(r, 'a', 45, 0.01, 'fb.w15Ok', 'fb.w15Wrong', st, 'B', 0), cc(r, 't', Math.SQRT2 * 2e-5, 0.01, 'fb.w15Ok', 'fb.w15Wrong', st, 'a')]);
  }
}

/* ---------- loop ---------- */
function buildLoop() {
  const st = S.loop;
  controlsBody.append(sceneSeg(st, 'loop', ['coil', 'ex181', 'ex18a'], () => { st.x = 0; }));
  if (st.sc === 'coil') controlsBody.append(hint('hintProbe'),
    sl('ctl.N', 1, 200, 1, st.N, '', 0, (v) => { st.N = v; refresh(); }).root,
    sl('ctl.R', 5, 40, 1, st.R, 'cm', 0, (v) => { st.R = v; st.x = clamp(st.x, -3 * v, 3 * v); refresh(); }).root,
    sl('ctl.I', 0.1, 5, 0.1, st.I, 'A', 1, (v) => { st.I = v; refresh(); }).root);
  if (st.sc !== 'ex18a') controlsBody.append(senseSeg(st), toggles(st, 'loop', ['lines', 'filings', 'graph']));
  controlsBody.append(btnRow(recordBtn(() => { if (st.sc === 'coil') { st.rows.push({ N: st.N, R: st.R, I: st.I }); st.fb = null; refresh(); } else once(st, { sc: st.sc }); })), resetBtn('loop'));
  ui.dl = el('dl', { class: 'meas' });
  measuresBody.append(ui.dl, ...tableParts(st));
}
function updateLoop() {
  const st = S.loop;
  if (st.sc === 'ex18a') {
    measRows(ui.dl, [['', t('m.table18')]]);
    renderTable(st, ['col.k', 'col.R18'], (r) => [cc(r, 'k', 0.95, 0.03, 'fb.18Ok', 'fb.18Wrong', st), cc(r, 'R', (2 * PI * 1e-7 * 98) / 0.95e-3 * 100, 0.04, 'fb.18Ok', 'fb.18Wrong', st, 'k', 1)]);
    return;
  }
  const p = loopParams(st), B0 = Bloop(p.N, p.I, p.R / 100, 0), x = st.sc === 'coil' ? st.x : 0;
  measRows(ui.dl, [[t('m.Bc'), sciQ(B0, 'T')], [t('m.Bp'), `${sciQ(Bloop(p.N, p.I, p.R / 100, x / 100), 'T')} (x = ${num(x, 1)} cm)`], [t('m.faces'), t('faces.txt', { side: t(st.sense > 0 ? 'side.right' : 'side.left') })]]);
  if (st.sc === 'coil') renderTable(st, ['col.N', 'col.R', 'col.I', 'col.Bc'], (r) => [td(String(r.N)), td(String(r.R)), td(num(r.I, 1)), cc(r, 'B', Bloop(r.N, r.I, r.R / 100, 0), 0.01, 'fb.cOk', 'fb.cWrong', st)]);
  else renderTable(st, ['col.Bc'], (r) => [cc(r, 'B', Bloop(100, 0.2, 0.4, 0), 0.01, 'fb.cOk', 'fb.cWrong', st)]);
}

/* ---------- solenoid ---------- */
function buildSol() {
  const st = S.solenoid;
  controlsBody.append(sceneSeg(st, 'solenoid', ['sol', 'ex182', 'ex5', 'ex13', 'ex14', 'ex16', 'ex17'], () => { st.x = 0; }));
  if (st.sc === 'sol') controlsBody.append(hint('hintProbe'),
    sl('ctl.Ns', 100, 2400, 100, st.N, '', 0, (v) => { st.N = v; refresh(); }).root,
    sl('ctl.L', 20, 80, 5, st.L, 'cm', 0, (v) => { st.L = v; st.x = clamp(st.x, -v, v); refresh(); }).root,
    sl('ctl.I', 0.5, 10, 0.5, st.I, 'A', 1, (v) => { st.I = v; refresh(); }).root);
  if (['sol', 'ex182', 'ex5', 'ex13', 'ex14', 'ex17'].includes(st.sc)) controlsBody.append(senseSeg(st));
  if (st.sc === 'ex13') controlsBody.append(seg('ctl.switch', [[0, 'sw.open'], [1, 'sw.closed']], st.on ? 1 : 0, (v) => { st.on = v === '1'; refresh(); }).root);
  if (st.sc === 'ex14') controlsBody.append(sl('ctl.I', 0, 50, 1, st.I14, 'mA', 0, (v) => { st.I14 = v; refresh(); }).root);
  if (['sol', 'ex182', 'ex5'].includes(st.sc)) controlsBody.append(toggles(st, 'solenoid', ['lines', 'filings']));
  controlsBody.append(btnRow(recordBtn(() => { if (st.sc === 'sol') { st.rows.push({ N: st.N, L: st.L, I: st.I }); st.fb = null; refresh(); } else once(st, { sc: st.sc }); })), resetBtn('solenoid'));
  ui.dl = el('dl', { class: 'meas' });
  measuresBody.append(ui.dl, ...tableParts(st));
}
function updateSol() {
  const st = S.solenoid, sc = st.sc;
  if (sc === 'ex16') {
    const B1 = MU0 * 2000, B2 = (MU0 * 400) / 0.05;
    measRows(ui.dl, [['', t('m.ex16')], ['B₁ ; B₂', `${sciQ(B1, 'T')} ; ${sciQ(B2, 'T')}`], ['B', sciQ(hyp(B1, B2), 'T')]]);
    renderTable(st, ['col.B1', 'col.B2', 'col.B16'], (r) => [cc(r, 'a', B1, 0.01, 'fb.16Ok', 'fb.16Wrong', st), cc(r, 'b', B2, 0.01, 'fb.16Ok', 'fb.16Wrong', st, 'a'), cc(r, 'B', hyp(B1, B2), 0.01, 'fb.16Ok', 'fb.16Wrong', st, 'b')]);
    return;
  }
  if (sc === 'ex17') {
    const B = MU0 * 5000 * 0.01, a = Math.atan2(B, BH) / DEG;
    measRows(ui.dl, [['', t('m.ex17')], ['B', sciQ(B, 'T')], [t('m.dev') || '', `${num(a, 1)}°`]]);
    renderTable(st, ['col.n', 'col.Bs', 'col.al17'], (r) => [cc(r, 'n', 5000, 0.005, 'fb.17Ok', 'fb.17Wrong', st, null, 0), cc(r, 'B', B, 0.01, 'fb.17Ok', 'fb.17Wrong', st, 'n'), cc(r, 'a', a, 0.01, 'fb.17Ok', 'fb.17Wrong', st, 'B', 1)]);
    return;
  }
  const p = solParams(st), B = (MU0 * p.N * p.I) / (p.L / 100);
  const rows = [[t('m.n'), `${num(p.N / (p.L / 100), 0)} /m`], [t('m.Bs'), sciQ(B, 'T')]];
  if (sc === 'sol') rows.push([t('m.Bp'), `${sciQ(Bsol(p.N, p.I, p.L / 100, st.x / 100), 'T')} (x = ${num(st.x, 0)} cm)`], ['', t('m.unif')]);
  if (sc === 'ex13') rows.unshift(['', t('m.ex13')]), rows.push(['', t('m.ex13b')]);
  if (sc === 'ex14') rows.unshift(['', t('m.ex14')]), rows.push([t('m.dev'), `${num(Math.atan2(B, BH) / DEG, 1)}°`]);
  measRows(ui.dl, rows);
  if (sc === 'sol') renderTable(st, ['col.N', 'col.L', 'col.I', 'col.Bs'], (r) => [td(String(r.N)), td(String(r.L)), td(num(r.I, 1)), cc(r, 'B', (MU0 * r.N * r.I) / (r.L / 100), 0.01, 'fb.sOk', 'fb.sWrong', st)]);
  else if (sc === 'ex14') renderTable(st, ['col.I14'], (r) => [cc(r, 'I', (BH * 0.2512) / (MU0 * 200) * 1000, 0.01, 'fb.14Ok', 'fb.14Wrong', st, null, 1)]);
  else { const q = solParams({ sc }); renderTable(st, ['col.Bs'], (r) => [cc(r, 'B', (MU0 * q.N * q.I) / (q.L / 100), 0.01, 'fb.sOk', 'fb.sWrong', st)]); }
}

/* ---------- Helmholtz ---------- */
function buildHH() {
  const st = S.helmholtz;
  controlsBody.append(sceneSeg(st, 'helmholtz', ['hh', 'ex18b']));
  if (st.sc === 'hh') controlsBody.append(hint('hintProbe'),
    sl('ctl.Rh', 5, 15, 0.5, st.R, 'cm', 1, (v) => { st.R = v; refresh(); }).root,
    sl('ctl.d', 2, 30, 0.5, st.d, 'cm', 1, (v) => { st.d = v; refresh(); }).root,
    sl('ctl.Nh', 20, 200, 10, st.N, '', 0, (v) => { st.N = v; refresh(); }).root,
    sl('ctl.I', 0.5, 5, 0.5, st.I, 'A', 1, (v) => { st.I = v; refresh(); }).root,
    seg('ctl.hsense', [[1, 'same'], [0, 'opp']], st.same ? 1 : 0, (v) => { st.same = v === '1'; refresh(); }).root);
  else controlsBody.append(seg('ctl.d18', [[4, 'd.4'], [6.5, 'd.65'], [10, 'd.10']], st.d18, (v) => { st.d18 = +v; refresh(); }).root);
  controlsBody.append(btnRow(recordBtn(() => { if (st.sc === 'hh') { st.rows.push({ R: st.R, N: st.N, I: st.I, d: st.d, B0: Math.abs(hhB(hhParams(st), 0, 0)[0]), same: st.same }); st.fb = null; refresh(); } else once(st, { sc: st.sc }); })), resetBtn('helmholtz'));
  ui.dl = el('dl', { class: 'meas' });
  measuresBody.append(ui.dl, ...tableParts(st));
}
function updateHH() {
  const st = S.helmholtz, p = hhParams(st), B0 = Math.abs(hhB(p, 0, 0)[0]), Bf = (0.7 * MU0 * p.N * p.I) / (p.R / 100);
  const Bq = Math.abs(hhB(p, (p.R / 4) / 100, 0)[0]), unif = p.same && Math.abs(Bq - B0) / B0 < 0.03;
  measRows(ui.dl, [[t('m.B0'), sciQ(B0, 'T')], [t('m.formula'), sciQ(Bf, 'T')], ['', t(unif ? 'm.unifH' : 'm.notUnif')]].concat(st.sc === 'ex18b' ? [['', t('m.ex18b')]] : []));
  if (st.sc === 'hh') renderTable(st, ['col.R', 'col.dh', 'col.B0', 'col.Bf'], (r) => [td(num(r.R, 1)), td(num(r.d, 1)), td(sciQ(r.B0, 'T')), cc(r, 'f', (0.7 * MU0 * r.N * r.I) / (r.R / 100), 0.015, 'fb.hOk', 'fb.hWrong', st)]);
  else renderTable(st, ['col.B0'], (r) => [cc(r, 'B', (9e-7 * 98 * 3) / 0.065, 0.015, 'fb.18bOk', 'fb.18bWrong', st)]);
}

/* ---------- faces ---------- */
function buildFaces() {
  const st = S.faces;
  controlsBody.append(sceneSeg(st, 'faces', ['face', 'magcoil', 'coilcoil', 'em'], () => { st.ang = 0; st.w = 0; }));
  if (st.sc !== 'em') controlsBody.append(senseSeg(st));
  if (st.sc === 'magcoil') controlsBody.append(seg('ctl.mag', [['N', 'pole.N'], ['S', 'pole.S']], st.pole, (v) => { st.pole = v; refresh(); }).root);
  if (st.sc === 'coilcoil') controlsBody.append(senseSeg(st, 'sense2', 'ctl.sense2'));
  if (st.sc === 'em') controlsBody.append(seg('ctl.switch', [[0, 'sw.open'], [1, 'sw.closed']], st.on ? 1 : 0, (v) => { st.on = v === '1'; refresh(); }).root, seg('ctl.core', [[0, 'core.out'], [1, 'core.in']], st.core ? 1 : 0, (v) => { st.core = v === '1'; refresh(); }).root);
  controlsBody.append(resetBtn('faces'));
  ui.dl = el('dl', { class: 'meas' });
  measuresBody.append(ui.dl);
}
function updateFaces() {
  const st = S.faces;
  if (st.sc === 'face') measRows(ui.dl, [[t('m.face'), t(st.sense > 0 ? 'face.N' : 'face.S')]]);
  else if (st.sc === 'em') measRows(ui.dl, [[t('m.em'), t('em.txt')], [t('m.bell'), t(st.on && st.core ? 'bell.ring' : 'bell.off')]]);
  else measRows(ui.dl, [[t('m.int'), t(facesForce(st) > 0 ? 'att' : 'rep')]]);
}

/* ---------- tabs ---------- */
const BUILD = { oersted: buildOersted, wire: buildWire, loop: buildLoop, solenoid: buildSol, helmholtz: buildHH, faces: buildFaces };
const UPDATE = { oersted: updateOersted, wire: updateWire, loop: updateLoop, solenoid: updateSol, helmholtz: updateHH, faces: updateFaces };
function buildTab(id) { controlsBody.replaceChildren(); measuresBody.replaceChildren(); ui = {}; tableSig = ''; BUILD[id](); loop.start(); refresh(); }
function updateMeasures() { if (shell && ui.dl) UPDATE[shell.tab](); }
function refresh() { updateMeasures(); requestDraw(); }
function resetTab(id) { S[id] = initialState(id); buildTab(id); }
onLangChange(() => { if (shell) buildTab(shell.tab); });

shell = initSim({ strings, tabs: TABS.map((id) => ({ id, labelKey: `tab.${id}` })), initialTab: 'oersted', onTab: buildTab });
shell.start();

if (DEBUG) window.__sim = { get S() { return S; }, hhB, Bsol, Bloop };
