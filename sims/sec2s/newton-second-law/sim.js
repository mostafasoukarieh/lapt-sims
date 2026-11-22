// Sec 2 S — Chapter 8: Newton's second law (Exp. 8.1), ΣF = m a, free fall (Newton's tube), projectile, satellite.
import strings from './strings.js';
import { initSim, DEBUG } from '../../../shared/sim-shell.js';
import { t, onLangChange } from '../../../shared/i18n.js';
import { num, qty } from '../../../shared/format.js';
import { createButton, createSegmented, createSlider, el } from '../../../shared/controls.js';
import { setupCanvas, cssVar, onThemeChange, roundRect, font, arrow } from '../../../shared/draw.js';
import { createLoop } from '../../../shared/loop.js';
import { label } from '../../../shared/figures.js';
import { calcCell, calcSig, calcDone } from '../../../shared/calc-cell.js';
import { tableFrame, drawAirTable, drawPuck, drawDots } from '../../../shared/air-table.js';

const TAU2 = 2 * Math.PI;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const DEG = Math.PI / 180;
const hyp = Math.hypot;
const G = 9.8;
const relTol = (x, r = 0.01, min = 0.01) => Math.max(Math.abs(x) * r, min);
const r2 = (x, d = 2) => Math.round(x * 10 ** d) / 10 ** d;

/* ================================================================
   Model
   ================================================================ */
// Experiment 8.1 (values chosen): k = 20 N/m, OG = 20 cm, τ = 40 ms, puck 0.60 kg or 1.0 kg
const EXP = { k: 20, OG: 0.20, tau: 0.04 };
const MASS = { a: 0.6, b: 1.0 };
function recording(st) {
  // recorded from the release until just after G (a quarter of an oscillation + 3 intervals): the spring is stretched almost all the time
  const m = MASS[st.puck], w = Math.sqrt(EXP.k / m), end = Math.PI / 2 / w + 3 * EXP.tau;
  const pts = [];
  for (let i = 0; i * EXP.tau <= end + 1e-9; i++) pts.push(Math.round((EXP.OG + st.s * Math.cos(w * i * EXP.tau)) * 1e4) / 1e4); // OA in m, to 0.1 mm
  return pts;
}
// values of a point i of the recording (all derived from the measured lengths, as the student would)
function pointData(pts, i) {
  const OA = pts[i], vM = r2((pts[i - 2] - pts[i]) / (2 * EXP.tau), 3), vN = r2((pts[i] - pts[i + 2]) / (2 * EXP.tau), 3);
  const T = EXP.k * (OA - EXP.OG), a = (vN - vM) / (2 * EXP.tau);
  return { OA, vM, vN, T, a, Ta: T / a };
}
const pointOk = (pts, i) => i >= 2 && i + 2 < pts.length && pts[i] - EXP.OG >= 0.015 - 1e-9;

// tube of Newton: feather in air reaches 0.5 m/s (chosen); the ball is almost free (limit speed 30 m/s)
const VT_FEATHER = 0.5, VT_BALL = 30;
const fallY = (vt, t) => (vt * vt / G) * Math.log(Math.cosh((G * t) / vt)); // distance fallen with quadratic drag
const fallV = (vt, t) => vt * Math.tanh((G * t) / vt);
function fallTime(vt, h) { let lo = 0, hi = 20; for (let k = 0; k < 60; k++) { const mid = (lo + hi) / 2; if (fallY(vt, mid) < h) lo = mid; else hi = mid; } return hi; }

// projectile
const proj = (v0, th, t) => [v0 * Math.cos(th * DEG) * t, -0.5 * G * t * t + v0 * Math.sin(th * DEG) * t];
const flight = (v0, th) => (2 * v0 * Math.sin(th * DEG)) / G;

// satellite (Example 8.6)
const R_E = 6370e3, G0 = 9.8;
const satV = (z) => R_E * Math.sqrt(G0 / (R_E + z));
const satT = (z) => (TAU2 * (R_E + z)) / satV(z);

let now = 0;
function initialState(tab) {
  switch (tab) {
    case 'law': return { puck: 'a', s: 0.10, rec: false, tr: 0, pts: [], i: 3, rows: [], fb: null };
    case 'apply': return { c: 'box', m: 10, F: 200, f: 80, al: 30, mi: 2, fi: 0, run: false, tr: 0, rows: [], fb: null };
    case 'fall': return { air: 'vac', L: 1, run: false, tr: 0, slow: true, turn: 0, rows: [], fb: null };
    case 'projectile': return { v0: 30, th: 30, t: 0, play: false, comp: true, compl: false, rows: [], fb: null };
    default: return { lz: Math.log10(180), m: 1000, ang: 0, rows: [], fb: null };
  }
}
const TABS = ['law', 'apply', 'fall', 'projectile', 'satellite'];
let S = Object.fromEntries(TABS.map((k) => [k, initialState(k)]));

/* ================================================================
   Canvas and loop
   ================================================================ */
const HEIGHTS = { law: 270, apply: 380, fall: 420, projectile: 380, satellite: 420 };
let shell;
let drawQueued = false;
const canvas = document.getElementById('stage');
canvas.style.touchAction = 'none';
const view = setupCanvas(canvas, { width: 600, height: 320, maxHeightVh: () => (window.innerWidth < 880 ? 50 : 74), onResize: () => requestDraw() });
function requestDraw() { if (drawQueued) return; drawQueued = true; requestAnimationFrame(() => { drawQueued = false; draw(); }); }
onThemeChange(() => requestDraw());

const SLOW_LAW = 0.25;
const loop = createLoop({
  step(dt) {
    now += dt;
    if (!shell) return false;
    const st = S[shell.tab];
    switch (shell.tab) {
      case 'law':
        if (st.rec) {
          st.tr += dt * SLOW_LAW;
          const all = recording(st), n = Math.min(all.length, Math.floor(st.tr / EXP.tau) + 1);
          st.pts = all.slice(0, n);
          if (n >= all.length) { st.rec = false; st.tr = (all.length - 1) * EXP.tau; }
        }
        break;
      case 'apply': if (st.run) { st.tr += dt; if (st.tr > 6) st.run = false; } break;
      case 'fall':
        if (st.turn > 0 && st.turn < 1) { st.turn = Math.min(1, st.turn + dt * 2.5); if (st.turn >= 1) { st.run = true; st.tr = 0; } }
        else if (st.run) { st.tr += dt * (st.slow ? 0.2 : 1); const vt = st.air === 'vac' ? 1e9 : VT_FEATHER; if (st.tr > fallTime(vt, st.L) + 0.3) st.run = false; }
        break;
      case 'projectile': if (st.play) { const T = flight(st.v0, st.th); st.t += dt; if (st.t >= T) { st.t = T; st.play = false; syncPlay(); } ui.t?.set(r2(st.t)); } break;
      case 'satellite': { const T = satT(10 ** st.lz * 1e3), shown = 6 + 6 * Math.log10(T / 5282); st.ang += (TAU2 / shown) * dt; break; }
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
  ({ law: drawLaw, apply: drawApply, fall: drawFall, projectile: drawProjectile, satellite: drawSatellite })[tab](ctx, S[tab]);
}
function note(ctx, s, x, y, align = 'center', size = 11, color = cssVar('--muted'), weight = 700) { label(ctx, s, x, y, { size, weight, color, align, halo: color !== '#fff' }); }
const COL = { v: () => '#1f6fd1', a: () => '#d6342c', F: () => '#e07b00', W: () => '#2e8b57', N: () => '#7b5bd6', f: () => '#b0469c' };
function vec(ctx, x, y, dx, dy, color, name, width = 2.6, side = 1) {
  if (hyp(dx, dy) < 2) return;
  ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = width;
  arrow(ctx, x, y, x + dx, y + dy, 9);
  if (name) {
    const L = hyp(dx, dy), ox = (dx / L) * 13, oy = (dy / L) * 13;
    note(ctx, name, x + dx + ox - (side * dy / L) * 0, y + dy + oy, 'center', 12, color, 800);
  }
}
function spring(ctx, x1, y1, x2, y2, coils = 12, amp = 7) {
  const L = hyp(x2 - x1, y2 - y1), ux = (x2 - x1) / L, uy = (y2 - y1) / L, nx = -uy, ny = ux;
  ctx.beginPath(); ctx.moveTo(x1, y1);
  const lead = 8;
  ctx.lineTo(x1 + ux * lead, y1 + uy * lead);
  const n = coils * 2;
  for (let k = 1; k < n; k++) { const d = lead + ((L - 2 * lead) * k) / n, s = k % 2 ? amp : -amp; ctx.lineTo(x1 + ux * d + nx * s, y1 + uy * d + ny * s); }
  ctx.lineTo(x2 - ux * lead, y2 - uy * lead); ctx.lineTo(x2, y2);
  ctx.stroke();
}
function frameOf([x1, y1, x2, y2], bx, by, bw, bh) {
  const k = Math.min(bw / (x2 - x1), bh / (y2 - y1));
  const ox = bx + (bw - (x2 - x1) * k) / 2, oy = by + (bh - (y2 - y1) * k) / 2;
  return { k, X: (x) => ox + (x - x1) * k, Y: (y) => oy + (y2 - y) * k, x1, y1, x2, y2 };
}

/* ---------- Experiment 8.1 ---------- */
const lawFrame = () => tableFrame(24, 20, 552, 230, 0.44, 0.17);
const O_X = 0.04, LINE_Y = 0.085;
function drawLaw(ctx, st) {
  const f = lawFrame();
  drawAirTable(ctx, f);
  const all = recording(st);
  // current puck position: before release at A0, during the recording at the last dot (interpolated)
  let OA;
  if (st.rec) { const m = MASS[st.puck], w = Math.sqrt(EXP.k / m); OA = EXP.OG + st.s * Math.cos(w * st.tr); }
  else OA = st.pts.length ? st.pts[st.pts.length - 1] : all[0];
  const ox = f.X(O_X), y = f.Y(LINE_Y), px = f.X(O_X + OA);
  // fixed point O
  ctx.fillStyle = '#3a3f48'; ctx.beginPath(); ctx.arc(ox, y, 6, 0, TAU2); ctx.fill();
  note(ctx, t('fixed'), ox + 2, y - 18, 'left', 11, cssVar('--text'));
  // position G of the puck when the spring is at rest
  const gx = f.X(O_X + EXP.OG);
  ctx.strokeStyle = cssVar('--muted'); ctx.lineWidth = 1; ctx.setLineDash([4, 4]);
  ctx.beginPath(); ctx.moveTo(gx, f.y + 6); ctx.lineTo(gx, f.y + f.h - 6); ctx.stroke(); ctx.setLineDash([]);
  note(ctx, 'G', gx, f.y + f.h - 14, 'center', 12, cssVar('--text'), 800);
  // spring
  ctx.strokeStyle = cssVar('--spring-coil'); ctx.lineWidth = 2;
  spring(ctx, ox, y, px - 16 * (MASS[st.puck] > 0.7 ? 1.18 : 1), y, 14, 6);
  // recording dots
  const dots = st.pts.map((d) => [f.X(O_X + d), y + 36]);
  drawDots(ctx, dots, '#222', { numbers: true, r: 2.6 });
  note(ctx, 'A₀, A₁, …', f.x + f.w - 8, y + 58, 'right', 10);
  if (!st.rec && st.pts.length > 4) {
    const i = st.i, ok = pointOk(st.pts, i);
    if (i < st.pts.length) {
      ctx.strokeStyle = ok ? cssVar('--accent') : '#b3261e'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(dots[i][0], dots[i][1], 7, 0, TAU2); ctx.stroke();
      // OAᵢ
      ctx.strokeStyle = cssVar('--accent'); ctx.fillStyle = cssVar('--accent'); ctx.lineWidth = 1.4;
      const yy = y + 76;
      arrow(ctx, (ox + dots[i][0]) / 2, yy, ox, yy, 6); arrow(ctx, (ox + dots[i][0]) / 2, yy, dots[i][0], yy, 6);
      note(ctx, `OA${sub(i)} = ${qty(st.pts[i] * 100, 2, 'cm')}`, (ox + dots[i][0]) / 2, yy + 12, 'center', 11, cssVar('--accent'));
    }
  }
  drawPuck(ctx, px, y, 16, { ring: MASS[st.puck] > 0.7 });
  // tension T on the puck, towards O (scale 30 px per N)
  const T = EXP.k * (OA - EXP.OG);
  if (T > 0.05) vec(ctx, px, y - 26, -T * 30, 0, COL.F(), 'T'); // tension only while the spring is stretched
  note(ctx, t('spring'), (ox + px) / 2, y + 18, 'center', 10);
  note(ctx, `τ = 40 ms · ${t('ctl.slow')} × 1/4`, 588, HEIGHTS.law - 16, 'right', 10);
}
const SUBS = '₀₁₂₃₄₅₆₇₈₉';
const sub = (n) => String(n).split('').map((c) => SUBS[+c]).join('');

/* ---------- applying ΣF = m a ---------- */
function applyState(st) {
  if (st.c === 'box') {
    const a = st.F > st.f ? (st.F - st.f) / st.m : 0;
    return { a, N: st.m * G, sum: st.F - st.f };
  }
  const drive = st.mi * G * Math.sin(st.al * DEG);
  const a = drive > st.fi ? (drive - st.fi) / st.mi : 0;
  return { a, N: st.mi * G * Math.cos(st.al * DEG), sum: drive - st.fi };
}
function drawApply(ctx, st) {
  const s = applyState(st);
  const d = st.run ? 0.5 * s.a * st.tr * st.tr : 0; // metres travelled
  if (st.c === 'box') {
    const y = 270, k = 10; // 10 px per metre
    ctx.fillStyle = '#b9a07a'; ctx.fillRect(0, y, 600, 16);
    const x = 150 + ((d * k) % 400);
    const w = 70, h = 56;
    ctx.fillStyle = '#c48a4a'; ctx.fillRect(x - w / 2, y - h, w, h);
    ctx.strokeStyle = '#7a4a24'; ctx.lineWidth = 2; ctx.strokeRect(x - w / 2, y - h, w, h);
    ctx.beginPath(); ctx.moveTo(x - w / 2, y - h); ctx.lineTo(x + w / 2, y); ctx.moveTo(x + w / 2, y - h); ctx.lineTo(x - w / 2, y); ctx.stroke();
    const kf = 0.4; // px per N
    const cx = x, cy = y - h / 2;
    vec(ctx, cx, cy, 0, s.N * kf, COL.W(), 'mg');
    vec(ctx, cx, y - h, 0, -s.N * kf, COL.N(), 'N');
    vec(ctx, x + w / 2, cy, st.F * kf, 0, COL.F(), 'F');
    vec(ctx, x - w / 2, y - 6, -st.f * kf, 0, COL.f(), 'f');
    if (s.a > 0) vec(ctx, cx - 30, y - h - 70, s.a * 8, 0, COL.a(), 'a');
    note(ctx, `1 N ↔ ${num(0.4, 1)} px · 1 m/s² ↔ 8 px`, 590, 18, 'right', 10);
    return;
  }
  // inclined plane
  const al = st.al * DEG, x0 = 540, y0 = 330, L = 460;
  const xt = x0 - L * Math.cos(al), yt = y0 - L * Math.sin(al);
  ctx.fillStyle = '#c9b48f'; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(xt, yt); ctx.lineTo(xt, y0); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#8a7350'; ctx.lineWidth = 2; ctx.stroke();
  ctx.strokeStyle = cssVar('--text'); ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(x0, y0, 46, Math.PI, Math.PI + al); ctx.stroke();
  note(ctx, 'α', x0 - 58 * Math.cos(al / 2), y0 - 58 * Math.sin(al / 2) + 2, 'center', 13, cssVar('--text'), 800);
  const k = 10;
  const pos = (60 + ((d * k) % (L - 120))); // distance from the top along the slope, px
  const ux = Math.cos(al), uy = Math.sin(al); // down the slope on screen
  const bx = xt + ux * pos, by = yt + uy * pos;
  const w = 56, h = 40, nx = -uy * -1, ny = -ux; // nx,ny: outward normal (up from the plane)
  const cxb = bx + (-Math.sin(al)) * 0 + nx * 0, cyb = by;
  ctx.save(); ctx.translate(bx, by); ctx.rotate(al);
  ctx.fillStyle = '#5b8fd1'; ctx.fillRect(-w / 2, -h, w, h); ctx.strokeStyle = '#2f5d99'; ctx.lineWidth = 2; ctx.strokeRect(-w / 2, -h, w, h);
  ctx.restore();
  const gx = bx + Math.sin(al) * (h / 2), gy = by - Math.cos(al) * (h / 2); // centre of the block
  const kf = 2.2;
  vec(ctx, gx, gy, 0, st.mi * G * kf, COL.W(), 'mg');
  vec(ctx, bx + Math.sin(al) * h * 0.05, by - Math.cos(al) * h * 0.05, Math.sin(al) * s.N * kf, -Math.cos(al) * s.N * kf, COL.N(), 'N');
  if (st.fi > 0) vec(ctx, bx - ux * (w / 2), by - uy * (w / 2), -ux * st.fi * kf, -uy * st.fi * kf, COL.f(), 'f');
  if (s.a > 0) vec(ctx, gx + Math.sin(al) * 50, gy - Math.cos(al) * 50, ux * s.a * 10, uy * s.a * 10, COL.a(), 'a');
  void cxb; void cyb;
}

/* ---------- free fall ---------- */
function drawFall(ctx, st) {
  const cx = 230, top = 40, bottom = 380, Lpx = bottom - top;
  const scale = Lpx / st.L;
  // tube (turning when the button is pressed)
  const turn = st.turn > 0 && st.turn < 1 ? st.turn : 0;
  ctx.save(); ctx.translate(cx, (top + bottom) / 2); ctx.rotate(turn * Math.PI);
  ctx.fillStyle = 'rgba(180,215,240,0.35)'; roundRect(ctx, -26, -Lpx / 2 - 10, 52, Lpx + 20, 16); ctx.fill();
  ctx.strokeStyle = '#6f9fc4'; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.fillStyle = '#8a8f96'; ctx.fillRect(-30, -Lpx / 2 - 18, 60, 10); ctx.fillRect(-30, Lpx / 2 + 8, 60, 10);
  if (st.air === 'air') { ctx.fillStyle = 'rgba(120,140,160,0.35)'; for (let k = 0; k < 40; k++) { const yy = -Lpx / 2 + ((k * 53) % Lpx), xx = -18 + ((k * 37) % 36); ctx.fillRect(xx, yy, 2, 2); } }
  ctx.restore();
  // valve and pump
  ctx.strokeStyle = '#8a8f96'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(cx + 30, bottom + 13); ctx.lineTo(cx + 120, bottom + 13); ctx.lineTo(cx + 120, bottom - 20); ctx.stroke();
  ctx.fillStyle = '#5a6068'; roundRect(ctx, cx + 92, bottom - 70, 56, 50, 8); ctx.fill();
  note(ctx, t('pump'), cx + 120, bottom - 84, 'center', 10, cssVar('--text'));
  note(ctx, `${num(st.L, 2)} m`, cx - 46, (top + bottom) / 2, 'right', 12, cssVar('--text'));
  if (turn) return;
  // bodies: start at the top
  const tt = st.run || st.tr > 0 ? st.tr : 0;
  const vtB = st.air === 'vac' ? 1e9 : VT_BALL, vtF = st.air === 'vac' ? 1e9 : VT_FEATHER;
  const yB = Math.min(st.L, fallY(vtB, tt)), yF = Math.min(st.L, fallY(vtF, tt));
  const by = top + yB * scale, fy = top + yF * scale;
  ctx.fillStyle = '#3a3f48'; ctx.beginPath(); ctx.arc(cx - 9, Math.min(by, bottom - 8), 8, 0, TAU2); ctx.fill();
  // feather
  ctx.save(); ctx.translate(cx + 10, Math.min(fy, bottom - 10)); ctx.rotate(-0.5 + (st.air === 'air' ? 0.25 * Math.sin(now * 6) : 0));
  ctx.fillStyle = '#f4efe2'; ctx.strokeStyle = '#a89c80'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.ellipse(0, 0, 5, 13, 0, 0, TAU2); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, -13); ctx.lineTo(0, 15); ctx.stroke();
  ctx.restore();
  note(ctx, t('ball'), cx - 40, Math.min(by, bottom - 8), 'right', 11, cssVar('--text'));
  note(ctx, t('feather'), cx + 34, Math.min(fy, bottom - 10), 'left', 11, cssVar('--text'));
  // stroboscopic-like column of the ball positions every 0.05 s (to the right)
  const gx = 470;
  ctx.strokeStyle = cssVar('--border'); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(gx, top); ctx.lineTo(gx, bottom); ctx.stroke();
  for (let k = 0; k * 0.05 <= tt + 1e-9; k++) {
    const y1 = Math.min(st.L, fallY(vtB, k * 0.05)); if (y1 >= st.L && k * 0.05 > fallTime(vtB, st.L)) break;
    ctx.fillStyle = '#3a3f48'; ctx.beginPath(); ctx.arc(gx, top + y1 * scale, 3, 0, TAU2); ctx.fill();
  }
  note(ctx, `${t('ball')} · 0.05 s`.replace('0.05', num(0.05, 2)), gx, top - 16, 'center', 10);
  note(ctx, `t = ${qty(tt, 2, 's')}`, 588, 20, 'right', 13, cssVar('--text'), 800);
}

/* ---------- projectile ---------- */
const PF = () => frameOf([-4, -3, 96, 49], 20, 14, 565, HEIGHTS.projectile - 30);
function drawProjectile(ctx, st) {
  const f = PF();
  // ground and grid
  ctx.strokeStyle = cssVar('--border'); ctx.lineWidth = 1;
  ctx.fillStyle = cssVar('--muted'); ctx.font = font(10, 600);
  for (let x = 10; x <= 90; x += 10) { ctx.beginPath(); ctx.moveTo(f.X(x), f.Y(0)); ctx.lineTo(f.X(x), f.Y(48)); ctx.stroke(); ctx.textAlign = 'center'; ctx.textBaseline = 'top'; ctx.fillText(String(x), f.X(x), f.Y(0) + 4); }
  for (let y = 10; y <= 40; y += 10) { ctx.beginPath(); ctx.moveTo(f.X(0), f.Y(y)); ctx.lineTo(f.X(95), f.Y(y)); ctx.stroke(); ctx.textAlign = 'right'; ctx.textBaseline = 'middle'; ctx.fillText(String(y), f.X(0) - 4, f.Y(y)); }
  ctx.strokeStyle = cssVar('--text'); ctx.fillStyle = cssVar('--text'); ctx.lineWidth = 1.4;
  arrow(ctx, f.X(-3), f.Y(0), f.X(95.5), f.Y(0), 7); arrow(ctx, f.X(0), f.Y(-2), f.X(0), f.Y(48.5), 7);
  note(ctx, 'x (m)', f.X(95), f.Y(0) - 12, 'right', 11, cssVar('--text')); note(ctx, 'y (m)', f.X(0) + 8, f.Y(48), 'left', 11, cssVar('--text'));
  note(ctx, 'O', f.X(0) - 8, f.Y(0) + 10, 'right', 12, cssVar('--text'));
  const T = flight(st.v0, st.th);
  const path = (th, color, dash) => {
    const Tf = flight(st.v0, th);
    ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.setLineDash(dash);
    ctx.beginPath();
    for (let k = 0; k <= 120; k++) { const [x, y] = proj(st.v0, th, (Tf * k) / 120); if (k === 0) ctx.moveTo(f.X(x), f.Y(y)); else ctx.lineTo(f.X(x), f.Y(y)); }
    ctx.stroke(); ctx.setLineDash([]);
  };
  if (st.compl && Math.abs(st.th - 45) > 0.1) path(90 - st.th, cssVar('--muted'), [6, 5]);
  path(st.th, 'rgba(31,111,209,0.35)', []);
  // positions every 0.1 s already covered
  ctx.fillStyle = cssVar('--primary');
  for (let k = 0; k * 0.1 <= st.t + 1e-9; k++) { const [x, y] = proj(st.v0, st.th, k * 0.1); ctx.beginPath(); ctx.arc(f.X(x), f.Y(y), 2.4, 0, TAU2); ctx.fill(); }
  // top and range
  const tt = T / 2, [xt, yt] = proj(st.v0, st.th, tt), R = (st.v0 * st.v0 * Math.sin(2 * st.th * DEG)) / G;
  if (st.th > 0) {
    ctx.strokeStyle = cssVar('--muted'); ctx.lineWidth = 1; ctx.setLineDash([3, 3]);
    ctx.beginPath(); ctx.moveTo(f.X(xt), f.Y(yt)); ctx.lineTo(f.X(xt), f.Y(0)); ctx.stroke(); ctx.setLineDash([]);
    note(ctx, `${t('top')} (h = ${qty(yt, 1, 'm')})`, f.X(xt), f.Y(yt) - 12, 'center', 11, cssVar('--text'));
    if (R <= 95) note(ctx, `${t('range')} = ${qty(R, 1, 'm')}`, f.X(R), f.Y(0) + 22, 'center', 11, cssVar('--text'));
  }
  // the ball and its velocity
  const [x, y] = proj(st.v0, st.th, st.t), vx = st.v0 * Math.cos(st.th * DEG), vy = st.v0 * Math.sin(st.th * DEG) - G * st.t;
  const X = f.X(x), Y = f.Y(y), kv = 2.4; // px per m/s
  if (st.comp) {
    ctx.save(); ctx.globalAlpha = 0.9;
    vec(ctx, X, Y, vx * kv, 0, '#4f9be6', 'vx', 2);
    vec(ctx, X, Y, 0, -vy * kv, '#4f9be6', 'vy', 2);
    ctx.restore();
  }
  vec(ctx, X, Y, vx * kv, -vy * kv, COL.v(), 'v');
  vec(ctx, X, Y, 0, G * 3, COL.a(), 'g', 2.2);
  ctx.fillStyle = '#e07b00'; ctx.beginPath(); ctx.arc(X, Y, 7, 0, TAU2); ctx.fill();
  // angle θ and v₀ at the origin
  ctx.strokeStyle = cssVar('--accent'); ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(f.X(0), f.Y(0), 30, -st.th * DEG, 0); ctx.stroke();
  note(ctx, 'θ', f.X(0) + 40 * Math.cos(st.th * DEG / 2), f.Y(0) - 40 * Math.sin(st.th * DEG / 2), 'center', 12, cssVar('--accent'), 800);
  note(ctx, `t = ${qty(st.t, 2, 's')}`, 588, 18, 'right', 13, cssVar('--text'), 800);
}

/* ---------- satellite ---------- */
function drawSatellite(ctx, st) {
  const z = 10 ** st.lz * 1e3, r = R_E + z;
  const cx = 300, cy = 215, scale = 175 / Math.max(r, 1.6 * R_E);
  const Re = R_E * scale, ro = r * scale;
  // stars
  ctx.fillStyle = cssVar('--muted');
  for (let k = 0; k < 40; k++) { const sx = (k * 137) % 600, sy = (k * 89) % HEIGHTS.satellite; ctx.globalAlpha = 0.35; ctx.fillRect(sx, sy, 1.6, 1.6); }
  ctx.globalAlpha = 1;
  // Earth
  const grd = ctx.createRadialGradient(cx - Re * 0.3, cy - Re * 0.3, Re * 0.1, cx, cy, Re);
  grd.addColorStop(0, '#6fb6ff'); grd.addColorStop(1, '#1f5fa8');
  ctx.fillStyle = grd; ctx.beginPath(); ctx.arc(cx, cy, Re, 0, TAU2); ctx.fill();
  ctx.fillStyle = 'rgba(80,160,80,0.75)';
  ctx.beginPath(); ctx.ellipse(cx - Re * 0.2, cy - Re * 0.15, Re * 0.35, Re * 0.22, 0.6, 0, TAU2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(cx + Re * 0.35, cy + Re * 0.3, Re * 0.22, Re * 0.3, -0.3, 0, TAU2); ctx.fill();
  note(ctx, t('earth'), cx, cy + Re + 12, 'center', 11, cssVar('--text'));
  // orbit
  ctx.strokeStyle = cssVar('--muted'); ctx.lineWidth = 1.2; ctx.setLineDash([5, 5]);
  ctx.beginPath(); ctx.arc(cx, cy, ro, 0, TAU2); ctx.stroke(); ctx.setLineDash([]);
  // satellite
  const a = st.ang, sx = cx + ro * Math.cos(a), sy = cy - ro * Math.sin(a);
  const size = 6 + 4 * Math.log10(st.m / 100);
  ctx.save(); ctx.translate(sx, sy); ctx.rotate(-a);
  ctx.fillStyle = '#c9ced6'; ctx.fillRect(-size / 2, -size / 2, size, size);
  ctx.fillStyle = '#2f5d99'; ctx.fillRect(-size / 2 - 2.2 * size, -size * 0.3, 2 * size, size * 0.6); ctx.fillRect(size / 2 + 0.2 * size, -size * 0.3, 2 * size, size * 0.6);
  ctx.restore();
  // velocity (tangent) and force (towards the centre)
  const v = satV(z), kv = 9; // px per km/s
  vec(ctx, sx, sy, -Math.sin(a) * v / 1000 * kv, -Math.cos(a) * v / 1000 * kv, COL.v(), 'v');
  const F = st.m * G0 * (R_E / r) ** 2, kF = 0.006; // px per N
  vec(ctx, sx, sy, (cx - sx) / ro * Math.max(10, F * kF), (cy - sy) / ro * Math.max(10, F * kF), COL.F(), 'F');
  // altitude z
  if (ro - Re > 14) {
    ctx.strokeStyle = cssVar('--accent'); ctx.fillStyle = cssVar('--accent'); ctx.lineWidth = 1.2;
    const ang = -2.3, x1 = cx + Re * Math.cos(ang), y1 = cy - Re * Math.sin(ang), x2 = cx + ro * Math.cos(ang), y2 = cy - ro * Math.sin(ang);
    arrow(ctx, (x1 + x2) / 2, (y1 + y2) / 2, x1, y1, 5); arrow(ctx, (x1 + x2) / 2, (y1 + y2) / 2, x2, y2, 5);
    note(ctx, 'z', (x1 + x2) / 2 - 10, (y1 + y2) / 2 + 2, 'right', 12, cssVar('--accent'), 800);
  }
  note(ctx, t('ctl.speedup'), 588, HEIGHTS.satellite - 14, 'right', 10);
}

/* ================================================================
   Pointer
   ================================================================ */
canvas.addEventListener('pointerdown', (ev) => {
  const p = view.toLogical(ev);
  if (shell.tab === 'law') {
    const st = S.law, f = lawFrame(), y = f.Y(LINE_Y) + 36;
    if (st.rec || Math.abs(p.y - y) > 22) return;
    let best = -1, bd = 1e9;
    st.pts.forEach((d, k) => { const dd = Math.abs(f.X(O_X + d) - p.x); if (dd < bd) { bd = dd; best = k; } });
    if (best >= 0 && bd < 14) { st.i = best; ui.i?.set(best); refresh(); }
  }
});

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
const fbOf = (res, okKey, badKey, params) => (res === 'invalid' ? { type: 'warn', key: 'calcInvalid' } : res === 'wrong' ? { type: 'bad', key: badKey } : { type: 'good', key: okKey, params });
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
let playBtn = null, playSt = null;
function playButton(st, atEnd, restart) {
  playSt = st;
  playBtn = createButton({ labelKey: st.play ? 'ctl.pause' : 'ctl.play', variant: 'primary', onClick: () => { if (!st.play && atEnd()) restart(); st.play = !st.play; syncPlay(); } });
  return playBtn;
}
function syncPlay() { if (!playBtn || !playSt) return; playBtn.dataset.i18n = playSt.play ? 'ctl.pause' : 'ctl.play'; playBtn.textContent = t(playBtn.dataset.i18n); }

/* ---------- Exp. 8.1 ---------- */
function buildLaw() {
  const st = S.law, n = recording(st).length;
  ui.i = createSlider({ labelKey: 'ctl.point', min: 2, max: n - 3, step: 1, value: clamp(st.i, 2, n - 3), unit: '', decimals: 0, onInput: (v) => { st.i = v; refresh(); } });
  const restart = () => { st.pts = []; st.tr = 0; st.rec = false; };
  controlsBody.append(
    seg('ctl.puck', [['a', 'puck.a'], ['b', 'puck.b']], st.puck, (v) => { st.puck = v; restart(); buildTab('law'); }).root,
    createSlider({ labelKey: 'ctl.stretch', min: 6, max: 12, step: 1, value: Math.round(st.s * 100), unit: 'cm', decimals: 0, onInput: (v) => { st.s = v / 100; restart(); refresh(); } }).root,
    btnRow(createButton({ labelKey: 'ctl.release', variant: 'primary', onClick: () => { restart(); st.rec = true; } })),
    ui.i.root,
    btnRow(createButton({ labelKey: 'ctl.recordPt', variant: 'secondary', onClick: () => {
      if (st.rec || st.pts.length < n) return;
      if (!pointOk(st.pts, st.i)) { st.fb = { type: 'warn', key: 'hint.small' }; refresh(); return; }
      st.rows.push({ puck: st.puck, s: st.s, i: st.i, ...pointData(st.pts, st.i) }); st.fb = null; refresh();
    } })),
    hint('hint.law'), resetBtn('law'));
  ui.dl = el('dl', { class: 'meas' });
  measuresBody.append(ui.dl, ...tableParts(st));
}
function updateLaw() {
  const st = S.law, n = recording(st).length, done = !st.rec && st.pts.length >= n;
  const rows = [[t('m.k'), qty(EXP.k, 0, 'N/m')], [t('m.OG'), qty(EXP.OG * 100, 1, 'cm')], [t('m.tau'), qty(40, 0, 'ms')]];
  if (done) {
    const i = clamp(st.i, 2, n - 3), d = pointData(st.pts, i);
    rows.push([`${t('m.OA')} (i = ${i})`, qty(d.OA * 100, 2, 'cm')], [t('m.vM'), qty(d.vM, 3, 'm/s')], [t('m.vN'), qty(d.vN, 3, 'm/s')]);
  } else rows.push([t('m.OA'), t('m.none')]);
  measRows(ui.dl, rows);
  renderTable(st, ['col.i', 'col.OA', 'col.vM', 'col.vN', 'col.T', 'col.a', 'col.Ta'], (r) => {
    const mKg = num(MASS[r.puck], 2);
    return [el('td', {}, `A${sub(r.i)}`), el('td', {}, num(r.OA * 100, 2)), el('td', {}, num(r.vM, 3)), el('td', {}, num(r.vN, 3)),
      calcCell(r, 'T', { expected: r.T, decimals: 3, tol: relTol(r.T, 0.01, 0.002), onCheck: (res) => { st.fb = fbOf(res, 'fb.TOk', 'fb.TWrong'); refresh(); } }),
      calcCell(r, 'a', { expected: r.a, decimals: 2, tol: relTol(r.a, 0.02, 0.01), disabled: !calcDone(r, 'T'), onCheck: (res) => { st.fb = fbOf(res, 'fb.aOk', 'fb.aWrong'); refresh(); } }),
      calcCell(r, 'Ta', { expected: r.Ta, decimals: 2, tol: relTol(r.Ta, 0.03, 0.01), disabled: !calcDone(r, 'a'), onCheck: (res) => { st.fb = fbOf(res, 'fb.TaOk', 'fb.TaWrong', { m: mKg }); refresh(); } })];
  });
}

/* ---------- applying ---------- */
function buildApply() {
  const st = S.apply;
  const go = () => { st.tr = 0; st.run = true; };
  controlsBody.append(seg('ctl.case', [['box', 'case.box'], ['incline', 'case.incline']], st.c, (v) => { st.c = v; st.run = false; st.tr = 0; st.rows = []; st.fb = null; buildTab('apply'); }).root);
  if (st.c === 'box') {
    controlsBody.append(
      createSlider({ labelKey: 'ctl.m', min: 1, max: 20, step: 1, value: st.m, unit: 'kg', decimals: 0, onInput: (v) => { st.m = v; refresh(); } }).root,
      createSlider({ labelKey: 'ctl.F', min: 0, max: 300, step: 10, value: st.F, unit: 'N', decimals: 0, onInput: (v) => { st.F = v; refresh(); } }).root,
      createSlider({ labelKey: 'ctl.f', min: 0, max: 150, step: 5, value: st.f, unit: 'N', decimals: 0, onInput: (v) => { st.f = v; refresh(); } }).root);
  } else {
    controlsBody.append(
      createSlider({ labelKey: 'ctl.alpha', min: 0, max: 60, step: 1, value: st.al, unit: '°', decimals: 0, onInput: (v) => { st.al = v; refresh(); } }).root,
      createSlider({ labelKey: 'ctl.m', min: 1, max: 10, step: 1, value: st.mi, unit: 'kg', decimals: 0, onInput: (v) => { st.mi = v; refresh(); } }).root,
      createSlider({ labelKey: 'ctl.f', min: 0, max: 50, step: 0.2, value: st.fi, unit: 'N', decimals: 1, onInput: (v) => { st.fi = v; refresh(); } }).root);
  }
  controlsBody.append(btnRow(createButton({ labelKey: 'ctl.go', variant: 'primary', onClick: go }),
    createButton({ labelKey: 'ctl.recordCase', variant: 'secondary', onClick: () => { st.rows.push(st.c === 'box' ? { c: 'box', m: st.m, F: st.F, f: st.f } : { c: 'incline', m: st.mi, al: st.al, f: st.fi }); st.fb = null; refresh(); } })),
  resetBtn('apply'));
  ui.dl = el('dl', { class: 'meas' });
  measuresBody.append(ui.dl, ...tableParts(st));
}
function updateApply() {
  const st = S.apply, s = applyState(st);
  const m = st.c === 'box' ? st.m : st.mi;
  measRows(ui.dl, [
    [t('m.W'), qty(m * G, 1, 'N')], [t('m.N'), qty(s.N, 1, 'N')], [t('m.sum'), qty(Math.max(0, s.sum), 1, 'N')],
    [t('m.acc'), qty(s.a, 2, 'm/s²')], [t('m.dir'), t(s.a > 0 ? 'dir.go' : st.c === 'box' ? 'dir.none' : 'dir.up')],
  ]);
  const cols = st.c === 'incline' ? ['col.m', 'col.al', 'col.f', 'col.acc', 'col.N'] : ['col.m', 'col.F', 'col.f', 'col.acc'];
  renderTable(st, cols, (r) => {
    if (r.c === 'box') {
      const a = r.F > r.f ? (r.F - r.f) / r.m : 0;
      return [el('td', {}, String(r.m)), el('td', {}, String(r.F)), el('td', {}, String(r.f)),
        calcCell(r, 'a', { expected: a, decimals: 2, tol: relTol(a), onCheck: (res) => { st.fb = fbOf(res, 'fb.accOk', 'fb.accWrongBox'); refresh(); } })];
    }
    const drive = r.m * G * Math.sin(r.al * DEG), a = drive > r.f ? (drive - r.f) / r.m : 0, N = r.m * G * Math.cos(r.al * DEG);
    return [el('td', {}, String(r.m)), el('td', {}, String(r.al)), el('td', {}, num(r.f, 1)),
      calcCell(r, 'a', { expected: a, decimals: 2, tol: relTol(a), onCheck: (res) => { st.fb = fbOf(res, 'fb.accOk', 'fb.accWrongInc'); refresh(); } }),
      calcCell(r, 'N', { expected: N, decimals: 1, tol: relTol(N, 0.01, 0.1), disabled: !calcDone(r, 'a'), onCheck: (res) => { st.fb = fbOf(res, 'fb.NOk', 'fb.NWrong'); refresh(); } })];
  });
}

/* ---------- free fall ---------- */
function buildFall() {
  const st = S.fall;
  controlsBody.append(
    seg('ctl.air', [['air', 'air.air'], ['vac', 'air.vac']], st.air, (v) => { st.air = v; st.run = false; st.tr = 0; st.turn = 0; refresh(); }).root,
    createSlider({ labelKey: 'ctl.L', min: 0.5, max: 1.5, step: 0.05, value: st.L, unit: 'm', decimals: 2, onInput: (v) => { st.L = v; st.run = false; st.tr = 0; refresh(); } }).root,
    btnRow(createButton({ labelKey: 'ctl.turn', variant: 'primary', onClick: () => { st.run = false; st.tr = 0; st.turn = 0.001; } }),
      createButton({ labelKey: 'ctl.recordFall', variant: 'secondary', onClick: () => { if (st.air !== 'vac') return; st.rows.push({ h: st.L }); st.fb = null; refresh(); } })),
    toggles('ctl.show', [['ctl.slow', st.slow, () => { st.slow = !st.slow; }]]),
    resetBtn('fall'));
  ui.dl = el('dl', { class: 'meas' });
  measuresBody.append(ui.dl, ...tableParts(st));
}
function updateFall() {
  const st = S.fall, vac = st.air === 'vac';
  const tB = fallTime(vac ? 1e9 : VT_BALL, st.L), tF = fallTime(vac ? 1e9 : VT_FEATHER, st.L);
  const arrivedB = st.tr >= tB, arrivedF = st.tr >= tF;
  const rows = [[t('m.tBall'), arrivedB ? qty(tB, 3, 's') : '…'], [t('m.tFeather'), arrivedF ? qty(tF, 3, 's') : '…']];
  if (arrivedB) rows.push([t('m.first'), t(Math.abs(tB - tF) < 1e-3 ? 'first.same' : 'first.ball')], [t('m.vBall'), qty(fallV(vac ? 1e9 : VT_BALL, tB), 2, 'm/s')]);
  measRows(ui.dl, rows);
  renderTable(st, ['col.hf', 'col.tf', 'col.vf'], (r) => {
    const tf = Math.sqrt((2 * r.h) / G), vf = G * tf;
    return [el('td', {}, num(r.h, 2)),
      calcCell(r, 'tf', { expected: tf, decimals: 3, tol: relTol(tf, 0.01, 0.003), onCheck: (res) => { st.fb = fbOf(res, 'fb.tfOk', 'fb.tfWrong'); refresh(); } }),
      calcCell(r, 'vf', { expected: vf, decimals: 2, tol: relTol(vf, 0.015), disabled: !calcDone(r, 'tf'), onCheck: (res) => { st.fb = fbOf(res, 'fb.vfOk', 'fb.vfWrong'); refresh(); } })];
  });
}

/* ---------- projectile ---------- */
function buildProjectile() {
  const st = S.projectile, T = flight(st.v0, st.th);
  ui.t = createSlider({ labelKey: 'ctl.t', min: 0, max: Math.max(0.01, r2(T)), step: 0.01, value: Math.min(st.t, r2(T)), unit: 's', decimals: 2, onInput: (v) => { st.t = v; st.play = false; syncPlay(); refresh(); } });
  const newShot = () => { st.t = 0; st.play = false; buildTab('projectile'); };
  controlsBody.append(
    createSlider({ labelKey: 'ctl.v0', min: 5, max: 30, step: 1, value: st.v0, unit: 'm/s', decimals: 0, onInput: (v) => { st.v0 = v; newShot(); } }).root,
    createSlider({ labelKey: 'ctl.theta', min: 0, max: 90, step: 1, value: st.th, unit: '°', decimals: 0, onInput: (v) => { st.th = v; newShot(); } }).root,
    ui.t.root,
    btnRow(playButton(st, () => st.t >= T - 1e-6, () => { st.t = 0; }), createButton({ labelKey: 'ctl.record', variant: 'secondary', onClick: () => { st.rows.push({ v0: st.v0, th: st.th }); st.fb = null; refresh(); } })),
    toggles('ctl.show', [['show.comp', st.comp, () => { st.comp = !st.comp; }], ['show.compl', st.compl, () => { st.compl = !st.compl; }]]),
    resetBtn('projectile'));
  ui.dl = el('dl', { class: 'meas' });
  measuresBody.append(ui.dl, ...tableParts(st));
}
function updateProjectile() {
  const st = S.projectile, c = Math.cos(st.th * DEG), s = Math.sin(st.th * DEG);
  const [x, y] = proj(st.v0, st.th, st.t), vx = st.v0 * c, vy = st.v0 * s - G * st.t;
  const tt = (st.v0 * s) / G;
  measRows(ui.dl, [
    [t('m.eq'), `x = ${num(vx, 2)} t ; y = −4,9 t² + ${num(st.v0 * s, 2)} t`.replace('4,9', num(4.9, 1))],
    [t('m.traj'), st.th >= 90 ? 'x = 0' : `y = −${num(G / (2 * vx * vx), 4)} x² + ${num(Math.tan(st.th * DEG), 3)} x`],
    [t('m.pos'), `(${num(x, 2)} ; ${num(y, 2)}) m`],
    [t('m.vel'), `(${num(vx, 2)} ; ${num(vy, 2)}) m/s · v = ${qty(hyp(vx, vy), 2, 'm/s')}`],
    [t('m.top'), `t = ${qty(tt, 2, 's')} · h = ${qty((st.v0 * st.v0 * s * s) / (2 * G), 2, 'm')}`],
    [t('m.range'), qty((st.v0 * st.v0 * Math.sin(2 * st.th * DEG)) / G, 2, 'm')],
  ]);
  renderTable(st, ['col.v0', 'col.th', 'col.ttop', 'col.h', 'col.R'], (r) => {
    const sr = Math.sin(r.th * DEG), tt2 = (r.v0 * sr) / G, h = (r.v0 * r.v0 * sr * sr) / (2 * G), R = (r.v0 * r.v0 * Math.sin(2 * r.th * DEG)) / G;
    return [el('td', {}, String(r.v0)), el('td', {}, String(r.th)),
      calcCell(r, 'tt', { expected: tt2, decimals: 2, tol: relTol(tt2), onCheck: (res) => { st.fb = fbOf(res, 'fb.ttOk', 'fb.ttWrong'); refresh(); } }),
      calcCell(r, 'h', { expected: h, decimals: 2, tol: relTol(h), disabled: !calcDone(r, 'tt'), onCheck: (res) => { st.fb = fbOf(res, 'fb.hOk', 'fb.hWrong'); refresh(); } }),
      calcCell(r, 'R', { expected: R, decimals: 1, tol: relTol(R, 0.01, 0.05), disabled: !calcDone(r, 'h'), onCheck: (res) => { st.fb = fbOf(res, 'fb.ROk', 'fb.RWrong'); refresh(); } })];
  });
}

/* ---------- satellite ---------- */
function buildSatellite() {
  const st = S.satellite;
  ui.z = createSlider({ labelKey: 'ctl.z', min: 2, max: Math.log10(40000), step: 0.005, value: st.lz, format: (v) => qty(zRound(10 ** v), 0, 'km'), onInput: (v) => { st.lz = v; refresh(); } });
  const pre = (z, key) => createButton({ labelKey: key, variant: 'secondary', onClick: () => { st.lz = Math.log10(z); ui.z.set(st.lz); refresh(); } });
  controlsBody.append(ui.z.root, btnRow(pre(180, 'pre.explorer'), pre(36000, 'pre.geo')),
    createSlider({ labelKey: 'ctl.ms', min: 100, max: 5000, step: 100, value: st.m, unit: 'kg', decimals: 0, onInput: (v) => { st.m = v; refresh(); } }).root,
    btnRow(createButton({ labelKey: 'ctl.record', variant: 'primary', onClick: () => { st.rows.push({ z: zRound(10 ** st.lz) }); st.fb = null; refresh(); } })),
    resetBtn('satellite'));
  ui.dl = el('dl', { class: 'meas' });
  measuresBody.append(ui.dl, ...tableParts(st));
}
// altitudes shown and recorded as round numbers of kilometres
function zRound(z) { const p = z < 1000 ? 10 : z < 10000 ? 100 : 1000; return Math.round(z / p) * p; }
function updateSatellite() {
  const st = S.satellite, zk = zRound(10 ** st.lz), z = zk * 1e3, r = R_E + z, v = satV(z), T = satT(z);
  measRows(ui.dl, [
    [t('m.r'), qty(r / 1e3, 0, 'km')], [t('m.v'), qty(v, 0, 'm/s')], [t('m.T'), `${qty(T, 0, 's')} (${qty(T / 3600, 2, 'h')})`],
    [t('m.w'), `${num(v / r * 1e3, 3)} × 10⁻³ rad/s`], [t('m.F'), qty(st.m * G0 * (R_E / r) ** 2, 0, 'N')], [t('m.mass'), t('mass.note')],
  ]);
  renderTable(st, ['col.z', 'col.v', 'col.Ts'], (r0) => {
    const vz = satV(r0.z * 1e3), Tz = satT(r0.z * 1e3);
    return [el('td', {}, num(r0.z, 0)),
      calcCell(r0, 'v', { expected: vz, decimals: 0, tol: relTol(vz, 0.005), onCheck: (res) => { st.fb = fbOf(res, 'fb.vOk', 'fb.vWrong'); refresh(); } }),
      calcCell(r0, 'T', { expected: Tz, decimals: 0, tol: relTol(Tz, 0.005), disabled: !calcDone(r0, 'v'), onCheck: (res) => { st.fb = fbOf(res, 'fb.TOkS', 'fb.TWrongS'); refresh(); } })];
  });
}

/* ---------- tabs ---------- */
const BUILD = { law: buildLaw, apply: buildApply, fall: buildFall, projectile: buildProjectile, satellite: buildSatellite };
const UPDATE = { law: updateLaw, apply: updateApply, fall: updateFall, projectile: updateProjectile, satellite: updateSatellite };
function buildTab(id) {
  controlsBody.replaceChildren();
  measuresBody.replaceChildren();
  ui = {};
  tableSig = '';
  playBtn = null; playSt = null;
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
  initialTab: 'law',
  onTab: buildTab,
});
shell.start();

if (DEBUG) window.__sim = { get S() { return S; }, recording, pointData, satV, satT };
