// Sec 2 S — Chapter 10: translation and rotation, moment of inertia, moment of a force, several forces, couple, equilibrium.
// Positive sense: counter-clockwise. World coordinates have y upwards.
import strings from './strings.js';
import { initSim, DEBUG } from '../../../shared/sim-shell.js';
import { t, onLangChange } from '../../../shared/i18n.js';
import { num, qty } from '../../../shared/format.js';
import { createButton, createSegmented, createSlider, el } from '../../../shared/controls.js';
import { setupCanvas, cssVar, onThemeChange, roundRect, font, arrow } from '../../../shared/draw.js';
import { createLoop } from '../../../shared/loop.js';
import { label } from '../../../shared/figures.js';
import { calcCell, calcSig, calcDone } from '../../../shared/calc-cell.js';

const TAU2 = 2 * Math.PI;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const DEG = Math.PI / 180;
const hyp = Math.hypot;
const G = 9.8;
const relTol = (x, r = 0.01, min = 0.01) => Math.max(Math.abs(x) * r, min);
const r2 = (x, d = 2) => Math.round(x * 10 ** d) / 10 ** d;
const sgn = (x, eps = 1e-9) => (x > eps ? 1 : x < -eps ? -1 : 0);

/* ================================================================
   Model
   ================================================================ */
// Table 10.1
const SOLIDS = {
  hoop: { f: (M, R) => M * R * R, txt: 'I = M R²', len: false },
  hoopD: { f: (M, R) => (M * R * R) / 2, txt: 'I = M R² / 2', len: false },
  hollow: { f: (M, R) => M * R * R, txt: 'I = M R²', len: false },
  disk: { f: (M, R) => (M * R * R) / 2, txt: 'I = M R² / 2', len: false },
  cyl: { f: (M, R) => (M * R * R) / 2, txt: 'I = M R² / 2', len: false },
  rodC: { f: (M, L) => (M * L * L) / 12, txt: 'I = M L² / 12', len: true },
  rodE: { f: (M, L) => (M * L * L) / 3, txt: 'I = M L² / 3', len: true },
  sphere: { f: (M, R) => (2 * M * R * R) / 5, txt: 'I = 2 M R² / 5', len: false },
};
function exI(st) {
  const { m1, m2, m3, side: l, Ms: M, Rs: R } = st;
  switch (st.ex) {
    case 'rods': return { I: (2 * M * l * l) / 3, txt: 'I = 2 × M ℓ² / 3' };
    case 'triA': return { I: (m2 + m3) * l * l, txt: 'I = m₂ ℓ² + m₃ ℓ²' };
    case 'triG': return { I: ((m1 + m2 + m3) * l * l) / 3, txt: 'I = (m₁ + m₂ + m₃) (ℓ/√3)²' };
    case 'triAB': return { I: m3 * (l * Math.sqrt(3) / 2) ** 2, txt: 'I = m₃ (ℓ√3 / 2)²' };
    case 'semiD': return { I: (M * R * R) / 2, txt: 'I = M R² / 2' };
    default: return { I: M * R * R, txt: 'I = M R²' };
  }
}
const rodI = (st) => st.mA * st.x * st.x + st.mB * (st.l - st.x) ** 2;
// door
const DOOR = { L: 0.9, thr: 1 };
const doorM = (st) => (st.fc === 'par' ? 0 : st.F * st.r * Math.sin((st.fc === 'thr' ? 0 : st.ang) * DEG));
// several forces
function sumData(st) {
  if (st.sc === '27a') { const a = st.mL * G * 0.10, b = -st.mR * G * 0.05; return { list: [a, b], sum: a + b }; }
  if (st.sc === '27b') { const a = st.F1 * 0.10, b = st.F2 * 0.10; return { list: [a, b], sum: a + b }; }
  const fs = barForces(st);
  const list = fs.map((f) => (f.x - st.p) * f.fy);
  return { list, sum: list.reduce((s, v) => s + v, 0) };
}
function barForces(st) {
  if (st.sc === '27c') { const a = st.a1 * DEG; return [{ x: -0.5, fx: 10 * Math.cos(a), fy: 10 * Math.sin(a) }, { x: 0.5, fx: 0, fy: 10 }]; }
  return st.forces.slice(0, st.n);
}
// couple
const WRENCH = { need: 60, tube: 0.4 };
function coupleData(st) {
  if (st.sc === 'cfree') { const x1 = -st.d / 2, x2 = st.d / 2; const M1 = (x1 - st.ax[0]) * -st.F, M2 = (x2 - st.ax[0]) * st.F; return { M1, M2, M: M1 + M2, arm: st.d }; }
  if (st.sc === 'wheel') return { M: st.F * 2 * st.Rw, arm: 2 * st.Rw };
  if (st.sc === 'cork') return { M: st.F * st.d, arm: st.d };
  const arm = st.Lw + (st.ext ? WRENCH.tube : 0);
  return { M: st.Fp * arm, arm, F: st.Fp };
}
// equilibrium
function eqData(st) {
  const W = st.m * G;
  if (st.sc === 'e105') { const b = st.beta * DEG, T = W / (2 * Math.sin(b)), Rx = T * Math.cos(b), Ry = W / 2; return { T, R: hyp(Rx, Ry), Rang: Math.atan2(Ry, Rx) / DEG, Rx, Ry }; }
  if (st.sc === 'e16') { const xc = 1 - st.cb, T = (W * (xc - 0.5)) / xc; return { T, R: W - T }; }
  if (st.sc === 'e18') { const a = st.alw * DEG; return { T: W / Math.cos(a), R: W * Math.tan(a) }; }
  return {};
}
const RULER = { L: 0.30, m: 0.05 };
const leverSum = (st) => st.m1 * G * st.d1 - st.m2 * G * st.d2;

let now = 0;
function initialState(tab) {
  switch (tab) {
    case 'motion': return { sc: 'box', w: 2, rB: 0.25, al: 20, AB: true, vel: true, traj: true, t: 0, play: true, rows: [], fb: null };
    case 'inertia': return { mode: 'rod', mA: 1, mB: 0.5, l: 1, x: 0.3, solid: 'disk', M: 2, R: 0.2, L: 1, ex: 'rods', m1: 0.1, m2: 0.2, m3: 0.3, side: 0.5, Ms: 1, Rs: 0.3, rows: [], fb: null };
    case 'moment': return { fc: 'any', F: 20, r: 0.7, ang: 90, phi: 0, rows: [], fb: null };
    case 'sum': return { sc: 'free', n: 2, p: 0, forces: [{ x: -0.3, fx: 0, fy: -8 }, { x: 0.35, fx: 0, fy: 6 }, { x: 0.1, fx: 4, fy: 4 }], mL: 1, mR: 2, F1: 10, F2: 10, a1: 45, rows: [], fb: null };
    case 'couple': return { sc: 'cfree', F: 10, d: 0.4, ax: [0.15, -0.2], Rw: 0.2, Lw: 0.3, ext: false, Fp: 150, rot: 0, rows: [], fb: null };
    default: return { sc: 'e105', m: 2, beta: 30, cb: 0, alw: 30, ob: 0.1, m1: 0.2, d1: 0.3, m2: 0.3, d2: 0.2, lines: true, tilt: 0, tip: 0, rows: [], fb: null };
  }
}
const TABS = ['motion', 'inertia', 'moment', 'sum', 'couple', 'equilibrium'];
let S = Object.fromEntries(TABS.map((k) => [k, initialState(k)]));

/* ================================================================
   Canvas and loop
   ================================================================ */
const HEIGHTS = { motion: 360, inertia: 380, moment: 400, sum: 380, couple: 380, equilibrium: 400 };
let shell;
let drawQueued = false;
const canvas = document.getElementById('stage');
canvas.style.touchAction = 'none';
const view = setupCanvas(canvas, { width: 600, height: 360, maxHeightVh: () => (window.innerWidth < 880 ? 50 : 74), onResize: () => requestDraw() });
function requestDraw() { if (drawQueued) return; drawQueued = true; requestAnimationFrame(() => { drawQueued = false; draw(); }); }
onThemeChange(() => requestDraw());

const loop = createLoop({
  step(dt) {
    now += dt;
    if (!shell) return false;
    const st = S[shell.tab];
    switch (shell.tab) {
      case 'motion': if (st.play) st.t += dt; break;
      case 'moment': {
        const M = doorM(st);
        if (Math.abs(M) > DOOR.thr) st.phi = clamp(st.phi + sgn(M) * 0.35 * dt, -15 * DEG, 45 * DEG);
        break;
      }
      case 'couple': { const c = coupleData(st); if (st.sc !== 'wrench' || c.M >= WRENCH.need) st.rot += dt * (st.sc === 'wrench' ? 0.6 : 0.8); break; }
      case 'equilibrium': {
        if (st.sc === 'lever') { const target = clamp(leverSum(st) * 25, -12, 12) * DEG; st.tilt += (target - st.tilt) * Math.min(1, dt * 3); }
        if (st.sc === 'e15') { const target = st.ob > RULER.L / 2 + 1e-9 ? -70 * DEG : 0; st.tip += (target - st.tip) * Math.min(1, dt * 2.5); }
        break;
      }
    }
    return true;
  },
  render() { draw(); updateMeasures(); },
});

/* ================================================================
   Drawing helpers
   ================================================================ */
function draw() {
  if (!shell) return;
  const tab = shell.tab;
  if (view.height !== HEIGHTS[tab]) view.setLogicalSize(600, HEIGHTS[tab]);
  const ctx = view.begin();
  ctx.fillStyle = cssVar('--scene-bg');
  roundRect(ctx, 0, 0, 600, HEIGHTS[tab], 14);
  ctx.fill();
  ({ motion: drawMotion, inertia: drawInertia, moment: drawMoment, sum: drawSum, couple: drawCouple, equilibrium: drawEquilibrium })[tab](ctx, S[tab]);
}
function note(ctx, s, x, y, align = 'center', size = 11, color = cssVar('--muted'), weight = 700) { label(ctx, s, x, y, { size, weight, color, align, halo: color !== '#fff' }); }
const C = { F: '#e07b00', F2: '#1f6fd1', W: '#2e8b57', T: '#7b5bd6', R: '#b0469c', v: '#1f6fd1', d: '#d6342c' };
function vec(ctx, x, y, dx, dy, color, name, width = 2.6) {
  if (hyp(dx, dy) < 2) return;
  ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = width;
  arrow(ctx, x, y, x + dx, y + dy, 9);
  if (name) { const L = hyp(dx, dy); note(ctx, name, x + dx + (dx / L) * 13, y + dy + (dy / L) * 13, 'center', 12, color, 800); }
}
// axis perpendicular to the screen at (x, y)
function axisDot(ctx, x, y, r = 7) {
  ctx.fillStyle = '#fff'; ctx.strokeStyle = '#222'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#222'; ctx.beginPath(); ctx.arc(x, y, 2.2, 0, TAU2); ctx.fill();
}
// curved arrow showing a sense of rotation around (x, y)
function senseArrow(ctx, x, y, r, s, color) {
  if (!s) return;
  ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = 2.4;
  const a0 = -2.4, a1 = -0.7, ph = 0.25 * Math.sin(now * 3);
  ctx.beginPath(); ctx.arc(x, y, r, a0 + ph, a1 + ph); ctx.stroke();
  const end = s > 0 ? a0 + ph : a1 + ph, dir = s > 0 ? -1 : 1; // counter-clockwise on the screen = decreasing angle
  const ex = x + r * Math.cos(end), ey = y + r * Math.sin(end);
  const tx = -Math.sin(end) * dir, ty = Math.cos(end) * dir;
  ctx.beginPath(); ctx.moveTo(ex + tx * 9, ey + ty * 9); ctx.lineTo(ex - ty * 5, ey + tx * 5); ctx.lineTo(ex + ty * 5, ey - tx * 5); ctx.closePath(); ctx.fill();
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
function hatchWall(ctx, x, y1, y2, side = -1) {
  ctx.fillStyle = '#9aa0a8'; ctx.fillRect(side < 0 ? x - 14 : x, y1, 14, y2 - y1);
  ctx.strokeStyle = '#6b7078'; ctx.lineWidth = 1;
  for (let y = y1; y < y2; y += 10) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + side * 14, y + 10); ctx.stroke(); }
}
function weightBox(ctx, x, y, w, h, color, txt) {
  ctx.fillStyle = color; roundRect(ctx, x - w / 2, y, w, h, 3); ctx.fill();
  note(ctx, txt, x, y + h / 2, 'center', 10, '#fff');
}

/* ---------- translation and rotation ---------- */
const INC = { x1: 40, y1: 90, x2: 560 }; // incline from top-left to bottom-right
function drawMotion(ctx, st) {
  const tt = st.t;
  const showAB = (A, B) => {
    if (st.AB) { ctx.strokeStyle = '#222'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(A[0], A[1]); ctx.lineTo(B[0], B[1]); ctx.stroke(); }
    for (const [P, n] of [[A, 'A'], [B, 'B']]) { ctx.fillStyle = '#d6342c'; ctx.beginPath(); ctx.arc(P[0], P[1], 4.5, 0, TAU2); ctx.fill(); note(ctx, n, P[0] + 10, P[1] - 10, 'left', 12, cssVar('--text'), 800); }
  };
  const vel = (P, v, n) => { if (st.vel) vec(ctx, P[0], P[1], v[0], v[1], C.v, n, 2.2); };
  if (st.sc === 'box') {
    const y = 280, k = 60, x = 70 + ((tt * k) % 440);
    ctx.fillStyle = '#b9a07a'; ctx.fillRect(0, y, 600, 14);
    if (st.traj) { dashed(ctx, 0, y - 62, 600, y - 62); dashed(ctx, 0, y - 18, 600, y - 18); }
    ctx.fillStyle = '#c48a4a'; ctx.fillRect(x - 60, y - 80, 120, 80); ctx.strokeStyle = '#7a4a24'; ctx.lineWidth = 2; ctx.strokeRect(x - 60, y - 80, 120, 80);
    const A = [x - 30, y - 62], B = [x + 40, y - 18];
    // ghost of the box 1 s earlier, to show that AB stays parallel to itself
    ctx.globalAlpha = 0.25; ctx.strokeStyle = '#7a4a24'; ctx.strokeRect(x - 60 - k, y - 80, 120, 80);
    if (st.AB) { ctx.strokeStyle = '#222'; ctx.beginPath(); ctx.moveTo(A[0] - k, A[1]); ctx.lineTo(B[0] - k, B[1]); ctx.stroke(); }
    ctx.globalAlpha = 1;
    showAB(A, B); vel(A, [k, 0], 'vA'); vel(B, [k, 0], 'vB');
    return;
  }
  if (st.sc === 'disk') {
    const cx = 300, cy = 185, k = 500, R = 0.30 * k, ph = st.w * tt;
    ctx.fillStyle = '#d9dee6'; ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU2); ctx.fill(); ctx.strokeStyle = '#8a9099'; ctx.lineWidth = 2; ctx.stroke();
    for (let k2 = 0; k2 < 8; k2++) { const a = -ph + (k2 * TAU2) / 8; ctx.strokeStyle = 'rgba(0,0,0,0.12)'; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + R * Math.cos(a), cy + R * Math.sin(a)); ctx.stroke(); }
    const rA = 0.10, aA = -ph, aB = -ph - 1.1;
    const A = [cx + rA * k * Math.cos(aA), cy + rA * k * Math.sin(aA)], B = [cx + st.rB * k * Math.cos(aB), cy + st.rB * k * Math.sin(aB)];
    if (st.traj) { dashed(ctx, cx + rA * k, cy, cx + rA * k, cy); ctx.setLineDash([4, 4]); ctx.strokeStyle = cssVar('--muted'); ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(cx, cy, rA * k, 0, TAU2); ctx.stroke(); ctx.beginPath(); ctx.arc(cx, cy, st.rB * k, 0, TAU2); ctx.stroke(); ctx.setLineDash([]); }
    axisDot(ctx, cx, cy);
    const kv = 150; // px per m/s
    showAB(A, B);
    vel(A, [Math.sin(aA) * rA * st.w * kv, -Math.cos(aA) * rA * st.w * kv], 'vA');
    vel(B, [Math.sin(aB) * st.rB * st.w * kv, -Math.cos(aB) * st.rB * st.w * kv], 'vB');
    senseArrow(ctx, cx, cy, 30, 1, cssVar('--accent'));
    return;
  }
  if (st.sc === 'cable') {
    const path = (s) => [40 + 520 * s, 70 + 170 * s + 40 * Math.sin(Math.PI * s)];
    ctx.strokeStyle = '#444'; ctx.lineWidth = 2; ctx.beginPath();
    for (let i = 0; i <= 60; i++) { const [x, y] = path(i / 60); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); }
    ctx.stroke();
    const s = (tt * 0.08) % 1, [px, py] = path(s), [qx, qy] = path(Math.min(1, s + 0.01));
    const v = [(qx - px) * 8, (qy - py) * 8]; // 0.08 s⁻¹ along the path, drawn × 1
    ctx.fillStyle = '#444'; ctx.beginPath(); ctx.arc(px, py, 6, 0, TAU2); ctx.fill();
    ctx.strokeStyle = '#444'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px, py + 40); ctx.stroke();
    ctx.fillStyle = '#d6342c'; roundRect(ctx, px - 32, py + 40, 64, 50, 8); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.fillRect(px - 24, py + 48, 48, 18);
    const A = [px - 18, py + 76], B = [px + 20, py + 56];
    if (st.traj) for (const [ox, oy] of [[-18, 76], [20, 56]]) { ctx.setLineDash([4, 4]); ctx.strokeStyle = cssVar('--muted'); ctx.lineWidth = 1; ctx.beginPath(); for (let i = 0; i <= 60; i++) { const [x, y] = path(i / 60); if (i) ctx.lineTo(x + ox, y + oy); else ctx.moveTo(x + ox, y + oy); } ctx.stroke(); ctx.setLineDash([]); }
    showAB(A, B); vel(A, v, 'vA'); vel(B, v, 'vB');
    return;
  }
  if (st.sc === 'ferris') {
    const cx = 300, cy = 170, R = 130, w = TAU2 / 20, ph = w * tt;
    ctx.strokeStyle = '#6b7078'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU2); ctx.stroke();
    ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx - 70, 350); ctx.moveTo(cx, cy); ctx.lineTo(cx + 70, 350); ctx.stroke();
    let A, B, piv;
    for (let k2 = 0; k2 < 8; k2++) {
      const a = -ph + (k2 * TAU2) / 8, x = cx + R * Math.cos(a), y = cy + R * Math.sin(a);
      ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(x, y); ctx.stroke();
      ctx.strokeStyle = '#444'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 10); ctx.stroke();
      ctx.fillStyle = k2 === 0 ? '#d6342c' : '#3a7bd5'; roundRect(ctx, x - 14, y + 10, 28, 22, 5); ctx.fill();
      if (k2 === 0) { A = [x - 8, y + 26]; B = [x + 9, y + 16]; piv = [x, y, a]; }
    }
    axisDot(ctx, cx, cy);
    if (st.traj) { ctx.setLineDash([4, 4]); ctx.strokeStyle = cssVar('--muted'); ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(cx - 8, cy + 26, R, 0, TAU2); ctx.stroke(); ctx.beginPath(); ctx.arc(cx + 9, cy + 16, R, 0, TAU2); ctx.stroke(); ctx.setLineDash([]); }
    const v = [Math.sin(piv[2]) * R * w * 2, -Math.cos(piv[2]) * R * w * 2];
    showAB(A, B); vel(A, v, 'vA'); vel(B, v, 'vB');
    return;
  }
  // incline: rolling wheel or sliding cylinder
  const al = st.al * DEG, len = (INC.x2 - INC.x1) / Math.cos(al), y2 = INC.y1 + (INC.x2 - INC.x1) * Math.tan(al);
  ctx.fillStyle = '#c9b48f'; ctx.beginPath(); ctx.moveTo(INC.x1, INC.y1); ctx.lineTo(INC.x2, y2); ctx.lineTo(INC.x1, y2); ctx.closePath(); ctx.fill();
  const r = 34, ux = Math.cos(al), uy = Math.sin(al), nx = Math.sin(al), ny = -Math.cos(al);
  // sliding without friction: a = g sin α; rolling cylinder (drawn only): a = (2/3) g sin α; 40 px per metre
  const a = G * Math.sin(al) * (st.sc === 'roll' ? 2 / 3 : 1), k = 40;
  const T = Math.sqrt((2 * (len - 3 * r)) / (a * k)) || 1, tc = tt % (T + 0.6);
  const ss = Math.min(len - 3 * r, 0.5 * a * k * tc * tc);
  const vv = ss >= len - 3 * r ? 0 : a * k * tc;
  const cx = INC.x1 + ux * (ss + r) + nx * r, cy = INC.y1 + uy * (ss + r) + ny * r;
  const rotA = st.sc === 'roll' ? ss / r : 0;
  ctx.fillStyle = st.sc === 'roll' ? '#3a3f48' : '#5b8fd1'; ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU2); ctx.fill();
  if (st.sc === 'roll') { ctx.fillStyle = '#9aa0a8'; ctx.beginPath(); ctx.arc(cx, cy, r * 0.6, 0, TAU2); ctx.fill(); }
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + r * Math.cos(rotA - Math.PI / 2), cy + r * Math.sin(rotA - Math.PI / 2)); ctx.stroke();
  const A = [cx, cy], B = [cx + r * Math.cos(rotA - Math.PI / 2), cy + r * Math.sin(rotA - Math.PI / 2)];
  if (st.traj) {
    dashed(ctx, INC.x1 + ux * r + nx * r, INC.y1 + uy * r + ny * r, INC.x2 - ux * 2 * r + nx * r, y2 - uy * 2 * r + ny * r);
    if (st.sc === 'roll') { ctx.setLineDash([3, 3]); ctx.strokeStyle = '#b0469c'; ctx.lineWidth = 1; ctx.beginPath(); for (let q = 0; q <= ss; q += 3) { const ra = q / r, px = INC.x1 + ux * (q + r) + nx * r + r * Math.cos(ra - Math.PI / 2), py = INC.y1 + uy * (q + r) + ny * r + r * Math.sin(ra - Math.PI / 2); if (q) ctx.lineTo(px, py); else ctx.moveTo(px, py); } ctx.stroke(); ctx.setLineDash([]); }
  }
  const kv = 0.5;
  const vA = [ux * vv * kv, uy * vv * kv];
  let vB = vA;
  if (st.sc === 'roll' && vv > 0) { const w = vv / r, rx = B[0] - cx, ry = B[1] - cy; vB = [vA[0] - ry * w * kv, vA[1] + rx * w * kv]; }
  showAB(A, B); vel(A, vA, 'vA'); vel(B, vB, 'vB');
  note(ctx, `α = ${num(st.al, 0)}°`, INC.x2 - 90, y2 - 12, 'center', 12, cssVar('--text'));
}

/* ---------- moment of inertia ---------- */
function drawInertia(ctx, st) {
  if (st.mode === 'rod') {
    const k = Math.min(440 / st.l, 300), x0 = 300 - (st.l * k) / 2, y = 120;
    ctx.strokeStyle = '#8a8f96'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x0 + st.l * k, y); ctx.stroke();
    const ball = (x, m, n, col) => { const r = 8 + 6 * Math.cbrt(m); ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU2); ctx.fill(); note(ctx, `${n} (${num(m, 1)} kg)`, x, y - r - 12, 'center', 12, cssVar('--text'), 800); };
    ball(x0, st.mA, 'A', '#3a7bd5'); ball(x0 + st.l * k, st.mB, 'B', '#e07b00');
    const ax = x0 + st.x * k;
    ctx.strokeStyle = '#222'; ctx.lineWidth = 2; ctx.setLineDash([8, 5]); ctx.beginPath(); ctx.moveTo(ax, y - 60); ctx.lineTo(ax, y + 60); ctx.stroke(); ctx.setLineDash([]);
    note(ctx, 'Δ', ax + 10, y - 56, 'left', 13, cssVar('--text'), 800);
    dimLine(ctx, x0, y + 30, ax, y + 30, `x = ${qty(st.x, 2, 'm')}`, cssVar('--text'), 12);
    dimLine(ctx, ax, y + 30, x0 + st.l * k, y + 30, `ℓ − x = ${qty(st.l - st.x, 2, 'm')}`, cssVar('--text'), 12);
    const xg = (st.mB * st.l) / (st.mA + st.mB);
    ctx.fillStyle = '#d6342c'; ctx.beginPath(); ctx.arc(x0 + xg * k, y, 4, 0, TAU2); ctx.fill(); note(ctx, 'G', x0 + xg * k, y + 16, 'center', 11, '#d6342c', 800);
    // graph I(x)
    const gx1 = x0, gx2 = x0 + st.l * k, gy1 = 220, gy2 = 350;
    const Imax = Math.max(st.mB * st.l * st.l, st.mA * st.l * st.l);
    ctx.strokeStyle = cssVar('--text'); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(gx1, gy1 - 6); ctx.lineTo(gx1, gy2); ctx.lineTo(gx2 + 8, gy2); ctx.stroke();
    ctx.strokeStyle = cssVar('--primary'); ctx.lineWidth = 2; ctx.beginPath();
    for (let i = 0; i <= 100; i++) { const x = (st.l * i) / 100, I = st.mA * x * x + st.mB * (st.l - x) ** 2, X = gx1 + x * k, Y = gy2 - (I / Imax) * (gy2 - gy1); if (i) ctx.lineTo(X, Y); else ctx.moveTo(X, Y); }
    ctx.stroke();
    const I = rodI(st);
    ctx.fillStyle = cssVar('--accent'); ctx.beginPath(); ctx.arc(ax, gy2 - (I / Imax) * (gy2 - gy1), 5, 0, TAU2); ctx.fill();
    dashed(ctx, x0 + xg * k, y + 6, x0 + xg * k, gy2, '#d6342c');
    note(ctx, 'I (kg·m²)', gx1 + 6, gy1 - 8, 'left', 10); note(ctx, 'x', gx2 + 8, gy2 - 10, 'right', 11);
    return;
  }
  if (st.mode === 'solid') { drawSolid(ctx, st.solid, st); return; }
  drawExSys(ctx, st);
}
function axisLine(ctx, x1, y1, x2, y2) { ctx.strokeStyle = '#222'; ctx.lineWidth = 2; ctx.setLineDash([9, 5]); ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); ctx.setLineDash([]); note(ctx, 'Δ', x2 + 10, y2, 'left', 13, cssVar('--text'), 800); }
function drawSolid(ctx, so, st) {
  const cx = 300, cy = 190, Rp = 70 + 120 * (st.R / 0.5), Lp = 120 + 250 * (st.L / 2);
  const mat = '#5b8fd1', dark = '#2f5d99';
  ctx.lineWidth = 2;
  switch (so) {
    case 'hoop': ctx.strokeStyle = dark; ctx.lineWidth = 8; ctx.beginPath(); ctx.ellipse(cx, cy, Rp, Rp * 0.35, 0, 0, TAU2); ctx.stroke(); axisLine(ctx, cx, cy + 130, cx, cy - 140); break;
    case 'hoopD': ctx.strokeStyle = dark; ctx.lineWidth = 8; ctx.beginPath(); ctx.arc(cx, cy, Rp * 0.8, 0, TAU2); ctx.stroke(); axisLine(ctx, cx, cy + Rp * 0.8 + 40, cx, cy - Rp * 0.8 - 40); break;
    case 'hollow': case 'cyl': {
      const h = 150, rx = Rp, ry = Rp * 0.3;
      ctx.fillStyle = so === 'cyl' ? mat : 'rgba(91,143,209,0.35)';
      ctx.beginPath(); ctx.ellipse(cx, cy + h / 2, rx, ry, 0, 0, Math.PI); ctx.lineTo(cx - rx, cy - h / 2); ctx.ellipse(cx, cy - h / 2, rx, ry, 0, Math.PI, 0, true); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = dark; ctx.stroke();
      ctx.fillStyle = so === 'cyl' ? '#7fa9e0' : 'rgba(255,255,255,0.6)'; ctx.beginPath(); ctx.ellipse(cx, cy - h / 2, rx, ry, 0, 0, TAU2); ctx.fill(); ctx.stroke();
      if (so === 'hollow') { ctx.strokeStyle = dark; ctx.beginPath(); ctx.ellipse(cx, cy - h / 2, rx - 6, ry - 2, 0, 0, TAU2); ctx.stroke(); }
      axisLine(ctx, cx, cy + h / 2 + 50, cx, cy - h / 2 - 60); break;
    }
    case 'disk': ctx.fillStyle = mat; ctx.beginPath(); ctx.ellipse(cx, cy + 6, Rp, Rp * 0.35, 0, 0, TAU2); ctx.fill(); ctx.fillStyle = '#7fa9e0'; ctx.beginPath(); ctx.ellipse(cx, cy, Rp, Rp * 0.35, 0, 0, TAU2); ctx.fill(); ctx.strokeStyle = dark; ctx.stroke(); axisLine(ctx, cx, cy + 120, cx, cy - 130); break;
    case 'rodC': case 'rodE': {
      const x1 = so === 'rodC' ? cx - Lp / 2 : cx - 40, x2 = x1 + Lp;
      ctx.strokeStyle = dark; ctx.lineWidth = 10; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x1, cy); ctx.lineTo(x2, cy); ctx.stroke(); ctx.lineCap = 'butt';
      const ax = so === 'rodC' ? cx : x1; axisLine(ctx, ax, cy + 110, ax, cy - 110);
      dimLine(ctx, x1, cy + 30, x2, cy + 30, `L = ${qty(st.L, 2, 'm')}`, cssVar('--text'), 12);
      return;
    }
    case 'sphere': { const g = ctx.createRadialGradient(cx - Rp * 0.3, cy - Rp * 0.3, Rp * 0.1, cx, cy, Rp); g.addColorStop(0, '#cfe0f7'); g.addColorStop(1, dark); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, Rp * 0.8, 0, TAU2); ctx.fill(); axisLine(ctx, cx, cy + Rp * 0.8 + 40, cx, cy - Rp * 0.8 - 40); break; }
  }
  const Rshow = so === 'hoopD' || so === 'sphere' ? Rp * 0.8 : Rp;
  dimLine(ctx, cx, cy + (so === 'hollow' || so === 'cyl' ? 75 : 0), cx + Rshow, cy + (so === 'hollow' || so === 'cyl' ? 75 : 0), `R = ${qty(st.R, 2, 'm')}`, '#d6342c', -12);
}
function drawExSys(ctx, st) {
  const cx = 300, cy = 200;
  if (st.ex === 'rods') {
    const L = 180, a1 = -10 * DEG, a2 = -70 * DEG, ox = 200, oy = 270;
    ctx.strokeStyle = '#2f5d99'; ctx.lineWidth = 9; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(ox + L * Math.cos(a1), oy + L * Math.sin(a1)); ctx.moveTo(ox, oy); ctx.lineTo(ox + L * Math.cos(a2), oy + L * Math.sin(a2)); ctx.stroke(); ctx.lineCap = 'butt';
    note(ctx, 'A', ox + (L + 14) * Math.cos(a1), oy + (L + 14) * Math.sin(a1), 'center', 13, cssVar('--text'), 800);
    note(ctx, 'B', ox + (L + 14) * Math.cos(a2), oy + (L + 14) * Math.sin(a2), 'center', 13, cssVar('--text'), 800);
    axisDot(ctx, ox, oy, 8); note(ctx, 'O (Δ)', ox - 14, oy + 16, 'right', 12, cssVar('--text'), 800);
    note(ctx, `M = ${qty(st.Ms, 1, 'kg')} · ℓ = ${qty(st.side, 2, 'm')}`, 590, 20, 'right', 12, cssVar('--text'));
    return;
  }
  if (st.ex.startsWith('tri')) {
    const s = 260, A = [cx - s / 2, cy + s * 0.29], B = [cx + s / 2, cy + s * 0.29], Cc = [cx, cy + s * 0.29 - s * 0.866];
    const Gp = [cx, cy + s * 0.29 - s * 0.289];
    ctx.strokeStyle = cssVar('--muted'); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(...A); ctx.lineTo(...B); ctx.lineTo(...Cc); ctx.closePath(); ctx.stroke();
    const ball = (P, m, n) => { const r = 7 + 9 * Math.cbrt(m); ctx.fillStyle = '#3a7bd5'; ctx.beginPath(); ctx.arc(P[0], P[1], r, 0, TAU2); ctx.fill(); note(ctx, `${n} (${num(m, 1)} kg)`, P[0], P[1] + (P === Cc ? -r - 12 : r + 14), 'center', 12, cssVar('--text'), 800); };
    ball(A, st.m1, 'A'); ball(B, st.m2, 'B'); ball(Cc, st.m3, 'C');
    if (st.ex === 'triA') axisDot(ctx, A[0], A[1], 6);
    if (st.ex === 'triG') { axisDot(ctx, Gp[0], Gp[1], 6); note(ctx, 'G', Gp[0] + 12, Gp[1], 'left', 12, cssVar('--text'), 800); for (const P of [A, B, Cc]) dashed(ctx, Gp[0], Gp[1], P[0], P[1]); }
    if (st.ex === 'triAB') { axisLine(ctx, A[0] - 60, A[1], B[0] + 50, B[1]); const H = [cx, A[1]]; dashed(ctx, Cc[0], Cc[1], H[0], H[1], '#d6342c', 1.6); note(ctx, 'ℓ√3/2', Cc[0] + 10, (Cc[1] + H[1]) / 2, 'left', 11, '#d6342c'); }
    note(ctx, `ℓ = ${qty(st.side, 2, 'm')}`, (A[0] + B[0]) / 2, A[1] + 36, 'center', 12, cssVar('--text'));
    return;
  }
  // semi-hoop
  const R = 150, oy = 280;
  ctx.strokeStyle = '#2f5d99'; ctx.lineWidth = 8; ctx.beginPath(); ctx.arc(cx, oy, R, Math.PI, 0); ctx.stroke();
  note(ctx, 'A', cx - R - 14, oy + 6, 'center', 13, cssVar('--text'), 800); note(ctx, 'B', cx + R + 14, oy + 6, 'center', 13, cssVar('--text'), 800);
  if (st.ex === 'semiD') axisLine(ctx, cx - R - 50, oy, cx + R + 40, oy);
  else { axisDot(ctx, cx, oy, 7); note(ctx, 'O (Δ)', cx + 12, oy + 14, 'left', 12, cssVar('--text'), 800); dashed(ctx, cx, oy, cx + R * Math.cos(-0.8), oy + R * Math.sin(-0.8), '#d6342c', 1.6); note(ctx, 'R', cx + 0.5 * R * Math.cos(-0.8) + 8, oy + 0.5 * R * Math.sin(-0.8), 'left', 12, '#d6342c', 800); }
  note(ctx, `M = ${qty(st.Ms, 1, 'kg')} · R = ${qty(st.Rs, 2, 'm')}`, 590, 20, 'right', 12, cssVar('--text'));
}

/* ---------- moment of a force (door seen from above) ---------- */
const DO = { x: 110, y: 300, k: 400 };
function doorGeom(st) {
  const ux = Math.cos(st.phi), uy = -Math.sin(st.phi); // screen direction of the door
  const ax = DO.x + ux * st.r * DO.k, ay = DO.y + uy * st.r * DO.k;
  const a = st.phi + (st.fc === 'thr' ? 0 : st.ang) * DEG; // world angle of F
  return { ux, uy, ax, ay, fx: Math.cos(a), fy: -Math.sin(a) };
}
function drawMoment(ctx, st) {
  const g = doorGeom(st);
  hatchWall(ctx, DO.x - 10, DO.y - 2, DO.y + 30, 1);
  ctx.fillStyle = '#9aa0a8'; ctx.fillRect(0, DO.y + 4, DO.x - 10, 22);
  // door
  ctx.save(); ctx.translate(DO.x, DO.y); ctx.rotate(-st.phi);
  ctx.fillStyle = '#b07a4a'; ctx.fillRect(0, -6, DOOR.L * DO.k, 12); ctx.strokeStyle = '#7a4a24'; ctx.lineWidth = 1.5; ctx.strokeRect(0, -6, DOOR.L * DO.k, 12);
  ctx.fillStyle = '#555'; ctx.fillRect(DOOR.L * DO.k - 40, -10, 18, 20);
  ctx.restore();
  dashed(ctx, DO.x, DO.y, DO.x + DOOR.L * DO.k + 20, DO.y, 'rgba(0,0,0,0.15)');
  axisDot(ctx, DO.x, DO.y, 8);
  note(ctx, t('hinge'), DO.x - 6, DO.y + 46, 'left', 11, cssVar('--text'));
  note(ctx, t('door'), DO.x + g.ux * 120 + g.uy * 20, DO.y + g.uy * 120 - g.ux * 20 * -1 + 4, 'center', 11, cssVar('--text'));
  // point A and r
  ctx.fillStyle = '#d6342c'; ctx.beginPath(); ctx.arc(g.ax, g.ay, 5, 0, TAU2); ctx.fill();
  note(ctx, 'A', g.ax + 4, g.ay + 18, 'left', 12, cssVar('--text'), 800);
  note(ctx, 'O', DO.x - 14, DO.y - 12, 'center', 12, cssVar('--text'), 800);
  if (st.fc === 'par') {
    ctx.strokeStyle = C.F; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(g.ax, g.ay, 12, 0, TAU2); ctx.stroke();
    ctx.fillStyle = C.F; ctx.beginPath(); ctx.arc(g.ax, g.ay, 3.5, 0, TAU2); ctx.fill();
    note(ctx, 'F ⊙', g.ax + 16, g.ay - 18, 'left', 13, C.F, 800);
    note(ctx, t('par.note'), 300, 30, 'center', 11, cssVar('--text'));
    return;
  }
  const kF = 4; // px per N
  const tipx = g.ax + g.fx * st.F * kF, tipy = g.ay + g.fy * st.F * kF;
  // line of action and perpendicular from O
  dashed(ctx, g.ax - g.fx * 700, g.ay - g.fy * 700, g.ax + g.fx * 700, g.ay + g.fy * 700, 'rgba(224,123,0,0.6)');
  const tproj = (DO.x - g.ax) * g.fx + (DO.y - g.ay) * g.fy, hx = g.ax + g.fx * tproj, hy = g.ay + g.fy * tproj;
  const d = Math.abs(st.r * Math.sin((st.fc === 'thr' ? 0 : st.ang) * DEG));
  if (d > 0.005) {
    ctx.strokeStyle = C.d; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(DO.x, DO.y); ctx.lineTo(hx, hy); ctx.stroke();
    // right angle mark
    const px = (DO.x - hx) / (hyp(DO.x - hx, DO.y - hy) || 1), py = (DO.y - hy) / (hyp(DO.x - hx, DO.y - hy) || 1);
    ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(hx + px * 10, hy + py * 10); ctx.lineTo(hx + px * 10 + g.fx * 10, hy + py * 10 + g.fy * 10); ctx.lineTo(hx + g.fx * 10, hy + g.fy * 10); ctx.stroke();
    note(ctx, `d = ${qty(d, 2, 'm')}`, (DO.x + hx) / 2 - 8, (DO.y + hy) / 2 - 10, 'right', 12, C.d, 800);
  }
  // angle α between OA and F
  if (st.fc === 'any') {
    ctx.strokeStyle = cssVar('--accent'); ctx.lineWidth = 1.5; ctx.beginPath();
    const a0 = -st.phi, a1 = -(st.phi + st.ang * DEG);
    ctx.arc(g.ax, g.ay, 26, Math.min(a0, a1), Math.max(a0, a1)); ctx.stroke();
    dashed(ctx, g.ax, g.ay, g.ax + g.ux * 60, g.ay + g.uy * 60, 'rgba(0,0,0,0.3)');
    const am = (a0 + a1) / 2; note(ctx, 'α', g.ax + 38 * Math.cos(am), g.ay + 38 * Math.sin(am), 'center', 12, cssVar('--accent'), 800);
  }
  vec(ctx, g.ax, g.ay, tipx - g.ax, tipy - g.ay, C.F, 'F', 3);
  ctx.fillStyle = C.F; ctx.beginPath(); ctx.arc(tipx, tipy, 6, 0, TAU2); ctx.globalAlpha = 0.35; ctx.fill(); ctx.globalAlpha = 1;
  const M = doorM(st);
  senseArrow(ctx, DO.x, DO.y, 36, Math.abs(M) > 1e-6 ? sgn(M) : 0, cssVar('--accent'));
  note(ctx, `ℳ = ${qty(r2(M, 2), 2, 'N·m')}`, 590, 20, 'right', 13, cssVar('--text'), 800);
}

/* ---------- several forces ---------- */
const BAR = { cx: 300, cy: 190, k: 440, kF: 10 }; // px per m, px per N
const barX = (x) => BAR.cx + x * BAR.k;
function drawSum(ctx, st) {
  const sd = sumData(st), s = sgn(sd.sum, 1e-6);
  if (st.sc === '27a') {
    const cx = 300, cy = 150, k = 1200, r1 = 0.10 * k, r2p = 0.05 * k;
    ctx.fillStyle = '#c9ced6'; ctx.beginPath(); ctx.arc(cx, cy, r1, 0, TAU2); ctx.fill(); ctx.strokeStyle = '#6b7078'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#9aa0a8'; ctx.beginPath(); ctx.arc(cx, cy, r2p, 0, TAU2); ctx.fill(); ctx.stroke();
    axisDot(ctx, cx, cy, 6);
    ctx.strokeStyle = '#333'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(cx - r1, cy); ctx.lineTo(cx - r1, 290); ctx.moveTo(cx + r2p, cy); ctx.lineTo(cx + r2p, 290); ctx.stroke();
    weightBox(ctx, cx - r1, 290, 36 + 6 * st.mL, 30, '#2e8b57', `${num(st.mL, 1)} kg`);
    weightBox(ctx, cx + r2p, 290, 36 + 6 * st.mR, 30, '#3a7bd5', `${num(st.mR, 1)} kg`);
    dimLine(ctx, cx, cy, cx - r1, cy, '2r', cssVar('--text'), -12); dimLine(ctx, cx, cy, cx + r2p, cy, 'r', cssVar('--text'), -12);
    senseArrow(ctx, cx, cy, r1 + 22, s, cssVar('--accent'));
    return;
  }
  if (st.sc === '27b') {
    const cx = 300, cy = 190, R = 100;
    ctx.fillStyle = '#d9dee6'; ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU2); ctx.fill(); ctx.strokeStyle = '#6b7078'; ctx.lineWidth = 2; ctx.stroke();
    axisDot(ctx, cx, cy, 6); note(ctx, 'O', cx + 12, cy + 14, 'left', 12, cssVar('--text'), 800);
    vec(ctx, cx - R, cy - 10, 0, st.F1 * 7, C.F, 'F₁', 3);
    vec(ctx, cx + R, cy + 10, 0, -st.F2 * 7, C.F2, 'F₂', 3);
    dashed(ctx, cx - R, cy - 120, cx - R, cy + 140, 'rgba(224,123,0,0.5)'); dashed(ctx, cx + R, cy - 140, cx + R, cy + 120, 'rgba(31,111,209,0.5)');
    senseArrow(ctx, cx, cy, 40, s, cssVar('--accent'));
    return;
  }
  // bar
  ctx.strokeStyle = 'rgba(0,0,0,0.06)'; ctx.lineWidth = 1;
  for (let x = 0; x <= 600; x += 20) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, HEIGHTS.sum); ctx.stroke(); }
  for (let y = 10; y <= HEIGHTS.sum; y += 20) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(600, y); ctx.stroke(); }
  ctx.fillStyle = '#8a6a4a'; roundRect(ctx, barX(-0.5), BAR.cy - 7, BAR.k, 14, 4); ctx.fill();
  ctx.fillStyle = cssVar('--muted'); ctx.font = font(10, 600); ctx.textAlign = 'center'; ctx.textBaseline = 'top';
  for (let x = -0.5; x <= 0.501; x += 0.1) ctx.fillText(num(x, 1), barX(x), BAR.cy + 12);
  const fs = barForces(st);
  axisDot(ctx, barX(st.p), BAR.cy, 8);
  note(ctx, 'O (Δ)', barX(st.p), BAR.cy + 40, 'center', 11, cssVar('--text'), 800);
  fs.forEach((f, i) => {
    const x = barX(f.x), dx = f.fx * BAR.kF, dy = -f.fy * BAR.kF, col = [C.F, C.F2, '#2e8b57'][i];
    // line of action and its distance to O
    const L = hyp(dx, dy);
    if (L > 1) {
      const ux = dx / L, uy = dy / L;
      dashed(ctx, x - ux * 600, BAR.cy - uy * 600, x + ux * 600, BAR.cy + uy * 600, 'rgba(0,0,0,0.18)');
      const tp = (barX(st.p) - x) * ux + (BAR.cy - BAR.cy) * uy, hx = x + ux * tp, hy = BAR.cy + uy * tp;
      if (hyp(hx - barX(st.p), hy - BAR.cy) > 4) { ctx.strokeStyle = col; ctx.globalAlpha = 0.6; ctx.lineWidth = 1.3; ctx.setLineDash([2, 3]); ctx.beginPath(); ctx.moveTo(barX(st.p), BAR.cy); ctx.lineTo(hx, hy); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1; }
    }
    vec(ctx, x, BAR.cy, dx, dy, col, `F${'₁₂₃'[i]}`, 3);
    ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, BAR.cy, 5, 0, TAU2); ctx.fill();
    if (st.sc === 'free') { ctx.globalAlpha = 0.3; ctx.beginPath(); ctx.arc(x + dx, BAR.cy + dy, 7, 0, TAU2); ctx.fill(); ctx.globalAlpha = 1; }
  });
  senseArrow(ctx, barX(st.p), BAR.cy, 46, s, cssVar('--accent'));
  note(ctx, `Σℳ = ${qty(r2(sd.sum, 2), 2, 'N·m')}`, 590, 20, 'right', 13, cssVar('--text'), 800);
}

/* ---------- couple ---------- */
const CP = { cx: 300, cy: 200, k: 400, kF: 8 };
function drawCouple(ctx, st) {
  const c = coupleData(st);
  if (st.sc === 'cfree') {
    const x1 = CP.cx - (st.d / 2) * CP.k, x2 = CP.cx + (st.d / 2) * CP.k, L = st.F * CP.kF;
    ctx.strokeStyle = '#c9b48f'; ctx.lineWidth = 12; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x1, CP.cy); ctx.lineTo(x2, CP.cy); ctx.stroke(); ctx.lineCap = 'butt';
    dashed(ctx, x1, 20, x1, HEIGHTS.couple - 20, 'rgba(224,123,0,0.5)'); dashed(ctx, x2, 20, x2, HEIGHTS.couple - 20, 'rgba(31,111,209,0.5)');
    vec(ctx, x1, CP.cy, 0, L, C.F, 'F₁', 3); vec(ctx, x2, CP.cy, 0, -L, C.F2, 'F₂', 3);
    dimLine(ctx, x1, CP.cy - 70, x2, CP.cy - 70, `d = ${qty(st.d, 2, 'm')}`, cssVar('--text'), 12);
    const axx = CP.cx + st.ax[0] * CP.k, axy = CP.cy - st.ax[1] * CP.k;
    ctx.strokeStyle = C.d; ctx.lineWidth = 1.4; ctx.setLineDash([3, 3]);
    ctx.beginPath(); ctx.moveTo(axx, axy); ctx.lineTo(x1, axy); ctx.moveTo(axx, axy); ctx.lineTo(x2, axy); ctx.stroke(); ctx.setLineDash([]);
    note(ctx, `d₁ = ${qty(Math.abs(axx - x1) / CP.k, 2, 'm')}`, (axx + x1) / 2, axy + 14, 'center', 11, C.d);
    note(ctx, `d₂ = ${qty(Math.abs(axx - x2) / CP.k, 2, 'm')}`, (axx + x2) / 2, axy - 14, 'center', 11, C.d);
    axisDot(ctx, axx, axy, 9); note(ctx, 'Δ', axx + 12, axy + 16, 'left', 13, cssVar('--text'), 800);
    senseArrow(ctx, CP.cx, CP.cy, 40, 1, cssVar('--accent'));
    return;
  }
  if (st.sc === 'wheel') {
    const R = st.Rw * 800, a = st.rot;
    ctx.strokeStyle = '#3a3f48'; ctx.lineWidth = 14; ctx.beginPath(); ctx.arc(CP.cx, CP.cy, R, 0, TAU2); ctx.stroke();
    ctx.lineWidth = 8; for (let k = 0; k < 3; k++) { const b = -a + (k * TAU2) / 3 + Math.PI / 2; ctx.beginPath(); ctx.moveTo(CP.cx, CP.cy); ctx.lineTo(CP.cx + R * Math.cos(b), CP.cy + R * Math.sin(b)); ctx.stroke(); }
    ctx.fillStyle = '#3a3f48'; ctx.beginPath(); ctx.arc(CP.cx, CP.cy, 18, 0, TAU2); ctx.fill();
    axisDot(ctx, CP.cx, CP.cy, 6);
    vec(ctx, CP.cx - R, CP.cy, 0, st.F * 4, C.F, 'F₁', 3); vec(ctx, CP.cx + R, CP.cy, 0, -st.F * 4, C.F2, 'F₂', 3);
    dimLine(ctx, CP.cx - R, CP.cy + R + 30, CP.cx + R, CP.cy + R + 30, `d = 2R = ${qty(2 * st.Rw, 2, 'm')}`, cssVar('--text'), 12);
    senseArrow(ctx, CP.cx, CP.cy, R * 0.55, 1, cssVar('--accent'));
    return;
  }
  if (st.sc === 'cork') {
    const L = st.d * 1600, a = st.rot;
    // seen from above: the handle turns about the screw axis
    ctx.fillStyle = '#d8c39a'; ctx.beginPath(); ctx.arc(CP.cx, CP.cy, 40, 0, TAU2); ctx.fill(); ctx.strokeStyle = '#a8905f'; ctx.lineWidth = 2; ctx.stroke();
    ctx.save(); ctx.translate(CP.cx, CP.cy); ctx.rotate(-a);
    ctx.fillStyle = '#7a4a24'; roundRect(ctx, -L / 2, -10, L, 20, 9); ctx.fill();
    ctx.restore();
    axisDot(ctx, CP.cx, CP.cy, 6);
    const ex = Math.cos(-a), ey = Math.sin(-a), px = -ey, py = ex;
    vec(ctx, CP.cx - ex * L / 2, CP.cy - ey * L / 2, px * st.F * 4, py * st.F * 4, C.F, 'F₁', 3);
    vec(ctx, CP.cx + ex * L / 2, CP.cy + ey * L / 2, -px * st.F * 4, -py * st.F * 4, C.F2, 'F₂', 3);
    note(ctx, `d = ${qty(st.d, 2, 'm')}`, CP.cx, CP.cy + 120, 'center', 12, cssVar('--text'));
    senseArrow(ctx, CP.cx, CP.cy, 60, 1, cssVar('--accent'));
    return;
  }
  // wrench and old tap / bolt
  const k = 560, bx = 110, by = 300, arm = c.arm, a = c.M >= WRENCH.need ? -Math.min(st.rot, 0.3) : 0;
  ctx.fillStyle = '#9aa0a8'; ctx.fillRect(bx - 40, by - 200, 30, 280); // pipe
  ctx.save(); ctx.translate(bx, by); ctx.rotate(a);
  ctx.fillStyle = '#6b7078'; ctx.beginPath(); for (let k2 = 0; k2 < 6; k2++) { const b = (k2 * TAU2) / 6; ctx.lineTo(22 * Math.cos(b), 22 * Math.sin(b)); } ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#4a5058'; roundRect(ctx, 10, -10, st.Lw * k, 20, 6); ctx.fill();
  if (st.ext) { ctx.fillStyle = 'rgba(160,165,172,0.9)'; roundRect(ctx, st.Lw * k - 30, -14, WRENCH.tube * k * 0 + (WRENCH.tube * k * 0.75), 28, 8); ctx.fill(); }
  ctx.restore();
  const Lp = st.ext ? st.Lw * k - 30 + WRENCH.tube * 0.75 * k : st.Lw * k; // end of the tube (drawn shorter so that it fits: not to scale)
  const ex = bx + Math.cos(a) * Lp, ey = by + Math.sin(a) * Lp;
  vec(ctx, ex, ey, Math.sin(a) * -st.Fp * 0.5 * -1, -Math.cos(a) * st.Fp * 0.5, C.F, 'F', 3);
  axisDot(ctx, bx, by, 6);
  note(ctx, `${t('m.need')} : ${qty(WRENCH.need, 0, 'N·m')}`, 590, 20, 'right', 11, cssVar('--text'));
  note(ctx, `ℳ = ${num(st.Fp, 0)} × ${num(arm, 2)} = ${qty(c.M, 0, 'N·m')}`, 590, 40, 'right', 13, c.M >= WRENCH.need ? '#2e8b57' : '#b3261e', 800);
  if (st.ext) note(ctx, `+ ${qty(WRENCH.tube, 2, 'm')}`, ex - 40, ey + 34, 'center', 11, cssVar('--text'));
}

/* ---------- equilibrium ---------- */
function drawEquilibrium(ctx, st) {
  const W = st.m * G;
  if (st.sc === 'e105') {
    const k = 250, ox = 110, oy = 340, b = st.beta * DEG, d = eqData(st), kN = 120 / Math.max(W, d.T, d.R);
    const X = (x) => ox + x * k, Y = (y) => oy - y * k;
    hatchWall(ctx, ox, 20, HEIGHTS.equilibrium - 20, -1);
    const cy = Math.tan(b);
    ctx.strokeStyle = '#8a6a4a'; ctx.lineWidth = 10; ctx.beginPath(); ctx.moveTo(X(0), Y(0)); ctx.lineTo(X(1), Y(0)); ctx.stroke();
    ctx.strokeStyle = '#444'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(X(1), Y(0)); ctx.lineTo(X(0), Y(cy)); ctx.stroke();
    axisDot(ctx, X(0), Y(0), 6);
    for (const [n, x, y, dx, dy] of [['A', 0, 0, -12, 16], ['B', 1, 0, 12, 16], ['C', 0, cy, -14, 0]]) note(ctx, n, X(x) + dx, Y(y) + dy, 'center', 13, cssVar('--text'), 800);
    ctx.strokeStyle = cssVar('--accent'); ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(X(1), Y(0), 34, Math.PI, Math.PI + b); ctx.stroke();
    note(ctx, `${num(st.beta, 0)}°`, X(1) - 46, Y(0) - 12, 'center', 11, cssVar('--accent'));
    if (st.lines) {
      dashed(ctx, X(0.5), Y(-0.2), X(0.5), Y(cy * 0.5 + 0.25), 'rgba(46,139,87,0.7)');
      dashed(ctx, X(0), Y(0), X(0.5) + (X(0.5) - X(0)) * 0.3, Y(cy * 0.5) - (Y(0) - Y(cy * 0.5)) * 0.3, 'rgba(176,70,156,0.7)');
      ctx.fillStyle = '#d6342c'; ctx.beginPath(); ctx.arc(X(0.5), Y(cy * 0.5), 5, 0, TAU2); ctx.fill(); note(ctx, 'M', X(0.5) + 10, Y(cy * 0.5) - 10, 'left', 12, '#d6342c', 800);
    }
    vec(ctx, X(0.5), Y(0), 0, W * kN, C.W, 'mg', 3);
    vec(ctx, X(1), Y(0), -Math.cos(b) * d.T * kN, -Math.sin(b) * d.T * kN, C.T, 'T', 3);
    vec(ctx, X(0), Y(0), d.Rx * kN, -d.Ry * kN, C.R, 'R', 3);
    note(ctx, `ℓ = 1 m · m = ${qty(st.m, 1, 'kg')}`, 590, HEIGHTS.equilibrium - 16, 'right', 11, cssVar('--text'));
    return;
  }
  if (st.sc === 'e16') {
    const k = 440, ox = 80, oy = 260, d = eqData(st), kN = 110 / Math.max(W, d.T, d.R);
    const X = (x) => ox + x * k;
    ctx.fillStyle = '#9aa0a8'; ctx.fillRect(ox - 40, 30, 120, 12);
    ctx.strokeStyle = '#444'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(X(0), 42); ctx.lineTo(X(0), oy); ctx.stroke();
    ctx.strokeStyle = '#b3261e'; ctx.lineWidth = 10; ctx.beginPath(); ctx.moveTo(X(0), oy); ctx.lineTo(X(1), oy); ctx.stroke();
    const xc = 1 - st.cb;
    ctx.fillStyle = '#5a6068'; ctx.beginPath(); ctx.moveTo(X(xc), oy + 6); ctx.lineTo(X(xc) - 14, oy + 32); ctx.lineTo(X(xc) + 14, oy + 32); ctx.closePath(); ctx.fill();
    note(ctx, 'A', X(0) - 14, oy + 6, 'center', 13, cssVar('--text'), 800); note(ctx, 'B', X(1) + 14, oy + 6, 'center', 13, cssVar('--text'), 800);
    note(ctx, st.cb > 0 ? 'C' : 'C = B', X(xc), oy + 46, 'center', 12, cssVar('--text'), 800);
    if (st.cb > 0) dimLine(ctx, X(xc), oy + 64, X(1), oy + 64, `CB = ${num(st.cb, 2)} ℓ`, cssVar('--text'), 12);
    vec(ctx, X(0.5), oy, 0, W * kN, C.W, 'mg', 3);
    if (d.T > 0.01) vec(ctx, X(0), oy - 6, 0, -d.T * kN, C.T, 'T', 3);
    vec(ctx, X(xc), oy - 6, 0, -d.R * kN, C.R, 'R', 3);
    return;
  }
  if (st.sc === 'e18') {
    const k = 300, ox = 200, oy = 240, a = st.alw * DEG, r = 0.15, d = eqData(st), kN = 120 / Math.max(W, d.T, d.R);
    const X = (x) => ox + x * k, Y = (y) => oy - y * k;
    const h = r / Math.tan(a);
    hatchWall(ctx, ox, 20, HEIGHTS.equilibrium - 20, -1);
    ctx.strokeStyle = '#444'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(X(0), Y(h)); ctx.lineTo(X(r), Y(0)); ctx.stroke();
    const g = ctx.createRadialGradient(X(r) - 15, Y(0) - 15, 5, X(r), Y(0), r * k); g.addColorStop(0, '#cfe0f7'); g.addColorStop(1, '#2f5d99');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(X(r), Y(0), r * k, 0, TAU2); ctx.fill();
    ctx.strokeStyle = cssVar('--accent'); ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(X(0), Y(h), 40, Math.PI / 2 - a, Math.PI / 2); ctx.stroke();
    note(ctx, 'α', X(0) + 18, Y(h) + 52, 'center', 12, cssVar('--accent'), 800); note(ctx, 'A', X(0) - 14, Y(h), 'center', 13, cssVar('--text'), 800);
    vec(ctx, X(r), Y(0), 0, W * kN, C.W, 'mg', 3);
    vec(ctx, X(r), Y(0), -Math.sin(a) * d.T * kN, -Math.cos(a) * d.T * kN, C.T, 'T', 3);
    vec(ctx, X(0), Y(0), d.R * kN, 0, C.R, 'R', 3);
    ctx.fillStyle = '#222'; ctx.beginPath(); ctx.arc(X(r), Y(0), 3, 0, TAU2); ctx.fill();
    return;
  }
  if (st.sc === 'e15') {
    const k = 1100, tx = 380, ty = 220, L = RULER.L * k, ob = st.ob * k;
    ctx.fillStyle = '#b9a07a'; ctx.fillRect(40, ty, tx - 40, 18); ctx.fillRect(tx - 18, ty + 18, 14, 160);
    note(ctx, t('table'), 120, ty + 34, 'center', 11, cssVar('--text'));
    ctx.save(); ctx.translate(tx, ty); ctx.rotate(-st.tip);
    ctx.fillStyle = '#e8d27a'; ctx.fillRect(ob - L, -12, L, 12); ctx.strokeStyle = '#a8905f'; ctx.lineWidth = 1.5; ctx.strokeRect(ob - L, -12, L, 12);
    ctx.fillStyle = '#d6342c'; ctx.beginPath(); ctx.arc(ob - L / 2, -6, 4, 0, TAU2); ctx.fill();
    ctx.restore();
    const rot = -st.tip, gx = tx + Math.cos(rot) * (ob - L / 2) + Math.sin(rot) * 6, gy = ty + Math.sin(rot) * (ob - L / 2) - Math.cos(rot) * 6;
    note(ctx, 'G', gx, gy - 14, 'center', 12, '#d6342c', 800);
    vec(ctx, gx, gy, 0, 60, C.W, 'mg', 2.6);
    dashed(ctx, tx, ty - 70, tx, ty + 10, '#d6342c');
    note(ctx, 'O', tx + 10, ty - 60, 'left', 13, cssVar('--text'), 800);
    note(ctx, `OB = ${qty(st.ob * 100, 1, 'cm')} · ℓ/2 = ${qty(RULER.L * 50, 0, 'cm')}`, 590, 20, 'right', 12, cssVar('--text'));
    return;
  }
  // lever
  const k = 440, cx = 300, cy = 160, a = st.tilt;
  ctx.fillStyle = '#5a6068'; ctx.beginPath(); ctx.moveTo(cx, cy + 4); ctx.lineTo(cx - 20, cy + 44); ctx.lineTo(cx + 20, cy + 44); ctx.closePath(); ctx.fill(); ctx.fillRect(cx - 40, cy + 44, 80, 8);
  const pt = (x) => [cx + Math.cos(a) * x * k, cy + Math.sin(a) * x * k];
  ctx.strokeStyle = '#8a6a4a'; ctx.lineWidth = 9; const [lx, ly] = pt(-0.5), [rx, ry] = pt(0.5); ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(rx, ry); ctx.stroke();
  for (let x = -0.5; x <= 0.501; x += 0.05) { const [hx, hy] = pt(x); ctx.fillStyle = '#5a3a1a'; ctx.beginPath(); ctx.arc(hx, hy, 1.8, 0, TAU2); ctx.fill(); }
  axisDot(ctx, cx, cy, 6);
  const hang = (x, m, col) => { const [hx, hy] = pt(x); ctx.strokeStyle = '#333'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx, hy + 60); ctx.stroke(); weightBox(ctx, hx, hy + 60, 28 + m * 50, 20 + m * 40, col, `${num(m * 1000, 0)} g`); };
  hang(-st.d1, st.m1, '#2e8b57'); hang(st.d2, st.m2, '#3a7bd5');
  const [ax1] = pt(-st.d1), [ax2] = pt(st.d2);
  dimLine(ctx, ax1, cy - 40, cx, cy - 40, `d₁ = ${qty(st.d1, 2, 'm')}`, cssVar('--text'), 12);
  dimLine(ctx, cx, cy - 40, ax2, cy - 40, `d₂ = ${qty(st.d2, 2, 'm')}`, cssVar('--text'), 12);
  senseArrow(ctx, cx, cy, 30, sgn(leverSum(st), 1e-9), cssVar('--accent'));
}

/* ================================================================
   Pointer
   ================================================================ */
let drag = null;
canvas.addEventListener('pointerdown', (ev) => {
  const p = view.toLogical(ev), tab = shell.tab;
  if (tab === 'moment' && S.moment.fc !== 'par') {
    const st = S.moment, g = doorGeom(st), tipx = g.ax + g.fx * st.F * 4, tipy = g.ay + g.fy * st.F * 4;
    if (st.fc === 'any' && hyp(p.x - tipx, p.y - tipy) < 26) drag = { k: 'tip' };
    else if (Math.abs((p.x - DO.x) * -g.uy + (p.y - DO.y) * g.ux) < 24) drag = { k: 'door' };
  } else if (tab === 'sum' && S.sum.sc === 'free') {
    const st = S.sum;
    st.forces.slice(0, st.n).forEach((f, i) => {
      const x = barX(f.x), tx = x + f.fx * BAR.kF, ty = BAR.cy - f.fy * BAR.kF;
      if (!drag && hyp(p.x - tx, p.y - ty) < 18) drag = { k: 'ftip', i };
    });
    if (!drag) st.forces.slice(0, st.n).forEach((f, i) => { if (!drag && Math.abs(p.x - barX(f.x)) < 16 && Math.abs(p.y - BAR.cy) < 20) drag = { k: 'ffoot', i }; });
  } else if (tab === 'couple' && S.couple.sc === 'cfree') drag = { k: 'axis' };
  else if (tab === 'inertia' && S.inertia.mode === 'rod') drag = { k: 'rodx' };
  if (drag) { canvas.setPointerCapture(ev.pointerId); moveDrag(p); }
});
canvas.addEventListener('pointermove', (ev) => { if (drag) moveDrag(view.toLogical(ev)); });
const endDrag = () => { drag = null; };
canvas.addEventListener('pointerup', endDrag);
canvas.addEventListener('pointercancel', endDrag);
function moveDrag(p) {
  if (drag.k === 'tip') {
    const st = S.moment, g = doorGeom(st);
    let a = Math.atan2(-(p.y - g.ay), p.x - g.ax) - st.phi;
    st.ang = ((Math.round(a / DEG / 5) * 5) % 360 + 360) % 360; ui.ang?.set(st.ang);
  } else if (drag.k === 'door') {
    const st = S.moment, g = doorGeom(st);
    st.r = clamp(Math.round((((p.x - DO.x) * g.ux + (p.y - DO.y) * g.uy) / DO.k) / 0.05) * 0.05, 0.05, DOOR.L); ui.r?.set(st.r);
  } else if (drag.k === 'ftip') {
    const f = S.sum.forces[drag.i];
    f.fx = clamp(Math.round((p.x - barX(f.x)) / BAR.kF), -15, 15); f.fy = clamp(Math.round(-(p.y - BAR.cy) / BAR.kF), -15, 15);
  } else if (drag.k === 'ffoot') {
    S.sum.forces[drag.i].x = clamp(Math.round(((p.x - BAR.cx) / BAR.k) / 0.05) * 0.05, -0.5, 0.5);
  } else if (drag.k === 'axis') {
    S.couple.ax = [clamp(r2((p.x - CP.cx) / CP.k, 2), -0.7, 0.7), clamp(r2(-(p.y - CP.cy) / CP.k, 2), -0.45, 0.45)];
  } else if (drag.k === 'rodx') {
    const st = S.inertia, k = Math.min(440 / st.l, 300), x0 = 300 - (st.l * k) / 2;
    st.x = clamp(Math.round(((p.x - x0) / k) / 0.05) * 0.05, 0, st.l); ui.x?.set(st.x);
  }
  refresh();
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
function showStatus(box, fb) { if (!fb) { box.hidden = true; return; } box.hidden = false; box.className = `status ${fb.type || ''}`; box.textContent = t(fb.key, fb.params); }
function hint(key) { return el('p', { class: 'muted', style: 'font-size:0.88rem;margin:10px 0 0', dataset: { i18n: key } }, t(key)); }
const btnRow = (...b) => el('div', { class: 'btn-row' }, b);
const resetBtn = (id) => btnRow(createButton({ labelKey: 'ui.reset', variant: 'ghost', onClick: () => resetTab(id) }));
const seg = (labelKey, opts, value, onChange) => createSegmented({ labelKey, options: opts.map(([v, k]) => ({ value: String(v), labelKey: k })), value: String(value), onChange });
const fbOf = (res, okKey, badKey) => (res === 'invalid' ? { type: 'warn', key: 'calcInvalid' } : res === 'wrong' ? { type: 'bad', key: badKey } : { type: 'good', key: okKey });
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
function toggles(labelKey, items) {
  return el('div', {}, [
    el('p', { class: 'muted', style: 'font-size:0.88rem;margin:10px 0 4px' }, t(labelKey)),
    btnRow(...items.map(([key, on, flip]) => { const b = createButton({ labelKey: key, variant: on ? 'primary' : 'secondary', onClick: () => { flip(); buildTab(shell.tab); } }); b.setAttribute('aria-pressed', String(on)); return b; })),
  ]);
}
const sl = (labelKey, min, max, step, value, unit, decimals, onInput, extra = {}) => createSlider({ labelKey, min, max, step, value, unit, decimals, onInput, ...extra });
const sense = (M) => t(Math.abs(M) < 1e-6 ? 'sense.none' : M > 0 ? 'sense.pos' : 'sense.neg');
const sMom = (M) => `${M >= 0 ? '+' : '−'}${num(Math.abs(M), 2)}`;

/* ---------- motion ---------- */
function buildMotion() {
  const st = S.motion;
  controlsBody.append(seg('ctl.scene', [['box', 'sc.box'], ['disk', 'sc.disk'], ['cable', 'sc.cable'], ['ferris', 'sc.ferris'], ['roll', 'sc.roll'], ['slide', 'sc.slide']], st.sc, (v) => { st.sc = v; st.t = 0; buildTab('motion'); }).root);
  if (st.sc === 'disk') controlsBody.append(
    sl('ctl.w', 0.5, 3, 0.5, st.w, 'rad/s', 1, (v) => { st.w = v; refresh(); }).root,
    sl('ctl.rB', 0.05, 0.30, 0.05, st.rB, 'm', 2, (v) => { st.rB = v; refresh(); }).root);
  if (st.sc === 'roll' || st.sc === 'slide') controlsBody.append(sl('ctl.alpha', 10, 35, 1, st.al, '°', 0, (v) => { st.al = v; st.t = 0; refresh(); }).root);
  const playB = createButton({ labelKey: st.play ? 'ctl.pause' : 'ctl.play', variant: 'primary', onClick: () => { st.play = !st.play; playB.dataset.i18n = st.play ? 'ctl.pause' : 'ctl.play'; playB.textContent = t(playB.dataset.i18n); } });
  const btns = [playB];
  if (st.sc === 'disk') btns.push(createButton({ labelKey: 'ctl.record', variant: 'secondary', onClick: () => { st.rows.push({ w: st.w, rB: st.rB }); st.fb = null; refresh(); } }));
  controlsBody.append(btnRow(...btns),
    toggles('ctl.show', [['show.AB', st.AB, () => { st.AB = !st.AB; }], ['show.vel', st.vel, () => { st.vel = !st.vel; }], ['show.traj', st.traj, () => { st.traj = !st.traj; }]]),
    resetBtn('motion'));
  ui.dl = el('dl', { class: 'meas' });
  measuresBody.append(ui.dl);
  if (st.sc === 'disk') measuresBody.append(...tableParts(st));
}
function updateMotion() {
  const st = S.motion;
  const type = { box: 'type.trans', disk: 'type.rot', cable: 'type.curv', ferris: 'type.ferris', roll: 'type.comb', slide: 'type.slide' }[st.sc];
  const rows = [[t('m.type'), t(type)], [t('m.ABpar'), t(st.sc === 'disk' || st.sc === 'roll' ? 'no' : 'yes')]];
  if (st.sc === 'disk') rows.push([t('m.wAB'), `${qty(st.w, 1, 'rad/s')} ; ${qty(st.w, 1, 'rad/s')}`], [t('m.vAB'), `${qty(0.1 * st.w, 2, 'm/s')} ; ${qty(st.rB * st.w, 2, 'm/s')}`]);
  if (st.sc === 'slide' || st.sc === 'roll') rows.push([t('m.a'), st.sc === 'slide' ? qty(G * Math.sin(st.al * DEG), 2, 'm/s²') : '—']);
  measRows(ui.dl, rows);
  if (st.sc !== 'disk') return;
  renderTable(st, ['col.w', 'col.rB', 'col.vB'], (r) => { const v = r.w * r.rB; return [el('td', {}, num(r.w, 1)), el('td', {}, num(r.rB, 2)),
    calcCell(r, 'v', { expected: v, decimals: 3, tol: relTol(v, 0.01, 0.002), onCheck: (res) => { st.fb = fbOf(res, 'fb.vBOk', 'fb.vBWrong'); refresh(); } })]; });
}

/* ---------- inertia ---------- */
function buildInertia() {
  const st = S.inertia;
  controlsBody.append(seg('ctl.imode', [['rod', 'im.rod'], ['solid', 'im.solid'], ['ex', 'im.ex']], st.mode, (v) => { st.mode = v; buildTab('inertia'); }).root);
  if (st.mode === 'rod') {
    ui.x = sl('ctl.x', 0, st.l, 0.05, Math.min(st.x, st.l), 'm', 2, (v) => { st.x = v; refresh(); });
    controlsBody.append(
      sl('ctl.mA', 0.1, 2, 0.1, st.mA, 'kg', 1, (v) => { st.mA = v; refresh(); }).root,
      sl('ctl.mB', 0.1, 2, 0.1, st.mB, 'kg', 1, (v) => { st.mB = v; refresh(); }).root,
      sl('ctl.l', 0.5, 2, 0.1, st.l, 'm', 1, (v) => { st.l = v; st.x = Math.min(st.x, v); buildTab('inertia'); }).root,
      ui.x.root);
  } else if (st.mode === 'solid') {
    const lenSolid = SOLIDS[st.solid].len;
    controlsBody.append(
      seg('ctl.solid', Object.keys(SOLIDS).map((k) => [k, `so.${k}`]), st.solid, (v) => { st.solid = v; buildTab('inertia'); }).root,
      sl('ctl.M', 0.5, 5, 0.5, st.M, 'kg', 1, (v) => { st.M = v; refresh(); }).root,
      lenSolid ? sl('ctl.L', 0.2, 2, 0.1, st.L, 'm', 1, (v) => { st.L = v; refresh(); }).root : sl('ctl.R', 0.05, 0.5, 0.05, st.R, 'm', 2, (v) => { st.R = v; refresh(); }).root);
  } else {
    controlsBody.append(seg('ctl.exsys', [['rods', 'ex.rods'], ['triA', 'ex.triA'], ['triG', 'ex.triG'], ['triAB', 'ex.triAB'], ['semiD', 'ex.semiD'], ['semiO', 'ex.semiO']], st.ex, (v) => { st.ex = v; buildTab('inertia'); }).root);
    if (st.ex.startsWith('tri')) controlsBody.append(
      sl('ctl.m1', 0.1, 1, 0.1, st.m1, 'kg', 1, (v) => { st.m1 = v; refresh(); }).root,
      sl('ctl.m2', 0.1, 1, 0.1, st.m2, 'kg', 1, (v) => { st.m2 = v; refresh(); }).root,
      sl('ctl.m3', 0.1, 1, 0.1, st.m3, 'kg', 1, (v) => { st.m3 = v; refresh(); }).root,
      sl('ctl.side', 0.1, 1, 0.05, st.side, 'm', 2, (v) => { st.side = v; refresh(); }).root);
    else controlsBody.append(
      sl('ctl.M', 0.5, 5, 0.5, st.Ms, 'kg', 1, (v) => { st.Ms = v; refresh(); }).root,
      st.ex === 'rods' ? sl('ctl.l', 0.1, 1, 0.05, st.side, 'm', 2, (v) => { st.side = v; refresh(); }).root : sl('ctl.R', 0.05, 0.5, 0.05, st.Rs, 'm', 2, (v) => { st.Rs = v; refresh(); }).root);
  }
  controlsBody.append(btnRow(createButton({ labelKey: 'ctl.record', variant: 'primary', onClick: () => { const d = inertiaNow(st); st.rows.push({ desc: d.desc, I: d.I }); st.fb = null; refresh(); } })), resetBtn('inertia'));
  ui.dl = el('dl', { class: 'meas' });
  measuresBody.append(ui.dl, ...tableParts(st));
}
function inertiaNow(st) {
  if (st.mode === 'rod') return { I: rodI(st), txt: 'I = mA x² + mB (ℓ − x)²', desc: `mA ${num(st.mA, 1)} ; mB ${num(st.mB, 1)} kg · ℓ ${num(st.l, 1)} · x ${num(st.x, 2)} m` };
  if (st.mode === 'solid') { const S1 = SOLIDS[st.solid], v = S1.len ? st.L : st.R; return { I: S1.f(st.M, v), txt: S1.txt, desc: `${t(`so.${st.solid}`)} · M ${num(st.M, 1)} kg · ${S1.len ? 'L' : 'R'} ${num(v, 2)} m` }; }
  const e = exI(st);
  const par = st.ex.startsWith('tri') ? `${num(st.m1, 1)} ; ${num(st.m2, 1)} ; ${num(st.m3, 1)} kg · ℓ ${num(st.side, 2)} m` : `M ${num(st.Ms, 1)} kg · ${st.ex === 'rods' ? 'ℓ' : 'R'} ${num(st.ex === 'rods' ? st.side : st.Rs, 2)} m`;
  return { I: e.I, txt: e.txt, desc: `${t(`ex.${st.ex}`)} · ${par}` };
}
function updateInertia() {
  const st = S.inertia, d = inertiaNow(st);
  const rows = [[t('m.formula'), d.txt], [t('m.I'), `${num(d.I, 4)} kg·m²`]];
  if (st.mode === 'rod') rows.push(['', t('m.Imin', { x: num((st.mB * st.l) / (st.mA + st.mB), 2) })]);
  measRows(ui.dl, rows);
  renderTable(st, ['col.sys', 'col.I'], (r) => [el('td', {}, el('small', {}, r.desc)),
    calcCell(r, 'I', { expected: r.I, decimals: 4, tol: relTol(r.I, 0.01, 0.0002), onCheck: (res) => { st.fb = fbOf(res, 'fb.IOk', 'fb.IWrong'); refresh(); } })]);
}

/* ---------- moment ---------- */
function buildMoment() {
  const st = S.moment;
  controlsBody.append(seg('ctl.fcase', [['any', 'fc.any'], ['par', 'fc.par'], ['thr', 'fc.thr']], st.fc, (v) => { st.fc = v; st.phi = 0; buildTab('moment'); }).root,
    sl('ctl.F', 5, 50, 1, st.F, 'N', 0, (v) => { st.F = v; refresh(); }).root);
  ui.r = sl('ctl.r', 0.05, DOOR.L, 0.05, st.r, 'm', 2, (v) => { st.r = v; refresh(); });
  controlsBody.append(ui.r.root);
  if (st.fc === 'any') { ui.ang = sl('ctl.ang', 0, 355, 5, st.ang, '°', 0, (v) => { st.ang = v; refresh(); }); controlsBody.append(ui.ang.root); }
  controlsBody.append(btnRow(createButton({ labelKey: 'ctl.record', variant: 'primary', onClick: () => { st.rows.push({ F: st.F, r: st.r, ang: st.fc === 'any' ? st.ang : 0, par: st.fc === 'par' }); st.fb = null; refresh(); } }),
    createButton({ labelKey: 'ui.reset', variant: 'ghost', onClick: () => resetTab('moment') })), hint('hint.door'));
  ui.dl = el('dl', { class: 'meas' });
  measuresBody.append(ui.dl, ...tableParts(st));
}
function updateMoment() {
  const st = S.moment, M = doorM(st), d = st.fc === 'par' ? 0 : Math.abs(st.r * Math.sin((st.fc === 'thr' ? 0 : st.ang) * DEG));
  measRows(ui.dl, [[t('m.d'), st.fc === 'par' ? '—' : qty(d, 3, 'm')], [t('m.M'), `${sMom(M)} N·m`], [t('m.effect'), t(Math.abs(M) <= DOOR.thr ? 'eff.none' : M > 0 ? 'eff.open' : 'eff.close')]]);
  renderTable(st, ['col.F', 'col.r', 'col.ang', 'col.d', 'col.M'], (r) => {
    const dd = r.par ? 0 : Math.abs(r.r * Math.sin(r.ang * DEG)), MM = r.par ? 0 : r.F * r.r * Math.sin(r.ang * DEG);
    return [el('td', {}, String(r.F)), el('td', {}, num(r.r, 2)), el('td', {}, r.par ? '∥ Δ' : String(r.ang)),
      calcCell(r, 'd', { expected: dd, decimals: 3, tol: relTol(dd, 0.01, 0.003), onCheck: (res) => { st.fb = fbOf(res, 'fb.dOk', 'fb.dWrong'); refresh(); } }),
      calcCell(r, 'M', { expected: MM, decimals: 2, tol: relTol(MM, 0.01, 0.02), disabled: !calcDone(r, 'd'), onCheck: (res) => { st.fb = fbOf(res, 'fb.MOk', 'fb.MWrong'); refresh(); } })];
  });
}

/* ---------- several forces ---------- */
function buildSum() {
  const st = S.sum;
  controlsBody.append(seg('ctl.scene', [['free', 'sc.free'], ['27a', 'sc.27a'], ['27b', 'sc.27b'], ['27c', 'sc.27c'], ['ex14', 'sc.ex14']], st.sc, (v) => {
    st.sc = v;
    if (v === 'ex14') { st.n = 2; st.p = 0; st.forces[0] = { x: -0.3, fx: 0, fy: -6 }; st.forces[1] = { x: 0.4, fx: 0, fy: -4 }; }
    if (v === '27c') st.p = 0;
    buildTab('sum');
  }).root);
  if (st.sc === 'free' || st.sc === 'ex14') {
    if (st.sc === 'free') controlsBody.append(seg('ctl.nF', [[1, '1'], [2, '2'], [3, '3']].map(([a]) => [a, `n.${a}`]), st.n, (v) => { st.n = +v; refresh(); }).root);
    controlsBody.append(sl('ctl.pivot', -0.5, 0.5, 0.05, st.p, 'm', 2, (v) => { st.p = v; refresh(); }).root, hint('hint.free'));
  }
  if (st.sc === '27a') controlsBody.append(sl('ctl.mL', 0.5, 3, 0.5, st.mL, 'kg', 1, (v) => { st.mL = v; refresh(); }).root, sl('ctl.mR', 0.5, 3, 0.5, st.mR, 'kg', 1, (v) => { st.mR = v; refresh(); }).root);
  if (st.sc === '27b') controlsBody.append(sl('ctl.F1', 0, 20, 1, st.F1, 'N', 0, (v) => { st.F1 = v; refresh(); }).root, sl('ctl.F2', 0, 20, 1, st.F2, 'N', 0, (v) => { st.F2 = v; refresh(); }).root);
  if (st.sc === '27c') controlsBody.append(sl('ctl.a1', 10, 90, 5, st.a1, '°', 0, (v) => { st.a1 = v; refresh(); }).root);
  controlsBody.append(btnRow(createButton({ labelKey: 'ctl.record', variant: 'primary', onClick: () => { st.rows.push({ desc: sumDesc(st), sum: sumData(st).sum }); st.fb = null; refresh(); } })), resetBtn('sum'));
  ui.dl = el('dl', { class: 'meas' });
  measuresBody.append(ui.dl, ...tableParts(st));
}
function sumDesc(st) {
  if (st.sc === '27a') return `${t('sc.27a')} · ${num(st.mL, 1)} kg (2r = 10 cm) ; ${num(st.mR, 1)} kg (r = 5 cm)`;
  if (st.sc === '27b') return `${t('sc.27b')} · R = 10 cm · F₁ ${st.F1} N ; F₂ ${st.F2} N`;
  if (st.sc === '27c') return `${t('sc.27c')} · ℓ = 1 m · F₁ = F₂ = 10 N · ${st.a1}°`;
  const fs = barForces(st);
  return `O ${num(st.p, 2)} m · ` + fs.map((f, i) => `F${'₁₂₃'[i]} (${num(f.fx, 0)} ; ${num(f.fy, 0)}) N ${num(f.x, 2)} m`).join(' · ');
}
function updateSum() {
  const st = S.sum, sd = sumData(st);
  measRows(ui.dl, [[t('m.Mi'), sd.list.map((m, i) => `ℳ${'₁₂₃'[i]} = ${sMom(m)}`).join(' ; ') + ' N·m'], [t('m.sum'), `${sMom(sd.sum)} N·m`],
    [t('m.rot'), t(Math.abs(sd.sum) < 1e-6 ? 'rot.eq' : sd.sum > 0 ? 'rot.pos' : 'rot.neg')]]);
  renderTable(st, ['col.case', 'col.sum'], (r) => [el('td', {}, el('small', {}, r.desc)),
    calcCell(r, 's', { expected: r.sum, decimals: 2, tol: relTol(r.sum, 0.01, 0.02), onCheck: (res) => { st.fb = fbOf(res, 'fb.sumOk', 'fb.sumWrong'); refresh(); } })]);
}

/* ---------- couple ---------- */
function buildCouple() {
  const st = S.couple;
  controlsBody.append(seg('ctl.scene', [['cfree', 'sc.cfree'], ['wheel', 'sc.wheel'], ['cork', 'sc.cork'], ['wrench', 'sc.wrench']], st.sc, (v) => { st.sc = v; st.rot = 0; if (v === 'cork') st.d = Math.min(st.d, 0.16); buildTab('couple'); }).root);
  if (st.sc === 'cfree') controlsBody.append(sl('ctl.Fc', 2, 20, 1, st.F, 'N', 0, (v) => { st.F = v; refresh(); }).root, sl('ctl.dc', 0.1, 0.8, 0.05, st.d, 'm', 2, (v) => { st.d = v; refresh(); }).root, hint('hint.cfree'));
  if (st.sc === 'wheel') controlsBody.append(sl('ctl.Fc', 2, 40, 1, st.F, 'N', 0, (v) => { st.F = v; refresh(); }).root, sl('ctl.Rw', 0.15, 0.25, 0.01, st.Rw, 'm', 2, (v) => { st.Rw = v; refresh(); }).root);
  if (st.sc === 'cork') controlsBody.append(sl('ctl.Fc', 2, 40, 1, st.F, 'N', 0, (v) => { st.F = v; refresh(); }).root, sl('ctl.dc', 0.08, 0.16, 0.01, st.d, 'm', 2, (v) => { st.d = v; refresh(); }).root);
  if (st.sc === 'wrench') controlsBody.append(sl('ctl.Fmax', 50, 200, 10, st.Fp, 'N', 0, (v) => { st.Fp = v; st.rot = 0; refresh(); }).root, sl('ctl.Lw', 0.2, 0.4, 0.05, st.Lw, 'm', 2, (v) => { st.Lw = v; st.rot = 0; refresh(); }).root,
    toggles('ctl.show', [['ctl.ext', st.ext, () => { st.ext = !st.ext; st.rot = 0; }]]));
  controlsBody.append(btnRow(createButton({ labelKey: 'ctl.record', variant: 'primary', onClick: () => { const c = coupleData(st); st.rows.push({ F: st.sc === 'wrench' ? st.Fp : st.F, d: c.arm }); st.fb = null; refresh(); } })), resetBtn('couple'));
  ui.dl = el('dl', { class: 'meas' });
  measuresBody.append(ui.dl, ...tableParts(st));
}
function updateCouple() {
  const st = S.couple, c = coupleData(st);
  const rows = [];
  if (st.sc === 'cfree') rows.push([t('m.M1'), `${sMom(c.M1)} N·m`], [t('m.M2'), `${sMom(c.M2)} N·m`]);
  if (st.sc === 'wrench') rows.push([t('m.need'), qty(WRENCH.need, 0, 'N·m')], [t('m.M'), `${sMom(c.M)} N·m`], [t('m.result'), t(c.M >= WRENCH.need ? 'res.ok' : 'res.no')]);
  else rows.push([t('m.Mc'), `${sMom(c.M)} N·m`]);
  measRows(ui.dl, rows);
  renderTable(st, ['col.Fc', 'col.dc', 'col.Mc'], (r) => { const M = r.F * r.d; return [el('td', {}, String(r.F)), el('td', {}, num(r.d, 2)),
    calcCell(r, 'M', { expected: M, decimals: 2, tol: relTol(M, 0.01, 0.02), onCheck: (res) => { st.fb = fbOf(res, 'fb.McOk', 'fb.McWrong'); refresh(); } })]; });
}

/* ---------- equilibrium ---------- */
function buildEquilibrium() {
  const st = S.equilibrium;
  controlsBody.append(seg('ctl.scene', [['e105', 'sc.e105'], ['e16', 'sc.e16'], ['e18', 'sc.e18'], ['e15', 'sc.e15'], ['lever', 'sc.lever']], st.sc, (v) => { st.sc = v; st.rows = []; st.fb = null; buildTab('equilibrium'); }).root);
  const mSl = () => sl('ctl.m', 1, 5, 0.5, st.m, 'kg', 1, (v) => { st.m = v; refresh(); }).root;
  if (st.sc === 'e105') controlsBody.append(mSl(), sl('ctl.beta', 15, 50, 5, st.beta, '°', 0, (v) => { st.beta = v; refresh(); }).root, toggles('ctl.show', [['show.lines', st.lines, () => { st.lines = !st.lines; }]]));
  if (st.sc === 'e16') controlsBody.append(mSl(), sl('ctl.cb', 0, 0.5, 0.05, st.cb, '', 2, (v) => { st.cb = v; refresh(); }, { format: (v) => `${num(v, 2)} ℓ` }).root);
  if (st.sc === 'e18') controlsBody.append(mSl(), sl('ctl.alw', 10, 60, 5, st.alw, '°', 0, (v) => { st.alw = v; refresh(); }).root);
  if (st.sc === 'e15') controlsBody.append(sl('ctl.ob', 0, 0.25, 0.01, st.ob, '', 2, (v) => { st.ob = v; refresh(); }, { format: (v) => qty(v * 100, 0, 'cm') }).root);
  if (st.sc === 'lever') controlsBody.append(
    sl('ctl.m1l', 0.05, 0.5, 0.05, st.m1, '', 2, (v) => { st.m1 = v; refresh(); }, { format: (v) => qty(v * 1000, 0, 'g') }).root,
    sl('ctl.d1', 0.05, 0.5, 0.05, st.d1, 'm', 2, (v) => { st.d1 = v; refresh(); }).root,
    sl('ctl.m2l', 0.05, 0.5, 0.05, st.m2, '', 2, (v) => { st.m2 = v; refresh(); }, { format: (v) => qty(v * 1000, 0, 'g') }).root,
    sl('ctl.d2', 0.05, 0.5, 0.05, st.d2, 'm', 2, (v) => { st.d2 = v; refresh(); }).root);
  if (st.sc !== 'e15') controlsBody.append(btnRow(createButton({ labelKey: 'ctl.record', variant: 'primary', onClick: () => {
    st.rows.push(st.sc === 'lever' ? { m1: st.m1, d1: st.d1, m2: st.m2, d2: st.d2 } : { sc: st.sc, m: st.m, beta: st.beta, cb: st.cb, alw: st.alw }); st.fb = null; refresh();
  } })));
  controlsBody.append(resetBtn('equilibrium'));
  ui.dl = el('dl', { class: 'meas' });
  measuresBody.append(ui.dl);
  if (st.sc !== 'e15') measuresBody.append(...tableParts(st));
}
function updateEquilibrium() {
  const st = S.equilibrium, d = eqData(st);
  if (st.sc === 'e15') {
    const over = st.ob > RULER.L / 2 + 1e-9, M = -RULER.m * G * (st.ob - RULER.L / 2);
    measRows(ui.dl, [[t('m.MW'), over ? `${sMom(M)} N·m` : '—'], [t('m.ruler'), t(over ? 'ruler.tip' : 'ruler.ok')]]);
    return;
  }
  if (st.sc === 'lever') {
    const M1 = st.m1 * G * st.d1, M2 = st.m2 * G * st.d2;
    measRows(ui.dl, [[t('m.Ml'), `+${num(M1, 3)} ; −${num(M2, 3)} N·m`], [t('m.sum'), `${sMom(M1 - M2)} N·m`], [t('m.lever'), t(Math.abs(M1 - M2) < 1e-9 ? 'rot.eq' : M1 > M2 ? 'rot.pos' : 'rot.neg')]]);
    renderTable(st, ['col.lv', 'col.M1', 'col.M2'], (r) => { const a = r.m1 * G * r.d1, b = r.m2 * G * r.d2; return [el('td', {}, `${num(r.m1 * 1000, 0)} g ; ${num(r.d1, 2)} m ; ${num(r.m2 * 1000, 0)} g ; ${num(r.d2, 2)} m`),
      calcCell(r, 'a', { expected: a, decimals: 3, tol: relTol(a, 0.01, 0.003), onCheck: (res) => { st.fb = fbOf(res, 'fb.M1Ok', 'fb.MlWrong'); refresh(); } }),
      calcCell(r, 'b', { expected: b, decimals: 3, tol: relTol(b, 0.01, 0.003), disabled: !calcDone(r, 'a'), onCheck: (res) => { st.fb = fbOf(res, 'fb.M1Ok', 'fb.MlWrong'); refresh(); } })]; });
    return;
  }
  const rows = [[t('m.W'), qty(st.m * G, 1, 'N')], [t('m.T'), qty(d.T, 1, 'N')], [t('m.R'), qty(d.R, 1, 'N')]];
  if (st.sc === 'e105') rows.push([t('m.Rang'), `${num(d.Rang, 1)}°`], [t('m.conc'), t('conc.yes')]);
  measRows(ui.dl, rows);
  const col2 = st.sc === 'e16' ? 'col.cb' : 'col.beta';
  renderTable(st, ['col.m', col2, 'col.T', 'col.R'], (r) => {
    const q = eqData({ ...st, ...r });
    return [el('td', {}, num(r.m, 1)), el('td', {}, r.sc === 'e16' ? num(r.cb, 2) : String(r.sc === 'e18' ? r.alw : r.beta)),
      calcCell(r, 'T', { expected: q.T, decimals: 1, tol: relTol(q.T, 0.01, 0.1), onCheck: (res) => { st.fb = fbOf(res, 'fb.TOk', 'fb.TWrong'); refresh(); } }),
      calcCell(r, 'R', { expected: q.R, decimals: 1, tol: relTol(q.R, 0.01, 0.1), disabled: !calcDone(r, 'T'), onCheck: (res) => { st.fb = fbOf(res, 'fb.ROk', 'fb.RWrong'); refresh(); } })];
  });
}

/* ---------- tabs ---------- */
const BUILD = { motion: buildMotion, inertia: buildInertia, moment: buildMoment, sum: buildSum, couple: buildCouple, equilibrium: buildEquilibrium };
const UPDATE = { motion: updateMotion, inertia: updateInertia, moment: updateMoment, sum: updateSum, couple: updateCouple, equilibrium: updateEquilibrium };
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
  initialTab: 'motion',
  onTab: buildTab,
});
shell.start();

if (DEBUG) window.__sim = { get S() { return S; }, sumData, coupleData, eqData, doorM, exI, rodI };
