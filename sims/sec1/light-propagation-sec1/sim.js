// Sec 1 · Chapter 9 — Propagation of light (rectilinear propagation, light beams, objects and images, eclipses).
import strings from './strings.js';
import { initSim, DEBUG } from '../../../shared/sim-shell.js';
import { t, onLangChange } from '../../../shared/i18n.js';
import { num } from '../../../shared/format.js';
import { createButton, createSegmented, createSlider, el } from '../../../shared/controls.js';
import { setupCanvas, cssVar, onThemeChange, roundRect, font } from '../../../shared/draw.js';
import { createLoop } from '../../../shared/loop.js';
import { calcCell, calcSig } from '../../../shared/calc-cell.js';
import { label } from '../../../shared/figures.js';
import { drawRay, drawLamp, drawEye, drawCandle, drawMirror, LIGHT, LIGHT_SOFT } from '../../../shared/optics-draw.js';
import { cones, drawCones, sunDisc, earthDisc } from '../../../shared/shadow-draw.js';

const W = 600, H = 440;
const TABS = ['rectilinear', 'beams', 'images', 'eclipses'];

// Rectilinear tab, side view: x in cm from the source S (k px per cm), axis at AY.
const R = { x0: 40, k: 4, AY: 125, scrH: 210 };
const pxX = (cm) => R.x0 + cm * R.k;
// Three cards (Exp. 9.3)
const CARD = { flameX: 70, eyeX: 545, xs: [200, 300, 400], y0: 160, hole: 6, h: 150 };
// Pinhole camera (Problem 2): 50 px per metre, hole at HX
const PH = { k: 50, HX: 455, AY: 175, Hm: 1.8 };
// Beams tab
const B = { AY: 150, lensX: 220, f: 110, srcX: 60 };
// Images tab
const IM = { AY: 160, bx: 70, sysX: 240, sysW: 80, imgReal: 470, imgVirt: 150 };

function initialState(tab) {
  switch (tab) {
    case 'rectilinear': return { mode: 'shadow', shape: 'triangle', size: 10, so: 20, se: 60, cards: [0, 0, 0], d: 6, depth: 40, calc: {}, choice: {}, fb: null, time: 0 };
    case 'beams': return { mode: 'divergent', open: 20, screen: 470, choice: {}, fb: null, time: 0 };
    case 'images': return { mode: 'real', example: false, screen: 520, ext: false, choice: {}, fb: null, time: 0 };
    case 'eclipses': return { mode: 'solar', moonS: 0, moonL: 0, obs: 0, choice: {}, fb: null, time: 0 };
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
function hint(ctx, text) { label(ctx, text, W / 2, H - 18, { size: 13, weight: 600, color: cssVar('--muted') }); }
const muted = (ctx, s, x, y, o = {}) => label(ctx, s, x, y, { size: 12, color: cssVar('--muted'), weight: 700, ...o });
const bold = (ctx, s, x, y, o = {}) => label(ctx, s, x, y, { size: 14, weight: 800, ...o });
function screenSide(ctx, x, y1, y2) {
  ctx.fillStyle = '#ecf0f1'; ctx.fillRect(x, y1, 7, y2 - y1);
  ctx.strokeStyle = cssVar('--border'); ctx.lineWidth = 1; ctx.strokeRect(x, y1, 7, y2 - y1);
}
function frontPanel(ctx, cx, cy, half, title) {
  ctx.fillStyle = '#ecf0f1'; ctx.strokeStyle = cssVar('--border'); ctx.lineWidth = 1;
  ctx.fillRect(cx - half, cy - half, 2 * half, 2 * half); ctx.strokeRect(cx - half, cy - half, 2 * half, 2 * half);
  muted(ctx, title, cx, cy - half - 10);
}
function dragDots(ctx, x, y) { // small handle showing that an object can be dragged
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  for (const dx of [-5, 0, 5]) { ctx.beginPath(); ctx.arc(x + dx, y, 1.8, 0, Math.PI * 2); ctx.fill(); }
}

/* ================================================================
   Tab 1 — Rectilinear propagation (Exp. 9.1–9.3, Problems 1–2)
   ================================================================ */
const shadowSize = (st) => (st.size * st.se) / st.so;
function flameAt(ctx, x, y, time) { drawCandle(ctx, x, y + 34 + 20, { lit: true, h: 34, w: 12, t: time }); }

function drawShadowHole(ctx, st) {
  const hole = st.mode === 'hole';
  const xs = pxX(0), xo = pxX(st.so), xe = pxX(st.se), half = (st.size / 2) * R.k;
  const yTop = R.AY - R.scrH / 2 + 10, yBot = R.AY + R.scrH / 2 - 10;
  const atX = (y0, x) => R.AY + ((y0 - R.AY) * (x - xs)) / (xo - xs);
  // light
  ctx.save();
  ctx.beginPath(); ctx.rect(xs, yTop, xe - xs, yBot - yTop); ctx.clip();
  ctx.fillStyle = LIGHT_SOFT;
  if (!hole) {
    ctx.beginPath(); ctx.moveTo(xs, R.AY); ctx.lineTo(xe, yTop - 400); ctx.lineTo(xe, yBot + 400); ctx.closePath(); ctx.fill();
    // shadow region behind the obstacle
    ctx.fillStyle = 'rgba(30,30,40,0.55)';
    ctx.beginPath(); ctx.moveTo(xo, R.AY - half); ctx.lineTo(xe, atX(R.AY - half, xe)); ctx.lineTo(xe, atX(R.AY + half, xe)); ctx.lineTo(xo, R.AY + half); ctx.closePath(); ctx.fill();
  } else {
    ctx.beginPath(); ctx.moveTo(xs, R.AY); ctx.lineTo(xo, yTop - 400); ctx.lineTo(xo, yBot + 400); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(xs, R.AY); ctx.lineTo(xe, atX(R.AY - half, xe)); ctx.lineTo(xe, atX(R.AY + half, xe)); ctx.closePath(); ctx.fill();
  }
  // limit rays
  for (const y0 of [R.AY - half, R.AY + half]) drawRay(ctx, xs, R.AY, xe, atX(y0, xe), { arrows: 2, width: 1.6 });
  ctx.restore();
  // obstacle / card with a hole
  ctx.fillStyle = '#5d4a3a';
  if (!hole) ctx.fillRect(xo - 3, R.AY - half, 6, 2 * half);
  else { ctx.fillRect(xo - 3, yTop, 6, R.AY - half - yTop); ctx.fillRect(xo - 3, R.AY + half, 6, yBot - R.AY - half); }
  screenSide(ctx, xe, yTop, yBot);
  flameAt(ctx, xs, R.AY, st.time);
  // axis and labels
  ctx.strokeStyle = cssVar('--muted'); ctx.setLineDash([4, 4]); ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(xs, R.AY); ctx.lineTo(xe, R.AY); ctx.stroke(); ctx.setLineDash([]);
  bold(ctx, 'S', xs - 14, R.AY - 4);
  bold(ctx, hole ? 'P' : 'P', xo, yTop - 12); dragDots(ctx, xo, yBot + 8);
  bold(ctx, 'E', xe + 4, yTop - 12); dragDots(ctx, xe + 4, yBot + 8);
  // distances
  const yd = yBot + 24;
  const dim = (x1, x2, txt, y) => {
    ctx.strokeStyle = cssVar('--text'); ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(x1, y); ctx.lineTo(x2, y); ctx.moveTo(x1, y - 4); ctx.lineTo(x1, y + 4); ctx.moveTo(x2, y - 4); ctx.lineTo(x2, y + 4); ctx.stroke();
    label(ctx, txt, (x1 + x2) / 2, y - 9, { size: 12, weight: 700 });
  };
  dim(xs, xo, `SO = ${num(st.so, 0)} cm`, yd);
  dim(xs, xe, `SE = ${num(st.se, 0)} cm`, yd + 26);
  // front views of P and of the screen
  const fk = 2.0, cy = 350, half2 = 46;
  const drawShape = (cx, s, fill) => {
    ctx.fillStyle = fill; ctx.beginPath();
    const h2 = (s / 2) * fk;
    if (hole) ctx.arc(cx, cy, h2, 0, Math.PI * 2);
    else if (st.shape === 'triangle') { ctx.moveTo(cx, cy - h2); ctx.lineTo(cx + h2 * 1.1, cy + h2); ctx.lineTo(cx - h2 * 1.1, cy + h2); ctx.closePath(); }
    else ctx.rect(cx - h2, cy - h2, 2 * h2, 2 * h2);
    ctx.fill();
  };
  const pX = 360, eX = 510;
  frontPanel(ctx, pX, cy, half2, t('lbl.frontP'));
  if (hole) { ctx.fillStyle = '#5d4a3a'; ctx.fillRect(pX - half2, cy - half2, 2 * half2, 2 * half2); drawShape(pX, st.size, '#ecf0f1'); }
  else drawShape(pX, st.size, '#5d4a3a');
  frontPanel(ctx, eX, cy, half2, t('lbl.frontE'));
  ctx.save(); ctx.beginPath(); ctx.rect(eX - half2, cy - half2, 2 * half2, 2 * half2); ctx.clip();
  if (hole) { ctx.fillStyle = '#9aa2aa'; ctx.fillRect(eX - half2, cy - half2, 2 * half2, 2 * half2); drawShape(eX, shadowSize(st), '#fff2a8'); }
  else { ctx.fillStyle = '#fff6c8'; ctx.fillRect(eX - half2, cy - half2, 2 * half2, 2 * half2); drawShape(eX, shadowSize(st), '#2a2a33'); }
  ctx.restore();
  label(ctx, t('lbl.frontScale'), 150, cy, { size: 11, color: cssVar('--muted'), weight: 700 });
}

// Three cards: light from the flame through holes; the set of straight lines through all the holes so far.
function cardsBeam(st) {
  const fx = CARD.flameX, fy = CARD.y0;
  let lo = -Infinity, hi = Infinity;
  const steps = [];
  for (let i = 0; i < 3; i++) {
    const x = CARD.xs[i], yh = CARD.y0 + st.cards[i];
    const a = (yh - CARD.hole - fy) / (x - fx), b = (yh + CARD.hole - fy) / (x - fx);
    lo = Math.max(lo, a); hi = Math.min(hi, b);
    steps.push({ lo, hi, ok: lo <= hi });
    if (lo > hi) break;
  }
  const passed = steps.length === 3 && steps[2].ok;
  const eyeY = CARD.y0;
  const m = (eyeY - fy) / (CARD.eyeX - fx);
  const sees = passed && m >= steps[2].lo - 1e-9 && m <= steps[2].hi + 1e-9;
  return { steps, sees };
}
function drawCards(ctx, st) {
  const fx = CARD.flameX, fy = CARD.y0;
  const bm = cardsBeam(st);
  // light up to each card
  let x1 = fx, lo = -0.9, hi = 0.9;
  const xsEnd = [...CARD.xs, CARD.eyeX + 30];
  for (let i = 0; i < xsEnd.length; i++) {
    const x2 = xsEnd[i];
    ctx.fillStyle = LIGHT_SOFT;
    ctx.beginPath(); ctx.moveTo(x1, fy + lo * (x1 - fx)); ctx.lineTo(x2, fy + lo * (x2 - fx)); ctx.lineTo(x2, fy + hi * (x2 - fx)); ctx.lineTo(x1, fy + hi * (x1 - fx)); ctx.closePath();
    if (i === 0) { ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(x2, fy + lo * (x2 - fx)); ctx.lineTo(x2, fy + hi * (x2 - fx)); ctx.closePath(); }
    ctx.fill();
    if (i >= bm.steps.length || !bm.steps[i].ok) break;
    lo = bm.steps[i].lo; hi = bm.steps[i].hi; x1 = x2;
  }
  if (bm.sees) drawRay(ctx, fx, fy, CARD.eyeX - 14, CARD.y0, { arrows: 3, width: 1.8 });
  // cards
  CARD.xs.forEach((x, i) => {
    const yh = CARD.y0 + st.cards[i];
    ctx.fillStyle = '#c8a97e'; ctx.strokeStyle = '#8a6d47'; ctx.lineWidth = 1;
    ctx.fillRect(x - 4, yh - CARD.h / 2, 8, CARD.h / 2 - CARD.hole); ctx.strokeRect(x - 4, yh - CARD.h / 2, 8, CARD.h / 2 - CARD.hole);
    ctx.fillRect(x - 4, yh + CARD.hole, 8, CARD.h / 2 - CARD.hole); ctx.strokeRect(x - 4, yh + CARD.hole, 8, CARD.h / 2 - CARD.hole);
    bold(ctx, `P${'₁₂₃'[i]}`, x, yh - CARD.h / 2 - 14);
    dragDots(ctx, x, yh + CARD.h / 2 + 10);
  });
  drawCandle(ctx, fx, fy + 54, { lit: true, h: 34, w: 12, t: st.time });
  drawEye(ctx, CARD.eyeX, CARD.y0, Math.PI, { size: 16, sees: bm.sees });
  ctx.strokeStyle = cssVar('--muted'); ctx.setLineDash([3, 5]); ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(CARD.eyeX, fy); ctx.stroke(); ctx.setLineDash([]);
  const msg = bm.sees ? t('lbl.seen') : t('lbl.notSeen');
  label(ctx, msg, W / 2, 300, { size: 16, weight: 800, color: bm.sees ? '#1f8a4c' : '#c0392b' });
  // the eye's view
  const vx = W / 2, vy = 360;
  ctx.fillStyle = '#1b1b22'; ctx.beginPath(); ctx.arc(vx, vy, 34, 0, Math.PI * 2); ctx.fill();
  if (bm.sees) { ctx.fillStyle = '#ffb020'; ctx.beginPath(); ctx.moveTo(vx, vy - 18); ctx.quadraticCurveTo(vx + 8, vy, vx, vy + 8); ctx.quadraticCurveTo(vx - 8, vy, vx, vy - 18); ctx.fill(); }
  muted(ctx, t('lbl.eyeView'), vx + 46, vy, { align: 'left' });
}

// Pinhole camera
function phGeom(st) {
  const xP = PH.HX - st.d * PH.k, depthPx = (st.depth / 100) * PH.k;
  const hImg = (PH.Hm * st.depth) / 100 / st.d; // m
  return { xP, depthPx, hImg };
}
function person(ctx, x, yFeet, h, invert = false, color = '#34495e') {
  ctx.save(); ctx.translate(x, yFeet); if (invert) ctx.scale(1, -1);
  ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = Math.max(1, h / 24); ctx.lineCap = 'round';
  const head = h * 0.12;
  ctx.beginPath(); ctx.arc(0, -h + head, head, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.moveTo(0, -h + 2 * head); ctx.lineTo(0, -h * 0.45); // body
  ctx.moveTo(0, -h * 0.45); ctx.lineTo(-h * 0.12, 0); ctx.moveTo(0, -h * 0.45); ctx.lineTo(h * 0.12, 0); // legs
  ctx.moveTo(-h * 0.17, -h * 0.68); ctx.lineTo(0, -h * 0.75); ctx.lineTo(h * 0.17, -h * 0.68); // arms
  ctx.stroke(); ctx.restore();
}
function drawPinhole(ctx, st) {
  const g = phGeom(st);
  const half = (PH.Hm / 2) * PH.k, yHead = PH.AY - half, yFeet = PH.AY + half;
  ctx.fillStyle = 'rgba(120,160,90,0.35)'; ctx.fillRect(20, yFeet, PH.HX - 20, 8);
  person(ctx, g.xP, yFeet, 2 * half);
  // the box (cube of side = depth)
  const bx = PH.HX, bw = Math.max(g.depthPx, 8);
  ctx.fillStyle = '#2b2b33'; ctx.fillRect(bx, PH.AY - bw / 2 - 3, bw, 3); ctx.fillRect(bx, PH.AY + bw / 2, bw, 3);
  ctx.fillRect(bx - 2, PH.AY - bw / 2 - 3, 3, bw / 2 + 1.5); ctx.fillRect(bx - 2, PH.AY + 1.5, 3, bw / 2 + 1.5);
  ctx.fillStyle = '#c9ced4'; ctx.fillRect(bx + bw, PH.AY - bw / 2 - 3, 3, bw + 6);
  // rays from the head and the feet through the hole
  const imgY = (y) => PH.AY + ((PH.AY - y) * g.depthPx) / (PH.HX - g.xP);
  for (const y of [yHead, yFeet]) drawRay(ctx, g.xP, y, bx + g.depthPx, imgY(y), { arrows: 2, width: 1.4 });
  bold(ctx, 'O', bx - 10, PH.AY - 14, { size: 12 });
  // distances
  const yd = yFeet + 34;
  ctx.strokeStyle = cssVar('--text'); ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(g.xP, yd); ctx.lineTo(bx, yd); ctx.moveTo(g.xP, yd - 4); ctx.lineTo(g.xP, yd + 4); ctx.moveTo(bx, yd - 4); ctx.lineTo(bx, yd + 4); ctx.stroke();
  label(ctx, `${num(st.d, 1)} m`, (g.xP + bx) / 2, yd - 9, { size: 12, weight: 700 });
  label(ctx, `${num(PH.Hm, 1)} m`, g.xP - 26, PH.AY, { size: 12, weight: 700 });
  dragDots(ctx, g.xP, yFeet + 16);
  // magnified view of the dark glass
  const zx = 520, zy = 330, zh = 70;
  ctx.fillStyle = '#3a3f46'; ctx.fillRect(zx - 40, zy - zh, 80, 2 * zh);
  const z = 6; // magnification of the inset
  const hpx = g.hImg * PH.k * z;
  person(ctx, zx, zy - hpx / 2, hpx, true, '#f2e6c9');
  muted(ctx, t('lbl.glass', { z }), zx - 50, zy, { size: 11, align: 'right' });
  label(ctx, `${t('lbl.depth')} = ${num(st.depth, 0)} cm`, bx + 10, PH.AY - Math.max(g.depthPx, 8) / 2 - 18, { size: 12, weight: 700, align: 'left' });
}

function drawRectilinear(ctx, st) {
  board(ctx);
  if (st.mode === 'cards') drawCards(ctx, st);
  else if (st.mode === 'pinhole') drawPinhole(ctx, st);
  else drawShadowHole(ctx, st);
  hint(ctx, t(`hint.${st.mode}`));
}

/* ================================================================
   Tab 2 — Light beams (9.2)
   ================================================================ */
function beamGeom(st) {
  const half = st.open; // half-width (px) at the lens / exit
  if (st.mode === 'divergent') {
    const xd = B.srcX + 90; // diaphragm
    const k = half / (xd - B.srcX);
    return { spot: (x) => k * (x - B.srcX), xd };
  }
  if (st.mode === 'convergent') return { spot: (x) => (half * Math.abs(x - (B.lensX + B.f))) / B.f };
  return { spot: () => half * 0.35 };
}
function lens(ctx, x, y, h) {
  ctx.fillStyle = 'rgba(160,210,240,0.55)'; ctx.strokeStyle = '#5d8fb5'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.ellipse(x, y, 9, h, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = '#6b4f3a'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x, y + h); ctx.lineTo(x, y + h + 40); ctx.stroke();
}
function drawBeams(ctx, st) {
  board(ctx);
  const y = B.AY, g = beamGeom(st), xs = st.screen;
  const yT = y - 120, yB = y + 120;
  if (st.mode === 'divergent') {
    const half = g.spot(xs);
    ctx.fillStyle = LIGHT_SOFT;
    ctx.beginPath(); ctx.moveTo(B.srcX, y); ctx.lineTo(xs, y - half); ctx.lineTo(xs, y + half); ctx.closePath(); ctx.fill();
    for (const s of [-1, -0.5, 0, 0.5, 1]) drawRay(ctx, B.srcX, y, xs, y + s * half, { arrows: 1, width: 1.4 });
    ctx.fillStyle = '#2b2b33'; ctx.fillRect(g.xd - 3, yT, 6, (y - st.open) - yT); ctx.fillRect(g.xd - 3, y + st.open, 6, yB - y - st.open);
    drawLamp(ctx, B.srcX, y, { r: 8 });
    muted(ctx, t('lbl.smallSource'), B.srcX, y + 34);
  } else if (st.mode === 'convergent') {
    const F = B.lensX + B.f, half = st.open;
    ctx.fillStyle = LIGHT_SOFT;
    ctx.fillRect(30, y - half, B.lensX - 30, 2 * half);
    const xe = Math.max(xs, B.lensX + 1);
    ctx.beginPath(); ctx.moveTo(B.lensX, y - half); ctx.lineTo(Math.min(xe, F), y - half * Math.max(0, 1 - (Math.min(xe, F) - B.lensX) / B.f));
    ctx.lineTo(Math.min(xe, F), y + half * Math.max(0, 1 - (Math.min(xe, F) - B.lensX) / B.f)); ctx.lineTo(B.lensX, y + half); ctx.closePath(); ctx.fill();
    if (xe > F) { const h2 = g.spot(xe); ctx.beginPath(); ctx.moveTo(F, y); ctx.lineTo(xe, y - h2); ctx.lineTo(xe, y + h2); ctx.closePath(); ctx.fill(); }
    for (const s of [-1, -0.5, 0, 0.5, 1]) {
      drawRay(ctx, 30, y + s * half, B.lensX, y + s * half, { arrows: 1, width: 1.4 });
      const yEnd = y + s * half * (1 - (xe - B.lensX) / B.f);
      drawRay(ctx, B.lensX, y + s * half, xe, yEnd, { arrows: xe > F ? 2 : 1, width: 1.4 });
    }
    lens(ctx, B.lensX, y, Math.max(st.open + 12, 40));
    ctx.fillStyle = '#c0392b'; ctx.beginPath(); ctx.arc(F, y, 3, 0, Math.PI * 2); ctx.fill();
    bold(ctx, 'F', F + 2, y - 16);
    muted(ctx, t('lbl.sunlight'), 70, y - half - 14);
    muted(ctx, t('lbl.magnifier'), B.lensX, y + Math.max(st.open + 12, 40) + 52);
  } else {
    const half = g.spot();
    ctx.fillStyle = LIGHT_SOFT; ctx.fillRect(100, y - half, xs - 100, 2 * half);
    for (const s of [-1, 0, 1]) drawRay(ctx, 100, y + s * half, xs, y + s * half, { arrows: 2, width: 1.4 });
    ctx.fillStyle = '#4a4f57'; roundRect(ctx, 30, y - 16, 70, 32, 5); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.font = font(11, 800); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('LASER', 65, y);
    muted(ctx, t('lbl.laser'), 65, y + 34);
  }
  screenSide(ctx, xs, yT, yB); dragDots(ctx, xs + 4, yB + 10);
  bold(ctx, 'P', xs + 4, yT - 12);
  // front view of the screen
  const cx = W / 2, cy = 350, half2 = 50;
  frontPanel(ctx, cx, cy, half2, t('lbl.frontE'));
  const r = Math.max(1.5, g.spot(xs) * 0.35);
  ctx.save(); ctx.beginPath(); ctx.rect(cx - half2, cy - half2, 2 * half2, 2 * half2); ctx.clip();
  const lum = Math.min(1, 6 / r);
  ctx.fillStyle = `rgba(255, ${Math.round(200 + 55 * lum)}, ${Math.round(80 + 140 * lum)}, ${0.55 + 0.45 * lum})`;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  hint(ctx, t('hint.beams'));
}

/* ================================================================
   Tab 3 — Objects and images (9.3)
   ================================================================ */
function drawImages(ctx, st) {
  board(ctx);
  const y = IM.AY, real = st.mode === 'real', ex = st.example;
  const thin = real && ex;
  const sysL = thin ? IM.sysX : IM.sysX - IM.sysW / 2, sysR = thin ? IM.sysX : IM.sysX + IM.sysW / 2;
  const angles = [-0.32, -0.16, 0, 0.16, 0.32];
  if (!real && ex) { drawMirrorScene(ctx, st); return; }
  // object B
  const bx = real && ex ? null : IM.bx;
  if (real && ex) {
    // Sun far away: parallel rays, magnifier, image at F
    sunDisc(ctx, 10, y, 30);
    muted(ctx, t('lbl.sun'), 40, y + 50);
  } else {
    ctx.fillStyle = '#e67e22'; ctx.beginPath(); ctx.arc(bx, y, 5, 0, Math.PI * 2); ctx.fill();
    bold(ctx, 'B', bx - 4, y - 18);
  }
  const yImg = real ? y : y + 45; // virtual: B′ drawn off the axis so that it is not hidden by B
  const xImg = real ? IM.imgReal : IM.imgVirt;
  const xEnd = W - 30;
  const exitY = [];
  angles.forEach((a, i) => {
    // incident rays
    const yIn = real && ex ? y + (i - 2) * 22 : y + Math.tan(a) * (sysL - bx);
    if (real && ex) drawRay(ctx, 50, yIn, sysL, yIn, { arrows: 1, width: 1.5 });
    else drawRay(ctx, bx, y, sysL, yIn, { arrows: 1, width: 1.5 });
    exitY.push(yIn);
  });
  // emergent rays
  exitY.forEach((yo) => {
    const sl = (yImg - yo) / (xImg - sysR);
    const yAt = (x) => yo + sl * (x - sysR);
    if (real) drawRay(ctx, sysR, yo, xEnd, yAt(xEnd), { arrows: 2, width: 1.5 });
    else {
      drawRay(ctx, sysR, yo, xEnd, yAt(xEnd), { arrows: 2, width: 1.5 });
      if (st.ext) drawRay(ctx, sysR, yo, xImg, yImg, { arrows: 0, width: 1.2, dash: [5, 5], color: 'rgba(242,183,5,0.75)' });
    }
  });
  // optical system
  if (real && ex) {
    lens(ctx, IM.sysX, y, 70);
    muted(ctx, t('lbl.magnifier'), IM.sysX, y + 128);
  } else {
    ctx.fillStyle = 'rgba(120,140,170,0.25)'; ctx.strokeStyle = cssVar('--muted'); ctx.lineWidth = 1.5; ctx.setLineDash([6, 4]);
    roundRect(ctx, sysL, y - 90, IM.sysW, 180, 8); ctx.fill(); ctx.stroke(); ctx.setLineDash([]);
    muted(ctx, t('lbl.system'), IM.sysX, y + 104);
  }
  // image B′
  if (real || st.ext) {
    ctx.fillStyle = real ? '#c0392b' : 'rgba(192,57,43,0.6)'; ctx.beginPath(); ctx.arc(xImg, yImg, 4, 0, Math.PI * 2); ctx.fill();
    bold(ctx, 'B′', xImg + 2, yImg - 18, { color: '#c0392b' });
    muted(ctx, t(real ? 'lbl.realImg' : 'lbl.virtImg'), xImg, yImg + 26, { color: '#c0392b' });
  }
  // screen
  const xs = st.screen;
  screenSide(ctx, xs, y - 110, y + 110); dragDots(ctx, xs + 4, y + 120);
  // eye
  drawEye(ctx, W - 22, y - 70, Math.PI + 0.35, { size: 12 });
  // front view of the screen: spot of radius ∝ distance to B′ along the beam
  const spread = exitY.map((yo) => yo + ((yImg - yo) / (xImg - sysR)) * (xs - sysR));
  const r = Math.max(1.5, (Math.max(...spread) - Math.min(...spread)) / 2);
  const cx = 110, cy = 360, half2 = 48;
  frontPanel(ctx, cx, cy, half2, t('lbl.frontE'));
  ctx.save(); ctx.beginPath(); ctx.rect(cx - half2, cy - half2, 2 * half2, 2 * half2); ctx.clip();
  const lum = Math.min(1, 5 / r);
  ctx.fillStyle = `rgba(255, ${Math.round(200 + 55 * lum)}, ${Math.round(90 + 130 * lum)}, ${0.5 + 0.5 * lum})`;
  ctx.beginPath(); ctx.arc(cx, cy, Math.min(r * 0.5 + 1.5, 46), 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  const sharp = real && Math.abs(xs - xImg) < 4;
  label(ctx, sharp ? t('lbl.pointImage') : t(real ? 'lbl.spotReal' : 'lbl.spotVirt'), cx + half2 + 16, cy, { size: 13, weight: 700, align: 'left', color: sharp ? '#1f8a4c' : cssVar('--text') });
  hint(ctx, t(real ? 'hint.real' : 'hint.virtual'));
}
// Plane mirror (Question 5): B in front, B′ behind, rays reach the eye.
function drawMirrorScene(ctx) {
  const mx = 330, y = IM.AY, bx = 200, by = y + 20, eyeX = 120, eyeY = y - 70;
  const bpx = 2 * mx - bx;
  drawMirror(ctx, mx, y - 110, mx, y + 110, { back: 1 });
  for (const dy of [-26, -13, 0]) {
    // ray from B to the mirror then to the region of the eye, appearing to come from B′
    const ey = eyeY + dy;
    const sl = (ey - by) / (eyeX - bpx);
    const hy = by + sl * (mx - bpx);
    drawRay(ctx, bx, by, mx, hy, { arrows: 1, width: 1.5 });
    drawRay(ctx, mx, hy, eyeX, ey, { arrows: 1, width: 1.5 });
    drawRay(ctx, mx, hy, bpx, by, { arrows: 0, width: 1.2, dash: [5, 5], color: 'rgba(242,183,5,0.75)' });
  }
  ctx.fillStyle = '#e67e22'; ctx.beginPath(); ctx.arc(bx, by, 5, 0, Math.PI * 2); ctx.fill();
  bold(ctx, 'B', bx, by + 18);
  ctx.fillStyle = 'rgba(192,57,43,0.6)'; ctx.beginPath(); ctx.arc(bpx, by, 4, 0, Math.PI * 2); ctx.fill();
  bold(ctx, 'B′', bpx, by + 18, { color: '#c0392b' });
  muted(ctx, t('lbl.virtImg'), bpx, by + 38, { color: '#c0392b' });
  drawEye(ctx, eyeX, eyeY - 13, -0.25, { size: 14 });
  muted(ctx, t('lbl.mirror'), mx, y + 126);
  hint(ctx, t('hint.mirror'));
}

/* ================================================================
   Tab 4 — Eclipses (Questions 3–4)
   ================================================================ */
const EC = {
  yc: 175, sunX: 0, sunR: 60,
  solar: { mx: 300, mr: 24, ex: 520, er: 40 },
  lunar: { ex: 300, er: 34, mx: 470, mr: 10 },
};
function observer(st) {
  const { ex, er } = EC.solar;
  const a = (st.obs * Math.PI) / 180;
  return [ex - er * Math.cos(a), EC.yc + er * Math.sin(a)];
}
function solarState(st) {
  const { mx, mr } = EC.solar;
  const [ox, oy] = observer(st);
  const c = cones(EC.sunX, EC.yc, EC.sunR, mx, EC.yc + st.moonS, mr, ox);
  if (c.umbra > 0 && c.uTop < oy && oy < c.uBot) return 'total';
  if (c.pTop < oy && oy < c.pBot) return 'partial';
  return 'none';
}
function lunarState(st) {
  const { ex, er, mx, mr } = EC.lunar;
  const c = cones(EC.sunX, EC.yc, EC.sunR, ex, EC.yc, er, mx);
  const d = Math.abs(st.moonL);
  if (d + mr <= c.umbra) return 'total';
  if (d - mr < c.umbra) return 'partial';
  return 'none';
}
function drawEclipses(ctx, st) {
  board(ctx);
  const yc = EC.yc;
  if (st.mode === 'solar') {
    const { mx, mr, ex, er } = EC.solar;
    const my = yc + st.moonS;
    drawCones(ctx, EC.sunX, yc, EC.sunR, mx, my, mr, ex - er + 6);
    sunDisc(ctx, EC.sunX, yc, EC.sunR);
    earthDisc(ctx, ex, yc, er);
    ctx.fillStyle = '#c9c5bb'; ctx.beginPath(); ctx.arc(mx, my, mr, 0, Math.PI * 2); ctx.fill();
    dragDots(ctx, mx, my + mr + 8);
    const [ox, oy] = observer(st);
    ctx.fillStyle = '#e74c3c'; ctx.beginPath(); ctx.arc(ox, oy, 5, 0, Math.PI * 2); ctx.fill();
    label(ctx, t('lbl.observer'), ox - 10, oy - 14, { size: 11, weight: 700, align: 'right' });
    bold(ctx, t('lbl.sun'), 40, yc + EC.sunR + 26, { size: 12 });
    bold(ctx, t('lbl.earth'), ex, yc + er + 16, { size: 12 });
    bold(ctx, t('lbl.moon'), mx, my - mr - 12, { size: 12 });
    // the sky seen by the observer: slopes of the edges of the Sun and of the Moon
    const span = (x, y, r) => { const a = (y - r - oy) / (x - ox), b = (y + r - oy) / (x - ox); return [(a + b) / 2, Math.abs(b - a) / 2]; };
    const [sC, sR] = span(EC.sunX, yc, EC.sunR), [mC, mR] = span(mx, my, mr);
    const vx = 300, vy = 362, K = 150;
    ctx.fillStyle = '#20314a'; ctx.beginPath(); ctx.arc(vx, vy, 52, 0, Math.PI * 2); ctx.fill();
    ctx.save(); ctx.beginPath(); ctx.arc(vx, vy, 52, 0, Math.PI * 2); ctx.clip();
    ctx.fillStyle = '#ffd34d'; ctx.beginPath(); ctx.arc(vx, vy, sR * K, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1b1b22'; ctx.beginPath(); ctx.arc(vx, vy + (mC - sC) * K, mR * K, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    muted(ctx, t('lbl.skyView'), vx + 62, vy, { align: 'left' });
  } else {
    const { ex, er, mx, mr } = EC.lunar;
    const my = yc + st.moonL;
    drawCones(ctx, EC.sunX, yc, EC.sunR, ex, yc, er, W - 10);
    sunDisc(ctx, EC.sunX, yc, EC.sunR);
    earthDisc(ctx, ex, yc, er);
    ctx.strokeStyle = cssVar('--muted'); ctx.setLineDash([3, 4]); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(mx, 40); ctx.lineTo(mx, 300); ctx.stroke(); ctx.setLineDash([]);
    const c = cones(EC.sunX, yc, EC.sunR, ex, yc, er, mx);
    ctx.save(); ctx.beginPath(); ctx.arc(mx, my, mr, 0, Math.PI * 2); ctx.clip();
    ctx.fillStyle = '#e8e4da'; ctx.fillRect(mx - mr, my - mr, 2 * mr, 2 * mr);
    ctx.fillStyle = 'rgba(120,45,30,0.92)'; ctx.fillRect(mx - mr, c.uTop, 2 * mr, c.uBot - c.uTop);
    ctx.restore();
    dragDots(ctx, mx, my + mr + 8);
    bold(ctx, t('lbl.sun'), 40, yc + EC.sunR + 26, { size: 12 });
    bold(ctx, t('lbl.earth'), ex, yc + er + 16, { size: 12 });
    bold(ctx, t('lbl.moon'), mx + 16, my, { size: 12, align: 'left' });
    // the Moon seen from the Earth: the cross-section of the umbra over the Moon
    const vx = 300, vy = 362, K = 3.6;
    ctx.fillStyle = '#20314a'; ctx.beginPath(); ctx.arc(vx, vy, 52, 0, Math.PI * 2); ctx.fill();
    ctx.save(); ctx.beginPath(); ctx.arc(vx, vy, mr * K, 0, Math.PI * 2); ctx.clip();
    ctx.fillStyle = '#e8e4da'; ctx.fillRect(vx - 60, vy - 60, 120, 120);
    ctx.fillStyle = 'rgba(70,70,85,0.3)'; ctx.beginPath(); ctx.arc(vx, vy - st.moonL * K, c.pen * K, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(120,45,30,0.92)'; ctx.beginPath(); ctx.arc(vx, vy - st.moonL * K, c.umbra * K, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    muted(ctx, t('lbl.moonView'), vx + 62, vy, { align: 'left' });
  }
  muted(ctx, t('lbl.notToScale'), W / 2, 22);
  hint(ctx, t(st.mode === 'solar' ? 'hint.solar' : 'hint.lunar'));
}

function draw() {
  if (!shell) return;
  const ctx = view.begin();
  const st = cur();
  switch (shell.tab) {
    case 'rectilinear': drawRectilinear(ctx, st); break;
    case 'beams': drawBeams(ctx, st); break;
    case 'images': drawImages(ctx, st); break;
    case 'eclipses': drawEclipses(ctx, st); break;
    default: break;
  }
}
const loop = createLoop({
  dt: 1 / 30,
  step(dt) { if (!shell) return false; cur().time += dt; return shell.tab === 'rectilinear' && cur().mode !== 'pinhole'; },
  render() { draw(); },
});

/* ================================================================
   Pointer
   ================================================================ */
let dragging = null;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
canvas.addEventListener('pointerdown', (ev) => {
  if (!shell) return;
  const p = view.toLogical(ev), st = cur(), tab = shell.tab;
  dragging = null;
  if (tab === 'rectilinear') {
    if (st.mode === 'shadow' || st.mode === 'hole') {
      if (p.y < 300 && Math.abs(p.x - pxX(st.se)) < 16) dragging = 'screen';
      else if (p.y < 300 && Math.abs(p.x - pxX(st.so)) < 16) dragging = 'obstacle';
    } else if (st.mode === 'cards') {
      const k = CARD.xs.findIndex((x, i) => Math.abs(p.x - x) < 22 && Math.abs(p.y - (CARD.y0 + st.cards[i])) < CARD.h / 2 + 14);
      if (k >= 0) dragging = { card: k, dy: p.y - (CARD.y0 + st.cards[k]) };
    } else if (st.mode === 'pinhole') {
      if (Math.abs(p.x - phGeom(st).xP) < 30 && p.y < 300) dragging = 'person';
    }
  } else if (tab === 'beams' || tab === 'images') {
    if (Math.abs(p.x - st.screen) < 18 && p.y < 300) dragging = 'screen';
  } else if (tab === 'eclipses') {
    if (st.mode === 'solar') {
      const [ox, oy] = observer(st);
      if (Math.hypot(p.x - ox, p.y - oy) < 22) dragging = 'obs';
      else if (Math.abs(p.x - EC.solar.mx) < 36) dragging = 'moonS';
    } else if (Math.abs(p.x - EC.lunar.mx) < 30) dragging = 'moonL';
  }
  if (dragging) { canvas.setPointerCapture(ev.pointerId); ev.preventDefault(); onDrag(p); }
});
canvas.addEventListener('pointermove', (ev) => { if (dragging) onDrag(view.toLogical(ev)); });
const endDrag = () => { dragging = null; };
canvas.addEventListener('pointerup', endDrag);
canvas.addEventListener('pointercancel', endDrag);
function onDrag(p) {
  const st = cur();
  const cm = Math.round((p.x - R.x0) / R.k);
  if (dragging === 'screen' && shell.tab === 'rectilinear') st.se = clamp(cm, st.so + 5, 130);
  else if (dragging === 'obstacle') st.so = clamp(cm, 10, st.se - 5);
  else if (dragging?.card !== undefined) st.cards[dragging.card] = clamp(Math.round(p.y - dragging.dy - CARD.y0), -50, 50);
  else if (dragging === 'person') st.d = clamp(Math.round(((PH.HX - p.x) / PH.k) * 2) / 2, 2, 8);
  else if (dragging === 'screen' && shell.tab === 'beams') st.screen = clamp(Math.round(p.x), st.mode === 'convergent' ? B.lensX + 20 : 200, 570);
  else if (dragging === 'screen' && shell.tab === 'images') st.screen = clamp(Math.round(p.x), IM.sysX + IM.sysW / 2 + 20, 545);
  else if (dragging === 'moonS') st.moonS = clamp(Math.round(p.y - EC.yc), -110, 110);
  else if (dragging === 'moonL') st.moonL = clamp(Math.round(p.y - EC.yc), -110, 110);
  else if (dragging === 'obs') {
    const { ex } = EC.solar;
    st.obs = clamp(Math.round((Math.atan2(p.y - EC.yc, ex - p.x) * 180) / Math.PI), -75, 75);
  }
  if (shell.tab === 'eclipses' || shell.tab === 'beams' || shell.tab === 'images') st.choice = {};
  st.fb = null; ui.sig = null;
  updateMeasures(); requestDraw();
}

/* ================================================================
   Panels
   ================================================================ */
const controlsBody = document.getElementById('controls-body');
const measuresBody = document.getElementById('measures-body');
let ui = {};
const seg = (labelKey, options, value, onChange) => createSegmented({ labelKey, options: options.map(([v, k]) => ({ value: String(v), labelKey: k })), value: String(value), onChange }).root;
const onOff = (key, val, onChange) => seg(key, [['off', 'opt.off'], ['on', 'opt.on']], val ? 'on' : 'off', (v) => onChange(v === 'on'));
const btnRow = (...b) => el('div', { class: 'btn-row', style: 'margin-top:8px;flex-wrap:wrap' }, b);
const hintP = (key) => el('p', { class: 'muted', style: 'margin:8px 0 0;font-size:0.88rem' }, t(key));
const resetBtn = (tab) => createButton({ labelKey: 'ui.reset', variant: 'ghost', onClick: () => { S[tab] = initialState(tab); buildTab(); } });
const th = (c) => el('th', { class: 'keep-case' }, c);
const td = (c) => el('td', { class: 'keep-case' }, c);
const h3 = (key) => el('h3', { style: 'margin:14px 0 0;font-size:0.95rem' }, t(key));
const slider = (o) => createSlider(o).root;
const changed = (st) => { st.fb = null; st.choice = {}; ui.sig = null; updateMeasures(); requestDraw(); };

function build() {
  const tab = shell.tab, st = cur();
  const items = [];
  if (tab === 'rectilinear') {
    items.push(seg('ctl.exp', [['shadow', 'mode.shadow'], ['hole', 'mode.hole'], ['cards', 'mode.cards'], ['pinhole', 'mode.pinhole']], st.mode, (v) => { st.mode = v; st.fb = null; buildTab(); }));
    if (st.mode === 'shadow') items.push(seg('ctl.shape', [['triangle', 'shape.triangle'], ['square', 'shape.square']], st.shape, (v) => { st.shape = v; changed(st); }));
    if (st.mode === 'shadow' || st.mode === 'hole') {
      items.push(slider({ labelKey: st.mode === 'hole' ? 'ctl.holeD' : 'ctl.size', min: 4, max: 16, step: 1, value: st.size, format: (x) => `${num(x, 0)} cm`, onInput: (x) => { st.size = x; changed(st); } }));
      items.push(btnRow(createButton({ labelKey: 'ctl.prob1', onClick: () => { Object.assign(st, { mode: 'shadow', shape: 'square', size: 10, so: 20, se: 60 }); buildTab(); } }), resetBtn(tab)));
    } else if (st.mode === 'cards') {
      items.push(btnRow(createButton({ labelKey: 'ctl.align', onClick: () => { st.cards = [0, 0, 0]; changed(st); } }),
        createButton({ labelKey: 'ctl.shuffle', onClick: () => { st.cards = st.cards.map(() => Math.round((Math.random() - 0.5) * 70)); changed(st); } }), resetBtn(tab)));
    } else {
      items.push(slider({ labelKey: 'ctl.depth', min: 20, max: 60, step: 5, value: st.depth, format: (x) => `${num(x, 0)} cm`, onInput: (x) => { st.depth = x; changed(st); } }));
      items.push(btnRow(createButton({ labelKey: 'ctl.prob2', onClick: () => { Object.assign(st, { d: 6, depth: 40 }); buildTab(); } }), resetBtn(tab)));
    }
    items.push(hintP(`hint.${st.mode}Ctl`));
  } else if (tab === 'beams') {
    items.push(seg('ctl.beam', [['divergent', 'beam.divergent'], ['convergent', 'beam.convergent'], ['parallel', 'beam.parallel']], st.mode, (v) => { st.mode = v; st.screen = v === 'convergent' ? 470 : 470; changed(st); buildTab(); }));
    items.push(slider({ labelKey: st.mode === 'divergent' ? 'ctl.diaph' : 'ctl.width', min: 10, max: 60, step: 2, value: st.open, format: (x) => `${num((x / 10) * 2, 1)} cm`, onInput: (x) => { st.open = x; changed(st); } }));
    items.push(btnRow(resetBtn(tab)));
    items.push(hintP('hint.beamsCtl'));
  } else if (tab === 'images') {
    items.push(seg('ctl.image', [['real', 'img.real'], ['virtual', 'img.virtual']], st.mode, (v) => { st.mode = v; changed(st); buildTab(); }));
    items.push(seg('ctl.system', [['box', 'sys.box'], ['ex', st.mode === 'real' ? 'sys.magnifier' : 'sys.mirror']], st.example ? 'ex' : 'box', (v) => { st.example = v === 'ex'; changed(st); }));
    if (st.mode === 'virtual') items.push(onOff('ctl.ext', st.ext, (v) => { st.ext = v; requestDraw(); }));
    items.push(btnRow(resetBtn(tab)));
    items.push(hintP(st.mode === 'real' ? 'hint.realCtl' : 'hint.virtualCtl'));
  } else {
    items.push(seg('ctl.eclipse', [['solar', 'ecl.solar'], ['lunar', 'ecl.lunar']], st.mode, (v) => { st.mode = v; changed(st); }));
    items.push(btnRow(resetBtn(tab)));
    items.push(hintP('hint.eclCtl'));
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
// Multiple-choice question: options [value, labelKey]; correct value.
function choiceQ(st, key, promptKey, options, correct) {
  const done = st.choice[key];
  const row = el('div', { class: 'btn-row', style: 'flex-wrap:wrap;margin-top:4px' }, options.map(([v, k]) => {
    const b = createButton({
      labelKey: k, variant: done === v ? (v === correct ? 'primary' : 'ghost') : 'ghost',
      onClick: () => { st.choice[key] = v; st.fb = v === correct ? { type: 'good', key: 'fb.ok' } : { type: 'bad', key: 'fb.wrongChoice' }; ui.sig = null; updateMeasures(); },
    });
    if (done === v) b.style.outline = `2px solid ${v === correct ? '#1f8a4c' : '#c0392b'}`;
    return b;
  }));
  const mark = done ? (done === correct ? ' ✓' : ' ✗') : '';
  return el('div', { style: 'margin-top:10px' }, [el('div', { style: 'font-weight:600;font-size:0.92rem' }, t(promptKey) + mark), row]);
}

function updateMeasures() {
  if (!shell || !ui.dl) return;
  const tab = shell.tab, st = cur();
  const rows = [];
  let tableBuilder = null;
  if (tab === 'rectilinear') {
    if (st.mode === 'shadow' || st.mode === 'hole') {
      rows.push([st.mode === 'hole' ? t('m.holeD') : t('m.size'), `${num(st.size, 0)} cm`], ['SO', `${num(st.so, 0)} cm`], ['SE', `${num(st.se, 0)} cm`]);
      const key = `${st.mode}${st.size}_${st.so}_${st.se}`;
      tableBuilder = () => [qTable(st, [[key, t(st.mode === 'hole' ? 'row.lit' : 'row.shadow'), shadowSize(st), 1, 0.15]]), h3('tbl.book'), qTable(st, [['p1', t('row.p1'), 30, 0, 0.01]])];
    } else if (st.mode === 'cards') {
      rows.push([t('m.flame'), t(cardsBeam(st).sees ? 'yes' : 'no')]);
      tableBuilder = () => [choiceQ(st, 'cards', 'q.cards', [['line', 'opt.line'], ['any', 'opt.any']], 'line')];
    } else {
      const g = phGeom(st);
      rows.push([t('m.H'), '1.8 m'], [t('m.D'), `${num(st.d, 1)} m`], [t('m.depth'), `${num(st.depth, 0)} cm`]);
      tableBuilder = () => [qTable(st, [[`h${st.d}_${st.depth}`, t('row.hImg'), g.hImg * 100, 1, 0.15]]), h3('tbl.book'), qTable(st, [['p2', t('row.p2'), 12, 0, 0.01]]),
        choiceQ(st, 'p2b', 'q.p2b', [['upright', 'opt.upright'], ['inverted', 'opt.inverted']], 'inverted')];
    }
  } else if (tab === 'beams') {
    const F = B.lensX + B.f;
    rows.push([t('m.screen'), st.mode === 'convergent' ? `${num((st.screen - B.lensX) / 10, 1)} cm ${t('m.fromLens')}` : '—']);
    if (st.mode === 'convergent') rows.push([t('m.F'), `${num(B.f / 10, 1)} cm ${t('m.fromLens')}`]);
    tableBuilder = () => {
      const q = [];
      if (st.mode === 'divergent') q.push(choiceQ(st, 'b1', 'q.beamHere', BEAM_OPTS, 'divergent'));
      else if (st.mode === 'parallel') q.push(choiceQ(st, 'b1', 'q.beamHere', BEAM_OPTS, 'parallel'));
      else {
        q.push(choiceQ(st, 'b1', 'q.beamLensF', BEAM_OPTS, 'convergent'));
        if (st.screen > F + 4) q.push(choiceQ(st, 'b2', 'q.beamFScreen', BEAM_OPTS, 'divergent'));
      }
      q.push(choiceQ(st, 'b6a', 'q.sixA', BEAM_OPTS, 'divergent'));
      return q;
    };
  } else if (tab === 'images') {
    const real = st.mode === 'real';
    rows.push([t('m.screen'), real && Math.abs(st.screen - IM.imgReal) < 4 ? t('lbl.pointImage') : t('m.spot')]);
    tableBuilder = () => {
      const q = [];
      if (!st.example) {
        q.push(choiceQ(st, `n_${st.mode}`, 'q.nature', [['real', 'img.real'], ['virtual', 'img.virtual']], st.mode));
        q.push(choiceQ(st, `beam_${st.mode}`, 'q.emergent', BEAM_OPTS, real ? 'convergent' : 'divergent'));
        q.push(choiceQ(st, `scr_${st.mode}`, 'q.screen', [['yes', 'yes'], ['no', 'no']], real ? 'yes' : 'no'));
      } else if (real) {
        q.push(choiceQ(st, 'q6obj', 'q.q6obj', [['sun', 'lbl.sun'], ['mag', 'lbl.magnifier'], ['spot', 'opt.spot']], 'sun'));
        q.push(choiceQ(st, 'q6sys', 'q.q6sys', [['sun', 'lbl.sun'], ['mag', 'lbl.magnifier'], ['spot', 'opt.spot']], 'mag'));
        q.push(choiceQ(st, 'q6img', 'q.q6img', [['real', 'img.real'], ['virtual', 'img.virtual']], 'real'));
      } else {
        q.push(choiceQ(st, 'q5', 'q.q5', [['real', 'img.real'], ['virtual', 'img.virtual']], 'virtual'));
      }
      return q;
    };
  } else {
    const ans = st.mode === 'solar' ? solarState(st) : lunarState(st);
    rows.push([t('m.where'), t(st.mode === 'solar' ? 'm.solarOrder' : 'm.lunarOrder')]);
    const key = st.mode === 'solar' ? `s${st.moonS}_${st.obs}` : `l${st.moonL}`;
    tableBuilder = () => [choiceQ(st, key, st.mode === 'solar' ? 'q.solar' : 'q.lunar', [['total', 'ecl.total'], ['partial', 'ecl.partial'], ['none', 'ecl.none']], ans)];
  }
  ui.dl.replaceChildren(...rows.flatMap(([k, val]) => [el('dt', {}, k), el('dd', {}, val)]));
  if (!st.fb) ui.status.hidden = true;
  else { ui.status.hidden = false; ui.status.className = `status ${st.fb.type || ''}`; ui.status.textContent = t(st.fb.key); }
  const sig = JSON.stringify([tab, st.mode, st.size, st.so, st.se, st.d, st.depth, st.example, st.screen > B.lensX + B.f + 4, st.choice, st.moonS, st.moonL, st.obs]) + (st.calc ? calcSig([st]) : '');
  if (sig !== ui.sig) { ui.sig = sig; ui.tables.replaceChildren(...(tableBuilder ? tableBuilder() : [])); }
}
const BEAM_OPTS = [['convergent', 'beam.convergentS'], ['divergent', 'beam.divergentS'], ['parallel', 'beam.parallelS']];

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
  initialTab: 'rectilinear',
  onTab: buildTab,
});
shell.start();

if (DEBUG) window.__sim = { get S() { return S; }, get tab() { return shell.tab; }, cardsBeam, solarState, lunarState };
