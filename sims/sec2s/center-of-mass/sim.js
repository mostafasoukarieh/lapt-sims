// Sec 2 S — Chapter 9: systems of particles (centre of mass on an axis and in a plane, air table, theorem, ΣFext = 0).
import strings from './strings.js';
import { initSim, DEBUG } from '../../../shared/sim-shell.js';
import { t, onLangChange } from '../../../shared/i18n.js';
import { num, qty } from '../../../shared/format.js';
import { createButton, createSegmented, createSlider, el } from '../../../shared/controls.js';
import { setupCanvas, cssVar, onThemeChange, roundRect, font, arrow } from '../../../shared/draw.js';
import { createLoop } from '../../../shared/loop.js';
import { label, person } from '../../../shared/figures.js';
import { calcCell, calcSig, calcDone } from '../../../shared/calc-cell.js';
import { tableFrame, drawAirTable, drawPuck, drawDots } from '../../../shared/air-table.js';

const TAU2 = 2 * Math.PI;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const DEG = Math.PI / 180;
const hyp = Math.hypot;
const G = 9.8;
const relTol = (x, r = 0.01, min = 0.01) => Math.max(Math.abs(x) * r, min);
const r2 = (x, d = 2) => Math.round(x * 10 ** d) / 10 ** d;
const sum = (a) => a.reduce((s, v) => s + v, 0);
const cmOf = (ms, xs) => sum(ms.map((m, i) => m * xs[i])) / sum(ms);

/* ================================================================
   Model
   ================================================================ */
// plane presets (cm, g or relative masses)
const PLANE = {
  tri: { pts: [[0, 0], [5, 5 * Math.sqrt(3)], [10, 0]], ms: [10, 20, 30], names: ['A (10 g)', 'B (20 g)', 'C (30 g)'], box: [-1.5, -1.5, 12, 10.5] },
  L: { pts: [[2, 2], [6, 2], [6, 6]], ms: [1, 1, 1], names: ['G₁', 'G₂', 'G₃'], box: [-1.5, -1.5, 10, 9.5] },
  hole: { pts: [[0, 0], [2, 0]], ms: [4, -1], names: ['O', 'O′'], box: [-5.5, -5, 5.5, 5] },
};
const planeG = (st) => {
  const P = st.pset === 'free' ? { pts: st.pts, ms: st.ms } : PLANE[st.pset];
  return [cmOf(P.ms, P.pts.map((p) => p[0])), cmOf(P.ms, P.pts.map((p) => p[1]))];
};

// air table
const AT = { tau: 0.04, r1: 4, dur: 1.8 }; // cm, s
const atDur = (st) => Math.min(2, 36 / st.v); // the pucks stay on the table
const AT_TWO = { k: 8, L0: 14, m1: 0.5, w: 30, r: 3 }; // N/m, cm, kg, cm/s
function oneAt(st, t) { // positions in cm on the table (60 × 40)
  const ang = 12 * DEG, cx = 8 + st.v * t * Math.cos(ang), cy = 10 + st.v * t * Math.sin(ang);
  const phi = TAU2 * st.spin * t;
  return { c: [cx, cy], rim: [cx + AT.r1 * Math.cos(phi + 1), cy + AT.r1 * Math.sin(phi + 1)], phi };
}
function twoAt(st, t) {
  const m1 = AT_TWO.m1, m2 = st.m2, M = m1 + m2, mu = (m1 * m2) / M, w = Math.sqrt(AT_TWO.k / mu); // rad/s (k in N/m, m in kg)
  const s = -(AT_TWO.w / w) * Math.sin(w * t); // change of the length of the spring, cm
  const xG0 = 6 + (m2 / M) * AT_TWO.L0, xG = xG0 + st.v * t, len = AT_TWO.L0 + s;
  return { x1: xG - (m2 / M) * len, x2: xG + (m1 / M) * len, xG, len, y: 20 };
}

// theorem
const ex18 = (t) => { const xM = -0.5 * t * t, xN = 3 + 0.5 * t * t; return { xM, xN, xG: (xM + 2 * xN) / 3 }; };
const train = (F, M, f) => { const a = Math.max(0, (F - 2 * f) / (3 * M)); return { a, T1: M * a + f, T2: 2 * M * a + 2 * f }; };

// isolated systems
const BOAT_L = 4;
const boatD = (mp, M) => (mp * BOAT_L) / (mp + M);
const FRAG = { m: [1, 2, 3], dv: [[1.5, 2.4], [1.2, -1.5], [-1.3, 0.2]], v0: 2, tx: 1.2 }; // box: m/s, explodes at tx
const BOMB = { v0: 30, th: 60, dv: [6, 4] };
const bombTop = () => (BOMB.v0 * Math.sin(BOMB.th * DEG)) / G;

let now = 0;
function initialState(tab) {
  switch (tab) {
    case 'axis': return { n: 2, m: [30, 10, 30], x: [20, 100, 110], origin: 'O', rows: [], fb: null };
    case 'plane': return { pset: 'free', pts: [[1, 1], [8, 2], [4, 7]], ms: [10, 20, 30], rows: [], fb: null };
    case 'airtable': return { view: 'one', v: 20, spin: 1, m2: 1, sc: true, sr: true, sg: true, tr: 0, run: false };
    case 'theorem': return { c: 'box', m: 10, T: 20, f: 8, t: 0, play: false, F: 6000, M: 2000, ft: 500, tr: 0, rows: [], fb: null };
    default: return { c: 'boat', mp: 60, M: 120, m1: 2, m2: 3, tr: 0, run: false, rows: [], fb: null };
  }
}
const TABS = ['axis', 'plane', 'airtable', 'theorem', 'isolated'];
let S = Object.fromEntries(TABS.map((k) => [k, initialState(k)]));

/* ================================================================
   Canvas and loop
   ================================================================ */
const HEIGHTS = { axis: 280, plane: 380, airtable: 330, theorem: 340, isolated: 360 };
let shell;
let drawQueued = false;
const canvas = document.getElementById('stage');
canvas.style.touchAction = 'none';
const view = setupCanvas(canvas, { width: 600, height: 280, maxHeightVh: () => (window.innerWidth < 880 ? 50 : 74), onResize: () => requestDraw() });
function requestDraw() { if (drawQueued) return; drawQueued = true; requestAnimationFrame(() => { drawQueued = false; draw(); }); }
onThemeChange(() => requestDraw());

const ISO_DUR = { boat: 4, spring: 3, box: 3.2, bomb: 6.5 };
const loop = createLoop({
  step(dt) {
    now += dt;
    if (!shell) return false;
    const st = S[shell.tab];
    switch (shell.tab) {
      case 'airtable': if (st.run) { st.tr += dt; const dur = atDur(st); if (st.tr >= dur) { st.tr = dur; st.run = false; } } break;
      case 'theorem':
        if (st.c === 'ex18' && st.play) { st.t += dt; if (st.t >= 3) { st.t = 3; st.play = false; syncPlay(); } ui.t?.set(r2(st.t)); }
        else st.tr += dt;
        break;
      case 'isolated': if (st.run) { st.tr += dt; if (st.tr >= ISO_DUR[st.c]) { st.tr = ISO_DUR[st.c]; st.run = false; } } break;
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
  ({ axis: drawAxis, plane: drawPlane, airtable: drawAirtab, theorem: drawTheorem, isolated: drawIsolated })[tab](ctx, S[tab]);
}
function note(ctx, s, x, y, align = 'center', size = 11, color = cssVar('--muted'), weight = 700) { label(ctx, s, x, y, { size, weight, color, align, halo: color !== '#fff' }); }
const ACC = () => '#d6342c';
const COLF = { F: '#e07b00', f: '#b0469c', W: '#2e8b57', N: '#7b5bd6' };
function vec(ctx, x, y, dx, dy, color, name, width = 2.4) {
  if (hyp(dx, dy) < 2) return;
  ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = width;
  arrow(ctx, x, y, x + dx, y + dy, 8);
  if (name) { const L = hyp(dx, dy); note(ctx, name, x + dx + (dx / L) * 12, y + dy + (dy / L) * 12, 'center', 12, color, 800); }
}
function gMark(ctx, x, y, r = 7) {
  ctx.save();
  ctx.fillStyle = ACC(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU2); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(x - r + 2, y); ctx.lineTo(x + r - 2, y); ctx.moveTo(x, y - r + 2); ctx.lineTo(x, y + r - 2); ctx.stroke();
  ctx.restore();
}
function frameOf([x1, y1, x2, y2], bx, by, bw, bh) {
  const k = Math.min(bw / (x2 - x1), bh / (y2 - y1));
  const ox = bx + (bw - (x2 - x1) * k) / 2, oy = by + (bh - (y2 - y1) * k) / 2;
  return { k, X: (x) => ox + (x - x1) * k, Y: (y) => oy + (y2 - y) * k, x1, y1, x2, y2 };
}
function ball(ctx, x, y, r, color, name) {
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r);
  g.addColorStop(0, '#fff'); g.addColorStop(0.25, color); g.addColorStop(1, color);
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU2); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 1.2; ctx.stroke();
  if (name) note(ctx, name, x, y - r - 12, 'center', 12, cssVar('--text'), 800);
}

/* ---------- particles on an axis ---------- */
const AX = { y: 150, x0: 40, k: 4 }; // px per cm, O at x0
const axX = (cm) => AX.x0 + cm * AX.k;
const NAMES = ['A', 'B', 'C'];
const BCOL = ['#3a7bd5', '#e07b00', '#2e8b57'];
function axisData(st) {
  const n = st.n, ms = st.m.slice(0, n), xs = st.x.slice(0, n);
  const off = st.origin === 'A' ? xs[0] : 0;
  return { ms, xs, rel: xs.map((x) => x - off), xG: cmOf(ms, xs), off };
}
function drawAxis(ctx, st) {
  const d = axisData(st), y = AX.y;
  // axis with graduations from the origin
  ctx.strokeStyle = cssVar('--text'); ctx.fillStyle = cssVar('--text'); ctx.lineWidth = 1.4;
  arrow(ctx, 20, y + 60, 585, y + 60, 7);
  ctx.font = font(10, 600); ctx.fillStyle = cssVar('--muted'); ctx.textAlign = 'center'; ctx.textBaseline = 'top';
  for (let c = -10; c <= 130; c += 10) {
    const X = axX(c);
    if (X < 22 || X > 578) continue;
    ctx.strokeStyle = cssVar('--muted'); ctx.beginPath(); ctx.moveTo(X, y + 56); ctx.lineTo(X, y + 64); ctx.stroke();
    const v = c - d.off;
    if (Number.isInteger(v / 20)) ctx.fillText(String(v), X, y + 67);
  }
  note(ctx, 'x (cm)', 585, y + 44, 'right', 11, cssVar('--text'));
  const oX = axX(d.off);
  note(ctx, st.origin === 'A' ? 'A = O' : 'O', oX, y + 92, 'center', 12, cssVar('--text'), 800);
  // light rod
  const lo = Math.min(...d.xs), hi = Math.max(...d.xs);
  ctx.strokeStyle = '#8a8f96'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(axX(lo), y); ctx.lineTo(axX(hi), y); ctx.stroke(); ctx.lineCap = 'butt';
  // support under G
  const gx = axX(d.xG);
  ctx.fillStyle = '#5a6068';
  ctx.beginPath(); ctx.moveTo(gx, y + 4); ctx.lineTo(gx - 14, y + 34); ctx.lineTo(gx + 14, y + 34); ctx.closePath(); ctx.fill();
  ctx.fillRect(gx - 22, y + 34, 44, 6);
  for (let i = 0; i < d.ms.length; i++) ball(ctx, axX(d.xs[i]), y, 8 + 2.2 * Math.cbrt(d.ms[i]), BCOL[i], `${NAMES[i]} (${num(d.ms[i], 0)} g)`);
  gMark(ctx, gx, y);
  note(ctx, `G : xG = ${qty(d.xG - d.off, 1, 'cm')}`, clamp(gx, 90, 510), y + 112, 'center', 12, ACC(), 800);
  ctx.strokeStyle = ACC(); ctx.lineWidth = 1; ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.moveTo(gx, y + 40); ctx.lineTo(gx, y + 98); ctx.stroke(); ctx.setLineDash([]);
}

/* ---------- system in a plane ---------- */
const planeFrame = (st) => frameOf(st.pset === 'free' ? [-1.5, -1.5, 11, 9.5] : PLANE[st.pset].box, 30, 14, 540, HEIGHTS.plane - 28);
function gridAxes(ctx, f) {
  ctx.strokeStyle = cssVar('--border'); ctx.lineWidth = 1;
  ctx.fillStyle = cssVar('--muted'); ctx.font = font(10, 600);
  for (let x = Math.ceil(f.x1); x <= f.x2; x++) { ctx.beginPath(); ctx.moveTo(f.X(x), f.Y(f.y1)); ctx.lineTo(f.X(x), f.Y(f.y2)); ctx.stroke(); if (x && x % 2 === 0) { ctx.textAlign = 'center'; ctx.textBaseline = 'top'; ctx.fillText(String(x), f.X(x), f.Y(0) + 3); } }
  for (let y = Math.ceil(f.y1); y <= f.y2; y++) { ctx.beginPath(); ctx.moveTo(f.X(f.x1), f.Y(y)); ctx.lineTo(f.X(f.x2), f.Y(y)); ctx.stroke(); if (y && y % 2 === 0) { ctx.textAlign = 'right'; ctx.textBaseline = 'middle'; ctx.fillText(String(y), f.X(0) - 4, f.Y(y)); } }
  ctx.strokeStyle = cssVar('--text'); ctx.fillStyle = cssVar('--text'); ctx.lineWidth = 1.4;
  arrow(ctx, f.X(f.x1), f.Y(0), f.X(f.x2), f.Y(0), 7); arrow(ctx, f.X(0), f.Y(f.y1), f.X(0), f.Y(f.y2), 7);
  note(ctx, 'x (cm)', f.X(f.x2) - 4, f.Y(0) - 11, 'right', 11, cssVar('--text'));
  note(ctx, 'y (cm)', f.X(0) + 8, f.Y(f.y2) + 6, 'left', 11, cssVar('--text'));
}
function drawPlane(ctx, st) {
  const f = planeFrame(st);
  gridAxes(ctx, f);
  const [gx, gy] = planeG(st);
  if (st.pset === 'L') {
    ctx.fillStyle = 'rgba(58,123,213,0.25)'; ctx.strokeStyle = '#2f5d99'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(f.X(0), f.Y(0)); ctx.lineTo(f.X(8), f.Y(0)); ctx.lineTo(f.X(8), f.Y(8)); ctx.lineTo(f.X(4), f.Y(8)); ctx.lineTo(f.X(4), f.Y(4)); ctx.lineTo(f.X(0), f.Y(4)); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.setLineDash([5, 4]); ctx.strokeStyle = cssVar('--muted'); ctx.lineWidth = 1.2;
    ctx.strokeRect(f.X(0), f.Y(8), 4 * f.k, 4 * f.k);
    ctx.beginPath(); ctx.moveTo(f.X(4), f.Y(0)); ctx.lineTo(f.X(4), f.Y(4)); ctx.moveTo(f.X(4), f.Y(4)); ctx.lineTo(f.X(8), f.Y(4)); ctx.stroke(); ctx.setLineDash([]);
    note(ctx, 'ℓ = 8 cm', f.X(4), f.Y(0) + 26, 'center', 11, cssVar('--text'));
  } else if (st.pset === 'hole') {
    ctx.fillStyle = 'rgba(58,123,213,0.25)'; ctx.strokeStyle = '#2f5d99'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(f.X(0), f.Y(0), 4 * f.k, 0, TAU2); ctx.arc(f.X(2), f.Y(0), 2 * f.k, 0, TAU2, true); ctx.fill('evenodd');
    ctx.beginPath(); ctx.arc(f.X(0), f.Y(0), 4 * f.k, 0, TAU2); ctx.stroke(); ctx.beginPath(); ctx.arc(f.X(2), f.Y(0), 2 * f.k, 0, TAU2); ctx.stroke();
    note(ctx, 'R = 4 cm', f.X(-2.8), f.Y(-3.6), 'center', 11, cssVar('--text'));
  } else if (st.pset === 'tri') {
    const P = PLANE.tri.pts;
    ctx.strokeStyle = cssVar('--muted'); ctx.lineWidth = 1.4; ctx.setLineDash([5, 4]);
    ctx.beginPath(); P.forEach((p, i) => (i ? ctx.lineTo(f.X(p[0]), f.Y(p[1])) : ctx.moveTo(f.X(p[0]), f.Y(p[1])))); ctx.closePath(); ctx.stroke(); ctx.setLineDash([]);
  }
  const P = st.pset === 'free' ? { pts: st.pts, ms: st.ms, names: [`m₁ (${st.ms[0]} g)`, `m₂ (${st.ms[1]} g)`, `m₃ (${st.ms[2]} g)`] } : PLANE[st.pset];
  P.pts.forEach((p, i) => {
    const X = f.X(p[0]), Y = f.Y(p[1]);
    if (st.pset === 'free' || st.pset === 'tri') ball(ctx, X, Y, 7 + 2 * Math.cbrt(Math.abs(P.ms[i])), BCOL[i], '');
    else { ctx.fillStyle = P.ms[i] < 0 ? '#b3261e' : '#2f5d99'; ctx.beginPath(); ctx.arc(X, Y, 4, 0, TAU2); ctx.fill(); }
    note(ctx, P.names[i], X + 10, Y + (st.pset === 'hole' ? 14 : -16), 'left', 11, cssVar('--text'), 800);
  });
  gMark(ctx, f.X(gx), f.Y(gy), 8);
  note(ctx, `G (${num(gx, 2)} ; ${num(gy, 2)})`, f.X(gx) + 12, f.Y(gy) + 16, 'left', 12, ACC(), 800);
}

/* ---------- air table ---------- */
const atFrame = () => tableFrame(24, 16, 552, HEIGHTS.airtable - 32, 60, 34);
function drawAirtab(ctx, st) {
  const f = atFrame();
  drawAirTable(ctx, f);
  const tt = st.tr, n = Math.floor(tt / AT.tau + 1e-9);
  if (st.view === 'one') {
    const cs = [], rs = [];
    for (let i = 0; i <= n; i++) { const p = oneAt(st, i * AT.tau); cs.push([f.X(p.c[0]), f.Y(p.c[1])]); rs.push([f.X(p.rim[0]), f.Y(p.rim[1])]); }
    if (st.sr) drawDots(ctx, rs, '#b0469c', { r: 2.4 });
    if (st.sc) drawDots(ctx, cs, '#222', { r: 2.6 });
    const p = oneAt(st, tt), X = f.X(p.c[0]), Y = f.Y(p.c[1]);
    drawPuck(ctx, X, Y, AT.r1 * f.k);
    // the marked point of the periphery
    ctx.fillStyle = '#b0469c'; ctx.beginPath(); ctx.arc(f.X(p.rim[0]), f.Y(p.rim[1]), 4, 0, TAU2); ctx.fill();
    return;
  }
  const g = [], a = [], b = [];
  for (let i = 0; i <= n; i++) { const p = twoAt(st, i * AT.tau); g.push([f.X(p.xG), f.Y(p.y) + 62]); a.push([f.X(p.x1), f.Y(p.y) + 50]); b.push([f.X(p.x2), f.Y(p.y) + 74]); }
  if (st.sc) { drawDots(ctx, a, '#3a7bd5', { r: 2.4 }); drawDots(ctx, b, '#e07b00', { r: 2.4 }); }
  if (st.sg) drawDots(ctx, g, ACC(), { r: 2.8 });
  const p = twoAt(st, tt), y = f.Y(p.y), x1 = f.X(p.x1), x2 = f.X(p.x2), r = AT_TWO.r * f.k;
  ctx.strokeStyle = cssVar('--spring-coil'); ctx.lineWidth = 2;
  zig(ctx, x1 + r, y, x2 - r * (st.m2 > 0.9 ? 1.18 : 1), y);
  drawPuck(ctx, x1, y, r, { color: '#3a7bd5' });
  drawPuck(ctx, x2, y, r, { color: '#e07b00', ring: st.m2 > 0.9 });
  gMark(ctx, f.X(p.xG), y, 6);
  note(ctx, `${num(0.5, 1)} kg`, x1, y - r - 10, 'center', 10, cssVar('--text'));
  note(ctx, `${num(st.m2, 1)} kg`, x2, y - r - 10, 'center', 10, cssVar('--text'));
}
function zig(ctx, x1, y, x2, _y2, n = 16, amp = 6) {
  ctx.beginPath(); ctx.moveTo(x1, y);
  const L = x2 - x1;
  for (let k = 1; k < n; k++) ctx.lineTo(x1 + (L * k) / n, y + (k % 2 ? amp : -amp));
  ctx.lineTo(x2, y); ctx.stroke();
}

/* ---------- theorem ---------- */
function drawTheorem(ctx, st) {
  if (st.c === 'box') {
    const y = 250, a = Math.max(0, (st.T - st.f) / st.m), T = st.tr % 4, x = 120 + ((0.5 * a * T * T * 40) % 380);
    ctx.fillStyle = '#b9a07a'; ctx.fillRect(0, y, 600, 14);
    const w = 80, h = 60;
    ctx.fillStyle = '#c48a4a'; ctx.fillRect(x - w / 2, y - h, w, h); ctx.strokeStyle = '#7a4a24'; ctx.lineWidth = 2; ctx.strokeRect(x - w / 2, y - h, w, h);
    const k = 3; // px per N
    vec(ctx, x + w / 2, y - h / 2, st.T * k, 0, COLF.F, 'T');
    vec(ctx, x - w / 2 + 6, y - 2, -st.f * k, 0, COLF.f, 'f');
    vec(ctx, x, y - h / 2, 0, 44, COLF.W, 'mg');
    vec(ctx, x, y - h, 0, -44, COLF.N, 'N');
    gMark(ctx, x, y - h / 2);
    if (a > 0) vec(ctx, x - 20, y - h - 60, a * 40, 0, ACC(), 'aG');
    return;
  }
  if (st.c === 'ex18') {
    const f = { X: (x) => 300 + x * 34 }, y = 170;
    ctx.strokeStyle = cssVar('--text'); ctx.fillStyle = cssVar('--text'); ctx.lineWidth = 1.4;
    arrow(ctx, 20, y, 585, y, 7);
    ctx.font = font(10, 600); ctx.fillStyle = cssVar('--muted'); ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    for (let x = -8; x <= 8; x++) { ctx.strokeStyle = cssVar('--muted'); ctx.beginPath(); ctx.moveTo(f.X(x), y - 4); ctx.lineTo(f.X(x), y + 4); ctx.stroke(); ctx.fillText(String(x), f.X(x), y + 7); }
    note(ctx, "X′", 24, y - 12, 'left', 11, cssVar('--text')); note(ctx, 'X (m)', 582, y - 12, 'right', 11, cssVar('--text'));
    const p = ex18(st.t);
    const k = 12; // px per N
    ball(ctx, f.X(p.xM), y - 14, 9, '#3a7bd5', ''); note(ctx, 'M (1 kg)', f.X(p.xM), y - 84, 'center', 12, cssVar('--text'), 800);
    vec(ctx, f.X(p.xM), y - 40, -2 * k, 0, COLF.F, 'F₁'); vec(ctx, f.X(p.xM), y - 52, 1 * k, 0, COLF.f, 'F₂');
    ball(ctx, f.X(p.xN), y - 14, 12, '#e07b00', ''); note(ctx, 'N (2 kg)', f.X(p.xN), y - 84, 'center', 12, cssVar('--text'), 800);
    vec(ctx, f.X(p.xN), y - 46, 6 * k, 0, COLF.F, 'F₃'); vec(ctx, f.X(p.xN), y - 58, -4 * k, 0, COLF.f, 'F₄');
    gMark(ctx, f.X(p.xG), y + 36);
    ctx.strokeStyle = ACC(); ctx.setLineDash([3, 3]); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(f.X(p.xG), y); ctx.lineTo(f.X(p.xG), y + 28); ctx.stroke(); ctx.setLineDash([]);
    note(ctx, `G : xG = ${qty(p.xG, 2, 'm')}`, f.X(p.xG), y + 58, 'center', 12, ACC(), 800);
    // the marks of G every 0.25 s
    for (let s = 0; s <= st.t + 1e-9; s += 0.25) { ctx.fillStyle = ACC(); ctx.beginPath(); ctx.arc(f.X(ex18(s).xG), y + 80, 2.5, 0, TAU2); ctx.fill(); }
    note(ctx, `t = ${qty(st.t, 2, 's')}`, 588, 20, 'right', 13, cssVar('--text'), 800);
    return;
  }
  // train
  const tr = train(st.F, st.M, st.ft), y = 240, T = st.tr % 6, xs = 40 + ((0.5 * tr.a * T * T * 60) % 140);
  ctx.fillStyle = '#6b6f76'; ctx.fillRect(0, y + 14, 600, 6); ctx.fillStyle = '#8a6a4a'; for (let x = 0; x < 600; x += 22) ctx.fillRect(x, y + 20, 12, 5);
  const w = 120, gap = 34;
  const car = (x, name, color) => { ctx.fillStyle = color; roundRect(ctx, x, y - 50, w, 54, 6); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,0.7)'; for (let k = 0; k < 4; k++) ctx.fillRect(x + 10 + k * 27, y - 40, 18, 16); ctx.fillStyle = '#222'; ctx.beginPath(); ctx.arc(x + 25, y + 8, 8, 0, TAU2); ctx.arc(x + w - 25, y + 8, 8, 0, TAU2); ctx.fill(); note(ctx, name, x + w / 2, y - 62, 'center', 11, cssVar('--text')); };
  car(xs, t('car'), '#b0464a'); car(xs + w + gap, t('car'), '#b0464a');
  const lx = xs + 2 * (w + gap);
  ctx.fillStyle = '#2f3540'; roundRect(ctx, lx, y - 60, w, 64, 6); ctx.fill(); ctx.fillRect(lx + w - 36, y - 84, 22, 26);
  ctx.fillStyle = '#222'; ctx.beginPath(); ctx.arc(lx + 25, y + 8, 8, 0, TAU2); ctx.arc(lx + w - 25, y + 8, 8, 0, TAU2); ctx.fill();
  note(ctx, t('loco'), lx + w / 2, y - 96, 'center', 11, cssVar('--text'));
  ctx.strokeStyle = '#333'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(xs + w, y - 10); ctx.lineTo(xs + w + gap, y - 10); ctx.moveTo(xs + 2 * w + gap, y - 10); ctx.lineTo(lx, y - 10); ctx.stroke();
  note(ctx, 'T₁', xs + w + gap / 2, y - 24, 'center', 12, COLF.F, 800); note(ctx, 'T₂', xs + 2 * w + gap * 1.5, y - 24, 'center', 12, COLF.F, 800);
  vec(ctx, lx + w, y - 26, Math.min(120, st.F / 100), 0, COLF.F, 'F');
  gMark(ctx, xs + (3 * w + 2 * gap) / 2, y - 24);
}

/* ---------- ΣFext = 0 ---------- */
function drawIsolated(ctx, st) {
  const tt = st.tr;
  if (st.c === 'boat') {
    const k = 70, wy = 220, x0 = 160; // px per m
    const u = BOAT_L * clamp(tt / ISO_DUR.boat, 0, 1); // person along the boat
    const d = (st.mp * u) / (st.mp + st.M); // boat moves back by d
    const bx = x0 - d * k;
    ctx.fillStyle = '#9fd0ee'; ctx.fillRect(0, wy, 600, HEIGHTS.isolated - wy);
    ctx.fillStyle = '#9b6a3e'; ctx.beginPath(); ctx.moveTo(bx - 10, wy - 26); ctx.lineTo(bx + BOAT_L * k + 10, wy - 26); ctx.lineTo(bx + BOAT_L * k - 16, wy + 14); ctx.lineTo(bx + 16, wy + 14); ctx.closePath(); ctx.fill();
    note(ctx, t('boat'), bx + BOAT_L * k / 2, wy + 2, 'center', 11, '#fff');
    const px = bx + u * k;
    person(ctx, px, wy - 26, { color: cssVar('--primary'), h: 60 });
    // centre of mass: boat centre and person, it does not move
    const xG = (st.M * (bx + (BOAT_L * k) / 2) + st.mp * px) / (st.M + st.mp);
    gMark(ctx, xG, wy - 60, 8);
    ctx.strokeStyle = ACC(); ctx.lineWidth = 1; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.moveTo(xG, 30); ctx.lineTo(xG, HEIGHTS.isolated - 10); ctx.stroke(); ctx.setLineDash([]);
    note(ctx, 'G', xG + 12, 40, 'left', 13, ACC(), 800);
    // marks of the start positions
    ctx.strokeStyle = cssVar('--muted'); ctx.setLineDash([2, 3]);
    ctx.beginPath(); ctx.moveTo(x0, wy + 20); ctx.lineTo(x0, wy + 70); ctx.moveTo(bx, wy + 20); ctx.lineTo(bx, wy + 70); ctx.stroke(); ctx.setLineDash([]);
    if (d * k > 4) { ctx.strokeStyle = '#333'; ctx.fillStyle = '#333'; ctx.lineWidth = 1.4; arrow(ctx, x0, wy + 60, bx, wy + 60, 6); note(ctx, qty(d, 2, 'm'), (x0 + bx) / 2, wy + 76, 'center', 11, '#333'); }
    return;
  }
  if (st.c === 'spring') {
    const y = 220, k = 60; // px per m
    const M = st.m1 + st.m2, E = 1, v1 = Math.sqrt((2 * E * st.m2) / (st.m1 * M)), v2 = (st.m1 * v1) / st.m2;
    const sep = 0.35; // spring released over 0.35 s
    const tt2 = Math.max(0, tt - 0.5);
    const xG0 = 300, gap0 = 60; // px between the blocks when compressed
    const a1 = gap0 * st.m2 / M, a2 = gap0 * st.m1 / M;
    const x1 = xG0 - a1 - (tt2 > 0 ? v1 * k * tt2 : 0), x2 = xG0 + a2 + (tt2 > 0 ? v2 * k * tt2 : 0);
    ctx.fillStyle = '#b9a07a'; ctx.fillRect(0, y, 600, 12);
    const bw = (m) => 30 + 8 * m;
    ctx.fillStyle = '#3a7bd5'; ctx.fillRect(x1 - bw(st.m1), y - bw(st.m1), bw(st.m1), bw(st.m1));
    ctx.fillStyle = '#e07b00'; ctx.fillRect(x2, y - bw(st.m2), bw(st.m2), bw(st.m2));
    note(ctx, `${st.m1} kg`, x1 - bw(st.m1) / 2, y - bw(st.m1) - 12, 'center', 11, cssVar('--text'));
    note(ctx, `${st.m2} kg`, x2 + bw(st.m2) / 2, y - bw(st.m2) - 12, 'center', 11, cssVar('--text'));
    ctx.strokeStyle = cssVar('--spring-coil'); ctx.lineWidth = 2;
    if (tt2 === 0) { zig(ctx, x1, y - 16, x2, y - 16, 12, 6); ctx.strokeStyle = '#b3261e'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x1, y - 26); ctx.lineTo(x2, y - 26); ctx.stroke(); }
    else { const L = Math.min(gap0 * 2.2, x2 - x1); zig(ctx, x1, y - 16, x1 + L * (st.m2 / M) * 0 + L, y - 16, 12, 3); void sep; }
    const gx = (st.m1 * (x1 - bw(st.m1) / 2) + st.m2 * (x2 + bw(st.m2) / 2)) / M;
    gMark(ctx, gx, y - 70);
    note(ctx, 'G', gx + 12, y - 70, 'left', 13, ACC(), 800);
    if (tt2 > 0) { vec(ctx, x1 - bw(st.m1) / 2, y - bw(st.m1) - 30, -v1 * 50, 0, '#1f6fd1', 'v₁'); vec(ctx, x2 + bw(st.m2) / 2, y - bw(st.m2) - 30, v2 * 50, 0, '#1f6fd1', 'v₂'); }
    return;
  }
  if (st.c === 'box') {
    // seen from above, 28 px per metre
    const k = 28, ox = 80, oy = 190;
    const M = sum(FRAG.m);
    ctx.fillStyle = 'rgba(185,160,122,0.35)'; ctx.fillRect(0, 40, 600, 280);
    const gpos = (s) => [ox + FRAG.v0 * s * k, oy];
    // G marks every 0.2 s
    for (let s = 0; s <= tt + 1e-9; s += 0.2) { const [x, y] = gpos(s); ctx.fillStyle = ACC(); ctx.beginPath(); ctx.arc(x, y, 2.6, 0, TAU2); ctx.fill(); }
    if (tt < FRAG.tx) {
      const [x, y] = gpos(tt);
      ctx.fillStyle = '#c48a4a'; ctx.fillRect(x - 22, y - 22, 44, 44); ctx.strokeStyle = '#7a4a24'; ctx.lineWidth = 2; ctx.strokeRect(x - 22, y - 22, 44, 44);
      gMark(ctx, x, y, 6);
      return;
    }
    const [ex, ey] = gpos(FRAG.tx), s = tt - FRAG.tx;
    let gx = 0, gy = 0;
    FRAG.m.forEach((m, i) => {
      const vx = FRAG.v0 + FRAG.dv[i][0], vy = FRAG.dv[i][1];
      const x = ex + vx * s * k, y = ey - vy * s * k, sz = 10 + 5 * m;
      gx += m * x; gy += m * y;
      ctx.save(); ctx.translate(x, y); ctx.rotate(s * (i + 1) * 2); ctx.fillStyle = '#c48a4a'; ctx.fillRect(-sz / 2, -sz / 2, sz, sz); ctx.strokeStyle = '#7a4a24'; ctx.lineWidth = 1.5; ctx.strokeRect(-sz / 2, -sz / 2, sz, sz); ctx.restore();
      note(ctx, `${m} kg`, x, y - sz / 2 - 10, 'center', 10, cssVar('--text'));
      ctx.strokeStyle = 'rgba(122,74,36,0.5)'; ctx.setLineDash([2, 4]); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(x, y); ctx.stroke(); ctx.setLineDash([]);
    });
    gMark(ctx, gx / M, gy / M, 7);
    note(ctx, 'G', gx / M + 12, gy / M + 14, 'left', 13, ACC(), 800);
    return;
  }
  // bomb (side view)
  const f = frameOf([-5, -3, 90, 38], 20, 14, 560, HEIGHTS.isolated - 28);
  ctx.fillStyle = 'rgba(120,170,90,0.35)'; ctx.fillRect(0, f.Y(0), 600, HEIGHTS.isolated - f.Y(0));
  const vx = BOMB.v0 * Math.cos(BOMB.th * DEG), vy = BOMB.v0 * Math.sin(BOMB.th * DEG), tTop = bombTop();
  const pos = (s) => [vx * s, vy * s - 0.5 * G * s * s];
  ctx.strokeStyle = cssVar('--muted'); ctx.lineWidth = 1.2; ctx.setLineDash([5, 5]); ctx.beginPath();
  for (let k = 0; k <= 100; k++) { const [x, y] = pos((2 * tTop * k) / 100); if (k) ctx.lineTo(f.X(x), f.Y(y)); else ctx.moveTo(f.X(x), f.Y(y)); }
  ctx.stroke(); ctx.setLineDash([]);
  const s = tt;
  if (s < tTop) { const [x, y] = pos(s); ball(ctx, f.X(x), f.Y(y), 7, '#3a3f48', ''); gMark(ctx, f.X(x), f.Y(y) - 16, 5); return; }
  const [x0, y0] = pos(tTop), d = s - tTop;
  const frag = (sg) => [x0 + (vx + sg * BOMB.dv[0]) * d, y0 + sg * BOMB.dv[1] * d - 0.5 * G * d * d];
  // stop when a fragment reaches the ground
  const tHit = (sg) => { const a = 0.5 * G, b = -sg * BOMB.dv[1], c = -y0; return (-b + Math.sqrt(b * b - 4 * a * c)) / (2 * a); };
  const dEnd = Math.min(tHit(1), tHit(-1)), dd = Math.min(d, dEnd);
  const A = [x0 + (vx + BOMB.dv[0]) * dd, y0 + BOMB.dv[1] * dd - 0.5 * G * dd * dd], B = [x0 + (vx - BOMB.dv[0]) * dd, y0 - BOMB.dv[1] * dd - 0.5 * G * dd * dd];
  ball(ctx, f.X(A[0]), f.Y(A[1]), 6, '#3a3f48', ''); ball(ctx, f.X(B[0]), f.Y(B[1]), 6, '#3a3f48', '');
  ctx.strokeStyle = 'rgba(80,80,80,0.5)'; ctx.setLineDash([2, 3]); ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(f.X(A[0]), f.Y(A[1])); ctx.lineTo(f.X(B[0]), f.Y(B[1])); ctx.stroke(); ctx.setLineDash([]);
  const gx = (A[0] + B[0]) / 2, gy = (A[1] + B[1]) / 2;
  gMark(ctx, f.X(gx), f.Y(gy), 6);
  note(ctx, 'G', f.X(gx) + 10, f.Y(gy) - 12, 'left', 13, ACC(), 800);
  void frag;
}

/* ================================================================
   Pointer
   ================================================================ */
let drag = null;
canvas.addEventListener('pointerdown', (ev) => {
  const p = view.toLogical(ev);
  if (shell.tab === 'axis') {
    const st = S.axis;
    let best = -1, bd = 1e9;
    for (let i = 0; i < st.n; i++) { const dd = hyp(axX(st.x[i]) - p.x, AX.y - p.y); if (dd < bd) { bd = dd; best = i; } }
    if (bd < 30) drag = { kind: 'axis', i: best };
  } else if (shell.tab === 'plane' && S.plane.pset === 'free') {
    const st = S.plane, f = planeFrame(st);
    let best = -1, bd = 1e9;
    st.pts.forEach((q, i) => { const dd = hyp(f.X(q[0]) - p.x, f.Y(q[1]) - p.y); if (dd < bd) { bd = dd; best = i; } });
    if (bd < 30) drag = { kind: 'plane', i: best };
  }
  if (drag) { canvas.setPointerCapture(ev.pointerId); moveDrag(p); }
});
canvas.addEventListener('pointermove', (ev) => { if (drag) moveDrag(view.toLogical(ev)); });
const endDrag = () => { drag = null; };
canvas.addEventListener('pointerup', endDrag);
canvas.addEventListener('pointercancel', endDrag);
function moveDrag(p) {
  if (drag.kind === 'axis') S.axis.x[drag.i] = clamp(Math.round((p.x - AX.x0) / AX.k), -5, 130);
  else { const f = planeFrame(S.plane); S.plane.pts[drag.i] = [clamp(Math.round((p.x - f.X(0)) / f.k), 0, 10), clamp(Math.round((f.Y(0) - p.y) / f.k), 0, 9)]; }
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
let playBtn = null, playSt = null;
function playButton(st, atEnd, restart) {
  playSt = st;
  playBtn = createButton({ labelKey: st.play ? 'ctl.pause' : 'ctl.play', variant: 'primary', onClick: () => { if (!st.play && atEnd()) restart(); st.play = !st.play; syncPlay(); } });
  return playBtn;
}
function syncPlay() { if (!playBtn || !playSt) return; playBtn.dataset.i18n = playSt.play ? 'ctl.pause' : 'ctl.play'; playBtn.textContent = t(playBtn.dataset.i18n); }

/* ---------- axis ---------- */
function buildAxis() {
  const st = S.axis;
  const ms = ['mA', 'mB', 'mC'].slice(0, st.n).map((k, i) => createSlider({ labelKey: `ctl.${k}`, min: 10, max: 100, step: 10, value: st.m[i], unit: 'g', decimals: 0, onInput: (v) => { st.m[i] = v; refresh(); } }).root);
  controlsBody.append(
    seg('ctl.n', [[2, 'n.2'], [3, 'n.3']], st.n, (v) => { st.n = +v; buildTab('axis'); }).root,
    ...ms,
    seg('ctl.origin', [['O', 'origin.O'], ['A', 'origin.A']], st.origin, (v) => { st.origin = v; refresh(); }).root,
    btnRow(createButton({ labelKey: 'pre.equal', variant: 'secondary', onClick: () => { st.m = [30, 30, 30]; buildTab('axis'); } }),
      createButton({ labelKey: 'pre.ex9', variant: 'secondary', onClick: () => { st.n = 3; st.m = [10, 20, 30]; st.x = [10, 60, 110]; buildTab('axis'); } })),
    btnRow(createButton({ labelKey: 'ctl.record', variant: 'primary', onClick: () => { const d = axisData(st); st.rows.push({ ms: d.ms.slice(), xs: d.rel.slice() }); st.fb = null; refresh(); } })),
    hint('hint.axis'), resetBtn('axis'));
  ui.dl = el('dl', { class: 'meas' });
  measuresBody.append(ui.dl, ...tableParts(st));
}
function updateAxis() {
  const st = S.axis, d = axisData(st), xG = d.xG - d.off;
  const rows = [[t('m.xs'), d.rel.map((x, i) => `x${NAMES[i]} = ${num(x, 0)}`).join(' ; ') + ' cm'], [t('m.xG'), qty(xG, 1, 'cm')]];
  if (st.n === 2) {
    const AG = Math.abs(d.xG - d.xs[0]), GB = Math.abs(d.xs[1] - d.xG);
    rows.push([t('m.AG'), `${qty(AG, 1, 'cm')} ; ${qty(GB, 1, 'cm')}`]);
    rows.push([t('m.closer'), Math.abs(AG - GB) < 0.05 ? t('closer.mid') : AG < GB ? 'A' : 'B']);
  }
  measRows(ui.dl, rows);
  renderTable(st, ['col.m', 'col.x', 'col.xG'], (r) => {
    const x = cmOf(r.ms, r.xs);
    return [el('td', {}, r.ms.join(' ; ')), el('td', {}, r.xs.map((v) => num(v, 0)).join(' ; ')),
      calcCell(r, 'xG', { expected: x, decimals: 1, tol: 0.15, onCheck: (res) => { st.fb = fbOf(res, 'fb.xGOk', 'fb.xGWrong'); refresh(); } })];
  });
}

/* ---------- plane ---------- */
function buildPlane() {
  const st = S.plane;
  controlsBody.append(seg('ctl.pset', [['free', 'pset.free'], ['tri', 'pset.tri'], ['L', 'pset.L'], ['hole', 'pset.hole']], st.pset, (v) => { st.pset = v; buildTab('plane'); }).root);
  if (st.pset === 'free') {
    ['m1', 'm2', 'm3'].forEach((k, i) => controlsBody.append(createSlider({ labelKey: `ctl.${k}`, min: 10, max: 50, step: 10, value: st.ms[i], unit: 'g', decimals: 0, onInput: (v) => { st.ms[i] = v; refresh(); } }).root));
  }
  controlsBody.append(btnRow(createButton({ labelKey: 'ctl.record', variant: 'primary', onClick: () => {
    const [gx, gy] = planeG(st);
    st.rows.push({ sys: st.pset, gx, gy, desc: st.pset === 'free' ? st.pts.map((p, i) => `${st.ms[i]} g (${p[0]} ; ${p[1]})`).join(', ') : t(`pset.${st.pset}`) });
    st.fb = null; refresh();
  } })));
  if (st.pset === 'free') controlsBody.append(hint('hint.plane'));
  controlsBody.append(resetBtn('plane'));
  ui.dl = el('dl', { class: 'meas' });
  measuresBody.append(ui.dl, ...tableParts(st));
}
function updatePlane() {
  const st = S.plane, [gx, gy] = planeG(st);
  const rows = [];
  if (st.pset === 'free' || st.pset === 'tri') {
    const P = st.pset === 'free' ? { pts: st.pts, ms: st.ms } : PLANE.tri;
    rows.push([t('m.coords'), P.pts.map((p, i) => `${P.ms[i]} g (${num(p[0], 2)} ; ${num(p[1], 2)})`).join(' · ')]);
  } else rows.push([t('m.parts'), t(st.pset === 'L' ? 'parts.L' : 'parts.hole')]);
  rows.push([t('m.G'), `(${num(gx, 2)} ; ${num(gy, 2)})`]);
  measRows(ui.dl, rows);
  renderTable(st, ['col.sys', 'col.xG', 'col.yG'], (r) => [el('td', {}, el('small', {}, r.desc)),
    calcCell(r, 'x', { expected: r.gx, decimals: 2, tol: 0.03, onCheck: (res) => { st.fb = fbOf(res, 'fb.pxOk', 'fb.pxWrong'); refresh(); } }),
    calcCell(r, 'y', { expected: r.gy, decimals: 2, tol: 0.03, disabled: !calcDone(r, 'x'), onCheck: (res) => { st.fb = fbOf(res, 'fb.pxOk', 'fb.pxWrong'); refresh(); } })]);
}

/* ---------- air table ---------- */
function buildAirtable() {
  const st = S.airtable;
  const restart = () => { st.tr = 0; st.run = false; };
  controlsBody.append(seg('ctl.aview', [['one', 'aview.one'], ['two', 'aview.two']], st.view, (v) => { st.view = v; restart(); buildTab('airtable'); }).root,
    createSlider({ labelKey: 'ctl.v', min: 10, max: 30, step: 1, value: st.v, unit: 'cm/s', decimals: 0, onInput: (v) => { st.v = v; restart(); refresh(); } }).root);
  if (st.view === 'one') controlsBody.append(createSlider({ labelKey: 'ctl.spin', min: 0, max: 2, step: 0.25, value: st.spin, format: (v) => `${num(v, 2)} ${t('u.turns')}`, onInput: (v) => { st.spin = v; restart(); refresh(); } }).root);
  else controlsBody.append(createSlider({ labelKey: 'ctl.m2p', min: 0.5, max: 1.5, step: 0.1, value: st.m2, unit: 'kg', decimals: 1, onInput: (v) => { st.m2 = v; restart(); refresh(); } }).root);
  controlsBody.append(btnRow(createButton({ labelKey: 'ctl.launch', variant: 'primary', onClick: () => { st.tr = 0; st.run = true; } })),
    toggles('ctl.show', st.view === 'one'
      ? [['show.centre', st.sc, () => { st.sc = !st.sc; }], ['show.rim', st.sr, () => { st.sr = !st.sr; }]]
      : [['show.centre', st.sc, () => { st.sc = !st.sc; }], ['show.G', st.sg, () => { st.sg = !st.sg; }]]),
    resetBtn('airtable'));
  ui.dl = el('dl', { class: 'meas' });
  measuresBody.append(ui.dl);
}
function updateAirtable() {
  const st = S.airtable;
  const rows = [[t('m.tau'), qty(40, 0, 'ms')], [t('m.dG'), qty(st.v * AT.tau, 2, 'cm')]];
  if (st.view === 'one' && st.spin > 0) {
    let lo = 1e9, hi = 0;
    for (let i = 0; i < 40; i++) { const a = oneAt(st, i * AT.tau).rim, b = oneAt(st, (i + 1) * AT.tau).rim, d = hyp(b[0] - a[0], b[1] - a[1]); lo = Math.min(lo, d); hi = Math.max(hi, d); }
    rows.push([t('m.dRim'), `${num(lo, 2)} … ${qty(hi, 2, 'cm')}`]);
  }
  rows.push([t('m.motionG'), t('motion.urm')]);
  measRows(ui.dl, rows);
}

/* ---------- theorem ---------- */
function buildTheorem() {
  const st = S.theorem;
  controlsBody.append(seg('ctl.tcase', [['box', 'tcase.box'], ['ex18', 'tcase.ex18'], ['train', 'tcase.train']], st.c, (v) => { st.c = v; st.rows = []; st.fb = null; st.play = false; buildTab('theorem'); }).root);
  if (st.c === 'box') {
    controlsBody.append(
      createSlider({ labelKey: 'ctl.mbox', min: 2, max: 20, step: 1, value: st.m, unit: 'kg', decimals: 0, onInput: (v) => { st.m = v; refresh(); } }).root,
      createSlider({ labelKey: 'ctl.Tbox', min: 0, max: 40, step: 1, value: st.T, unit: 'N', decimals: 0, onInput: (v) => { st.T = v; refresh(); } }).root,
      createSlider({ labelKey: 'ctl.fbox', min: 0, max: 20, step: 1, value: st.f, unit: 'N', decimals: 0, onInput: (v) => { st.f = v; refresh(); } }).root,
      btnRow(createButton({ labelKey: 'ctl.record', variant: 'primary', onClick: () => { st.rows.push({ m: st.m, T: st.T, f: st.f }); st.fb = null; refresh(); } })));
  } else if (st.c === 'ex18') {
    ui.t = createSlider({ labelKey: 'ctl.t', min: 0, max: 3, step: 0.05, value: st.t, unit: 's', decimals: 2, onInput: (v) => { st.t = v; st.play = false; syncPlay(); refresh(); } });
    controlsBody.append(ui.t.root, btnRow(playButton(st, () => st.t >= 3 - 1e-6, () => { st.t = 0; }),
      createButton({ labelKey: 'ctl.record', variant: 'secondary', onClick: () => { st.rows.push({ t: r2(st.t) }); st.fb = null; refresh(); } })));
  } else {
    controlsBody.append(
      createSlider({ labelKey: 'ctl.Ft', min: 1000, max: 20000, step: 500, value: st.F, unit: 'N', decimals: 0, onInput: (v) => { st.F = v; refresh(); } }).root,
      createSlider({ labelKey: 'ctl.Mt', min: 1000, max: 10000, step: 500, value: st.M, unit: 'kg', decimals: 0, onInput: (v) => { st.M = v; refresh(); } }).root,
      createSlider({ labelKey: 'ctl.ft', min: 0, max: 2000, step: 100, value: st.ft, unit: 'N', decimals: 0, onInput: (v) => { st.ft = v; refresh(); } }).root,
      btnRow(createButton({ labelKey: 'ctl.record', variant: 'primary', onClick: () => { st.rows.push({ F: st.F, M: st.M, f: st.ft }); st.fb = null; refresh(); } })));
  }
  controlsBody.append(resetBtn('theorem'));
  ui.dl = el('dl', { class: 'meas' });
  measuresBody.append(ui.dl, ...tableParts(st));
}
function updateTheorem() {
  const st = S.theorem;
  if (st.c === 'box') {
    const a = Math.max(0, (st.T - st.f) / st.m);
    measRows(ui.dl, [[t('m.sumExt'), qty(st.T - st.f, 0, 'N')], [t('m.aG'), qty(a, 2, 'm/s²')]]);
    renderTable(st, ['col.mb', 'col.Tb', 'col.f', 'col.aG'], (r) => { const a2 = Math.max(0, (r.T - r.f) / r.m); return [el('td', {}, String(r.m)), el('td', {}, String(r.T)), el('td', {}, String(r.f)),
      calcCell(r, 'a', { expected: a2, decimals: 2, tol: relTol(a2), onCheck: (res) => { st.fb = fbOf(res, 'fb.aGOk', 'fb.aGWrong'); refresh(); } })]; });
    return;
  }
  if (st.c === 'ex18') {
    const p = ex18(st.t);
    measRows(ui.dl, [[t('m.xM'), qty(p.xM, 3, 'm')], [t('m.xN'), qty(p.xN, 3, 'm')], [t('m.xGt'), qty(p.xG, 3, 'm')], [t('m.sumExt'), qty(1, 0, 'N')], [t('m.aG'), qty(1 / 3, 3, 'm/s²')]]);
    renderTable(st, ['col.t', 'col.xGt', 'col.aG'], (r) => { const x = ex18(r.t).xG; return [el('td', {}, num(r.t, 2)),
      calcCell(r, 'x', { expected: x, decimals: 3, tol: relTol(x, 0.005, 0.005), onCheck: (res) => { st.fb = fbOf(res, 'fb.xGtOk', 'fb.xGtWrong'); refresh(); } }),
      calcCell(r, 'a', { expected: 1 / 3, decimals: 3, tol: 0.006, disabled: !calcDone(r, 'x'), onCheck: (res) => { st.fb = fbOf(res, 'fb.aGOk', 'fb.aGWrong'); refresh(); } })]; });
    return;
  }
  const tr = train(st.F, st.M, st.ft);
  measRows(ui.dl, [[t('m.sumExt'), qty(st.F - 2 * st.ft, 0, 'N')], [t('m.aG'), qty(tr.a, 3, 'm/s²')], [t('m.T1'), qty(tr.T1, 0, 'N')], [t('m.T2'), qty(tr.T2, 0, 'N')]]);
  renderTable(st, ['col.F', 'col.M', 'col.f', 'col.aG', 'col.T1', 'col.T2'], (r) => { const q = train(r.F, r.M, r.f); return [el('td', {}, num(r.F, 0)), el('td', {}, num(r.M, 0)), el('td', {}, num(r.f, 0)),
    calcCell(r, 'a', { expected: q.a, decimals: 3, tol: relTol(q.a, 0.01, 0.002), onCheck: (res) => { st.fb = fbOf(res, 'fb.aGOk', 'fb.aGWrong'); refresh(); } }),
    calcCell(r, 'T1', { expected: q.T1, decimals: 0, tol: relTol(q.T1, 0.01, 2), disabled: !calcDone(r, 'a'), onCheck: (res) => { st.fb = fbOf(res, 'fb.T1Ok', 'fb.T1Wrong'); refresh(); } }),
    calcCell(r, 'T2', { expected: q.T2, decimals: 0, tol: relTol(q.T2, 0.01, 2), disabled: !calcDone(r, 'T1'), onCheck: (res) => { st.fb = fbOf(res, 'fb.T2Ok', 'fb.T2Wrong'); refresh(); } })]; });
}

/* ---------- isolated ---------- */
function buildIsolated() {
  const st = S.isolated;
  const restart = () => { st.tr = 0; st.run = false; };
  controlsBody.append(seg('ctl.icase', [['boat', 'icase.boat'], ['spring', 'icase.spring'], ['box', 'icase.box'], ['bomb', 'icase.bomb']], st.c, (v) => { st.c = v; restart(); st.rows = []; st.fb = null; buildTab('isolated'); }).root);
  if (st.c === 'boat') controlsBody.append(
    createSlider({ labelKey: 'ctl.mp', min: 40, max: 100, step: 5, value: st.mp, unit: 'kg', decimals: 0, onInput: (v) => { st.mp = v; restart(); refresh(); } }).root,
    createSlider({ labelKey: 'ctl.mboat', min: 50, max: 300, step: 10, value: st.M, unit: 'kg', decimals: 0, onInput: (v) => { st.M = v; restart(); refresh(); } }).root);
  if (st.c === 'spring') controlsBody.append(
    createSlider({ labelKey: 'ctl.m1b', min: 1, max: 5, step: 1, value: st.m1, unit: 'kg', decimals: 0, onInput: (v) => { st.m1 = v; restart(); refresh(); } }).root,
    createSlider({ labelKey: 'ctl.m2b', min: 1, max: 5, step: 1, value: st.m2, unit: 'kg', decimals: 0, onInput: (v) => { st.m2 = v; restart(); refresh(); } }).root);
  const btns = [createButton({ labelKey: 'ctl.go', variant: 'primary', onClick: () => { st.tr = 0; st.run = true; } })];
  if (st.c === 'boat') btns.push(createButton({ labelKey: 'ctl.recordBoat', variant: 'secondary', onClick: () => { st.rows.push({ mp: st.mp, M: st.M }); st.fb = null; refresh(); } }));
  controlsBody.append(btnRow(...btns), resetBtn('isolated'));
  ui.dl = el('dl', { class: 'meas' });
  measuresBody.append(ui.dl);
  if (st.c === 'boat') measuresBody.append(...tableParts(st));
}
function updateIsolated() {
  const st = S.isolated;
  const rows = [[t('m.Gstate'), t(st.c === 'bomb' ? 'G.parab' : st.c === 'box' ? 'G.urm' : 'G.rest')]];
  if (st.c === 'boat') {
    const d = boatD(st.mp, st.M) * clamp(st.tr / ISO_DUR.boat, 0, 1);
    rows.push([t('m.dPerson'), qty(BOAT_L * clamp(st.tr / ISO_DUR.boat, 0, 1) - d, 2, 'm')], [t('m.dBoat'), qty(d, 2, 'm')]);
  }
  if (st.c === 'spring') {
    const M = st.m1 + st.m2, v1 = Math.sqrt((2 * st.m2) / (st.m1 * M)), v2 = (st.m1 * v1) / st.m2;
    rows.push([t('m.v12'), `${qty(v1, 2, 'm/s')} ; ${qty(v2, 2, 'm/s')}`], [t('m.p'), `${num(st.m1 * v1, 2)} ; ${num(st.m2 * v2, 2)} kg·m/s`]);
  }
  measRows(ui.dl, rows);
  if (st.c !== 'boat') return;
  renderTable(st, ['col.mp', 'col.mboat', 'col.dBoat'], (r) => { const d = boatD(r.mp, r.M); return [el('td', {}, String(r.mp)), el('td', {}, String(r.M)),
    calcCell(r, 'd', { expected: d, decimals: 2, tol: relTol(d, 0.01, 0.01), onCheck: (res) => { st.fb = fbOf(res, 'fb.dBoatOk', 'fb.dBoatWrong'); refresh(); } })]; });
}

/* ---------- tabs ---------- */
const BUILD = { axis: buildAxis, plane: buildPlane, airtable: buildAirtable, theorem: buildTheorem, isolated: buildIsolated };
const UPDATE = { axis: updateAxis, plane: updatePlane, airtable: updateAirtable, theorem: updateTheorem, isolated: updateIsolated };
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
  initialTab: 'axis',
  onTab: buildTab,
});
shell.start();

if (DEBUG) window.__sim = { get S() { return S; }, planeG, ex18, train, boatD };
