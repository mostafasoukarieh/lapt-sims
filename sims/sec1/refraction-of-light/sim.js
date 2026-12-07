// Sec 1 · Chapter 11 — Refraction of light (laws of refraction, total internal reflection, applications, dispersion).
import strings from './strings.js';
import { initSim, DEBUG } from '../../../shared/sim-shell.js';
import { t, onLangChange } from '../../../shared/i18n.js';
import { num } from '../../../shared/format.js';
import { createButton, createSegmented, createSlider, el } from '../../../shared/controls.js';
import { setupCanvas, cssVar, onThemeChange, roundRect, font } from '../../../shared/draw.js';
import { createLoop } from '../../../shared/loop.js';
import { calcCell, calcSig } from '../../../shared/calc-cell.js';
import { label } from '../../../shared/figures.js';
import { drawRay, drawEye } from '../../../shared/optics-draw.js';
import { lambdaCSS } from '../../../shared/wave-optics.js';
import { deg, rad, refractAngle, criticalAngle, reflectedFraction, drawGradDisc } from '../../../shared/refraction.js';

const W = 600, H = 440;
const TABS = ['laws', 'total', 'applications', 'dispersion'];
const RED = '#e8322a';
const N = { air: 1, water: 1.33, alcohol: 1.36, glass: 1.5, flint: 1.65, diamond: 2.42 };
const TINT = { air: 'rgba(0,0,0,0)', water: 'rgba(90,160,230,0.22)', alcohol: 'rgba(150,190,240,0.2)', glass: 'rgba(150,215,230,0.35)', flint: 'rgba(170,200,215,0.42)', diamond: 'rgba(205,230,255,0.5)', unknown: 'rgba(190,220,190,0.4)' };
const DISC = { x: 250, y: 215, R: 140 };
const TABLE_11_1 = [[10, 6.5], [20, 13.5], [30, 19.5], [40, 25.5], [50, 31.5], [60, 36], [70, 40]];
const TABLE_11_2 = [[10, 8], [20, 15.5], [30, 22.5], [40, 29], [50, 35], [60, 40.5], [70, 45.5], [80, 50]];

function initialState(tab) {
  switch (tab) {
    case 'laws': return { medium: 'glass', unknownN: 1.4, i: 40, rows: [], book: null, calc: {}, fb: null };
    case 'total': return { inner: 'glass', outer: 'air', from: 'inner', i: 30, calc: {}, choice: {}, fb: null };
    case 'applications': return { mode: 'fiber', ie: 20, nPrism: 1.5, liquid: 'water', depth: 30, nTank: 1.2, calc: {}, choice: {}, fb: null };
    case 'dispersion': return { light: 'white', i: 55, choice: {}, fb: null };
    default: return {};
  }
}
let S = Object.fromEntries(TABS.map((k) => [k, initialState(k)]));
let shell;
const cur = () => S[shell.tab];

let drawQueued = false;
const canvas = document.getElementById('stage');
canvas.style.touchAction = 'none';
const view = setupCanvas(canvas, { width: W, height: H, maxHeightVh: () => (window.innerWidth < 880 ? 52 : 76), onResize: () => requestDraw() });
function requestDraw() {
  if (drawQueued) return;
  drawQueued = true;
  requestAnimationFrame(() => { drawQueued = false; draw(); });
}
onThemeChange(() => requestDraw());
function board(ctx) { ctx.fillStyle = cssVar('--board'); roundRect(ctx, 6, 6, W - 12, H - 12, 14); ctx.fill(); }
function hint(ctx, text) { label(ctx, text, W / 2, H - 16, { size: 13, weight: 600, color: cssVar('--muted') }); }
const bold = (ctx, s, x, y, o = {}) => label(ctx, s, x, y, { size: 14, weight: 800, ...o });
const muted = (ctx, s, x, y, o = {}) => label(ctx, s, x, y, { size: 12, weight: 700, color: cssVar('--muted'), ...o });
const laser = (ctx, x1, y1, x2, y2, color = RED, w = 2.4) => drawRay(ctx, x1, y1, x2, y2, { color, width: w, arrows: 1, head: 8 });
function laserBox(ctx, x, y, ang) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
  ctx.fillStyle = '#3f4650'; roundRect(ctx, -30, -8, 32, 16, 3); ctx.fill();
  ctx.fillStyle = RED; ctx.fillRect(0, -2.5, 3, 5);
  ctx.restore();
}
// Refraction of a direction d (unit) at a surface of unit normal nrm (any orientation), from n1 to n2.
function refractVec(d, nrm, n1, n2) {
  let nx = nrm[0], ny = nrm[1];
  let c = -(d[0] * nx + d[1] * ny);
  if (c < 0) { nx = -nx; ny = -ny; c = -c; }
  const eta = n1 / n2, k = 1 - eta * eta * (1 - c * c);
  const refl = [d[0] + 2 * c * nx, d[1] + 2 * c * ny];
  if (k < 0) return { t: null, r: refl, i: Math.acos(c) };
  const sk = Math.sqrt(k);
  return { t: [eta * d[0] + (eta * c - sk) * nx, eta * d[1] + (eta * c - sk) * ny], r: refl, i: Math.acos(c) };
}
// intersection of the ray P + s d with the segment AB (s > 1e-6), or null
function hitSeg(P, d, A, B) {
  const ex = B[0] - A[0], ey = B[1] - A[1];
  const den = d[0] * ey - d[1] * ex;
  if (Math.abs(den) < 1e-9) return null;
  const s = ((A[0] - P[0]) * ey - (A[1] - P[1]) * ex) / den;
  const u = ((A[0] - P[0]) * d[1] - (A[1] - P[1]) * d[0]) / den;
  if (s < 1e-6 || u < -1e-9 || u > 1 + 1e-9) return null;
  return { s, P: [P[0] + d[0] * s, P[1] + d[1] * s] };
}

/* ================================================================
   Disc scene (tabs 1 and 2): interface horizontal through O, normal vertical.
   ================================================================ */
function discScene(ctx, { nTop, nBot, tintTop, tintBot, fromTop, i, labTop, labBot }) {
  const { x, y, R } = DISC;
  drawGradDisc(ctx, x, y, R);
  // the two media: the semi-cylinder is the lower half (or the upper one when it is the second medium)
  ctx.fillStyle = tintTop; ctx.beginPath(); ctx.arc(x, y, R, Math.PI, 2 * Math.PI); ctx.closePath(); ctx.fill();
  ctx.fillStyle = tintBot; ctx.beginPath(); ctx.arc(x, y, R, 0, Math.PI); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = cssVar('--muted'); ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(x - R, y); ctx.lineTo(x + R, y); ctx.stroke();
  ctx.setLineDash([5, 4]); ctx.beginPath(); ctx.moveTo(x, y - R); ctx.lineTo(x, y + R); ctx.stroke(); ctx.setLineDash([]);
  const ir = rad(i);
  const n1 = fromTop ? nTop : nBot, n2 = fromTop ? nBot : nTop;
  const sgn = fromTop ? 1 : -1; // vertical direction of propagation (+1 downwards)
  const P = [x - R * Math.sin(ir), y - sgn * R * Math.cos(ir)];
  const r = refractAngle(n1, n2, ir);
  const Rf = reflectedFraction(n1, n2, ir);
  laser(ctx, P[0], P[1], x, y);
  // reflected ray
  drawRay(ctx, x, y, x + R * Math.sin(ir), y - sgn * R * Math.cos(ir), { color: `rgba(232,50,42,${Math.min(1, 0.15 + Rf * 1.4)})`, width: 2.2, arrows: 1, head: 8 });
  if (r !== null) {
    const a = Math.max(0.25, 1 - Rf);
    drawRay(ctx, x, y, x + R * Math.sin(r), y + sgn * R * Math.cos(r), { color: `rgba(232,50,42,${a})`, width: 2.4, arrows: 1, head: 8 });
  }
  laserBox(ctx, x - (R + 40) * Math.sin(ir), y - sgn * (R + 40) * Math.cos(ir), Math.atan2(y - P[1], x - P[0]));
  bold(ctx, 'O', x + 10, y - 10, { size: 12 });
  bold(ctx, 'N', x + 10, y - R + 12, { size: 12 });
  label(ctx, labTop, x + R + 38, y - 40, { size: 13, weight: 700, align: 'left' });
  label(ctx, labBot, x + R + 38, y + 40, { size: 13, weight: 700, align: 'left' });
  return r;
}
const mediumLabel = (m, n) => `${t(`med.${m}`)} (n = ${n == null ? '?' : num(n, 2)})`;

function drawLaws(ctx, st) {
  board(ctx);
  const n = st.medium === 'unknown' ? st.unknownN : N[st.medium];
  discScene(ctx, { nTop: 1, nBot: n, tintTop: TINT.air, tintBot: TINT[st.medium], fromTop: true, i: st.i,
    labTop: mediumLabel('air', 1), labBot: mediumLabel(st.medium, st.medium === 'unknown' ? null : n) });
  hint(ctx, t('hint.discDrag'));
}
function totalMedia(st) {
  const nIn = N[st.inner], nOut = N[st.outer];
  return st.from === 'inner' ? { n1: nIn, n2: nOut } : { n1: nOut, n2: nIn };
}
function drawTotal(ctx, st) {
  board(ctx);
  const nIn = N[st.inner], nOut = N[st.outer];
  const r = discScene(ctx, { nTop: nOut, nBot: nIn, tintTop: TINT[st.outer], tintBot: TINT[st.inner], fromTop: st.from === 'outer', i: st.i,
    labTop: mediumLabel(st.outer, nOut), labBot: mediumLabel(st.inner, nIn) });
  const { n1, n2 } = totalMedia(st);
  const lam = criticalAngle(n1, n2);
  let msg, col = cssVar('--text');
  if (r === null) { msg = t('lbl.tir'); col = '#c0392b'; }
  else if (lam !== null && Math.abs(st.i - deg(lam)) < 0.6) { msg = t('lbl.grazing'); col = '#d35400'; }
  else msg = t('lbl.refracted');
  label(ctx, msg, W / 2, 26, { size: 15, weight: 800, color: col });
  hint(ctx, t('hint.discDrag'));
}

/* ================================================================
   Tab 3 — Applications: optical fibre, prism (Problem 4), apparent depth (Problem 3), tank (Problem 1)
   ================================================================ */
const FIB = { x0: 170, x1: 570, y: 200, h: 30, clad: 9, n0: 1.5, n1: 1.4 };
function drawFiber(ctx, st) {
  const { x0, x1, y, h, clad, n0, n1 } = FIB;
  ctx.fillStyle = 'rgba(160,190,210,0.45)'; ctx.fillRect(x0, y - h - clad, x1 - x0, 2 * (h + clad));
  ctx.fillStyle = 'rgba(190,235,250,0.85)'; ctx.fillRect(x0, y - h, x1 - x0, 2 * h);
  ctx.strokeStyle = '#3d4b57'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x0, y - h - clad - 2); ctx.lineTo(x1, y - h - clad - 2); ctx.moveTo(x0, y + h + clad + 2); ctx.lineTo(x1, y + h + clad + 2); ctx.stroke();
  const ie = rad(st.ie);
  const L = 140;
  laser(ctx, x0 - L * Math.cos(ie), y - L * Math.sin(ie), x0, y);
  laserBox(ctx, x0 - (L + 4) * Math.cos(ie), y - (L + 4) * Math.sin(ie), ie);
  const r = Math.asin(Math.sin(ie) / n0);
  let P = [x0, y], d = [Math.cos(r), Math.sin(r)], alpha = 1;
  const wallI = Math.PI / 2 - r;
  const tir = Math.sin(wallI) >= n1 / n0;
  for (let k = 0; k < 40 && P[0] < x1; k++) {
    const yWall = d[1] > 0 ? y + h : y - h;
    const s = (yWall - P[1]) / d[1];
    let Q = [P[0] + d[0] * s, yWall];
    if (Q[0] > x1) { Q = [x1, P[1] + d[1] * ((x1 - P[0]) / d[0])]; drawRay(ctx, P[0], P[1], Q[0], Q[1], { color: `rgba(232,50,42,${alpha})`, width: 2.2, arrows: 0 }); laser(ctx, Q[0], Q[1], Q[0] + 18, Q[1] + 18 * Math.tan(Math.asin(n0 * Math.sin(Math.atan2(d[1], d[0]))))); break; }
    drawRay(ctx, P[0], P[1], Q[0], Q[1], { color: `rgba(232,50,42,${alpha})`, width: 2.2, arrows: k === 0 ? 1 : 0 });
    if (!tir) {
      // part of the light leaves through the coating
      const out = refractVec(d, [0, 1], n0, n1);
      if (out.t) drawRay(ctx, Q[0], Q[1], Q[0] + out.t[0] * 30, Q[1] + out.t[1] * 30, { color: `rgba(232,50,42,${alpha * 0.8})`, width: 1.6, arrows: 0 });
      alpha *= reflectedFraction(n0, n1, wallI) * 1.0 + 0.0;
      if (alpha < 0.06) break;
    }
    d = [d[0], -d[1]]; P = Q;
  }
  muted(ctx, `${t('lbl.core')} n₀ = ${num(n0, 2)}`, (x0 + x1) / 2 + 60, y - h - clad - 18, { color: cssVar('--text') });
  muted(ctx, `${t('lbl.coating')} n₁ = ${num(n1, 2)}`, (x0 + x1) / 2 + 60, y + h + clad + 20, { color: cssVar('--text') });
  bold(ctx, 'A', x0 - 8, y - h - clad - 10, { size: 12 }); bold(ctx, 'B', x0 - 8, y + h + clad + 12, { size: 12 });
  label(ctx, t(tir ? 'lbl.guided' : 'lbl.leaks'), W / 2, 330, { size: 15, weight: 800, color: tir ? '#1f8a4c' : '#c0392b' });
  return tir;
}
const PR = { A: [200, 330], C: [200, 90], B: [440, 330], yJ: 190 };
function drawPrism(ctx, st) {
  const { A, B, C, yJ } = PR, n = st.nPrism;
  ctx.fillStyle = 'rgba(150,215,230,0.45)'; ctx.strokeStyle = '#4b7f96'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(...A); ctx.lineTo(...B); ctx.lineTo(...C); ctx.closePath(); ctx.fill(); ctx.stroke();
  bold(ctx, 'A', A[0] - 12, A[1] + 12); bold(ctx, 'B', B[0] + 10, B[1] + 12); bold(ctx, 'C', C[0] - 12, C[1] - 6);
  const J = [A[0], yJ];
  laser(ctx, 60, yJ, J[0], yJ); laserBox(ctx, 56, yJ, 0);
  bold(ctx, 'S', 80, yJ - 16, { size: 12 }); bold(ctx, 'J', J[0] - 12, yJ - 14, { size: 12 });
  const K = [A[0] + (yJ - C[1]), yJ]; // on BC (y = Cy + (x − Cx))
  drawRay(ctx, J[0], yJ, K[0], K[1], { color: RED, width: 2.4, arrows: 1, head: 8 });
  bold(ctx, 'K', K[0] + 8, K[1] - 14, { size: 12 });
  const nrm = [Math.SQRT1_2, -Math.SQRT1_2];
  const res = refractVec([1, 0], nrm, n, 1);
  const tir = res.t === null;
  const Rf = reflectedFraction(n, 1, Math.PI / 4);
  // reflected part: vertical, down to AB, out normally
  drawRay(ctx, K[0], K[1], K[0], A[1], { color: `rgba(232,50,42,${tir ? 1 : Math.max(0.2, Rf * 3)})`, width: 2.4, arrows: 1, head: 8 });
  drawRay(ctx, K[0], A[1], K[0], A[1] + 70, { color: `rgba(232,50,42,${tir ? 1 : Math.max(0.2, Rf * 3)})`, width: 2.4, arrows: 1, head: 8 });
  if (!tir) drawRay(ctx, K[0], K[1], K[0] + res.t[0] * 160, K[1] + res.t[1] * 160, { color: RED, width: 2.4, arrows: 1, head: 8 });
  // dashed normal at K
  ctx.strokeStyle = cssVar('--muted'); ctx.setLineDash([4, 4]); ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(K[0] - 50 * nrm[0], K[1] - 50 * nrm[1]); ctx.lineTo(K[0] + 50 * nrm[0], K[1] + 50 * nrm[1]); ctx.stroke(); ctx.setLineDash([]);
  label(ctx, '45°', A[0] + 14, C[1] + 34, { size: 12, weight: 700, align: 'left' });
  label(ctx, '45°', B[0] - 40, B[1] - 10, { size: 12, weight: 700 });
  label(ctx, `n = ${num(n, 2)}`, 110, 330, { size: 14, weight: 800 });
  return tir;
}
const COIN = { x: 230, ySurf: 140, k: 6 };
function drawCoin(ctx, st) {
  const n = N[st.liquid], d = st.depth * COIN.k, yB = COIN.ySurf + d;
  ctx.fillStyle = TINT[st.liquid] === TINT.air ? 'rgba(90,160,230,0.22)' : TINT[st.liquid];
  ctx.fillRect(110, COIN.ySurf, 360, d);
  ctx.strokeStyle = '#5a6672'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(110, COIN.ySurf - 30); ctx.lineTo(110, yB); ctx.lineTo(470, yB); ctx.lineTo(470, COIN.ySurf - 30); ctx.stroke();
  ctx.fillStyle = '#d4a017'; ctx.beginPath(); ctx.ellipse(COIN.x, yB - 4, 14, 4, 0, 0, Math.PI * 2); ctx.fill();
  const yApp = COIN.ySurf + d / n;
  for (const a of [8, 16]) {
    const ia = rad(a), xs = COIN.x + d * Math.tan(ia);
    const r = Math.asin(n * Math.sin(ia));
    drawRay(ctx, COIN.x, yB - 4, xs, COIN.ySurf, { color: RED, width: 2, arrows: 1 });
    const L = 95;
    drawRay(ctx, xs, COIN.ySurf, xs + L * Math.sin(r), COIN.ySurf - L * Math.cos(r), { color: RED, width: 2, arrows: 1 });
    // backward extension to the vertical through the coin
    const back = (xs - COIN.x) / Math.tan(r);
    drawRay(ctx, xs, COIN.ySurf, COIN.x, COIN.ySurf + back, { color: 'rgba(232,50,42,0.6)', width: 1.3, arrows: 0, dash: [5, 4] });
  }
  ctx.fillStyle = 'rgba(212,160,23,0.55)'; ctx.beginPath(); ctx.ellipse(COIN.x, yApp, 14, 4, 0, 0, Math.PI * 2); ctx.fill();
  const r16 = Math.asin(n * Math.sin(rad(16))), xs16 = COIN.x + d * Math.tan(rad(16));
  drawEye(ctx, xs16 + 106 * Math.sin(r16), COIN.ySurf - 106 * Math.cos(r16), Math.PI / 2 + r16, { size: 13 });
  // depths
  const dim = (xx, y1, y2, txt) => {
    ctx.strokeStyle = cssVar('--text'); ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(xx, y1); ctx.lineTo(xx, y2); ctx.moveTo(xx - 4, y1); ctx.lineTo(xx + 4, y1); ctx.moveTo(xx - 4, y2); ctx.lineTo(xx + 4, y2); ctx.stroke();
    label(ctx, txt, xx - 8, (y1 + y2) / 2, { size: 12, weight: 700, align: 'right' });
  };
  dim(150, COIN.ySurf, yB, `d = ${num(st.depth, 0)} cm`);
  muted(ctx, t('lbl.apparent'), COIN.x - 22, yApp, { align: 'right', color: '#b07d00' });
  label(ctx, `${t(`med.${st.liquid}`)} (n = ${num(n, 2)})`, 400, yB - 16, { size: 12, weight: 700 });
}
const TANK = { x: 190, y: 110, k: 260, w: 1.1, h: 0.85, eyeX: 90 };
function tankSees(st) {
  const i = Math.atan(TANK.w / TANK.h);
  const s = st.nTank * Math.sin(i);
  return { i, s, sees: Math.abs(s - 1) < 0.008, tir: s > 1 };
}
function drawTank(ctx, st) {
  const { x, y, k, w, h, eyeX } = TANK;
  const Wp = w * k, Hp = h * k;
  ctx.fillStyle = 'rgba(90,160,230,0.25)'; ctx.fillRect(x, y, Wp, Hp);
  ctx.strokeStyle = '#5a6672'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x, y - 20); ctx.lineTo(x, y + Hp); ctx.lineTo(x + Wp, y + Hp); ctx.lineTo(x + Wp, y - 20); ctx.stroke();
  const Cc = [x + Wp, y + Hp], O = [x, y];
  const g = tankSees(st);
  drawRay(ctx, Cc[0], Cc[1], O[0], O[1], { color: RED, width: 2.2, arrows: 2 });
  if (!g.tir) {
    const r = Math.asin(g.s);
    drawRay(ctx, O[0], O[1], O[0] - 120 * Math.sin(r), O[1] - 120 * Math.cos(r), { color: RED, width: 2.2, arrows: 1 });
  }
  drawEye(ctx, eyeX, y, 0, { size: 13, sees: g.sees });
  bold(ctx, 'C', Cc[0] + 10, Cc[1] + 10, { size: 13 });
  const dim = (x1, y1, x2, y2, txt, o) => {
    ctx.strokeStyle = cssVar('--text'); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    label(ctx, txt, (x1 + x2) / 2 + o[0], (y1 + y2) / 2 + o[1], { size: 12, weight: 700 });
  };
  dim(x, y + Hp + 20, x + Wp, y + Hp + 20, '1.1 m', [0, 12]);
  dim(x + Wp + 26, y, x + Wp + 26, y + Hp, '85 cm', [24, 0]);
  label(ctx, `n = ${num(st.nTank, 2)}`, x + Wp / 2, y + 30, { size: 14, weight: 800 });
  label(ctx, t(g.sees ? 'lbl.seesC' : g.tir ? 'lbl.tirC' : 'lbl.notC'), W / 2, 40, { size: 15, weight: 800, color: g.sees ? '#1f8a4c' : '#c0392b' });
  // the dashed normal at O
  ctx.strokeStyle = cssVar('--muted'); ctx.setLineDash([4, 4]); ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(O[0], O[1] - 60); ctx.lineTo(O[0], O[1] + 60); ctx.stroke(); ctx.setLineDash([]);
}
function drawApplications(ctx, st) {
  board(ctx);
  if (st.mode === 'fiber') drawFiber(ctx, st);
  else if (st.mode === 'prism') drawPrism(ctx, st);
  else if (st.mode === 'coin') drawCoin(ctx, st);
  else drawTank(ctx, st);
  hint(ctx, t(`hint.${st.mode}`));
}

/* ================================================================
   Tab 4 — Dispersion of white light by a prism (Exp. 11.5)
   ================================================================ */
const DP = { apex: [290, 95], L: [190, 268], R: [390, 268], screenX: 560 };
const nGlass = (nm) => 1.62 + 15000 / (nm * nm); // dispersion exaggerated for visibility
const COLORS = [['red', 700], ['orange', 610], ['yellow', 580], ['green', 530], ['blue', 470], ['indigo', 440], ['violet', 405]];
function traceColour(st, nm) {
  const { apex, L, R } = DP;
  const M = [(apex[0] + L[0]) / 2, (apex[1] + L[1]) / 2];
  const fx = apex[0] - L[0], fy = apex[1] - L[1], fl = Math.hypot(fx, fy);
  const nOut = [fy / fl, -fx / fl]; // outward normal of the left face (pointing left-up)
  const nIn = [-nOut[0], -nOut[1]];
  const a = rad(st.i);
  // incident direction makes angle i with the inward normal, coming from below-left
  const ca = Math.cos(a), sa = -Math.sin(a);
  const d0 = [nIn[0] * ca - nIn[1] * sa, nIn[1] * ca + nIn[0] * sa];
  const n = nGlass(nm);
  const r1 = refractVec(d0, nOut, 1, n);
  const h2 = hitSeg(M, r1.t, apex, R);
  if (!h2) return null;
  const gx = R[0] - apex[0], gy = R[1] - apex[1], gl = Math.hypot(gx, gy);
  const n2 = [-gy / gl, gx / gl];
  const r2 = refractVec(r1.t, n2, n, 1);
  if (!r2.t) return { M, d0, K: h2.P, tir: true };
  const s = (DP.screenX - h2.P[0]) / r2.t[0];
  return { M, d0, K: h2.P, out: r2.t, Y: h2.P[1] + r2.t[1] * s, s };
}
function drawDispersion(ctx, st) {
  board(ctx);
  const { apex, L, R } = DP;
  ctx.fillStyle = 'rgba(160,215,235,0.45)'; ctx.strokeStyle = '#4b7f96'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(...apex); ctx.lineTo(...R); ctx.lineTo(...L); ctx.closePath(); ctx.fill(); ctx.stroke();
  // screen
  ctx.fillStyle = '#ecf0f1'; ctx.fillRect(DP.screenX, 60, 9, 330); ctx.strokeStyle = cssVar('--border'); ctx.strokeRect(DP.screenX, 60, 9, 330);
  const base = traceColour(st, 580);
  if (!base) return;
  const Lin = 160;
  const start = [base.M[0] - base.d0[0] * Lin, base.M[1] - base.d0[1] * Lin];
  const white = st.light === 'white';
  if (white) { ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(...start); ctx.lineTo(...base.M); ctx.stroke(); }
  drawRay(ctx, start[0], start[1], base.M[0], base.M[1], { color: white ? '#fffdf0' : lambdaCSS(st.light === 'red' ? 700 : 405), width: 5, arrows: 1, head: 10 });
  const list = white ? COLORS : COLORS.filter(([c]) => c === st.light);
  for (const [, nm] of list) {
    const tr = traceColour(st, nm);
    if (!tr || tr.tir) continue;
    drawRay(ctx, tr.M[0], tr.M[1], tr.K[0], tr.K[1], { color: lambdaCSS(nm, 0.9), width: 1.6, arrows: 0 });
    drawRay(ctx, tr.K[0], tr.K[1], DP.screenX, tr.Y, { color: lambdaCSS(nm), width: 2, arrows: 1 });
  }
  // spectrum on the screen
  if (white) {
    let prev = null;
    for (let nm = 400; nm <= 700; nm += 3) {
      const tr = traceColour(st, nm); if (!tr || tr.tir) continue;
      if (prev !== null) { ctx.fillStyle = lambdaCSS(nm); ctx.fillRect(DP.screenX, Math.min(prev, tr.Y), 9, Math.abs(tr.Y - prev) + 1); }
      prev = tr.Y;
    }
    const top = traceColour(st, 700), bot = traceColour(st, 405);
    if (top && bot && top.Y !== undefined) {
      label(ctx, t('col.red'), DP.screenX - 6, top.Y - 10, { size: 12, weight: 700, align: 'right' });
      label(ctx, t('col.violet'), DP.screenX - 6, bot.Y + 12, { size: 12, weight: 700, align: 'right' });
    }
  }
  muted(ctx, t('lbl.exaggerated'), W / 2, 404);
  hint(ctx, t('hint.dispersion'));
}

function draw() {
  if (!shell) return;
  const ctx = view.begin();
  const st = cur();
  switch (shell.tab) {
    case 'laws': drawLaws(ctx, st); break;
    case 'total': drawTotal(ctx, st); break;
    case 'applications': drawApplications(ctx, st); break;
    case 'dispersion': drawDispersion(ctx, st); break;
    default: break;
  }
}
const loop = createLoop({ dt: 1 / 30, step() { return false; }, render() { draw(); } });

/* ================================================================
   Pointer: drag the laser around the disc
   ================================================================ */
let dragging = false;
function discAngle(p, st) {
  const dx = p.x - DISC.x, dy = p.y - DISC.y, dist = Math.hypot(dx, dy);
  if (dist < 40 || dist > DISC.R + 75) return null;
  const fromTop = shell.tab === 'laws' || st.from === 'outer';
  if (dx > 8) return null;
  const a = deg(Math.atan2(-dx, fromTop ? -dy : dy));
  return Math.max(0, Math.min(89, Math.round(a)));
}
canvas.addEventListener('pointerdown', (ev) => {
  if (!shell || (shell.tab !== 'laws' && shell.tab !== 'total')) return;
  const p = view.toLogical(ev), st = cur();
  const a = discAngle(p, st);
  if (a === null) return;
  dragging = true; canvas.setPointerCapture(ev.pointerId); ev.preventDefault();
  setAngle(st, a);
});
canvas.addEventListener('pointermove', (ev) => {
  if (!dragging) return;
  const st = cur(), a = discAngle(view.toLogical(ev), st);
  if (a !== null) setAngle(st, a);
});
canvas.addEventListener('pointerup', () => { dragging = false; });
canvas.addEventListener('pointercancel', () => { dragging = false; });
function setAngle(st, a) {
  if (st.i === a) return;
  st.i = a; ui.angleSlider?.set?.(a);
  updateMeasures(); requestDraw();
}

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
const changed = (st) => { st.fb = null; if (st.choice) st.choice = {}; ui.sig = null; updateMeasures(); requestDraw(); };
function angleSlider(st, labelKey, min, max) {
  const s = createSlider({ labelKey, min, max, step: 1, value: st.i, format: (x) => `${num(x, 0)}°`, onInput: (x) => { st.i = x; updateMeasures(); requestDraw(); } });
  ui.angleSlider = s;
  return s.root;
}

function build() {
  const tab = shell.tab, st = cur();
  const items = [];
  if (tab === 'laws') {
    items.push(seg('ctl.medium', [['glass', 'med.glass'], ['water', 'med.water'], ['flint', 'med.flint'], ['unknown', 'med.unknown']], st.medium, (v) => {
      st.medium = v; st.rows = []; st.book = null; st.calc = {};
      if (v === 'unknown') st.unknownN = Math.round((1.3 + Math.random() * 0.4) * 100) / 100;
      changed(st);
    }));
    items.push(angleSlider(st, 'ctl.i1', 0, 89));
    items.push(btnRow(
      createButton({ labelKey: 'ctl.record', variant: 'primary', onClick: () => recordRow(st) }),
      createButton({ labelKey: 'ctl.clear', variant: 'ghost', onClick: () => { st.rows = []; st.book = null; st.calc = {}; changed(st); } })));
    items.push(btnRow(
      createButton({ labelKey: 'ctl.table111', onClick: () => { Object.assign(st, { medium: 'glass', book: '11.1', calc: {} }); st.rows = TABLE_11_1.map(([a, b]) => ({ i1: a, i2: b })); buildTab(); } }),
      createButton({ labelKey: 'ctl.table112', onClick: () => { Object.assign(st, { medium: 'water', book: '11.2', calc: {} }); st.rows = TABLE_11_2.map(([a, b]) => ({ i1: a, i2: b })); buildTab(); } }),
      resetBtn(tab)));
    items.push(hintP('hint.lawsCtl'));
  } else if (tab === 'total') {
    items.push(seg('ctl.inner', [['glass', 'med.glass'], ['water', 'med.water'], ['flint', 'med.flint'], ['diamond', 'med.diamond']], st.inner, (v) => { st.inner = v; changed(st); }));
    items.push(seg('ctl.outer', [['air', 'med.air'], ['water', 'med.water'], ['alcohol', 'med.alcohol'], ['glass', 'med.glass']], st.outer, (v) => { st.outer = v; changed(st); }));
    items.push(seg('ctl.from', [['inner', 'from.inner'], ['outer', 'from.outer']], st.from, (v) => { st.from = v; changed(st); }));
    items.push(angleSlider(st, 'ctl.i1', 0, 89));
    items.push(btnRow(resetBtn(tab)));
    items.push(hintP('hint.totalCtl'));
  } else if (tab === 'applications') {
    items.push(seg('ctl.app', [['fiber', 'app.fiber'], ['prism', 'app.prism'], ['coin', 'app.coin'], ['tank', 'app.tank']], st.mode, (v) => { st.mode = v; st.fb = null; buildTab(); }));
    if (st.mode === 'fiber') items.push(createSlider({ labelKey: 'ctl.ie', min: 0, max: 80, step: 1, value: st.ie, format: (x) => `${num(x, 0)}°`, onInput: (x) => { st.ie = x; changed(st); } }).root);
    else if (st.mode === 'prism') items.push(createSlider({ labelKey: 'ctl.nPrism', min: 1.3, max: 1.7, step: 0.01, value: st.nPrism, format: (x) => num(x, 2), onInput: (x) => { st.nPrism = x; changed(st); } }).root);
    else if (st.mode === 'coin') {
      items.push(seg('ctl.liquid', [['water', 'med.water'], ['alcohol', 'med.alcohol'], ['glass', 'med.glass']], st.liquid, (v) => { st.liquid = v; changed(st); }));
      items.push(createSlider({ labelKey: 'ctl.depth', min: 10, max: 40, step: 1, value: st.depth, format: (x) => `${num(x, 0)} cm`, onInput: (x) => { st.depth = x; changed(st); } }).root);
    } else items.push(createSlider({ labelKey: 'ctl.nTank', min: 1.1, max: 1.5, step: 0.01, value: st.nTank, format: (x) => num(x, 2), onInput: (x) => { st.nTank = x; changed(st); } }).root);
    items.push(btnRow(resetBtn(tab)));
    items.push(hintP(`hint.${st.mode}Ctl`));
  } else {
    items.push(seg('ctl.light', [['white', 'light.white'], ['red', 'light.red'], ['violet', 'light.violet']], st.light, (v) => { st.light = v; requestDraw(); }));
    items.push(createSlider({ labelKey: 'ctl.iPrism', min: 46, max: 75, step: 1, value: st.i, format: (x) => `${num(x, 0)}°`, onInput: (x) => { st.i = x; requestDraw(); } }).root);
    items.push(btnRow(resetBtn(tab)));
    items.push(hintP('hint.dispersionCtl'));
  }
  controlsBody.append(...items);
  ui.dl = el('dl', { class: 'meas' });
  ui.status = el('div', { class: 'status', hidden: '' });
  ui.tables = el('div');
  measuresBody.append(ui.dl, ui.status, ui.tables);
}
function measuredI2(st) {
  const n = st.medium === 'unknown' ? st.unknownN : N[st.medium];
  return Math.round(deg(refractAngle(1, n, rad(st.i))) * 2) / 2;
}
function recordRow(st) {
  if (st.book) { st.rows = []; st.book = null; st.calc = {}; }
  if (st.i === 0) { st.fb = { type: 'warn', key: 'fb.zero' }; ui.sig = null; updateMeasures(); return; }
  if (st.rows.some((r) => r.i1 === st.i)) { st.fb = { type: 'warn', key: 'fb.dup' }; ui.sig = null; updateMeasures(); return; }
  if (st.rows.length >= 8) { st.fb = { type: 'warn', key: 'fb.full' }; ui.sig = null; updateMeasures(); return; }
  st.rows.push({ i1: st.i, i2: measuredI2(st) });
  st.rows.sort((a, b) => a.i1 - b.i1);
  st.fb = null; ui.sig = null; updateMeasures();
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
function choiceQ(st, key, promptText, options, correct) {
  const done = st.choice[key];
  const row = el('div', { class: 'btn-row', style: 'flex-wrap:wrap;margin-top:4px' }, options.map(([v, k]) => {
    const b = createButton({
      labelKey: k, variant: 'ghost',
      onClick: () => { st.choice[key] = v; st.fb = v === correct ? { type: 'good', key: 'fb.ok' } : { type: 'bad', key: 'fb.wrongChoice' }; ui.sig = null; updateMeasures(); },
    });
    if (done === v) b.style.outline = `2px solid ${v === correct ? '#1f8a4c' : '#c0392b'}`;
    return b;
  }));
  const mark = done ? (done === correct ? ' ✓' : ' ✗') : '';
  return el('div', { style: 'margin-top:10px' }, [el('div', { style: 'font-weight:600;font-size:0.92rem' }, promptText + mark), row]);
}
const YN = [['yes', 'yes'], ['no', 'no']];

function updateMeasures() {
  if (!shell || !ui.dl) return;
  const tab = shell.tab, st = cur();
  const rows = [];
  let tableBuilder = null;
  if (tab === 'laws') {
    rows.push(['i₁', `${num(st.i, 0)}°`], ['i₂', t('m.readDisc')]);
    tableBuilder = () => {
      const out = [];
      if (st.rows.length) {
        const pre = st.book ? `b${st.book}` : `${st.medium}${st.unknownN}`;
        out.push(el('table', { class: 'data' }, [
          el('thead', {}, el('tr', {}, [th('i₁'), th('i₂'), th('sin i₁ / sin i₂')])),
          el('tbody', {}, st.rows.map((r) => el('tr', {}, [td(`${num(r.i1, 0)}°`), td(`${num(r.i2, 1)}°`),
            cell(st, `${pre}_${r.i1}`, Math.sin(rad(r.i1)) / Math.sin(rad(r.i2)), 2, 0.025)]))),
        ]));
        if (st.rows.length >= 3) {
          const nTrue = st.book === '11.2' ? 1.31 : st.book === '11.1' ? 1.5 : (st.medium === 'unknown' ? st.unknownN : N[st.medium]);
          out.push(qTable(st, [[`${pre}_n`, t(st.book === '11.2' ? 'row.nP2' : 'row.n'), nTrue, 2, st.book === '11.2' ? 0.05 : 0.04]]));
        }
      } else out.push(el('p', { class: 'muted', style: 'font-size:0.88rem' }, t('m.noRows')));
      out.push(h3('tbl.book'), qTable(st, [
        ['ex1', t('row.ex111'), Math.sqrt(3), 2, 0.011],
        ['p5a', t('row.p5a'), 45, 0, 0.5], ['p5b', t('row.p5b'), 15, 0, 0.5],
        ['p6a', t('row.p6a'), deg(Math.asin(0.866 * 0.5)), 1, 0.3], ['p6b', t('row.p6b'), deg(Math.asin(0.866 * Math.SQRT1_2)), 1, 0.3], ['p6c', t('row.p6c'), deg(Math.asin(0.75)), 1, 0.3],
      ]));
      return out;
    };
  } else if (tab === 'total') {
    const { n1, n2 } = totalMedia(st);
    const lam = criticalAngle(n1, n2);
    rows.push(['n₁', num(n1, 2)], ['n₂', num(n2, 2)], ['i₁', `${num(st.i, 0)}°`]);
    const key = `${st.inner}_${st.outer}_${st.from}`;
    tableBuilder = () => {
      const out = [choiceQ(st, `tir_${key}`, t('q.tirPossible'), YN, lam !== null ? 'yes' : 'no')];
      if (lam !== null) out.push(qTable(st, [[`lam_${key}`, t('row.lambda'), deg(lam), 1, 0.6]]));
      out.push(h3('tbl.book'),
        choiceQ(st, 'q1a', t('q.q111a'), YN, 'yes'), choiceQ(st, 'q1b', t('q.q111b'), YN, 'no'), choiceQ(st, 'q1c', t('q.q111c'), YN, 'no'),
        choiceQ(st, 'tk2a', t('q.tk2a'), YN, 'no'),
        qTable(st, [['tk2b', t('row.tk2b'), deg(Math.asin(1.33 / 1.5)), 1, 0.6], ['p7', t('row.p7'), 60, 0, 0.5], ['p9', t('row.p9'), (4 / 3) / Math.sin(rad(63)), 2, 0.02]]));
      return out;
    };
  } else if (tab === 'applications') {
    if (st.mode === 'fiber') {
      const r = Math.asin(Math.sin(rad(st.ie)) / FIB.n0);
      rows.push(['i_e', `${num(st.ie, 0)}°`]);
      const guided = Math.sin(Math.PI / 2 - r) >= FIB.n1 / FIB.n0;
      tableBuilder = () => [qTable(st, [
        [`fr${st.ie}`, t('row.fibR'), deg(r), 1, 0.3],
        ['fl', t('row.fibLam'), deg(Math.asin(FIB.n1 / FIB.n0)), 1, 0.3],
        ['fmax', t('row.fibMax'), deg(Math.asin(Math.sqrt(FIB.n0 ** 2 - FIB.n1 ** 2))), 1, 0.4],
      ]), choiceQ(st, `fg${st.ie}`, t('q.guided'), YN, guided ? 'yes' : 'no')];
    } else if (st.mode === 'prism') {
      rows.push(['n', num(st.nPrism, 2)], [t('m.iK'), '45°']);
      const tir = st.nPrism * Math.SQRT1_2 > 1;
      tableBuilder = () => [qTable(st, [[`pl${st.nPrism}`, t('row.prismLam'), deg(Math.asin(1 / st.nPrism)), 1, 0.3]]),
        choiceQ(st, `pt${st.nPrism}`, t('q.prismTir'), YN, tir ? 'yes' : 'no'),
        h3('tbl.book'), choiceQ(st, 'p4', t('q.p4'), [['BC', 'face.BC'], ['AB', 'face.AB']], 'AB')];
    } else if (st.mode === 'coin') {
      const n = N[st.liquid];
      rows.push(['d', `${num(st.depth, 0)} cm`], ['n', num(n, 2)]);
      tableBuilder = () => [qTable(st, [[`c${st.liquid}${st.depth}`, t('row.apparent'), st.depth / n, 1, 0.2]]),
        h3('tbl.book'), choiceQ(st, 'q2', t('q.fish'), [['closer', 'opt.closer'], ['deeper', 'opt.deeper']], 'closer')];
    } else {
      const g = tankSees(st);
      rows.push(['n', num(st.nTank, 2)], [t('m.iO'), `${num(deg(g.i), 1)}°`]);
      tableBuilder = () => [h3('tbl.book'), qTable(st, [['p1', t('row.p1'), 1 / Math.sin(g.i), 2, 0.011]])];
    }
  } else {
    rows.push(['i', `${num(st.i, 0)}°`], ['n (red)', num(nGlass(700), 3)], ['n (violet)', num(nGlass(405), 3)]);
    tableBuilder = () => [
      choiceQ(st, 'least', t('q.least'), [['red', 'col.red'], ['green', 'col.green'], ['violet', 'col.violet']], 'red'),
      choiceQ(st, 'largeN', t('q.largeN'), [['red', 'col.red'], ['violet', 'col.violet']], 'violet'),
      choiceQ(st, 'top', t('q.top'), [['red', 'col.red'], ['violet', 'col.violet']], 'red'),
    ];
  }
  ui.dl.replaceChildren(...rows.flatMap(([k, val]) => [el('dt', {}, k), el('dd', {}, val)]));
  if (!st.fb) ui.status.hidden = true;
  else { ui.status.hidden = false; ui.status.className = `status ${st.fb.type || ''}`; ui.status.textContent = t(st.fb.key); }
  const sig = JSON.stringify([tab, st.mode, st.medium, st.rows, st.inner, st.outer, st.from, st.ie, st.nPrism, st.liquid, st.depth, st.nTank, st.choice, st.unknownN])
    + (st.calc ? calcSig([st]) : '');
  if (sig !== ui.sig) { ui.sig = sig; ui.tables.replaceChildren(...(tableBuilder ? tableBuilder() : [])); }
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
  initialTab: 'laws',
  onTab: buildTab,
});
shell.start();

if (DEBUG) window.__sim = { get S() { return S; }, get tab() { return shell.tab; }, traceColour, tankSees };
