// Sec 1 — Chapter 17: Newton's laws (Lois de Newton) — p.187–197.
import strings from './strings.js';
import { initSim, DEBUG } from '../../../shared/sim-shell.js';
import { t, onLangChange } from '../../../shared/i18n.js';
import { num } from '../../../shared/format.js';
import { createButton, createSegmented, createSlider, el } from '../../../shared/controls.js';
import { setupCanvas, cssVar, onThemeChange, roundRect, font, arrow } from '../../../shared/draw.js';
import { createLoop } from '../../../shared/loop.js';
import { calcCell, calcSig } from '../../../shared/calc-cell.js';
import { label } from '../../../shared/figures.js';
import { drawPuck } from '../../../shared/air-table.js';
import { inclineDots, drawRecording, drawRuler } from '../../../shared/recording-draw.js';
import { createGraph } from '../../../shared/graph.js';

const W = 600, H = 440;
const TABS = ['inertia', 'second', 'third', 'gravitation'];
const G0 = 9.8, GRAV = 6.67e-11, R_E = 6.37e6;
const DEG = Math.PI / 180;
const M_PUCK = 0.5;                     // kg (value chosen for the simulation)
const MASSES = [20, 40, 60, 80];        // suspended masses (g)
const TAU = 0.06, K = 3.6;              // recording: τ = 60 ms, 3.6 px per mm
const STRIP = { x: 20, y: 300, w: 560, x0: 30 };
const RULER_Y = 334;

function initialState(tab) {
  switch (tab) {
    case 'inertia': return { alpha: 30, friction: false, run: null, fb: null };
    case 'second': return { m: 20, dots: [], shown: 0, play: null, rulerX: STRIP.x + STRIP.x0, runs: [], calc: {}, fb: null };
    case 'third': return { scene: 'balances', pull: 3, push: null, mA: 40, mB: 60, calc: {}, fb: null };
    case 'gravitation': return { z: 0, m: 70, calc: {}, fb: null };
    default: return {};
  }
}
let S = Object.fromEntries(TABS.map((k) => [k, initialState(k)]));
let shell;
const cur = () => S[shell.tab];
const dec = (s) => s.replace('.', t('dec'));
const sci = (x, d = 2) => { const e = Math.floor(Math.log10(Math.abs(x))); return `${dec((x / 10 ** e).toFixed(d))} × 10${String(e).split('').map((c) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[c] ?? '⁻').join('')}`; };

let drawQueued = false;
const canvas = document.getElementById('stage');
canvas.style.touchAction = 'none';
const view = setupCanvas(canvas, { width: W, height: H, maxHeightVh: () => (window.innerWidth < 880 ? 52 : 76), onResize: () => requestDraw() });
const graph = createGraph(document.getElementById('graph'), { width: 360, height: 240, maxHeightVh: 36 });
const graphCard = document.getElementById('graph-card');
function requestDraw() {
  if (drawQueued) return;
  drawQueued = true;
  requestAnimationFrame(() => { drawQueued = false; draw(); });
}
onThemeChange(() => requestDraw());
function board(ctx) { ctx.fillStyle = cssVar('--board'); roundRect(ctx, 6, 6, W - 12, H - 12, 14); ctx.fill(); }
function hint(ctx, text) { label(ctx, text, W / 2, H - 20, { size: 13, weight: 600, color: cssVar('--muted') }); }
function tag(ctx, s, x, y, color = cssVar('--text'), size = 14, align = 'center', weight = 800) {
  ctx.fillStyle = color; ctx.font = font(size, weight); ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.fillText(s, x, y);
}
function vec(ctx, x1, y1, x2, y2, color, w = 3) {
  if (Math.hypot(x2 - x1, y2 - y1) < 2) return;
  ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = w; ctx.lineCap = 'round';
  arrow(ctx, x1, y1, x2, y2, 10);
}
function vname(ctx, s, x, y, color, size = 14) {
  tag(ctx, s, x, y, color, size);
  ctx.font = font(size, 800);
  const w = ctx.measureText(s).width;
  ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = 1.4;
  arrow(ctx, x - w / 2, y - size * 0.8, x + w / 2, y - size * 0.8, 4);
}

/* ================================================================
   Tab 1 — Principle of inertia: Galileo's thought experiment (Fig. 17.1)
   ================================================================ */
const H0 = 130;                // height of M above the horizontal part (scene units)
const RUN_AB = 110, FLAT = 160;
function galileoPath(st) {
  // points A (=M), B, C, then D on the second slope (or far away when α = 0)
  const run = st.alpha > 0 ? H0 / Math.tan(st.alpha * DEG) : 2000;
  return { run, total: RUN_AB + FLAT + run };
}
// position along the path (s in scene units) → x, height
function pathAt(st, s) {
  const lAB = Math.hypot(RUN_AB, H0);
  if (s <= lAB) { const f = s / lAB; return { x: RUN_AB * f, h: H0 * (1 - f) }; }
  if (s <= lAB + FLAT) return { x: RUN_AB + (s - lAB), h: 0 };
  const d = s - lAB - FLAT;
  if (st.alpha === 0) return { x: RUN_AB + FLAT + d, h: 0 };
  return { x: RUN_AB + FLAT + d * Math.cos(st.alpha * DEG), h: d * Math.sin(st.alpha * DEG) };
}
const MU = 0.12;
function drawInertia(ctx, st) {
  board(ctx);
  const { run } = galileoPath(st);
  const span = st.alpha > 0 ? RUN_AB + FLAT + run : RUN_AB + FLAT + 300;
  const k = Math.min(1.6, 520 / span);
  const X0 = 40, Y0 = 330;
  const P = (x, h) => [X0 + x * k, Y0 - h * k];
  // surfaces
  ctx.strokeStyle = cssVar('--text'); ctx.lineWidth = 4; ctx.lineJoin = 'round';
  const A = P(0, H0), B = P(RUN_AB, 0), C = P(RUN_AB + FLAT, 0);
  const D = st.alpha > 0 ? P(RUN_AB + FLAT + run, H0) : [W - 20, Y0];
  ctx.beginPath(); ctx.moveTo(...A); ctx.lineTo(...B); ctx.lineTo(...C); ctx.lineTo(...D); ctx.stroke();
  ctx.fillStyle = 'rgba(160,130,90,0.18)';
  ctx.beginPath(); ctx.moveTo(...A); ctx.lineTo(...B); ctx.lineTo(...C); ctx.lineTo(...D); ctx.lineTo(D[0], Y0 + 20); ctx.lineTo(A[0], Y0 + 20); ctx.closePath(); ctx.fill();
  // level of M
  ctx.strokeStyle = cssVar('--muted'); ctx.lineWidth = 1.5; ctx.setLineDash([6, 6]);
  ctx.beginPath(); ctx.moveTo(A[0], A[1]); ctx.lineTo(W - 20, A[1]); ctx.stroke(); ctx.setLineDash([]);
  tag(ctx, 'A', A[0] - 12, A[1] - 4, cssVar('--text'), 14); tag(ctx, 'B', B[0], B[1] + 18, cssVar('--text'), 14); tag(ctx, 'C', C[0], C[1] + 18, cssVar('--text'), 14);
  if (st.alpha > 0) { tag(ctx, 'D', D[0] + 12, D[1] - 4, cssVar('--text'), 14); tag(ctx, `α = ${st.alpha}°`, C[0] + 40, C[1] - 12, cssVar('--text'), 13, 'left', 700); }
  else tag(ctx, 'α = 0°', C[0] + 40, C[1] - 12, cssVar('--text'), 13, 'left', 700);
  tag(ctx, 'M', A[0] + 18, A[1] - 18, cssVar('--accent'), 15);
  // the body
  const s = st.run ? st.run.s : 0;
  const p = pathAt(st, s);
  const [bx, by] = P(p.x, p.h);
  ctx.fillStyle = cssVar('--accent'); ctx.beginPath(); ctx.arc(bx, by - 9, 9, 0, Math.PI * 2); ctx.fill();
  if (st.run?.top && st.run.done) {
    const top = st.run.top;
    const [tx, ty] = P(top.x, top.h);
    tag(ctx, "M′", tx + 16, ty - 22, cssVar('--accent'), 15);
  }
  if (st.run?.gone) label(ctx, t('lbl.forever'), W / 2, 60, { size: 15, weight: 800, color: cssVar('--accent') });
  hint(ctx, t(st.friction ? 'hint.friction' : st.alpha === 0 ? 'hint.flat' : 'hint.inertia'));
}

/* ================================================================
   Tab 2 — Second law (Experiment 17.2): puck pulled by a suspended mass
   ================================================================ */
const accOf = (m) => (m / 1000 * G0) / (M_PUCK + m / 1000);
function newRun(st) {
  st.dots = inclineDots({ a: accOf(st.m), tau: TAU, t0: 0.3, maxMm: 140, minDots: 6, maxDots: 12 });
  st.shown = 0; st.calc = {}; st.fb = null;
  st.play = { t: 0, a: accOf(st.m), t0: 0.3 };
  loop.start();
}
function drawSecond(ctx, st) {
  board(ctx);
  const TY = 120, TX1 = 40, TX2 = 470;
  // horizontal air table and pulley
  ctx.fillStyle = cssVar('--wood'); ctx.fillRect(TX1, TY, TX2 - TX1, 14);
  ctx.fillStyle = cssVar('--muted'); ctx.fillRect(TX1 + 20, TY + 14, 12, 60); ctx.fillRect(TX2 - 40, TY + 14, 12, 60);
  const PX = TX2 + 16, PY = TY - 4;
  ctx.strokeStyle = cssVar('--text'); ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(PX, PY, 14, 0, Math.PI * 2); ctx.stroke(); ctx.beginPath(); ctx.moveTo(TX2, TY + 6); ctx.lineTo(PX, PY); ctx.stroke();
  const last = st.dots[st.dots.length - 1] || 140;
  const mm = st.play ? st.play.mm : (st.shown ? st.dots[st.shown - 1] : 0);
  const puckX = 80 + (mm / 140) * 300;
  // string
  const hang = 150 + (mm / 140) * 90;
  ctx.strokeStyle = cssVar('--text'); ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(puckX + 16, TY - 12); ctx.lineTo(PX, TY - 12 - 6); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(PX + 14, PY); ctx.lineTo(PX + 14, hang); ctx.stroke();
  drawPuck(ctx, puckX, TY - 12, 15, { color: cssVar('--accent') });
  ctx.fillStyle = cssVar('--metal'); roundRect(ctx, PX + 2, hang, 24, 18 + st.m / 5, 4); ctx.fill();
  tag(ctx, `m = ${st.m} g`, PX - 8, hang + 14 + st.m / 10, cssVar('--text'), 12, 'right', 700);
  tag(ctx, `M = ${dec(String(M_PUCK * 1000))} g`, puckX - 24, TY - 40, cssVar('--text'), 12, 'right', 700);
  // forces on the puck: W, N (vertical, balanced) and T (horizontal)
  vec(ctx, puckX, TY - 12, puckX, TY + 28, cssVar('--meter-a'), 2.5); vname(ctx, 'W', puckX - 14, TY + 30, cssVar('--meter-a'), 12);
  vec(ctx, puckX, TY - 12, puckX, TY - 52, '#2e9e4a', 2.5); vname(ctx, 'N', puckX - 14, TY - 56, '#2e9e4a', 12);
  vec(ctx, puckX + 18, TY - 12, puckX + 58, TY - 12, cssVar('--meter-v'), 2.5); vname(ctx, 'T', puckX + 62, TY - 30, cssVar('--meter-v'), 12);
  tag(ctx, `τ = ${num(TAU * 1000, 0)} ms`, 560, 34, cssVar('--text'), 13, 'right', 700);
  if (st.dots.length) {
    drawRecording(ctx, { x: STRIP.x, y: STRIP.y, w: STRIP.w, dots: st.dots.slice(0, st.shown), k: K, x0: STRIP.x0 });
    tag(ctx, t('lbl.recording'), STRIP.x + 6, STRIP.y - 44, cssVar('--muted'), 12, 'left', 700);
    drawRuler(ctx, { x: st.rulerX, y: RULER_Y, k: K, lenMm: 145 });
  }
  hint(ctx, t(st.dots.length ? (st.play ? 'hint.recording' : 'hint.ruler') : 'hint.second'));
  void last;
}

/* ================================================================
   Tab 3 — Third law: Experiment 17.3, pairs of forces (Example 17.1), girls on ice (Problem 8)
   ================================================================ */
const PUSH_F = 100, PUSH_T = 0.2;
function drawTubeBalance(ctx, x1, x2, y, F, name, flip) {
  // horizontal spring balance between x1 (hook) and x2 (ring); the barrel shows the reading
  ctx.fillStyle = 'rgba(200,220,240,0.6)'; ctx.strokeStyle = cssVar('--text'); ctx.lineWidth = 1.5;
  roundRect(ctx, Math.min(x1, x2), y - 12, Math.abs(x2 - x1), 24, 6); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = cssVar('--metal'); ctx.beginPath();
  const a = Math.min(x1, x2) + 8, b = Math.max(x1, x2) - 30;
  for (let k = 0; k <= 96; k++) { const x = a + ((b - a) * k) / 96; const yy = y + 7 * Math.sin((k / 8) * Math.PI * 2); if (k) ctx.lineTo(x, yy); else ctx.moveTo(x, yy); }
  ctx.stroke();
  const lx = flip ? Math.min(x1, x2) + 40 : Math.max(x1, x2) - 40;
  ctx.fillStyle = cssVar('--surface'); roundRect(ctx, lx - 40, y - 42, 80, 22, 6); ctx.fill();
  tag(ctx, `${name} : ${dec(num(F, 1))} N`, lx, y - 31, cssVar('--text'), 12);
}
function girlsState(st) {
  // during the push both accelerate (a = F/m), after it they glide at constant speed
  if (!st.push) return { xA: 0, xB: 0, vA: 0, vB: 0, t: 0 };
  const tt = st.push.t;
  const aA = PUSH_F / st.mA, aB = PUSH_F / st.mB;
  const tp = Math.min(tt, PUSH_T), tg = Math.max(0, tt - PUSH_T);
  const xA = 0.5 * aA * tp * tp + aA * PUSH_T * tg, xB = 0.5 * aB * tp * tp + aB * PUSH_T * tg;
  return { xA, xB, vA: aA * tp, vB: aB * tp, t: tt };
}
function skater(ctx, x, y, mass, name, color) {
  const s = 0.75 + mass / 200;
  ctx.strokeStyle = color; ctx.lineWidth = 3 * s; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(x, y - 70 * s, 10 * s, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x, y - 60 * s); ctx.lineTo(x, y - 25 * s); ctx.moveTo(x, y - 25 * s); ctx.lineTo(x - 10 * s, y); ctx.moveTo(x, y - 25 * s); ctx.lineTo(x + 10 * s, y); ctx.stroke();
  tag(ctx, `${name} (${mass} kg)`, x, y + 18, color, 12, 'center', 700);
}
function drawThird(ctx, st) {
  board(ctx);
  if (st.scene === 'balances') {
    // Experiment 17.3: S1 fixed at the left, S2 pulled to the right
    const Y = 200, F = st.pull;
    const ext = 10 * F;
    ctx.fillStyle = cssVar('--text'); ctx.beginPath(); ctx.arc(60, Y, 7, 0, Math.PI * 2); ctx.fill();
    drawTubeBalance(ctx, 66, 250 + ext / 2, Y, F, 'S1', false);
    ctx.strokeStyle = cssVar('--metal'); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(250 + ext / 2, Y); ctx.lineTo(280 + ext / 2, Y); ctx.stroke();
    drawTubeBalance(ctx, 280 + ext / 2, 464 + ext, Y, F, 'S2', true);
    const hx = 464 + ext;
    ctx.fillStyle = cssVar('--accent'); ctx.beginPath(); ctx.arc(hx + 12, Y, 12, 0, Math.PI * 2); ctx.fill();
    const J = 265 + ext / 2;
    vec(ctx, J, Y + 40, J - F * 18, Y + 40, cssVar('--meter-a'), 3); vname(ctx, "F′", J - F * 18 - 18, Y + 40, cssVar('--meter-a'));
    vec(ctx, J, Y + 70, J + F * 18, Y + 70, cssVar('--meter-v'), 3); vname(ctx, 'F', J + F * 18 + 16, Y + 70, cssVar('--meter-v'));
    tag(ctx, t('lbl.FonS1'), J - 8, Y + 98, cssVar('--muted'), 12, 'right', 700);
    hint(ctx, t('hint.balances'));
  } else if (st.scene === 'table') {
    // Example 17.1 a: body on a table, and the Earth
    const TY = 230;
    ctx.fillStyle = cssVar('--wood'); ctx.fillRect(140, TY, 320, 14); ctx.fillRect(160, TY + 14, 14, 110); ctx.fillRect(426, TY + 14, 14, 110);
    ctx.fillStyle = cssVar('--plastic-rod'); roundRect(ctx, 260, TY - 60, 80, 60, 6); ctx.fill();
    vec(ctx, 290, TY - 30, 290, TY - 110, '#2e9e4a', 3); vname(ctx, 'N', 276, TY - 112, '#2e9e4a');
    vec(ctx, 310, TY + 2, 310, TY + 70, cssVar('--meter-v'), 3); vname(ctx, "N′", 330, TY + 70, cssVar('--meter-v'));
    vec(ctx, 330, TY - 30, 330, TY + 40, cssVar('--meter-a'), 3); vname(ctx, 'W', 346, TY + 44, cssVar('--meter-a'));
    ctx.fillStyle = '#4b8ad6'; ctx.beginPath(); ctx.arc(300, 520, 140, Math.PI, 2 * Math.PI); ctx.fill();
    vec(ctx, 300, 390, 300, 360, cssVar('--meter-a'), 3); vname(ctx, "W′", 322, 362, cssVar('--meter-a'));
    tag(ctx, t('lbl.earth'), 360, 410, '#ffffff', 13);
    label(ctx, t('lbl.pairs'), W / 2, 40, { size: 14, weight: 800 });
    hint(ctx, t('hint.table'));
  } else if (st.scene === 'string') {
    // Example 17.1 b: body suspended from a string
    ctx.fillStyle = cssVar('--muted'); ctx.fillRect(200, 40, 200, 12);
    ctx.strokeStyle = cssVar('--text'); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(300, 52); ctx.lineTo(300, 220); ctx.stroke();
    ctx.fillStyle = cssVar('--metal'); roundRect(ctx, 270, 220, 60, 60, 6); ctx.fill();
    vec(ctx, 300, 250, 300, 160, '#2e9e4a', 3); vname(ctx, 'T', 284, 160, '#2e9e4a');
    vec(ctx, 316, 214, 316, 290, cssVar('--meter-v'), 3); vname(ctx, "T′", 336, 294, cssVar('--meter-v'));
    vec(ctx, 286, 250, 286, 330, cssVar('--meter-a'), 3); vname(ctx, 'W', 270, 336, cssVar('--meter-a'));
    label(ctx, t('lbl.pairs'), W / 2, 380, { size: 14, weight: 800 });
    hint(ctx, t('hint.string'));
  } else {
    // Problem 8: two girls on an ice rink
    const g = girlsState(st);
    const Y = 300, PXM = 60;
    ctx.fillStyle = '#dff1fb'; ctx.fillRect(10, Y, W - 20, 30);
    const xA = 270 - g.xA * PXM, xB = 330 + g.xB * PXM;
    skater(ctx, xA, Y, st.mA, 'A', cssVar('--accent'));
    skater(ctx, xB, Y, st.mB, 'B', '#2e9e4a');
    if (st.push && g.t < PUSH_T) {
      vec(ctx, xB - 10, Y - 50, xB + 50, Y - 50, cssVar('--meter-v'), 3); vname(ctx, 'F', xB + 56, Y - 66, cssVar('--meter-v'));
      vec(ctx, xA + 10, Y - 50, xA - 50, Y - 50, cssVar('--meter-a'), 3); vname(ctx, "F′", xA - 56, Y - 66, cssVar('--meter-a'));
    }
    tag(ctx, `t = ${dec(num(g.t, 2))} s`, 300, 60, cssVar('--text'), 15);
    tag(ctx, `vA = ${dec(num(g.vA, 2))} m/s`, 150, 100, cssVar('--accent'), 14);
    tag(ctx, `vB = ${dec(num(g.vB, 2))} m/s`, 450, 100, '#2e9e4a', 14);
    hint(ctx, t('hint.ice'));
  }
}

/* ================================================================
   Tab 4 — Gravitation: g = g0 R² / (R + z)²
   ================================================================ */
const gAt = (z) => G0 * (R_E / (R_E + z)) ** 2;
function drawGravitation(ctx, st) {
  board(ctx);
  const z = st.z * 1000;
  // Earth at the bottom left; the altitude drawn to scale (1 px ↔ R/150)
  const R = 110, EX = 150, EY = 290;
  ctx.fillStyle = '#4b8ad6'; ctx.beginPath(); ctx.arc(EX, EY, R, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#5fae5a'; ctx.beginPath(); ctx.ellipse(EX - 30, EY - 40, 50, 30, 0.5, 0, Math.PI * 2); ctx.fill();
  const zpx = Math.min(230, (z / R_E) * R);
  const bx = EX + (R + zpx) * Math.cos(-50 * DEG), by = EY + (R + zpx) * Math.sin(-50 * DEG);
  ctx.strokeStyle = cssVar('--muted'); ctx.setLineDash([5, 5]); ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(EX, EY); ctx.lineTo(bx, by); ctx.stroke(); ctx.setLineDash([]);
  ctx.fillStyle = cssVar('--plastic-rod'); ctx.beginPath(); ctx.arc(bx, by, 9, 0, Math.PI * 2); ctx.fill();
  const g = gAt(z), Wt = st.m * g;
  const L = 7 * g;
  const ux = (EX - bx), uy = (EY - by), n = Math.hypot(ux, uy);
  vec(ctx, bx, by, bx + (ux / n) * L, by + (uy / n) * L, cssVar('--meter-a'), 3);
  vname(ctx, 'W', bx + (ux / n) * L + 18, by + (uy / n) * L, cssVar('--meter-a'));
  tag(ctx, t('lbl.centre'), EX, EY + 16, '#ffffff', 11, 'center', 700);
  ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(EX, EY, 3, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = cssVar('--box'); roundRect(ctx, 370, 250, 200, 120, 10); ctx.fill();
  tag(ctx, `z = ${num(st.z, 0)} km`, 470, 276, '#ffffff', 15);
  tag(ctx, `g = ${dec(num(g, 2))} m/s²`, 470, 306, '#ffffff', 17);
  tag(ctx, `W = ${dec(num(Wt, 0))} N`, 470, 338, '#ffffff', 15);
  hint(ctx, t('hint.grav'));
  graphCard.hidden = false;
  graph.draw({ xLabel: 'z (km)', yLabel: 'g (m/s²)', xMax: 20000, yMax: 10, series: [{ color: cssVar('--accent'), points: [[st.z, g]], fn: (zz) => gAt(zz * 1000), solid: true }] });
}

/* ================================================================
   Draw, loop, pointer
   ================================================================ */
function draw() {
  if (!shell) return;
  const ctx = view.begin();
  const st = cur();
  if (shell.tab !== 'gravitation') graphCard.hidden = true;
  switch (shell.tab) {
    case 'inertia': drawInertia(ctx, st); break;
    case 'second': drawSecond(ctx, st); break;
    case 'third': drawThird(ctx, st); break;
    case 'gravitation': drawGravitation(ctx, st); break;
    default: break;
  }
}
let tick = 0;
const loop = createLoop({
  dt: 1 / 60,
  step(dt) {
    if (!shell) return false;
    const st = cur();
    if (shell.tab === 'inertia' && st.run && !st.run.done) {
      // energy: v² = 2 g (H0 − h) − 2 μ g s (friction) — the body stops where v = 0
      const r = st.run, g = 300;
      for (let k = 0; k < 4; k++) {
        const p = pathAt(st, r.s);
        const v2 = 2 * g * (H0 - p.h) - (st.friction ? 2 * MU * g * r.s : 0);
        if (v2 <= 0 && r.s > 5) { r.top = p; r.done = true; break; }
        r.s += Math.sqrt(Math.max(v2, 4)) * dt / 4;
        if (st.alpha === 0 && pathAt(st, r.s).x > RUN_AB + FLAT + 400) { r.gone = true; r.done = true; break; }
      }
      if (r.done) updateMeasures();
      return true;
    }
    if (shell.tab === 'second' && st.play) {
      st.play.t += dt / 4;
      const tt = st.play.t0 + st.play.t;
      st.play.mm = 500 * st.play.a * (tt * tt - st.play.t0 * st.play.t0);
      const n = Math.floor(st.play.t / TAU + 1e-9) + 1;
      if (n > st.shown) st.shown = Math.min(n, st.dots.length);
      if (st.shown >= st.dots.length) { st.play = null; updateMeasures(); }
      return true;
    }
    if (shell.tab === 'third' && st.scene === 'ice' && st.push && st.push.t < 3) {
      st.push.t += dt / 2;
      if (++tick % 6 === 0) updateMeasures();
      return true;
    }
    return false;
  },
  render() { draw(); },
});
let drag = null;
canvas.addEventListener('pointerdown', (ev) => {
  if (shell.tab !== 'second') return;
  const st = cur();
  const p = view.toLogical(ev);
  if (!st.dots.length || !(p.y > RULER_Y - 6 && p.y < RULER_Y + 52)) return;
  drag = { dx: p.x - st.rulerX }; ev.preventDefault(); canvas.setPointerCapture(ev.pointerId);
});
canvas.addEventListener('pointermove', (ev) => { if (!drag) return; cur().rulerX = Math.max(-300, Math.min(W - 60, view.toLogical(ev).x - drag.dx)); requestDraw(); });
canvas.addEventListener('pointerup', () => { drag = null; });

/* ================================================================
   Panels
   ================================================================ */
const controlsBody = document.getElementById('controls-body');
const measuresBody = document.getElementById('measures-body');
let ui = {};
const seg = (labelKey, options, value, onChange) => createSegmented({ labelKey, options: options.map(([v, k]) => ({ value: String(v), labelKey: k })), value: String(value), onChange }).root;
const btnRow = (...b) => el('div', { class: 'btn-row', style: 'margin-top:8px;flex-wrap:wrap' }, b);
const hintP = (key) => el('p', { class: 'muted', style: 'margin:8px 0 0;font-size:0.88rem' }, t(key));
const resetBtn = (tab) => createButton({ labelKey: 'ui.reset', variant: 'ghost', onClick: () => { S[tab] = initialState(tab); buildTab(); } });
const th = (c) => el('th', { class: 'keep-case' }, c);
const td = (c) => el('td', { class: 'keep-case' }, c);
const h3 = (key) => el('h3', { style: 'margin:14px 0 0;font-size:0.95rem' }, t(key));
const sub = (s, i) => el('span', { class: 'keep-case' }, [s, el('sub', {}, i)]);
const slider = (o) => createSlider(o).root;

function build() {
  const tab = shell.tab, st = cur();
  const items = [];
  if (tab === 'inertia') {
    items.push(slider({ labelKey: 'ctl.alpha', min: 0, max: 60, step: 5, value: st.alpha, format: (x) => `${num(x, 0)}°`, onInput: (x) => { st.alpha = x; st.run = null; updateMeasures(); requestDraw(); } }));
    items.push(seg('ctl.friction', [['no', 'fr.no'], ['yes', 'fr.yes']], st.friction ? 'yes' : 'no', (v) => { st.friction = v === 'yes'; st.run = null; updateMeasures(); requestDraw(); }));
    items.push(btnRow(createButton({ labelKey: 'ctl.leave', variant: 'primary', onClick: () => { st.run = { s: 0.5, top: null, done: false }; loop.start(); updateMeasures(); } }), resetBtn(tab)));
    items.push(hintP('hint.inertiaCtl'));
  } else if (tab === 'second') {
    items.push(seg('ctl.m', MASSES.map((m) => [m, `m.${m}`]), st.m, (v) => { st.m = Number(v); st.dots = []; st.shown = 0; st.play = null; st.calc = {}; st.fb = null; buildTab(); }));
    items.push(btnRow(
      createButton({ labelKey: 'ctl.releasePuck', variant: 'primary', onClick: () => { newRun(st); updateMeasures(); } }),
      createButton({ labelKey: 'ctl.rulerZero', onClick: () => { st.rulerX = STRIP.x + STRIP.x0; requestDraw(); } }),
      resetBtn(tab)));
    items.push(hintP('hint.secondCtl'));
  } else if (tab === 'third') {
    items.push(seg('ctl.scene', [['balances', 'scene.balances'], ['table', 'scene.table'], ['string', 'scene.string'], ['ice', 'scene.ice']], st.scene, (v) => { st.scene = v; st.push = null; st.fb = null; buildTab(); }));
    if (st.scene === 'balances') items.push(slider({ labelKey: 'ctl.pull', min: 0, max: 8, step: 0.5, value: st.pull, format: (x) => `${num(x, 1)} N`, onInput: (x) => { st.pull = x; updateMeasures(); requestDraw(); } }));
    if (st.scene === 'ice') {
      items.push(slider({ labelKey: 'ctl.mA', min: 30, max: 90, step: 5, value: st.mA, format: (x) => `${num(x, 0)} kg`, onInput: (x) => { st.mA = x; st.push = null; updateMeasures(); requestDraw(); } }));
      items.push(slider({ labelKey: 'ctl.mB', min: 30, max: 90, step: 5, value: st.mB, format: (x) => `${num(x, 0)} kg`, onInput: (x) => { st.mB = x; st.push = null; updateMeasures(); requestDraw(); } }));
      items.push(btnRow(createButton({ labelKey: 'ctl.push', variant: 'primary', onClick: () => { st.push = { t: 0 }; loop.start(); } }), resetBtn(tab)));
    }
    items.push(hintP(`hint.${st.scene}Ctl`));
  } else {
    items.push(slider({ labelKey: 'ctl.z', min: 0, max: 20000, step: 100, value: st.z, format: (x) => `${num(x, 0)} km`, onInput: (x) => { st.z = x; updateMeasures(); requestDraw(); } }));
    items.push(slider({ labelKey: 'ctl.mass', min: 10, max: 100, step: 5, value: st.m, format: (x) => `${num(x, 0)} kg`, onInput: (x) => { st.m = x; updateMeasures(); requestDraw(); } }));
    items.push(btnRow(createButton({ labelKey: 'ctl.kornet', onClick: () => { st.z = 3.083; buildTab(); } }), createButton({ labelKey: 'ctl.iss', onClick: () => { st.z = 400; buildTab(); } }), resetBtn(tab)));
    items.push(hintP('hint.gravCtl'));
  }
  controlsBody.append(...items);
  ui.dl = el('dl', { class: 'meas' });
  ui.status = el('div', { class: 'status', hidden: '' });
  ui.tables = el('div');
  measuresBody.append(ui.dl, ui.status, ui.tables);
}

function onCheckFor(st) {
  return (res) => {
    st.fb = res === 'invalid' ? { type: 'warn', key: 'calc.invalid' } : res === 'ok' ? { type: 'good', key: 'fb.ok' } : { type: 'bad', key: 'fb.wrong' };
    ui.sig = null; updateMeasures();
  };
}
const cell = (st, key, v, d, tol) => calcCell(st, key, { expected: v, decimals: d, tol: tol ?? Math.max(0.011, Math.abs(v) * 0.01), onCheck: onCheckFor(st) });
const qTable = (st, rows) => el('table', { class: 'data' }, [el('thead', {}, el('tr', {}, [th(t('col.q')), th(t('col.answer'))])),
  el('tbody', {}, rows.map(([k, lab, v, d, tol]) => el('tr', {}, [td(lab), cell(st, k, v, d, tol)])))]);
const instV = (d, i) => (d[i + 1] - d[i - 1]) / 1000 / (2 * TAU);

function updateMeasures() {
  if (!shell || !ui.dl) return;
  const tab = shell.tab, st = cur();
  const rows = [];
  let tableBuilder = null;
  if (tab === 'inertia') {
    const r = st.run;
    rows.push([t('m.hM'), `${H0} ${t('u.units')}`]);
    if (r?.top && !r.gone) rows.push([t('m.hM2'), `${num(r.top.h, 0)} ${t('u.units')}`]);
    if (r?.gone) rows.push([t('m.hM2'), t('m.never')]);
  } else if (tab === 'second') {
    rows.push(['m', `${st.m} g`], ['M', `${num(M_PUCK * 1000, 0)} g`], [t('m.dots'), `${st.shown}`]);
    if (st.dots.length && !st.play) tableBuilder = () => secondTables(st);
    else tableBuilder = () => bookSecond(st);
  } else if (tab === 'third') {
    if (st.scene === 'balances') rows.push(['S1', `${num(st.pull, 1)} N`], ['S2', `${num(st.pull, 1)} N`]);
    if (st.scene === 'ice') { const g = girlsState(st); rows.push(['vA', `${num(g.vA, 2)} m/s`], ['vB', `${num(g.vB, 2)} m/s`]); tableBuilder = () => iceTables(st); }
  } else {
    rows.push(['g', `${num(gAt(st.z * 1000), 2)} m/s²`], ['W', `${num(st.m * gAt(st.z * 1000), 0)} N`], [t('m.mass'), `${st.m} kg`]);
    tableBuilder = () => gravTables(st);
  }
  ui.dl.replaceChildren(...rows.flatMap(([k, val]) => [el('dt', {}, k), el('dd', {}, val)]));
  if (!st.fb) ui.status.hidden = true;
  else { ui.status.hidden = false; ui.status.className = `status ${st.fb.type || ''}`; ui.status.textContent = t(st.fb.key); }
  if (tableBuilder) {
    const sig = JSON.stringify([tab, st.m, st.dots, st.shown, st.play ? 1 : 0, st.scene, st.mA, st.mB, st.runs]) + calcSig([st]);
    if (sig !== ui.sig) { ui.sig = sig; ui.tables.replaceChildren(...tableBuilder()); }
  } else { ui.sig = null; ui.tables.replaceChildren(); }
}

function secondTables(st) {
  const d = st.dots, n = d.length;
  const i1 = 2, i2 = n - 3;
  const v1 = instV(d, i1), v2 = instV(d, i2);
  const a = (v2 - v1) / ((i2 - i1) * TAU);
  const mmLab = (i) => el('span', { class: 'keep-case' }, [sub('v', String(i)), ' = ', sub('M', String(i - 1)), sub('M', String(i + 1)), ' / 2τ (m/s)']);
  const out = [h3('tbl.meas'), qTable(st, [
    ['v1', mmLab(i1), v1, 3, Math.max(0.006, v1 * 0.03)],
    ['v2', mmLab(i2), v2, 3, Math.max(0.006, v2 * 0.03)],
    ['a', el('span', { class: 'keep-case' }, ['a = (', sub('v', String(i2)), ' − ', sub('v', String(i1)), ') / ', String(i2 - i1), 'τ (m/s²)']), a, 2, Math.max(0.03, a * 0.05)],
    ['T', t('row.T'), M_PUCK * a, 2, Math.max(0.02, M_PUCK * a * 0.06)],
  ])];
  if (st.calc?.a?.ok && !st.runs.some((r) => r.m === st.m)) { st.runs.push({ m: st.m, a: Math.round(a * 100) / 100 }); st.runs.sort((x, y) => x.m - y.m); }
  if (st.runs.length) {
    out.push(h3('tbl.runs'));
    out.push(el('table', { class: 'data' }, [el('thead', {}, el('tr', {}, [th('m (g)'), th('a (m/s²)')])),
      el('tbody', {}, st.runs.map((r) => el('tr', {}, [td(String(r.m)), td(num(r.a, 2))])))]));
    out.push(el('p', { class: 'muted', style: 'margin:8px 0 0;font-size:0.88rem' }, t('tbl.runsNote')));
  }
  out.push(...bookSecond(st));
  return out;
}
function bookSecond(st) {
  return [h3('tbl.book'), qTable(st, [
    ['p5a', t('row.p5a'), 9.8, 1], ['p5t', t('row.p5t'), Math.sqrt(2 * 10 / 9.8), 2], ['p5v', t('row.p5v'), Math.sqrt(2 * 9.8 * 10), 1],
    ['p7', t('row.p7'), 100 / 37.5, 2],
  ])];
}
function iceTables(st) {
  return [h3('tbl.book'), qTable(st, [
    ['aA', t('row.aA'), PUSH_F / 40, 2], ['aB', t('row.aB'), PUSH_F / 60, 2],
    ['vA', t('row.vA'), (PUSH_F / 40) * PUSH_T, 2], ['vB', t('row.vB'), (PUSH_F / 60) * PUSH_T, 2],
  ]), el('p', { class: 'muted', style: 'margin:8px 0 0;font-size:0.88rem' }, t('tbl.iceNote'))];
}
function gravTables(st) {
  return [h3('tbl.book'), qTable(st, [
    ['e172', t('row.e172'), 9.80 * (6370000 / 6373083) ** 2, 2, 0.006],
    ['p1', t('row.p1'), (GRAV * 5.98e24 * 7.34e22) / (3.84e8) ** 2 / 1e20, 2, 0.03],
    ['p9a', t('row.p9a'), 252 / 3.6, 0, 0.5], ['p9c', t('row.p9c'), 70 * 9.8, 0, 1],
    ['p11', t('row.p11'), (9.8 * 6.4e6 ** 2) / GRAV / 1e24, 2, 0.03],
  ])];
}

function buildTab() {
  controlsBody.replaceChildren(); measuresBody.replaceChildren();
  ui = {};
  build(); updateMeasures();
  loop.start(); requestDraw();
}
onLangChange(() => { if (shell) buildTab(); });

shell = initSim({
  strings,
  tabs: TABS.map((id) => ({ id, labelKey: `tab.${id}` })),
  initialTab: 'inertia',
  onTab: buildTab,
});
shell.start();

if (DEBUG) window.__sim = { get S() { return S; }, get tab() { return shell.tab; }, accOf, gAt, girlsState };
