// Sec 2 S — Chapter 17: magnets, magnetic field vector, lines and spectra, superposition, uniform field, terrestrial field.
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

const TAU2 = 2 * Math.PI, DEG = Math.PI / 180;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const hyp = Math.hypot;
const r2 = (x) => Math.round(x * 100) / 100;
const KM = 12000; // field model → mT (chosen)

/* ================================================================
   Pole model
   ================================================================ */
function fieldAt(poles, x, y) {
  let bx = 0, by = 0;
  for (const p of poles) { const dx = x - p.x, dy = y - p.y, d2 = dx * dx + dy * dy + 40, k = p.q / (d2 * Math.sqrt(d2)); bx += k * dx; by += k * dy; }
  return [bx, by];
}
function barP(x, y, a, L, q = 1) { const c = Math.cos(a), s = Math.sin(a), h = L / 2 - 8; return [{ x: x + c * h, y: y + s * h, q }, { x: x - c * h, y: y - s * h, q: -q }]; }
// U-shape magnet opening to the right; the inner faces of the two arms near their ends are the poles (N on the upper arm)
const UM = { x: 140, y: 200, arm: 300, gap: 120, th: 46 };
function uPoles(q = 1) {
  const out = [], n = 16, x0 = UM.x + UM.arm - 110, x1 = UM.x + UM.arm - 6;
  for (let i = 0; i < n; i++) { const x = x0 + ((x1 - x0) * i) / (n - 1); out.push({ x, y: UM.y - UM.gap / 2, q: q / n * 4 }, { x, y: UM.y + UM.gap / 2, q: -q / n * 4 }); }
  return out;
}
function drawU(ctx) {
  const { x, y, arm, gap, th } = UM;
  ctx.fillStyle = cssVar('--metal'); ctx.fillRect(x - th, y - gap / 2 - th, th, gap + 2 * th);
  ctx.fillStyle = cssVar('--mag-n'); ctx.fillRect(x, y - gap / 2 - th, arm, th);
  ctx.fillStyle = cssVar('--mag-s'); ctx.fillRect(x, y + gap / 2, arm, th);
  ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 1.2; ctx.strokeRect(x - th, y - gap / 2 - th, arm + th, gap + 2 * th);
  label(ctx, 'N', x + arm - 18, y - gap / 2 - th / 2, { size: 16, weight: 800, color: '#fff', halo: false }); label(ctx, 'S', x + arm - 18, y + gap / 2 + th / 2, { size: 16, weight: 800, color: '#fff', halo: false });
}
function insideU(px, py) { const { x, y, arm, gap, th } = UM; return (px > x - th && px < x + arm && ((py > y - gap / 2 - th && py < y - gap / 2) || (py > y + gap / 2 && py < y + gap / 2 + th))) || (px > x - th && px < x && py > y - gap / 2 - th && py < y + gap / 2 + th); }
function traceLines(poles, starts, box, inside) {
  const lines = [];
  for (const [sx, sy] of starts) {
    let x = sx, y = sy; const pts = [[x, y]];
    for (let i = 0; i < 700; i++) {
      const [bx, by] = fieldAt(poles, x, y), L = hyp(bx, by); if (!L) break;
      x += (3 * bx) / L; y += (3 * by) / L; pts.push([x, y]);
      if (x < box[0] || x > box[2] || y < box[1] || y > box[3]) break;
      if (poles.some((p) => p.q < 0 && hyp(x - p.x, y - p.y) < 7) || (inside && inside(x, y) && i > 3)) break;
    }
    lines.push(pts);
  }
  return lines;
}
function drawLines(ctx, lines, color = 'rgba(224,123,0,0.7)') {
  ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = 1.4;
  for (const pts of lines) {
    if (pts.length < 4) continue;
    ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke();
    const k = Math.floor(pts.length / 2), [x1, y1] = pts[k], [x2, y2] = pts[k + 1], L = hyp(x2 - x1, y2 - y1) || 1, ux = (x2 - x1) / L, uy = (y2 - y1) / L;
    ctx.beginPath(); ctx.moveTo(x1 + ux * 6, y1 + uy * 6); ctx.lineTo(x1 - ux * 4 - uy * 4, y1 - uy * 4 + ux * 4); ctx.lineTo(x1 - ux * 4 + uy * 4, y1 - uy * 4 - ux * 4); ctx.closePath(); ctx.fill();
  }
}
function seeded(n) { let s = n; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; }
function makeFilings(poles, inside, n = 1100, box = [20, 20, 580, 380]) {
  const rnd = seeded(4242), out = [];
  let guard = 0;
  while (out.length < n && guard++ < 40000) {
    const x = box[0] + rnd() * (box[2] - box[0]), y = box[1] + rnd() * (box[3] - box[1]);
    if (inside(x, y)) continue;
    const [bx, by] = fieldAt(poles, x, y), B = hyp(bx, by);
    if (rnd() > Math.min(1, Math.sqrt(B * 900))) continue;
    out.push([x, y, Math.atan2(by, bx)]);
  }
  return out;
}
function drawFilings(ctx, f) {
  ctx.strokeStyle = cssVar('--text'); ctx.globalAlpha = 0.55; ctx.lineWidth = 1.4; ctx.beginPath();
  for (const [x, y, a] of f) { const c = Math.cos(a) * 3.5, s = Math.sin(a) * 3.5; ctx.moveTo(x - c, y - s); ctx.lineTo(x + c, y + s); }
  ctx.stroke(); ctx.globalAlpha = 1;
}

/* ================================================================
   State
   ================================================================ */
function initialState(tab) {
  switch (tab) {
    case 'magnets': return { sc: 'forms', sprinkled: false, ang: 1.2, w: 0, x2: 430, flip: false, pieces: 1, mat: 'Fe', ox: 520, rows: [], fb: null };
    case 'field': return { sc: 'bar', mx: 330, my: 110, show: { lines: true, filings: false, map: false, B: true }, rows: [], fb: null };
    case 'superpos': return { sc: 'fig1714', on1: true, on2: true, m1: { x: 120, y: 150 }, m2: { x: 300, y: 300 }, cs: 'a', rows: [], fb: null };
    case 'uniform': return { sc: 'uU', px: 390, py: 200, Bu: 50, show: { lines: true, filings: false }, rows: [], fb: null };
    default: return { sc: 'globe', lat: 33, Bp: 20, rows: [], fb: null };
  }
}
const TABS = ['magnets', 'field', 'superpos', 'uniform', 'earth'];
let S = Object.fromEntries(TABS.map((k) => [k, initialState(k)]));

/* ================================================================
   Canvas and loop
   ================================================================ */
const HEIGHTS = { magnets: 360, field: 400, superpos: 400, uniform: 400, earth: 400 };
let shell;
let drawQueued = false;
let now = 0;
const canvas = document.getElementById('stage');
canvas.style.touchAction = 'none';
const view = setupCanvas(canvas, { width: 600, height: 380, maxHeightVh: () => (window.innerWidth < 880 ? 50 : 74), onResize: () => requestDraw() });
function requestDraw() { if (drawQueued) return; drawQueued = true; requestAnimationFrame(() => { drawQueued = false; draw(); }); }
onThemeChange(() => requestDraw());
const MAGNETIC = ['Fe', 'Co', 'Ni', 'Mn', 'Gd'];
const loop = createLoop({
  step(dt) {
    now += dt;
    if (!shell) return false;
    const st = S[shell.tab];
    if (shell.tab === 'magnets') {
      if (st.sc === 'north') { st.w += (-6 * Math.sin(st.ang) - 0.8 * st.w) * dt; st.ang += st.w * dt; }
      if (st.sc === 'mat') { const tgt = MAGNETIC.includes(st.mat) ? 345 : 520; st.ox += (tgt - st.ox) * Math.min(1, dt * (MAGNETIC.includes(st.mat) ? 3 : 6)); }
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
function vec(ctx, x, y, dx, dy, color, name, width = 2.6) {
  if (hyp(dx, dy) < 2) return;
  ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = width; arrow(ctx, x, y, x + dx, y + dy, 9);
  if (name) { const L = hyp(dx, dy); note(ctx, name, x + dx + (dx / L) * 14, y + dy + (dy / L) * 14, 'center', 12, color, 800); }
}
const dashed = (ctx, x1, y1, x2, y2, c = cssVar('--muted')) => { ctx.strokeStyle = c; ctx.lineWidth = 1.2; ctx.setLineDash([5, 4]); ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); ctx.setLineDash([]); };
function niceScale(maxV, target = 90) { if (!(maxV > 0)) return 1; const raw = (maxV * 30) / target, e = Math.floor(Math.log10(raw)), f = raw / 10 ** e; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * 10 ** e; }
function tesla(ctx, x, y, text) {
  ctx.fillStyle = cssVar('--meter-body'); ctx.strokeStyle = '#7b5bd6'; ctx.lineWidth = 2.5; roundRect(ctx, x - 50, y - 22, 100, 44, 8); ctx.fill(); ctx.stroke();
  ctx.fillStyle = cssVar('--lcd-bg'); roundRect(ctx, x - 43, y - 12, 86, 26, 4); ctx.fill();
  ctx.fillStyle = cssVar('--lcd-ink'); ctx.font = '700 15px ui-monospace, Menlo, Consolas, monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, x, y + 2);
  ctx.fillStyle = '#7b5bd6'; roundRect(ctx, x - 10, y - 30, 20, 16, 8); ctx.fill(); note(ctx, 'T', x, y - 22, 'center', 11, '#fff', 800);
}

function draw() {
  if (!shell) return;
  const tab = shell.tab;
  if (view.height !== HEIGHTS[tab]) view.setLogicalSize(600, HEIGHTS[tab]);
  const ctx = view.begin();
  ctx.fillStyle = cssVar('--scene-bg'); roundRect(ctx, 0, 0, 600, HEIGHTS[tab], 14); ctx.fill();
  ({ magnets: drawMagnets, field: drawField, superpos: drawSuper, uniform: drawUniform, earth: drawEarth })[tab](ctx, S[tab]);
}

/* ---------- magnets ---------- */
function clumps(ctx, x, y, r) { const rnd = seeded(Math.round(x * 7 + y)); ctx.strokeStyle = INK(); ctx.globalAlpha = 0.7; ctx.lineWidth = 1.3; ctx.beginPath(); for (let i = 0; i < 60; i++) { const a = rnd() * TAU2, d = rnd() * r, b = rnd() * TAU2; const px = x + d * Math.cos(a), py = y + d * Math.sin(a); ctx.moveTo(px - 3 * Math.cos(b), py - 3 * Math.sin(b)); ctx.lineTo(px + 3 * Math.cos(b), py + 3 * Math.sin(b)); } ctx.stroke(); ctx.globalAlpha = 1; }
function drawMagnets(ctx, st) {
  if (st.sc === 'forms') {
    drawBar(ctx, 150, 90, 0, 200, 34);
    // small U
    ctx.fillStyle = cssVar('--metal'); ctx.fillRect(380, 50, 30, 100); ctx.fillStyle = cssVar('--mag-n'); ctx.fillRect(410, 50, 110, 28); ctx.fillStyle = cssVar('--mag-s'); ctx.fillRect(410, 122, 110, 28);
    note(ctx, 'N', 505, 64, 'center', 13, '#fff', 800); note(ctx, 'S', 505, 136, 'center', 13, '#fff', 800);
    drawCompass(ctx, 150, 260, 0.3, 40);
    // ring magnet (faces N and S)
    ctx.fillStyle = cssVar('--mag-n'); ctx.beginPath(); ctx.ellipse(450, 260, 70, 34, 0, 0, TAU2); ctx.fill(); ctx.fillStyle = cssVar('--scene-bg'); ctx.beginPath(); ctx.ellipse(450, 260, 30, 14, 0, 0, TAU2); ctx.fill();
    note(ctx, 'N', 450, 236, 'center', 13, '#fff', 800); ctx.fillStyle = cssVar('--mag-s'); ctx.fillRect(380, 266, 140, 0);
    note(ctx, '(S)', 450, 306, 'center', 11, cssVar('--mag-s'), 800);
    if (st.sprinkled) { clumps(ctx, 60, 90, 26); clumps(ctx, 240, 90, 26); clumps(ctx, 525, 64, 18); clumps(ctx, 525, 136, 18); clumps(ctx, 190, 248, 12); clumps(ctx, 110, 272, 12); }
    return;
  }
  if (st.sc === 'north') {
    ctx.strokeStyle = INK(); ctx.fillStyle = INK(); ctx.lineWidth = 1.4; arrow(ctx, 520, 300, 520, 200, 8); note(ctx, 'N', 520, 186, 'center', 14, INK(), 800);
    drawCompass(ctx, 300, 190, st.ang - Math.PI / 2, 110);
    return;
  }
  if (st.sc === 'inter') {
    drawBar(ctx, 170, 180, 0, 200, 40);
    drawBar(ctx, st.x2, 180, st.flip ? 0 : Math.PI, 200, 40);
    const d = st.x2 - 100 - 270, F = 3000 / Math.max(20, d) ** 1.3, att = st.flip; // facing poles: N (1) against S (2) when flipped
    const L = clamp(F * 4, 10, 80);
    vec(ctx, 270, 130, att ? L : -L, 0, '#7b5bd6', 'F', 3); vec(ctx, st.x2 - 100, 130, att ? -L : L, 0, '#7b5bd6', 'F', 3);
    return;
  }
  if (st.sc === 'broken') {
    const n = st.pieces, L = 360 / n, gap = n > 1 ? 24 : 0;
    for (let i = 0; i < n; i++) drawBar(ctx, 120 + (i + 0.5) * L + (i - (n - 1) / 2) * gap, 180, 0, L - 4, 44);
    return;
  }
  drawBar(ctx, 200, 180, 0, 240, 50);
  const mag = MAGNETIC.includes(st.mat), col = { Fe: '#8a8f96', Co: '#7d8fa8', Ni: '#a9aeb6', Mn: '#9b8f88', Gd: '#b5b5ab', Al: '#d4d7db', Cu: '#c47a3a', Zn: '#b9c0c6', Pb: '#6d7177', Ag: '#e3e6ea', Au: '#e2b33a' }[st.mat];
  ctx.fillStyle = col; roundRect(ctx, st.ox - 15, 160, 60, 40, 8); ctx.fill(); ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.stroke();
  note(ctx, t(`mat.${st.mat}`), st.ox + 15, 220, 'center', 11, INK(), 800);
  void mag;
}

/* ---------- field and spectrum ---------- */
function fieldPoles(sc) {
  if (sc === 'bar') return { poles: barP(280, 230, 0, 220, 1), inside: (x, y) => Math.abs(x - 280) < 110 && Math.abs(y - 230) < 18 };
  if (sc === 'U') return { poles: uPoles(1), inside: insideU };
  const p1 = barP(150, 210, 0, 180, 1), p2 = barP(450, 210, sc === 'NN' ? Math.PI : 0, 180, 1);
  return { poles: [...p1, ...p2], inside: (x, y) => (Math.abs(x - 150) < 90 || Math.abs(x - 450) < 90) && Math.abs(y - 210) < 18 };
}
let fieldCache = { key: '', lines: [], fil: [] };
function fieldGeom(sc) {
  if (fieldCache.key === sc) return fieldCache;
  const { poles, inside } = fieldPoles(sc), starts = [];
  for (const p of poles) if (p.q > 0) { const n = sc === 'U' ? 1 : 18; for (let i = 0; i < n; i++) { const a = (i + 0.5) * (TAU2 / n); starts.push([p.x + 10 * Math.cos(a), p.y + 10 * Math.sin(a)]); } }
  const sel = sc === 'U' ? starts.filter((_, i) => i % 2 === 0).map(([x, y]) => [x, y + 8]).concat(Array.from({ length: 6 }, (_, i) => [UM.x + UM.arm - 110 - 10 * i, UM.y - UM.gap / 2 - UM.th - 4])) : starts;
  fieldCache = { key: sc, lines: traceLines(poles, sel, [0, 0, 600, 400], inside), fil: makeFilings(poles, inside), poles, inside };
  return fieldCache;
}
function drawMagnetsOf(ctx, sc) {
  if (sc === 'bar') drawBar(ctx, 280, 230, 0, 220, 36);
  else if (sc === 'U') drawU(ctx);
  else { drawBar(ctx, 150, 210, 0, 180, 36); drawBar(ctx, 450, 210, sc === 'NN' ? Math.PI : 0, 180, 36); }
}
function drawField(ctx, st) {
  const g = fieldGeom(st.sc);
  if (st.show.filings) drawFilings(ctx, g.fil);
  if (st.show.lines) drawLines(ctx, g.lines);
  if (st.show.map) for (let x = 40; x < 600; x += 50) for (let y = 30; y < 400; y += 50) { if (g.inside(x, y)) continue; const [bx, by] = fieldAt(g.poles, x, y); drawCompass(ctx, x, y, Math.atan2(by, bx), 12); }
  drawMagnetsOf(ctx, st.sc);
  const [bx, by] = fieldAt(g.poles, st.mx, st.my), a = Math.atan2(by, bx);
  drawCompass(ctx, st.mx, st.my, a, 22);
  note(ctx, 'M', st.mx - 26, st.my - 22, 'center', 12, INK(), 800);
  if (st.show.B) vec(ctx, st.mx + 26 * Math.cos(a), st.my + 26 * Math.sin(a), 46 * Math.cos(a), 46 * Math.sin(a), '#e07b00', 'B', 3);
  tesla(ctx, 540, 360, `${num(KM * hyp(bx, by), 2)} mT`);
}

/* ---------- superposition ---------- */
const SPM = { x: 300, y: 150 };
function superFields(st) {
  const p1 = barP(st.m1.x, st.m1.y, 0, 160, 1), p2 = barP(st.m2.x, st.m2.y, -Math.PI / 2, 160, 1);
  const f1 = st.on1 ? fieldAt(p1, SPM.x, SPM.y).map((v) => v * KM) : [0, 0], f2 = st.on2 ? fieldAt(p2, SPM.x, SPM.y).map((v) => v * KM) : [0, 0];
  return { f1, f2, B: [f1[0] + f2[0], f1[1] + f2[1]] };
}
function drawSuper(ctx, st) {
  if (st.sc === 'fig1714') {
    if (st.on1) drawBar(ctx, st.m1.x, st.m1.y, 0, 160, 32); else { ctx.globalAlpha = 0.2; drawBar(ctx, st.m1.x, st.m1.y, 0, 160, 32); ctx.globalAlpha = 1; }
    if (st.on2) drawBar(ctx, st.m2.x, st.m2.y, -Math.PI / 2, 160, 32); else { ctx.globalAlpha = 0.2; drawBar(ctx, st.m2.x, st.m2.y, -Math.PI / 2, 160, 32); ctx.globalAlpha = 1; }
    note(ctx, 'N₁S₁', st.m1.x, st.m1.y - 30, 'center', 12, INK(), 800); note(ctx, 'N₂S₂', st.m2.x + 40, st.m2.y, 'left', 12, INK(), 800);
    const { f1, f2, B } = superFields(st), s = niceScale(Math.max(hyp(...f1), hyp(...f2), hyp(...B)), 100), k = 30 / s;
    const Bn = hyp(...B);
    if (Bn > 0) drawCompass(ctx, SPM.x, SPM.y, Math.atan2(B[1], B[0]), 20);
    if (st.on1 && st.on2) { dashed(ctx, SPM.x + f1[0] * k, SPM.y + f1[1] * k, SPM.x + B[0] * k, SPM.y + B[1] * k); dashed(ctx, SPM.x + f2[0] * k, SPM.y + f2[1] * k, SPM.x + B[0] * k, SPM.y + B[1] * k); }
    vec(ctx, SPM.x, SPM.y, f1[0] * k, f1[1] * k, '#1f9e89', 'B₁', 2.4); vec(ctx, SPM.x, SPM.y, f2[0] * k, f2[1] * k, '#b0469c', 'B₂', 2.4);
    if (st.on1 && st.on2) vec(ctx, SPM.x, SPM.y, B[0] * k, B[1] * k, '#e07b00', 'B', 3.2);
    note(ctx, 'M', SPM.x - 22, SPM.y + 22, 'center', 12, INK(), 800);
    note(ctx, t('scale', { s: `${num(s, s < 1 ? 2 : 0)} mT` }), 590, 18, 'right', 11, '#e07b00');
    return;
  }
  const k = 60; // px per 10⁻⁴ (ex6) or per 10⁻⁵ T (ex10)
  const x0 = 260, y0 = 210;
  if (st.sc === 'ex6') {
    const v1 = st.cs === 'a' ? [0, -3] : st.cs === 'b' ? [-3, 0] : [3, 0], v2 = [4, 0], B = [v1[0] + v2[0], v1[1] + v2[1]];
    vec(ctx, x0, y0, v1[0] * k * 0.8, v1[1] * k * 0.8, '#1f9e89', 'B₁', 2.4); vec(ctx, x0, y0 + (st.cs === 'c' ? 10 : 0), v2[0] * k * 0.8, v2[1] * k * 0.8, '#b0469c', 'B₂', 2.4);
    if (st.cs === 'a') { dashed(ctx, x0 + v1[0] * 48, y0 + v1[1] * 48, x0 + B[0] * 48, y0 + B[1] * 48); dashed(ctx, x0 + v2[0] * 48, y0, x0 + B[0] * 48, y0 + B[1] * 48); }
    vec(ctx, x0, y0 + 40, B[0] * 48, B[1] * 48, '#e07b00', 'B', 3.2);
    ctx.fillStyle = INK(); ctx.beginPath(); ctx.arc(x0, y0, 4, 0, TAU2); ctx.fill(); note(ctx, 'M', x0 - 14, y0 + 12, 'center', 12, INK(), 800);
    note(ctx, t('scale', { s: `${num(1.25, 2)} × 10⁻⁴ T` }), 590, 18, 'right', 11, '#e07b00');
    return;
  }
  // Exercise 10
  ctx.strokeStyle = INK(); ctx.fillStyle = INK(); ctx.lineWidth = 1.3; arrow(ctx, x0 - 150, y0, x0 + 230, y0, 7); arrow(ctx, x0, y0 + 170, x0, y0 - 190, 7);
  note(ctx, 'x', x0 + 236, y0 - 10, 'left', 12, INK(), 800); note(ctx, 'y', x0 + 10, y0 - 190, 'left', 12, INK(), 800); note(ctx, 'A', x0 - 12, y0 + 14, 'center', 12, INK(), 800);
  const q = 30;
  vec(ctx, x0, y0, 0, -3 * q, '#1f9e89', 'B₁', 2.4); vec(ctx, x0, y0, 2 * q, 0, '#b0469c', 'B₂', 2.4); vec(ctx, x0, y0, 0, 5 * q, '#2e8b57', 'B₃', 2.4);
  vec(ctx, x0, y0, 2 * q, 2 * q, '#e07b00', 'B', 3.2);
  note(ctx, t('scale', { s: '10⁻⁵ T' }), 590, 18, 'right', 11, '#e07b00');
}

/* ---------- uniform field ---------- */
let uCache = { key: '', lines: [], fil: [] };
function uGeom() {
  if (uCache.key) return uCache;
  const poles = uPoles(1), starts = Array.from({ length: 9 }, (_, i) => [UM.x + UM.arm - 104 + i * 12, UM.y - UM.gap / 2 + 3]).concat(Array.from({ length: 5 }, (_, i) => [UM.x + UM.arm + 4, UM.y - UM.gap / 2 - 10 - i * 8]));
  uCache = { key: 'u', poles, lines: traceLines(poles, starts, [0, 0, 600, 400], insideU), fil: makeFilings(poles, insideU) };
  return uCache;
}
const uRef = () => { const g = uGeom(), [bx, by] = fieldAt(g.poles, UM.x + UM.arm - 55, UM.y); return hyp(bx, by); };
function uB(st, x, y) { const g = uGeom(), [bx, by] = fieldAt(g.poles, x, y); return (hyp(bx, by) / uRef()) * st.Bu; }
const uIn = (x, y) => x > UM.x + UM.arm - 100 && x < UM.x + UM.arm - 8 && Math.abs(y - UM.y) < UM.gap / 2 - 6;
function drawUniform(ctx, st) {
  if (st.sc === 'uLines') {
    for (let i = 0; i < 7; i++) { const y = 60 + i * 45; ctx.strokeStyle = 'rgba(224,123,0,0.7)'; ctx.fillStyle = ctx.strokeStyle; ctx.lineWidth = 1.6; arrow(ctx, 60, y, 540, y, 8); }
    for (const [x, y] of [[150, 105], [330, 195], [470, 285], [220, 330]]) { ctx.fillStyle = INK(); ctx.beginPath(); ctx.arc(x, y, 3, 0, TAU2); ctx.fill(); vec(ctx, x, y, 60, 0, '#e07b00', 'B', 3); }
    return;
  }
  const g = uGeom();
  if (st.show.filings) drawFilings(ctx, g.fil);
  if (st.show.lines) drawLines(ctx, g.lines);
  drawU(ctx);
  const B = uB(st, st.px, st.py);
  ctx.strokeStyle = '#7b5bd6'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(st.px, st.py); ctx.lineTo(520, 330); ctx.stroke();
  ctx.fillStyle = '#7b5bd6'; ctx.beginPath(); ctx.arc(st.px, st.py, 6, 0, TAU2); ctx.fill(); note(ctx, 'P', st.px + 10, st.py - 12, 'left', 12, '#7b5bd6', 800);
  tesla(ctx, 520, 350, `${num(B, 1)} mT`);
}

/* ---------- Earth ---------- */
const B0 = 3.1e-5;
const earthBT = (lat) => B0 * Math.sqrt(1 + 3 * Math.sin(lat * DEG) ** 2);
const earthI = (lat) => Math.atan(2 * Math.tan(lat * DEG)) / DEG;
function drawEarth(ctx, st) {
  if (st.sc === 'globe') {
    const cx = 220, cy = 200, R = 130, tilt = 11.5 * DEG;
    // field lines of the dipole (magnetic frame)
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(tilt);
    ctx.strokeStyle = 'rgba(224,123,0,0.45)'; ctx.lineWidth = 1.3;
    for (const Lk of [1.3, 1.8, 2.6]) for (const sgn of [1, -1]) { ctx.beginPath(); for (let i = 0; i <= 80; i++) { const l = -Math.PI / 2 + (i / 80) * Math.PI, r = R * Lk * Math.cos(l) ** 2; if (r < R) continue; ctx.lineTo(sgn * r * Math.cos(l), -r * Math.sin(l)); } ctx.stroke(); }
    ctx.restore();
    const g = ctx.createRadialGradient(cx - 40, cy - 40, 20, cx, cy, R); g.addColorStop(0, '#6fb2e6'); g.addColorStop(1, '#2f6fa8'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU2); ctx.fill();
    dashed(ctx, cx, cy - R - 30, cx, cy + R + 30, INK()); note(ctx, 'N_g', cx, cy - R - 40, 'center', 12, INK(), 800); note(ctx, 'S_g', cx, cy + R + 40, 'center', 12, INK(), 800);
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(tilt - Math.PI / 2); drawBar(ctx, 0, 0, Math.PI, 120, 22); ctx.restore(); // S pole of the magnet in the north
    // point A at magnetic latitude lat (on the right, in the magnetic frame)
    const la = st.lat * DEG, ang = tilt + la; // angle measured from the magnetic equator, turned with the magnet
    const ax = cx + R * Math.cos(-ang + 0) , ay = cy - R * Math.sin(ang);
    const ur = [Math.cos(ang), -Math.sin(ang)], ut = [-Math.sin(ang), -Math.cos(ang)]; // up (outward) and towards the magnetic north along the surface
    const I = earthI(st.lat) * DEG, Lb = 60;
    const bh = Math.cos(I), bv = Math.sin(I); // B points north (along ut) and downward (−ur) in the north
    const Bx = ut[0] * bh - ur[0] * bv, By = ut[1] * bh - ur[1] * bv;
    ctx.fillStyle = '#ffd54a'; ctx.beginPath(); ctx.arc(ax, ay, 5, 0, TAU2); ctx.fill(); note(ctx, 'A', ax + ur[0] * 16, ay + ur[1] * 16, 'center', 12, INK(), 800);
    dashed(ctx, ax - ut[0] * 50, ay - ut[1] * 50, ax + ut[0] * 70, ay + ut[1] * 70, cssVar('--muted'));
    vec(ctx, ax, ay, ut[0] * bh * Lb, ut[1] * bh * Lb, '#1f9e89', 'B_h', 2.2); vec(ctx, ax, ay, -ur[0] * bv * Lb, -ur[1] * bv * Lb, '#b0469c', 'B_v', 2.2);
    vec(ctx, ax, ay, Bx * Lb, By * Lb, '#e07b00', 'B_T', 3);
    note(ctx, t('m.tilt'), 300, 388, 'center', 10, INK());
    // dip needle inset
    const ix = 470, iy = 250; ctx.strokeStyle = cssVar('--border'); ctx.strokeRect(ix - 90, iy - 80, 180, 160);
    ctx.strokeStyle = INK(); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(ix - 80, iy); ctx.lineTo(ix + 80, iy); ctx.stroke();
    drawCompass(ctx, ix, iy, I, 55); note(ctx, `I = ${num(earthI(st.lat), 1)}°`, ix, iy + 70, 'center', 12, INK(), 800);
    return;
  }
  if (st.sc === 'dip') {
    const ix = 260, iy = 200, I = Math.asin(4.1 / 4.5), L = 160;
    ctx.strokeStyle = INK(); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(ix - 200, iy); ctx.lineTo(ix + 220, iy); ctx.stroke();
    drawCompass(ctx, ix, iy, I, 70);
    vec(ctx, ix, iy, L * Math.cos(I), L * Math.sin(I), '#e07b00', 'B_T', 3); vec(ctx, ix, iy, L * Math.cos(I), 0, '#1f9e89', 'B_h', 2.4); vec(ctx, ix, iy, 0, L * Math.sin(I), '#b0469c', 'B_v', 2.4);
    dashed(ctx, ix + L * Math.cos(I), iy, ix + L * Math.cos(I), iy + L * Math.sin(I)); dashed(ctx, ix, iy + L * Math.sin(I), ix + L * Math.cos(I), iy + L * Math.sin(I));
    ctx.strokeStyle = cssVar('--accent'); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(ix, iy, 100, 0, I); ctx.stroke(); note(ctx, 'I = ?', ix + 112, iy + 40, 'left', 13, cssVar('--accent'), 800);
    return;
  }
  if (st.sc === 'ex9') {
    const cx = 260, cy = 200, Bh = 20, a = Math.atan2(st.Bp, Bh);
    ctx.fillStyle = cssVar('--surface'); ctx.beginPath(); ctx.arc(cx, cy, 130, 0, TAU2); ctx.fill(); ctx.strokeStyle = cssVar('--border'); ctx.stroke();
    dashed(ctx, cx, cy - 150, cx, cy + 150); note(ctx, 'N', cx, cy - 162, 'center', 13, INK(), 800);
    drawCompass(ctx, cx, cy, a - Math.PI / 2, 110);
    const k = 4;
    vec(ctx, cx, cy, 0, -Bh * k, '#1f9e89', 'B_h', 2.4); vec(ctx, cx, cy, st.Bp * k, 0, '#b0469c', 'B', 2.4);
    if (st.Bp > 0) { dashed(ctx, cx + st.Bp * k, cy, cx + st.Bp * k, cy - Bh * k); dashed(ctx, cx, cy - Bh * k, cx + st.Bp * k, cy - Bh * k); }
    ctx.strokeStyle = cssVar('--accent'); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(cx, cy, 60, -Math.PI / 2, -Math.PI / 2 + a); ctx.stroke();
    note(ctx, `${num(a / DEG, 1)}°`, cx + 70 * Math.sin(a / 2) + 8, cy - 70 * Math.cos(a / 2), 'left', 13, cssVar('--accent'), 800);
    return;
  }
  // needles hanging in a room
  ctx.strokeStyle = INK(); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(40, 40); ctx.lineTo(560, 40); ctx.moveTo(40, 370); ctx.lineTo(560, 370); ctx.stroke();
  const I = 52 * DEG;
  for (let i = 0; i < 6; i++) for (let j = 0; j < 2; j++) {
    const x = 90 + i * 85, y = 140 + j * 130;
    ctx.strokeStyle = cssVar('--muted'); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, 40); ctx.lineTo(x, y); ctx.stroke();
    drawCompass(ctx, x, y, I, 26);
  }
  note(ctx, 'N', 580, 205, 'right', 12, INK(), 800);
}

/* ================================================================
   Dragging
   ================================================================ */
let drag = null;
function pick(p) {
  const tab = shell.tab, st = S[tab], near = (x, y, r = 30) => hyp(p.x - x, p.y - y) < r;
  if (tab === 'field' && near(st.mx, st.my, 34)) return 'M';
  if (tab === 'superpos' && st.sc === 'fig1714') { if (hyp(p.x - st.m1.x, p.y - st.m1.y) < 80 && Math.abs(p.y - st.m1.y) < 30) return 'm1'; if (Math.abs(p.x - st.m2.x) < 30 && Math.abs(p.y - st.m2.y) < 80) return 'm2'; }
  if (tab === 'uniform' && st.sc === 'uU' && near(st.px, st.py)) return 'P';
  if (tab === 'magnets' && st.sc === 'inter' && Math.abs(p.x - st.x2) < 100 && Math.abs(p.y - 180) < 30) return 'x2';
  return null;
}
function moveDrag(p) {
  const st = S[shell.tab];
  if (drag === 'M') { const g = fieldGeom(st.sc); if (!g.inside(p.x, p.y)) { st.mx = clamp(p.x, 20, 580); st.my = clamp(p.y, 20, 380); } }
  if (drag === 'm1') { st.m1 = { x: clamp(p.x, 90, 510), y: clamp(p.y, 30, 370) }; if (hyp(st.m1.x - SPM.x, st.m1.y - SPM.y) < 100) return; }
  if (drag === 'm2') { st.m2 = { x: clamp(p.x, 30, 570), y: clamp(p.y, 85, 315) }; }
  if (drag === 'P' && !insideU(p.x, p.y)) { st.px = clamp(p.x, 10, 590); st.py = clamp(p.y, 10, 300); }
  if (drag === 'x2') st.x2 = clamp(p.x, 395, 490);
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
function sciParts(x) { const a = Math.abs(x); if (a === 0 || (a >= 0.01 && a < 1e5)) return { m: x, e: 0 }; let e = Math.floor(Math.log10(a)), m = x / 10 ** e; if (Math.abs(Number(m.toFixed(2))) >= 10) { e += 1; m /= 10; } return { m, e }; }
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
const sciQ = (x, unit) => `${sci(x, 3)} ${unit}`;

/* ---------- magnets ---------- */
function buildMagnets() {
  const st = S.magnets;
  controlsBody.append(sceneSeg(st, 'magnets', ['forms', 'north', 'inter', 'broken', 'mat']));
  if (st.sc === 'forms') controlsBody.append(btnRow(createButton({ labelKey: 'ctl.sprinkle', variant: 'primary', onClick: () => { st.sprinkled = !st.sprinkled; refresh(); } })));
  if (st.sc === 'north') controlsBody.append(btnRow(createButton({ labelKey: 'ctl.push', variant: 'primary', onClick: () => { st.ang = (Math.random() < 0.5 ? -1 : 1) * (1 + Math.random() * 1.8); st.w = 0; } })));
  if (st.sc === 'inter') controlsBody.append(hint('hintDrag'), btnRow(createButton({ labelKey: 'ctl.flip', variant: 'primary', onClick: () => { st.flip = !st.flip; refresh(); } })));
  if (st.sc === 'broken') controlsBody.append(btnRow(createButton({ labelKey: 'ctl.break', variant: 'primary', onClick: () => { st.pieces = Math.min(4, st.pieces + 1); refresh(); } }), createButton({ labelKey: 'ctl.mend', variant: 'secondary', onClick: () => { st.pieces = 1; refresh(); } })));
  if (st.sc === 'mat') controlsBody.append(seg('ctl.mat', ['Fe', 'Co', 'Ni', 'Mn', 'Gd', 'Al', 'Cu', 'Zn', 'Pb', 'Ag', 'Au'].map((k) => [k, `mat.${k}`]), st.mat, (v) => { st.mat = v; st.ox = 520; refresh(); }).root);
  controlsBody.append(resetBtn('magnets'));
  ui.dl = el('dl', { class: 'meas' });
  measuresBody.append(ui.dl);
}
function updateMagnets() {
  const st = S.magnets;
  const rows = {
    forms: [[t('m.filings'), st.sprinkled ? t('filings.poles') : '—']],
    north: [[t('m.needle'), Math.abs(st.w) < 0.05 && Math.abs(Math.sin(st.ang)) < 0.05 ? t('needle.N') : t('needle.back')]],
    inter: [[t('m.poles'), st.flip ? 'N – S' : 'N – N'], [t('m.inter'), t(st.flip ? 'attract' : 'repel')]],
    broken: [[t('m.pieces'), t('m.pieceTxt', { n: st.pieces })]],
    mat: [[t('m.mat'), t(MAGNETIC.includes(st.mat) ? 'mat.yes' : 'mat.no')]],
  }[st.sc];
  measRows(ui.dl, rows);
}

/* ---------- field ---------- */
function buildField() {
  const st = S.field;
  controlsBody.append(sceneSeg(st, 'field', ['bar', 'U', 'NN', 'NS'], (v) => { const pos = { bar: [330, 110], U: [395, 200], NN: [300, 140], NS: [300, 140] }[v]; [st.mx, st.my] = pos; }), hint('hintDrag'), toggles(st, 'field', ['B', 'lines', 'filings', 'map']), resetBtn('field'));
  ui.dl = el('dl', { class: 'meas' });
  measuresBody.append(ui.dl);
}
function updateField() {
  const st = S.field, g = fieldGeom(st.sc), [bx, by] = fieldAt(g.poles, st.mx, st.my);
  measRows(ui.dl, [[t('m.Bdir'), t('Bdir.txt')], [t('m.Bval'), qty(KM * hyp(bx, by), 2, 'mT')], [t('m.lines'), t('lines.txt')]]);
}

/* ---------- superposition ---------- */
function buildSuper() {
  const st = S.superpos;
  controlsBody.append(sceneSeg(st, 'superpos', ['fig1714', 'ex6', 'ex10']));
  if (st.sc === 'fig1714') controlsBody.append(hint('hintDrag'),
    seg('ctl.m1', [[1, 'on'], [0, 'off']], st.on1 ? 1 : 0, (v) => { st.on1 = v === '1'; refresh(); }).root,
    seg('ctl.m2', [[1, 'on'], [0, 'off']], st.on2 ? 1 : 0, (v) => { st.on2 = v === '1'; refresh(); }).root);
  if (st.sc === 'ex6') controlsBody.append(seg('ctl.case6', [['a', 'case.a'], ['b', 'case.b'], ['c', 'case.c']], st.cs, (v) => { st.cs = v; refresh(); }).root);
  controlsBody.append(btnRow(recordBtn(() => {
    if (st.sc === 'fig1714') {
      if (!st.on1 || !st.on2) return;
      const { f1, f2 } = superFields(st), B1 = r2(hyp(...f1)), B2 = r2(hyp(...f2));
      const ang = Math.round((Math.acos(clamp((f1[0] * f2[0] + f1[1] * f2[1]) / (hyp(...f1) * hyp(...f2)), -1, 1)) / DEG));
      st.rows.push({ B1, B2, ang });
    } else if (st.sc === 'ex6') { if (!st.rows.some((r) => r.cs === st.cs)) st.rows.push({ cs: st.cs }); } else if (!st.rows.length) st.rows.push({ ex: 10 });
    st.fb = null; refresh();
  })), resetBtn('superpos'));
  ui.dl = el('dl', { class: 'meas' });
  measuresBody.append(ui.dl, ...tableParts(st));
}
function updateSuper() {
  const st = S.superpos;
  if (st.sc === 'fig1714') {
    const { f1, f2, B } = superFields(st), a = st.on1 && st.on2 ? Math.acos(clamp((f1[0] * f2[0] + f1[1] * f2[1]) / (hyp(...f1) * hyp(...f2)), -1, 1)) / DEG : 0;
    measRows(ui.dl, [[t('m.B1'), qty(hyp(...f1), 2, 'mT')], [t('m.B2'), qty(hyp(...f2), 2, 'mT')], [t('m.ang'), `${num(a, 0)}°`], [t('m.B'), qty(hyp(...B), 2, 'mT')]]);
    renderTable(st, ['col.B1', 'col.B2', 'col.ang', 'col.B'], (r) => { const B2 = Math.sqrt(Math.max(0, r.B1 ** 2 + r.B2 ** 2 + 2 * r.B1 * r.B2 * Math.cos(r.ang * DEG))); return [td(num(r.B1, 2)), td(num(r.B2, 2)), td(String(r.ang)), cc(r, 'B', B2, 0.015, 'fb.BOk', 'fb.BWrong', st)]; });
  } else if (st.sc === 'ex6') {
    measRows(ui.dl, [[t('m.B1'), '3 × 10⁻⁴ T'], [t('m.B2'), '4 × 10⁻⁴ T']]);
    renderTable(st, ['col.case', 'col.B6'], (r) => [td(t(`case.${r.cs}`)), cc(r, 'B', { a: 5e-4, b: 1e-4, c: 7e-4 }[r.cs], 0.01, 'fb.B6Ok', 'fb.B6Wrong', st)]);
  } else {
    measRows(ui.dl, [[t('m.B1'), '3 × 10⁻⁵ T (+y)'], [t('m.B2'), '2 × 10⁻⁵ T (+x)'], [t('m.B3'), '5 × 10⁻⁵ T (−y)']]);
    renderTable(st, ['col.Bx', 'col.By', 'col.B10'], (r) => [cc(r, 'x', 2e-5, 0.01, 'fb.B10Ok', 'fb.B10Wrong', st), cc(r, 'y', -2e-5, 0.01, 'fb.B10Ok', 'fb.B10Wrong', st, 'x'), cc(r, 'B', Math.SQRT2 * 2e-5, 0.01, 'fb.B10Ok', 'fb.B10Wrong', st, 'y')]);
  }
}

/* ---------- uniform ---------- */
function buildUniform() {
  const st = S.uniform;
  controlsBody.append(sceneSeg(st, 'uniform', ['uU', 'uLines']));
  if (st.sc === 'uU') controlsBody.append(hint('hintP'), sl('ctl.Bu', 20, 100, 10, st.Bu, 'mT', 0, (v) => { st.Bu = v; refresh(); }).root, toggles(st, 'uniform', ['lines', 'filings']),
    btnRow(recordBtn(() => { st.rows.push({ inn: uIn(st.px, st.py), B: Math.round(uB(st, st.px, st.py) * 10) / 10 }); refresh(); })));
  controlsBody.append(resetBtn('uniform'));
  ui.dl = el('dl', { class: 'meas' });
  measuresBody.append(ui.dl, ...tableParts(st));
}
function updateUniform() {
  const st = S.uniform;
  if (st.sc === 'uLines') { measRows(ui.dl, [['', t('act.uniform.questions')[0][1]]]); renderTable(st, ['col.pos'], () => []); return; }
  const B = uB(st, st.px, st.py), inn = uIn(st.px, st.py);
  measRows(ui.dl, [[t('m.tesla'), qty(B, 1, 'mT')], ['', t(inn ? 'm.inside' : 'm.outside')]]);
  renderTable(st, ['col.pos', 'col.Bt'], (r) => [td(t(r.inn ? 'pos.in' : 'pos.out')), td(num(r.B, 1))]);
}

/* ---------- Earth ---------- */
function buildEarth() {
  const st = S.earth;
  controlsBody.append(sceneSeg(st, 'earth', ['globe', 'dip', 'ex9', 'room']));
  if (st.sc === 'globe') controlsBody.append(sl('ctl.lat', -80, 80, 1, st.lat, '°', 0, (v) => { st.lat = v; refresh(); }).root);
  if (st.sc === 'ex9') controlsBody.append(sl('ctl.Bp', 0, 60, 1, st.Bp, 'µT', 0, (v) => { st.Bp = v; refresh(); }).root);
  if (st.sc !== 'room') controlsBody.append(btnRow(recordBtn(() => {
    if (st.sc === 'globe') st.rows.push({ BT: Math.round(earthBT(st.lat) * 1e7) / 1e7, I: Math.round(earthI(st.lat) * 10) / 10 });
    else if (st.sc === 'dip') { if (!st.rows.length) st.rows.push({ ex: 8 }); } else st.rows.push({ Bp: st.Bp, dev: Math.round((Math.atan2(st.Bp, 20) / DEG) * 10) / 10 });
    st.fb = null; refresh();
  })));
  controlsBody.append(resetBtn('earth'));
  ui.dl = el('dl', { class: 'meas' });
  measuresBody.append(ui.dl, ...tableParts(st));
}
function updateEarth() {
  const st = S.earth;
  if (st.sc === 'globe') {
    const BT = earthBT(st.lat), I = earthI(st.lat);
    measRows(ui.dl, [[t('m.BT'), sciQ(BT, 'T')], [t('m.I'), `${num(I, 1)}°`], [t('m.Bh'), sciQ(BT * Math.cos(I * DEG), 'T')], [t('m.Bv'), sciQ(Math.abs(BT * Math.sin(I * DEG)), 'T')]]);
    renderTable(st, ['m.BT', 'col.I', 'col.Bh', 'col.Bv'], (r) => [td(sciQ(r.BT, 'T')), td(num(r.I, 1)), cc(r, 'h', r.BT * Math.cos(r.I * DEG), 0.01, 'fb.BhOk', 'fb.BhWrong', st), cc(r, 'v', Math.abs(r.BT * Math.sin(r.I * DEG)), 0.01, 'fb.BhOk', 'fb.BhWrong', st, 'h')]);
  } else if (st.sc === 'dip') {
    measRows(ui.dl, [['', t('m.ex8')]]);
    renderTable(st, ['col.I', 'col.Bh'], (r) => [cc(r, 'I', Math.asin(4.1 / 4.5) / DEG, 0.005, 'fb.IOk', 'fb.IWrong', st, null, 1), cc(r, 'h', 4.5e-5 * Math.cos(Math.asin(4.1 / 4.5)), 0.015, 'fb.IOk', 'fb.IWrong', st, 'I')]);
  } else if (st.sc === 'ex9') {
    measRows(ui.dl, [['', t('m.ex9')], [t('m.dev'), `${num(Math.atan2(st.Bp, 20) / DEG, 1)}°`]]);
    renderTable(st, ['col.Bp', 'col.dev', 'col.Bh9'], (r) => [td(String(r.Bp)), td(num(r.dev, 1)), r.Bp === 0 ? td('—') : cc(r, 'h', r.Bp / Math.tan(r.dev * DEG), 0.02, 'fb.ex9Ok', 'fb.ex9Wrong', st, null, 1)]);
  } else { measRows(ui.dl, [['', t('m.room')]]); renderTable(st, ['col.case'], () => []); }
}

/* ---------- tabs ---------- */
const BUILD = { magnets: buildMagnets, field: buildField, superpos: buildSuper, uniform: buildUniform, earth: buildEarth };
const UPDATE = { magnets: updateMagnets, field: updateField, superpos: updateSuper, uniform: updateUniform, earth: updateEarth };
function buildTab(id) { controlsBody.replaceChildren(); measuresBody.replaceChildren(); ui = {}; tableSig = ''; BUILD[id](); loop.start(); refresh(); }
function updateMeasures() { if (shell && ui.dl) UPDATE[shell.tab](); }
function refresh() { updateMeasures(); requestDraw(); }
function resetTab(id) { S[id] = initialState(id); buildTab(id); }
onLangChange(() => { if (shell) buildTab(shell.tab); });

shell = initSim({ strings, tabs: TABS.map((id) => ({ id, labelKey: `tab.${id}` })), initialTab: 'magnets', onTab: buildTab });
shell.start();

if (DEBUG) window.__sim = { get S() { return S; }, earthBT, earthI, superFields };
