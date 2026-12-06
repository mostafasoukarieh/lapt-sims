// Sec 1 · Chapter 8 — Reflection and refraction of waves (wave fronts, reflection, refraction, index of refraction).
import strings from './strings.js';
import { initSim, DEBUG } from '../../../shared/sim-shell.js';
import { t, onLangChange } from '../../../shared/i18n.js';
import { num } from '../../../shared/format.js';
import { createButton, createSegmented, createSlider, el } from '../../../shared/controls.js';
import { setupCanvas, cssVar, onThemeChange, roundRect, font, arrow } from '../../../shared/draw.js';
import { createLoop } from '../../../shared/loop.js';
import { calcCell, calcSig } from '../../../shared/calc-cell.js';
import { label } from '../../../shared/figures.js';
import { lambdaCSS } from '../../../shared/wave-optics.js';
import {
  CREST, TROUGH, CREST_REFL, drawWater, clipTank, clipHalfPlane, mirror, frontCircle, frontLine, eachFront, drawRuler, rulerDrag,
} from '../../../shared/ripple-tank.js';

const W = 600, H = 440;
const TABS = ['fronts', 'reflection', 'refraction', 'index'];
const G = 9.8;
const TANK = { x: 30, y: 40, w: 540, h: 330 };
const K = 8;                 // px per cm on the water
const V = 24;                // cm/s: speed of the water waves (fronts and reflection tabs)
const SLOW = 4;              // slow motion ×4
const DIP_X = TANK.x + 40;   // rectilinear dipper
const RAY = '#d6332a';
const PLATE = 6;             // mm: thickness of the plate (Experiment 8.3)
const C_LIGHT = 3e8;
const LAMBDA0 = 589;         // nm, yellow light of sodium
const MEDIA = { water: 1.33, alcohol: 1.36, ruby: 1.54, flint: 1.65, diamond: 2.42, benzene: 1.5 };
const MEDIA_TINT = { water: 'rgba(80,150,230,0.22)', alcohol: 'rgba(150,190,240,0.2)', ruby: 'rgba(220,40,70,0.28)', flint: 'rgba(170,200,210,0.3)', diamond: 'rgba(200,230,255,0.35)', benzene: 'rgba(230,220,150,0.25)' };

const ruler = (x, y) => ({ x, y, ang: 0, lenCm: 25 });
function initialState(tab) {
  switch (tab) {
    case 'fronts': return { dipper: 'point', f: 8, strobe: false, rays: false, time: 0, ruler: ruler(60, 330), calc: {}, fb: null };
    case 'reflection': return { src: 'line', f: 8, theta: 30, strobe: false, rays: false, image: false, colored: true, time: 0, ruler: ruler(60, 330), calc: {}, fb: null };
    case 'refraction': return { f: 6, alpha: 30, cover: 2, strobe: false, rays: false, time: 0, ruler: ruler(60, 330), calc: {}, fb: null };
    case 'index': return { medium: 'water', time: 0, calc: {}, fb: null };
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
function hint(ctx, text) { label(ctx, text, W / 2, H - 20, { size: 13, weight: 600, color: cssVar('--muted') }); }
function tag(ctx, s, x, y, color = cssVar('--text'), size = 14, align = 'center', weight = 800) {
  ctx.fillStyle = color; ctx.font = font(size, weight); ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.fillText(s, x, y);
}
function ray(ctx, x1, y1, x2, y2, color = RAY) {
  if (Math.hypot(x2 - x1, y2 - y1) < 2) return;
  ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
  arrow(ctx, x1, y1, (x1 + x2) / 2, (y1 + y2) / 2, 9);
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
}
const add = (P, d, s) => [P[0] + d[0] * s, P[1] + d[1] * s];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1];
const width = (lamPx) => Math.max(2, lamPx * 0.22);
function strobeBanner(ctx) {
  const { x, y, w, h } = TANK;
  ctx.fillStyle = 'rgba(0,0,0,0.6)'; roundRect(ctx, x + w / 2 - 170, y + h - 34, 340, 26, 8); ctx.fill();
  tag(ctx, t('lbl.strobe'), x + w / 2, y + h - 21, '#ffffff', 13);
}
function dipper(ctx, src) {
  ctx.fillStyle = '#5b6570';
  if (src) { ctx.beginPath(); ctx.arc(src[0], src[1], 6, 0, Math.PI * 2); ctx.fill(); }
  else ctx.fillRect(DIP_X - 8, TANK.y + 10, 8, TANK.h - 20);
}

/* ================================================================
   Tab 1 — Wave fronts and rays (8.1)
   ================================================================ */
const SRC_FRONTS = [TANK.x + 230, TANK.y + TANK.h / 2];
function drawFronts(ctx, st) {
  board(ctx);
  ctx.save(); clipTank(ctx, TANK); drawWater(ctx, TANK);
  const lam = (V / st.f) * K, vpx = V * K;
  const src = st.dipper === 'point' ? SRC_FRONTS : null;
  eachFront(st.time, st.f, (tau, crest) => {
    const r = vpx * tau;
    if (src) frontCircle(ctx, src, r, crest ? CREST : TROUGH, width(lam));
    else frontLine(ctx, [DIP_X + r, 0], [0, 1], crest ? CREST : TROUGH, width(lam));
  });
  dipper(ctx, src);
  const reach = vpx * st.time;
  if (st.rays) {
    if (src) for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4 + Math.PI / 8, R = Math.min(reach, 190);
      if (R > 40) ray(ctx, src[0] + 20 * Math.cos(a), src[1] + 20 * Math.sin(a), src[0] + R * Math.cos(a), src[1] + R * Math.sin(a));
    }
    else for (const yy of [-110, -40, 40, 110]) { const R = Math.min(reach, 440); if (R > 40) ray(ctx, DIP_X + 10, TANK.y + TANK.h / 2 + yy, DIP_X + R, TANK.y + TANK.h / 2 + yy); }
  }
  ctx.restore();
  drawRuler(ctx, st.ruler, K);
  if (st.strobe) strobeBanner(ctx);
  hint(ctx, t('hint.ruler'));
}

/* ================================================================
   Tab 2 — Reflection on a plane obstacle (Experiments 8.1–8.2, Problems 1–2)
   ================================================================ */
const B_REFL = [TANK.x + 330, TANK.y + TANK.h / 2];
const D_SRC = 144; // px = 18 cm from S to the obstacle when it is perpendicular to SB
function reflGeom(st) {
  const th = (st.theta * Math.PI) / 180;
  const n = [Math.cos(th), -Math.sin(th)], tb = [Math.sin(th), Math.cos(th)];
  const Sp = [B_REFL[0] - D_SRC, B_REFL[1]];
  return { n, tb, S: Sp, S2: mirror(Sp, B_REFL, n), dS: Math.abs(dot([Sp[0] - B_REFL[0], Sp[1] - B_REFL[1]], n)) / K };
}
const mirrorVec = (v, n) => { const d = dot(v, n); return [v[0] - 2 * d * n[0], v[1] - 2 * d * n[1]]; };
function drawReflection(ctx, st) {
  board(ctx);
  const g = reflGeom(st), lam = (V / st.f) * K, vpx = V * K, wd = width(lam);
  const point = st.src === 'point';
  ctx.save(); clipTank(ctx, TANK); drawWater(ctx, TANK);
  ctx.save(); clipHalfPlane(ctx, B_REFL, g.n, -1);
  eachFront(st.time, st.f, (tau, crest) => {
    if (st.colored && !crest) return;   // coloured view: crests only, easier to follow
    const r = vpx * tau;
    const col = crest ? CREST : TROUGH, colR = crest ? (st.colored ? CREST_REFL : CREST) : TROUGH;
    if (point) { frontCircle(ctx, g.S, r, col, wd); frontCircle(ctx, g.S2, r, colR, wd); }
    else {
      const P = [DIP_X + r, B_REFL[1]];
      frontLine(ctx, P, [0, 1], col, wd);
      frontLine(ctx, mirror(P, B_REFL, g.n), mirrorVec([0, 1], g.n), colR, wd);
    }
  });
  ctx.restore();
  dipper(ctx, point ? g.S : null);
  // obstacle
  const b1 = add(B_REFL, g.tb, -260), b2 = add(B_REFL, g.tb, 260);
  ctx.strokeStyle = '#3d4550'; ctx.lineWidth = 7; ctx.lineCap = 'butt';
  ctx.beginPath(); ctx.moveTo(...b1); ctx.lineTo(...b2); ctx.stroke();
  // rays
  if (st.rays) {
    const rd = mirrorVec([1, 0], g.n);
    if (!point) for (const yy of [-70, 70]) {
      const s = yy / g.tb[1], Hh = add(B_REFL, g.tb, s);
      ray(ctx, DIP_X + 14, Hh[1], Hh[0], Hh[1]);
      ray(ctx, Hh[0], Hh[1], Hh[0] + rd[0] * 130, Hh[1] + rd[1] * 130);
    }
    else for (const s of [-80, 80]) {
      const Hh = add(B_REFL, g.tb, s);
      const u = [Hh[0] - g.S2[0], Hh[1] - g.S2[1]], L = Math.hypot(...u);
      ray(ctx, g.S[0], g.S[1], Hh[0], Hh[1]);
      ray(ctx, Hh[0], Hh[1], Hh[0] + (u[0] / L) * 120, Hh[1] + (u[1] / L) * 120);
    }
  }
  ctx.restore();
  // S and S'
  if (point) {
    tag(ctx, 'S', g.S[0] - 4, g.S[1] - 16, cssVar('--text'), 15);
    if (st.image) {
      const foot = mirror(g.S, B_REFL, g.n).map((c, i) => (c + g.S[i]) / 2);
      ctx.setLineDash([6, 5]); ctx.strokeStyle = cssVar('--text'); ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(...g.S); ctx.lineTo(...g.S2); ctx.stroke(); ctx.setLineDash([]);
      // right angle mark at the foot
      const a = add(foot, g.n, -10), b = add(add(foot, g.n, -10), g.tb, 10), c = add(foot, g.tb, 10);
      ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.lineTo(...c); ctx.stroke();
      ctx.fillStyle = '#e07b00'; ctx.beginPath(); ctx.arc(g.S2[0], g.S2[1], 6, 0, Math.PI * 2); ctx.fill();
      tag(ctx, "S'", g.S2[0] + 4, g.S2[1] - 16, '#e07b00', 15);
    }
  }
  tag(ctx, 'X', ...add(add(B_REFL, g.tb, 150), g.n, 16), cssVar('--text'), 14);
  tag(ctx, 'Y', ...add(add(B_REFL, g.tb, -150), g.n, 16), cssVar('--text'), 14);
  if (st.colored) {
    label(ctx, t('lbl.incident'), TANK.x + 14, TANK.y + 18, { size: 12, weight: 700, align: 'left' });
    label(ctx, t('lbl.reflected'), TANK.x + 14, TANK.y + 36, { size: 12, weight: 700, align: 'left', color: '#c86a00' });
  }
  drawRuler(ctx, st.ruler, K);
  if (st.strobe) strobeBanner(ctx);
  hint(ctx, t('hint.ruler'));
}

/* ================================================================
   Tab 3 — Refraction: deep and shallow water (Experiment 8.3, Problem 3)
   ================================================================ */
const B_REFR = [TANK.x + 250, TANK.y + TANK.h / 2];
const speedCm = (hmm) => Math.sqrt((G * hmm) / 1000) * 100;     // v = √(g h) for shallow water
function refrGeom(st) {
  const al = (st.alpha * Math.PI) / 180;
  const n = [Math.cos(al), -Math.sin(al)], tb = [Math.sin(al), Math.cos(al)];
  const v1 = speedCm(PLATE + st.cover), v2 = speedCm(st.cover);
  const s2 = (v2 / v1) * Math.sin(al), c2 = Math.sqrt(1 - s2 * s2);
  const k2 = [c2 * n[0] + s2 * tb[0], c2 * n[1] + s2 * tb[1]];
  return { n, tb, v1, v2, k2 };
}
function drawRefraction(ctx, st) {
  board(ctx);
  const g = refrGeom(st);
  const v1px = g.v1 * K, v2px = g.v2 * K, l1 = v1px / st.f, l2 = v2px / st.f;
  const tauB = (B_REFR[0] - DIP_X) / v1px;
  ctx.save(); clipTank(ctx, TANK); drawWater(ctx, TANK);
  // the plate under the shallow water
  ctx.save(); clipHalfPlane(ctx, B_REFR, g.n, 1);
  ctx.fillStyle = 'rgba(225, 240, 248, 0.55)'; ctx.fillRect(TANK.x, TANK.y, TANK.w, TANK.h);
  eachFront(st.time, st.f, (tau, crest) => {
    frontLine(ctx, add(B_REFR, g.k2, v2px * (tau - tauB)), [-g.k2[1], g.k2[0]], crest ? CREST : TROUGH, width(l2));
  });
  ctx.restore();
  ctx.save(); clipHalfPlane(ctx, B_REFR, g.n, -1);
  eachFront(st.time, st.f, (tau, crest) => frontLine(ctx, [DIP_X + v1px * tau, 0], [0, 1], crest ? CREST : TROUGH, width(l1)));
  ctx.restore();
  dipper(ctx, null);
  // edge PQ of the plate
  ctx.strokeStyle = 'rgba(40,60,80,0.8)'; ctx.lineWidth = 2;
  const p1 = add(B_REFR, g.tb, 260), p2 = add(B_REFR, g.tb, -260);
  ctx.beginPath(); ctx.moveTo(...p1); ctx.lineTo(...p2); ctx.stroke();
  if (st.rays) {
    const yr = B_REFR[1];
    ray(ctx, DIP_X + 14, yr, B_REFR[0], yr);
    ray(ctx, B_REFR[0], B_REFR[1], B_REFR[0] + g.k2[0] * 170, B_REFR[1] + g.k2[1] * 170);
  }
  ctx.restore();
  const ext = (TANK.h / 2 - 22) / g.tb[1];
  tag(ctx, 'P', ...add(add(B_REFR, g.tb, ext), g.n, 14), cssVar('--text'), 14);
  tag(ctx, 'Q', ...add(add(B_REFR, g.tb, -ext), g.n, 14), cssVar('--text'), 14);
  label(ctx, t('lbl.deep'), TANK.x + 120, TANK.y + 18, { size: 12, weight: 700 });
  label(ctx, t('lbl.shallow'), TANK.x + TANK.w - 100, TANK.y + 18, { size: 12, weight: 700 });
  drawRuler(ctx, st.ruler, K);
  if (st.strobe) strobeBanner(ctx);
  hint(ctx, t('hint.ruler'));
}

/* ================================================================
   Tab 4 — Index of refraction of light (8.4, Table 8.1, Example 8.1)
   ================================================================ */
const IX = { x0: 40, xb: 300, x1: 560, y: 190, A: 46, lam: 90, fAnim: 0.6 };
function drawIndex(ctx, st) {
  board(ctx);
  const n = MEDIA[st.medium];
  const l2 = IX.lam / n;
  // medium block
  ctx.fillStyle = MEDIA_TINT[st.medium]; roundRect(ctx, IX.xb, 50, IX.x1 - IX.xb + 10, 290, 10); ctx.fill();
  ctx.strokeStyle = cssVar('--muted'); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(IX.xb, 50); ctx.lineTo(IX.xb, 340); ctx.stroke();
  tag(ctx, t('lbl.air'), (IX.x0 + IX.xb) / 2, 68, cssVar('--text'), 15);
  tag(ctx, t(`medium.${st.medium}`), (IX.xb + IX.x1) / 2, 68, cssVar('--text'), 15);
  const phase = (x) => (x < IX.xb ? (x - IX.x0) / IX.lam : (IX.xb - IX.x0) / IX.lam + (x - IX.xb) / l2);
  const yAt = (x) => IX.y - IX.A * Math.sin(2 * Math.PI * (IX.fAnim * st.time - phase(x)));
  const front = IX.x0 + Math.min(IX.fAnim * st.time * IX.lam, IX.xb - IX.x0) + Math.max(0, IX.fAnim * st.time * IX.lam - (IX.xb - IX.x0)) / n;
  ctx.strokeStyle = cssVar('--muted'); ctx.setLineDash([4, 4]); ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(IX.x0, IX.y); ctx.lineTo(IX.x1, IX.y); ctx.stroke(); ctx.setLineDash([]);
  ctx.strokeStyle = lambdaCSS(LAMBDA0); ctx.lineWidth = 3.5; ctx.beginPath();
  for (let x = IX.x0; x <= Math.min(front, IX.x1); x += 2) { if (x === IX.x0) ctx.moveTo(x, yAt(x)); else ctx.lineTo(x, yAt(x)); }
  ctx.stroke();
  // two points of the wave oscillate with the same frequency
  for (const x of [170, 430]) if (front > x) {
    ctx.fillStyle = '#d6332a'; ctx.beginPath(); ctx.arc(x, yAt(x), 6, 0, Math.PI * 2); ctx.fill();
  }
  // wavelength markers between consecutive crests (picture at the instant)
  const lamBar = (xa, L, txt, y) => {
    ctx.strokeStyle = cssVar('--text'); ctx.fillStyle = cssVar('--text'); ctx.lineWidth = 1.5;
    arrow(ctx, xa + L / 2, y, xa, y, 6); arrow(ctx, xa + L / 2, y, xa + L, y, 6);
    tag(ctx, txt, xa + L / 2, y + 16, cssVar('--text'), 14);
  };
  lamBar(80, IX.lam, 'λ₁', IX.y + 74);
  if (front > IX.xb + l2 + 30) lamBar(IX.xb + 30, l2, 'λ₂', IX.y + 74);
  // Figure 8.10 summary
  tag(ctx, `c  ·  λ₁  ·  f`, (IX.x0 + IX.xb) / 2, 310, cssVar('--text'), 15, 'center', 700);
  tag(ctx, `v  ·  λ₂  ·  f`, (IX.xb + IX.x1) / 2, 310, cssVar('--text'), 15, 'center', 700);
  tag(ctx, t('lbl.magnified'), W / 2, 365, cssVar('--muted'), 12, 'center', 600);
  hint(ctx, t('hint.index'));
}

function draw() {
  if (!shell) return;
  const ctx = view.begin();
  const st = cur();
  switch (shell.tab) {
    case 'fronts': drawFronts(ctx, st); break;
    case 'reflection': drawReflection(ctx, st); break;
    case 'refraction': drawRefraction(ctx, st); break;
    case 'index': drawIndex(ctx, st); break;
    default: break;
  }
}
const loop = createLoop({
  dt: 1 / 60,
  step(dt) {
    if (!shell) return false;
    const st = cur();
    if (shell.tab === 'index') { st.time += dt; return true; }
    if (!st.strobe) st.time += dt / SLOW;
    return true;
  },
  render() { draw(); },
});
const drag = rulerDrag(() => cur().ruler, K, { x0: 10, x1: W - 40, y0: 10, y1: H - 40 });
canvas.addEventListener('pointerdown', (ev) => {
  if (!cur().ruler) return;
  if (drag.down(view.toLogical(ev))) { ev.preventDefault(); canvas.setPointerCapture(ev.pointerId); }
});
canvas.addEventListener('pointermove', (ev) => { if (drag.move(view.toLogical(ev))) requestDraw(); });
canvas.addEventListener('pointerup', () => drag.up());
canvas.addEventListener('pointercancel', () => drag.up());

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
const restartBtn = (st) => createButton({ labelKey: 'ctl.restart', onClick: () => { st.time = 0; } });
const th = (c) => el('th', { class: 'keep-case' }, c);
const td = (c) => el('td', { class: 'keep-case' }, c);
const h3 = (key) => el('h3', { style: 'margin:14px 0 0;font-size:0.95rem' }, t(key));
const slider = (o) => createSlider(o).root;
const changed = (st) => { st.calc = {}; st.fb = null; ui.sig = null; updateMeasures(); };
const fSlider = (st, min, max) => slider({ labelKey: 'ctl.f', min, max, step: 1, value: st.f, format: (x) => `${num(x, 0)} Hz`, onInput: (x) => { st.f = x; st.time = 0; changed(st); } });
const strobeSeg = (st) => seg('ctl.strobe', [['off', 'opt.off'], ['on', 'strobe.on']], st.strobe ? 'on' : 'off', (v) => { st.strobe = v === 'on'; });

function build() {
  const tab = shell.tab, st = cur();
  const items = [];
  if (tab === 'fronts') {
    items.push(seg('ctl.dipper', [['point', 'dipper.point'], ['line', 'dipper.line']], st.dipper, (v) => { st.dipper = v; st.time = 0; }));
    items.push(fSlider(st, 4, 16));
    items.push(onOff('ctl.rays', st.rays, (v) => { st.rays = v; }));
    items.push(strobeSeg(st));
    items.push(btnRow(restartBtn(st), resetBtn(tab)));
    items.push(hintP('hint.frontsCtl'));
  } else if (tab === 'reflection') {
    items.push(seg('ctl.src', [['line', 'dipper.line'], ['point', 'dipper.point']], st.src, (v) => { st.src = v; st.time = 0; changed(st); buildTab(); }));
    items.push(slider({ labelKey: 'ctl.theta', min: 0, max: 50, step: 5, value: st.theta, format: (x) => `${num(x, 0)}°`, onInput: (x) => { st.theta = x; changed(st); } }));
    items.push(fSlider(st, 4, 16));
    if (st.src === 'point') items.push(onOff('ctl.image', st.image, (v) => { st.image = v; }));
    items.push(onOff('ctl.colored', st.colored, (v) => { st.colored = v; }));
    items.push(onOff('ctl.rays', st.rays, (v) => { st.rays = v; }));
    items.push(strobeSeg(st));
    items.push(btnRow(
      createButton({ labelKey: 'ctl.fig813', onClick: () => { Object.assign(st, { src: 'point', theta: 0, f: 8, image: false, colored: false, rays: true, time: 0 }); changed(st); buildTab(); } }),
      restartBtn(st), resetBtn(tab)));
    items.push(hintP(st.src === 'point' ? 'hint.reflPointCtl' : 'hint.reflLineCtl'));
  } else if (tab === 'refraction') {
    items.push(slider({ labelKey: 'ctl.alpha', min: 0, max: 60, step: 5, value: st.alpha, format: (x) => `${num(x, 0)}°`, onInput: (x) => { st.alpha = x; changed(st); } }));
    items.push(seg('ctl.cover', [[1, 'cover.1'], [2, 'cover.2'], [3, 'cover.3']], st.cover, (v) => { st.cover = Number(v); st.time = 0; changed(st); }));
    items.push(fSlider(st, 4, 10));
    items.push(onOff('ctl.rays', st.rays, (v) => { st.rays = v; }));
    items.push(strobeSeg(st));
    items.push(btnRow(restartBtn(st), resetBtn(tab)));
    items.push(hintP('hint.refrCtl'));
  } else {
    items.push(seg('ctl.medium', Object.keys(MEDIA).map((m) => [m, `medium.${m}`]), st.medium, (v) => { st.medium = v; st.time = 0; changed(st); }));
    items.push(btnRow(restartBtn(st), resetBtn(tab)));
    items.push(hintP('hint.indexCtl'));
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
const lamTol = (v) => Math.max(0.12, v * 0.06);

function updateMeasures() {
  if (!shell || !ui.dl) return;
  const tab = shell.tab, st = cur();
  const rows = [];
  let tableBuilder = null;
  if (tab === 'fronts') {
    rows.push(['f', `${num(st.f, 0)} Hz`]);
    const lam = V / st.f;
    tableBuilder = () => [qTable(st, [
      [`l${st.f}`, t('row.lam'), lam, 1, lamTol(lam)],
      [`v${st.f}`, t('row.v'), V, 0, 1.5],
      ['ang', t('row.angle'), 90, 0, 0.5],
    ])];
  } else if (tab === 'reflection') {
    rows.push(['f', `${num(st.f, 0)} Hz`]);
    const lam = V / st.f, g = reflGeom(st);
    const q = [
      [`li${st.f}`, t('row.lamInc'), lam, 1, lamTol(lam)],
      [`lr${st.f}`, t('row.lamRefl'), lam, 1, lamTol(lam)],
      [`vr${st.f}`, t('row.vRefl'), V, 0, 1.5],
    ];
    if (st.src === 'point') q.push([`dS${st.theta}`, t('row.dS'), g.dS, 1, 0.3], [`dS2${st.theta}`, t('row.dS2'), g.dS, 1, 0.3]);
    tableBuilder = () => [qTable(st, q), h3('tbl.book'), qTable(st, [
      ['p1c', t('row.p1c'), 2, 0, 0.01],
      ['p2a', t('row.p2a'), 5, 0, 0.01],
      ['p2l', t('row.p2l'), 10, 0, 0.01], ['p2f', t('row.p2f'), 5, 0, 0.01], ['p2v', t('row.p2v'), 0.5, 1, 0.01],
    ])];
  } else if (tab === 'refraction') {
    rows.push(['f', `${num(st.f, 0)} Hz`], [t('m.deep'), `${num(PLATE + st.cover, 0)} mm`], [t('m.shallow'), `${num(st.cover, 0)} mm`]);
    const g = refrGeom(st), l1 = g.v1 / st.f, l2 = g.v2 / st.f;
    const key = `${st.f}_${st.cover}`;
    tableBuilder = () => [qTable(st, [
      [`l1${key}`, t('row.lam1'), l1, 1, lamTol(l1)],
      [`l2${key}`, t('row.lam2'), l2, 1, lamTol(l2)],
      [`v1${key}`, t('row.v1'), g.v1, 0, Math.max(1, g.v1 * 0.06)],
      [`v2${key}`, t('row.v2'), g.v2, 0, Math.max(1, g.v2 * 0.06)],
    ]), h3('tbl.book'), qTable(st, [['p3', t('row.p3'), 16, 0, 0.01]])];
  } else {
    const n = MEDIA[st.medium], benz = st.medium === 'benzene';
    rows.push(['c', '3 × 10⁸ m/s'], ['λ₁', `${LAMBDA0} nm`]);
    if (benz) rows.push(['v', '200 000 km/s']); else rows.push(['n', num(n, 2)]);
    const m = st.medium;
    const q = benz ? [[`n_${m}`, t('row.nEx81'), 1.5, 1, 0.01]] : [[`v_${m}`, t('row.vMed'), C_LIGHT / n / 1e8, 2, 0.011]];
    q.push([`l_${m}`, t('row.lamMed'), LAMBDA0 / n, 0, 1.5], [`f_${m}`, t('row.fMed'), C_LIGHT / (LAMBDA0 * 1e-9) / 1e14, 2, 0.011]);
    tableBuilder = () => [qTable(st, q), h3('tbl.book'), qTable(st, [
      ['p4', t('row.p4'), 1.95, 2, 0.011], ['p5', t('row.p5'), 2.42, 2, 0.011], ['p6', t('row.p6'), 2.25, 2, 0.011],
      ['p7a', t('row.p7a'), 4.55, 2, 0.011], ['p7b', t('row.p7b'), 4.55, 2, 0.011],
    ])];
  }
  ui.dl.replaceChildren(...rows.flatMap(([k, val]) => [el('dt', {}, k), el('dd', {}, val)]));
  if (!st.fb) ui.status.hidden = true;
  else { ui.status.hidden = false; ui.status.className = `status ${st.fb.type || ''}`; ui.status.textContent = t(st.fb.key); }
  const sig = JSON.stringify([tab, st.f, st.src, st.theta, st.cover, st.medium]) + calcSig([st]);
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
  initialTab: 'fronts',
  onTab: buildTab,
});
shell.start();

if (DEBUG) window.__sim = { get S() { return S; }, get tab() { return shell.tab; }, refrGeom, reflGeom };
