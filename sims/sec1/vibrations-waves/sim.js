// Sec 1 — Chapter 7: Vibrations and waves (Vibrations et ondes) — p.91–101.
import strings from './strings.js';
import { initSim, DEBUG } from '../../../shared/sim-shell.js';
import { t, onLangChange } from '../../../shared/i18n.js';
import { num } from '../../../shared/format.js';
import { createButton, createSegmented, createSlider, el } from '../../../shared/controls.js';
import { setupCanvas, cssVar, onThemeChange, roundRect, font, arrow } from '../../../shared/draw.js';
import { createLoop } from '../../../shared/loop.js';
import { calcCell, calcSig } from '../../../shared/calc-cell.js';
import { label } from '../../../shared/figures.js';
import { drawStopwatch, fmtStopwatch } from '../../../shared/stopwatch.js';
import { drawScope, drawLFG } from '../../../shared/oscilloscope.js';
import { drawSpeaker, drawMicrophone } from '../../../shared/sound-draw.js';
import { createVoice, audioAvailable } from '../../../shared/audio.js';

const W = 600, H = 440;
const TABS = ['vibrations', 'rope', 'ripple', 'types', 'sound'];
const G = 9.8;
const PEND_L = 1;                                   // m (Experiment 7.1)
const T_PEND = 2 * Math.PI * Math.sqrt(PEND_L / G); // 2.01 s
const T_SPRING = 0.5;                               // s (Example 7.1)
const ROPE = { x0: 60, x1: 560, y: 210, pxPerM: 100, v: 1.5 };   // 5 m rope, 1.5 m/s
const M_X = 330;
const TANK = { x: 30, y: 40, w: 540, h: 330, pxPerCm: 8, v: 24 }; // 24 cm/s on the water
const VB_SOUND = [2e-3, 1e-3, 0.5e-3, 0.2e-3];

function initialState(tab) {
  switch (tab) {
    case 'vibrations': return { body: 'pendulum', amp: 10, damped: false, time: 0, sw: 0, running: false, pressed: null, pressT: 0, rows: [], calc: {}, fb: null };
    case 'rope': return { mode: 'wave', f: 1, A: 30, time: 0, pulseT: null, frozen: false, calc: {}, fb: null };
    case 'ripple': return { f: 8, dipper: 'point', strobe: false, time: 0, rulerX: 120, rulerY: 300, calc: {}, fb: null };
    case 'types': return { mode: 'transverse', time: 0, fb: null };
    case 'sound': return { f: 100, amp: 2, vb: 2e-3, sound: false, calc: {}, fb: null };
    default: return {};
  }
}
let S = Object.fromEntries(TABS.map((k) => [k, initialState(k)]));
let shell;
const cur = () => S[shell.tab];
const dec = (s) => s.replace('.', t('dec'));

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
function vec(ctx, x1, y1, x2, y2, color, w = 2.5) {
  if (Math.hypot(x2 - x1, y2 - y1) < 2) return;
  ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = w; ctx.lineCap = 'round';
  arrow(ctx, x1, y1, x2, y2, 9);
}

/* ================================================================
   Tab 1 — Vibrations: period, frequency, amplitude (Experiment 7.1, Example 7.1)
   ================================================================ */
let swHits = {};
function vibDecay(st) { return st.damped ? Math.exp(-st.time / (st.body === 'pendulum' ? 25 : 6)) : 1; }
function drawVibrations(ctx, st) {
  board(ctx);
  const k = vibDecay(st);
  if (st.body === 'pendulum') {
    const P = [200, 40], L = 280;
    const th0 = 7 * Math.PI / 180;
    const th = th0 * k * Math.cos((2 * Math.PI * st.time) / T_PEND);
    ctx.fillStyle = cssVar('--muted'); ctx.fillRect(110, 30, 180, 10);
    // extreme positions
    ctx.strokeStyle = cssVar('--muted'); ctx.setLineDash([4, 5]); ctx.lineWidth = 1;
    for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(P[0], P[1]); ctx.lineTo(P[0] + L * Math.sin(s * th0), P[1] + L * Math.cos(th0)); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(P[0], P[1]); ctx.lineTo(P[0], P[1] + L + 20); ctx.stroke(); ctx.setLineDash([]);
    const bx = P[0] + L * Math.sin(th), by = P[1] + L * Math.cos(th);
    ctx.strokeStyle = cssVar('--text'); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(P[0], P[1]); ctx.lineTo(bx, by); ctx.stroke();
    ctx.fillStyle = cssVar('--metal'); ctx.beginPath(); ctx.arc(bx, by, 13, 0, Math.PI * 2); ctx.fill();
    tag(ctx, `L = 1 m`, P[0] - 18, P[1] + L / 2, cssVar('--text'), 13, 'right', 700);
    tag(ctx, 'A', P[0] + L * Math.sin(-th0) - 16, P[1] + L * Math.cos(th0) + 18, cssVar('--text'), 14);
    tag(ctx, 'O', P[0], P[1] + L + 32, cssVar('--text'), 14);
    tag(ctx, 'B', P[0] + L * Math.sin(th0) + 16, P[1] + L * Math.cos(th0) + 18, cssVar('--text'), 14);
  } else {
    // mass on a spring, with a vertical scale in cm (1 cm ↔ 8 px)
    const top = 40, y0 = 210, PXCM = 8;
    const y = y0 + st.amp * PXCM * k * Math.cos((2 * Math.PI * st.time) / T_SPRING);
    ctx.fillStyle = cssVar('--muted'); ctx.fillRect(110, 30, 180, 10);
    ctx.strokeStyle = cssVar('--metal'); ctx.lineWidth = 2; ctx.beginPath();
    const n = 14;
    for (let i = 0; i <= n * 6; i++) { const yy = top + ((y - 20 - top) * i) / (n * 6); const xx = 200 + 14 * Math.sin((i / 6) * Math.PI * 2); if (i) ctx.lineTo(xx, yy); else ctx.moveTo(xx, yy); }
    ctx.stroke();
    ctx.fillStyle = cssVar('--metal'); roundRect(ctx, 180, y - 20, 40, 40, 6); ctx.fill();
    // scale
    const SX = 300;
    ctx.strokeStyle = cssVar('--text'); ctx.lineWidth = 1; ctx.fillStyle = cssVar('--text'); ctx.font = font(10, 700); ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    for (let c = -12; c <= 12; c++) { const yy = y0 + c * PXCM; const L = c % 5 === 0 ? 12 : 6; ctx.beginPath(); ctx.moveTo(SX, yy); ctx.lineTo(SX + L, yy); ctx.stroke(); if (c % 5 === 0) ctx.fillText(String(c), SX + 16, yy); }
    tag(ctx, 'cm', SX + 18, y0 - 12 * PXCM - 14, cssVar('--muted'), 11, 'left', 700);
    ctx.strokeStyle = cssVar('--accent'); ctx.setLineDash([4, 4]);
    for (const s of [-1, 0, 1]) { const yy = y0 + s * st.amp * PXCM; ctx.beginPath(); ctx.moveTo(230, yy); ctx.lineTo(SX - 4, yy); ctx.stroke(); }
    ctx.setLineDash([]);
    tag(ctx, 'A', 244, y0 - st.amp * PXCM - 8, cssVar('--accent'), 13); tag(ctx, 'O', 244, y0 - 8, cssVar('--accent'), 13); tag(ctx, 'B', 244, y0 + st.amp * PXCM - 8, cssVar('--accent'), 13);
  }
  swHits = drawStopwatch(ctx, 470, 200, 80, st.sw, { pressed: st.pressed, running: st.running });
  hint(ctx, t('hint.vib'));
}

/* ================================================================
   Tab 2 — A signal and a wave on a rope (Experiment 7.2)
   ================================================================ */
const PULSE = 0.4; // s: duration of the hump at the source
function sourceY(st, tt) {
  if (st.mode === 'pulse') {
    if (st.pulseT == null) return 0;
    const u = tt - st.pulseT;
    return u > 0 && u < PULSE ? Math.sin((Math.PI * u) / PULSE) : 0;
  }
  return tt > 0 ? Math.sin(2 * Math.PI * st.f * tt) : 0;
}
const ropeY = (st, x) => {
  const d = (x - ROPE.x0) / ROPE.pxPerM;
  return st.A * sourceY(st, st.time - d / ROPE.v) * (1 - 0.25 * (x - ROPE.x0) / (ROPE.x1 - ROPE.x0));
};
function drawRope(ctx, st) {
  board(ctx);
  // fixed support and hand
  ctx.fillStyle = cssVar('--muted'); ctx.fillRect(ROPE.x1, ROPE.y - 60, 14, 120);
  ctx.strokeStyle = '#b08a4a'; ctx.lineWidth = 4; ctx.lineJoin = 'round';
  ctx.beginPath();
  for (let x = ROPE.x0; x <= ROPE.x1; x += 3) { const y = ROPE.y - ropeY(st, x); if (x === ROPE.x0) ctx.moveTo(x, y); else ctx.lineTo(x, y); }
  ctx.stroke();
  const hy = ROPE.y - ropeY(st, ROPE.x0);
  ctx.fillStyle = '#e0b48a'; ctx.beginPath(); ctx.ellipse(ROPE.x0 - 14, hy, 16, 11, 0, 0, Math.PI * 2); ctx.fill();
  tag(ctx, 'O', ROPE.x0, ROPE.y + 52, cssVar('--text'), 14);
  // ribbon at M
  const my = ROPE.y - ropeY(st, M_X);
  ctx.fillStyle = cssVar('--minus'); ctx.beginPath(); ctx.moveTo(M_X, my); ctx.lineTo(M_X - 8, my + 22); ctx.lineTo(M_X + 8, my + 22); ctx.fill();
  tag(ctx, 'M', M_X, ROPE.y + 52, cssVar('--minus'), 14);
  ctx.strokeStyle = cssVar('--minus'); ctx.setLineDash([3, 4]); ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(M_X, ROPE.y - st.A - 10); ctx.lineTo(M_X, ROPE.y + st.A + 10); ctx.stroke(); ctx.setLineDash([]);
  // scale under the rope: 1 m ↔ 100 px, graduated every 10 cm
  const SY = ROPE.y + 80;
  ctx.strokeStyle = cssVar('--text'); ctx.lineWidth = 1; ctx.fillStyle = cssVar('--text'); ctx.font = font(10, 700); ctx.textAlign = 'center'; ctx.textBaseline = 'top';
  ctx.beginPath(); ctx.moveTo(ROPE.x0, SY); ctx.lineTo(ROPE.x1, SY); ctx.stroke();
  for (let c = 0; c <= 50; c++) { const x = ROPE.x0 + c * 10; const L = c % 10 === 0 ? 12 : c % 5 === 0 ? 8 : 4; ctx.beginPath(); ctx.moveTo(x, SY); ctx.lineTo(x, SY + L); ctx.stroke(); if (c % 10 === 0) ctx.fillText(`${c / 10} m`, x, SY + 14); }
  // direction of propagation
  vec(ctx, 420, 70, 520, 70, cssVar('--meter-v'), 2.5);
  tag(ctx, t('lbl.propagation'), 470, 52, cssVar('--meter-v'), 12, 'center', 700);
  if (st.frozen) label(ctx, t('lbl.frozen'), 150, 60, { size: 14, weight: 800, color: cssVar('--accent') });
  hint(ctx, t(st.mode === 'pulse' ? 'hint.pulse' : 'hint.wave'));
}

/* ================================================================
   Tab 3 — Ripple tank (Experiment 7.3)
   ================================================================ */
const lambdaCm = (st) => TANK.v / st.f;
function drawRipple(ctx, st) {
  board(ctx);
  const { x, y, w, h, pxPerCm } = TANK;
  ctx.save();
  ctx.beginPath(); roundRect(ctx, x, y, w, h, 10); ctx.clip();
  ctx.fillStyle = '#9fc6dd'; ctx.fillRect(x, y, w, h);
  const lam = lambdaCm(st) * pxPerCm, vpx = TANK.v * pxPerCm;
  const tt = st.time;
  const src = st.dipper === 'point' ? [x + 110, y + h / 2] : null;
  const maxR = vpx * tt;
  // bright lines = crests, dark lines = troughs
  for (let k = 0; ; k++) {
    const rc = vpx * tt - (k + 0.25) * lam;
    if (rc < -lam) break;
    for (const [off, col] of [[0, 'rgba(255,255,255,0.75)'], [lam / 2, 'rgba(20,60,90,0.45)']]) {
      const r = rc - off;
      if (r <= 0 || r > maxR) continue;
      ctx.strokeStyle = col; ctx.lineWidth = Math.max(2, lam * 0.22);
      ctx.beginPath();
      if (src) ctx.arc(src[0], src[1], r, 0, Math.PI * 2);
      else { ctx.moveTo(x + 40 + r, y); ctx.lineTo(x + 40 + r, y + h); }
      ctx.stroke();
    }
    if (k > 200) break;
  }
  // dipper
  ctx.fillStyle = cssVar('--metal');
  if (src) { ctx.beginPath(); ctx.arc(src[0], src[1], 6, 0, Math.PI * 2); ctx.fill(); }
  else ctx.fillRect(x + 32, y + 10, 8, h - 20);
  // cork: its height oscillates (shown by its size and an inset)
  const CX = x + 330, CY = y + 90;
  const d = src ? Math.hypot(CX - src[0], CY - src[1]) : CX - (x + 40);
  const z = d < maxR ? Math.sin(2 * Math.PI * (st.f * tt - d / lam)) : 0;
  ctx.fillStyle = '#c8954e'; ctx.beginPath(); ctx.arc(CX, CY, 7 + 2 * z, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  tag(ctx, t('lbl.cork'), CX + 14, CY - 14, cssVar('--text'), 12, 'left', 700);
  // inset: side view of the cork
  const IX = 505, IY = 96;
  ctx.fillStyle = cssVar('--surface'); roundRect(ctx, IX - 50, IY - 46, 100, 92, 8); ctx.fill();
  ctx.strokeStyle = '#4b8ad6'; ctx.lineWidth = 2; ctx.beginPath();
  for (let k = -40; k <= 40; k += 2) { const yy = IY - 10 * Math.sin(2 * Math.PI * (st.f * tt - (d + k / 3) / lam)) * (d < maxR ? 1 : 0); if (k === -40) ctx.moveTo(IX + k, yy); else ctx.lineTo(IX + k, yy); }
  ctx.stroke();
  ctx.fillStyle = '#c8954e'; ctx.fillRect(IX - 7, IY - 10 * z - 8, 14, 10);
  tag(ctx, t('lbl.side'), IX, IY + 36, cssVar('--muted'), 10, 'center', 700);
  // ruler graduated in cm (drag it)
  drawCmRuler(ctx, st.rulerX, st.rulerY, 20);
  if (st.strobe) { ctx.fillStyle = 'rgba(0,0,0,0.6)'; roundRect(ctx, x + w / 2 - 170, y + h - 34, 340, 26, 8); ctx.fill(); tag(ctx, t('lbl.strobe'), x + w / 2, y + h - 21, '#ffffff', 13); }
  hint(ctx, t('hint.ripple'));
}
function drawCmRuler(ctx, x, y, lenCm) {
  const k = TANK.pxPerCm;
  ctx.fillStyle = 'rgba(255, 236, 160, 0.88)'; ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 1;
  roundRect(ctx, x - 10, y, lenCm * k + 20, 34, 4); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = '#222'; ctx.fillStyle = '#222'; ctx.font = font(10, 700); ctx.textAlign = 'center'; ctx.textBaseline = 'top';
  for (let mm = 0; mm <= lenCm * 2; mm++) {
    const px = x + (mm * k) / 2; const L = mm % 2 === 0 ? 12 : 6;
    ctx.beginPath(); ctx.moveTo(px, y); ctx.lineTo(px, y + L); ctx.stroke();
    if (mm % 4 === 0) ctx.fillText(String(mm / 2), px, y + 14);
  }
  ctx.textAlign = 'right'; ctx.fillText('cm', x + lenCm * k + 8, y + 24);
}

/* ================================================================
   Tab 4 — Transverse and longitudinal waves (Experiment 7.4, Fig. 7.14)
   ================================================================ */
function drawTypes(ctx, st) {
  board(ctx);
  const tt = st.time, f = 1, v = 120, lam = v / f; // px
  const x0 = 60, x1 = 560, Y = 200;
  if (st.mode === 'sound') {
    drawSpeaker(ctx, { x: 50, y: Y, size: 1, dir: 1, cone: 4 * Math.sin(2 * Math.PI * f * tt) });
    for (let i = 0; i < 26; i++) for (let j = 0; j < 9; j++) {
      const xe = 100 + i * 18 + (j % 2) * 9, ye = Y - 80 + j * 20;
      const ph = 2 * Math.PI * (f * tt - (xe - 100) / lam);
      const dx = xe - 100 < v * tt ? 7 * Math.sin(ph) : 0;
      const mark = i === 12 && j === 4;
      ctx.fillStyle = mark ? cssVar('--minus') : cssVar('--muted');
      ctx.beginPath(); ctx.arc(xe + dx, ye, mark ? 5 : 3, 0, Math.PI * 2); ctx.fill();
    }
  } else {
    // slinky spring: 50 coils
    const n = 50;
    for (let i = 0; i <= n; i++) {
      const xe = x0 + ((x1 - x0) * i) / n;
      const ph = 2 * Math.PI * (f * tt - (xe - x0) / lam);
      const on = xe - x0 < v * tt;
      const dx = st.mode === 'longitudinal' && on ? 9 * Math.sin(ph) : 0;
      const dy = st.mode === 'transverse' && on ? 35 * Math.sin(ph) : 0;
      const mark = i === 25;
      ctx.strokeStyle = mark ? cssVar('--minus') : cssVar('--metal'); ctx.lineWidth = mark ? 3 : 1.8;
      ctx.beginPath(); ctx.ellipse(xe + dx, Y - dy, 4, 26, 0, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.fillStyle = '#e0b48a'; ctx.beginPath(); ctx.ellipse(x0 - 20, Y - (st.mode === 'transverse' ? 35 * Math.sin(2 * Math.PI * f * tt) : 0), 16, 11, 0, 0, Math.PI * 2); ctx.fill();
  }
  // arrows: propagation and vibration
  vec(ctx, 380, 70, 500, 70, cssVar('--meter-v'), 3); tag(ctx, t('lbl.propagation'), 440, 52, cssVar('--meter-v'), 12, 'center', 700);
  const mx = st.mode === 'sound' ? 100 + 12 * 18 : x0 + (x1 - x0) / 2;
  if (st.mode === 'transverse') { vec(ctx, mx + 30, Y + 10, mx + 30, Y - 40, cssVar('--minus')); vec(ctx, mx + 30, Y - 10, mx + 30, Y + 40, cssVar('--minus')); }
  else { vec(ctx, mx - 6, Y + 90, mx - 36, Y + 90, cssVar('--minus')); vec(ctx, mx + 6, Y + 90, mx + 36, Y + 90, cssVar('--minus')); }
  tag(ctx, t('lbl.vibration'), mx + (st.mode === 'transverse' ? 44 : 0), st.mode === 'transverse' ? Y - 52 : Y + 112, cssVar('--minus'), 12, st.mode === 'transverse' ? 'left' : 'center', 700);
  hint(ctx, t(`hint.t.${st.mode}`));
}

/* ================================================================
   Tab 5 — Sound on the oscilloscope (Experiment 7.5)
   ================================================================ */
let voice = null;
function updateVoice(st) {
  if (st.sound && shell.tab === 'sound') {
    if (!voice) voice = createVoice({ freq: st.f, gain: 0 });
    voice?.setFreq(st.f); voice?.setGain(0.05 * st.amp);
  } else voice?.setGain(0);
}
function drawSound(ctx, st) {
  board(ctx);
  const g = drawLFG(ctx, 20, 30, 170, { name: t('lbl.lfg'), display: `${num(st.f, 0)} Hz`, shape: 'sine' }) || {};
  const ph = performance.now() / 1000;
  drawSpeaker(ctx, { x: 80, y: 250, size: 1, dir: 1, cone: 3 * Math.sin(ph * 40) * st.amp / 3 });
  drawMicrophone(ctx, { x: 240, y: 250, dir: -1 });
  // wires: LFG → speaker, microphone → scope
  ctx.strokeStyle = cssVar('--wire'); ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(g.out1?.[0] ?? 80, g.out1?.[1] ?? 122); ctx.quadraticCurveTo(60, 190, 70, 230); ctx.stroke();
  // sound arcs
  ctx.strokeStyle = cssVar('--muted'); ctx.lineWidth = 1.5;
  for (let k = 0; k < 4; k++) { const r = 20 + ((ph * 60 + k * 25) % 100); ctx.globalAlpha = 1 - r / 120; ctx.beginPath(); ctx.arc(100, 250, r, -0.5, 0.5); ctx.stroke(); }
  ctx.globalAlpha = 1;
  const vbText = st.vb >= 1e-3 ? `${num(st.vb * 1000, 0)} ms/div` : `${num(st.vb * 1000, 1)} ms/div`;
  const sc = drawScope(ctx, {
    x: 300, y: 30, d: 24, steady: true, curve: (xd) => st.amp * Math.sin(2 * Math.PI * st.f * xd * st.vb + 0.6),
    svLabel: t('lbl.svFixed'), vbLabel: vbText, svName: 'Sv', vbName: t('lbl.timebase'),
  });
  ctx.strokeStyle = cssVar('--wire'); ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(262, 252); ctx.quadraticCurveTo(290, 320, sc.A[0], sc.A[1]); ctx.stroke();
  hint(ctx, t('hint.sound'));
}

/* ================================================================
   Draw, loop, pointer
   ================================================================ */
function draw() {
  if (!shell) return;
  const ctx = view.begin();
  const st = cur();
  switch (shell.tab) {
    case 'vibrations': drawVibrations(ctx, st); break;
    case 'rope': drawRope(ctx, st); break;
    case 'ripple': drawRipple(ctx, st); break;
    case 'types': drawTypes(ctx, st); break;
    case 'sound': drawSound(ctx, st); break;
    default: break;
  }
}
let tick = 0;
const loop = createLoop({
  dt: 1 / 60,
  step(dt) {
    if (!shell) return false;
    const st = cur();
    switch (shell.tab) {
      case 'vibrations':
        st.time += dt; if (st.running) st.sw += dt;
        if (st.pressed && st.time - st.pressT > 0.15) st.pressed = null;
        return true;
      case 'rope': if (!st.frozen) st.time += dt; return true;
      case 'ripple': if (!st.strobe) st.time += dt / 4; return true;   // slow motion ×4
      case 'types': st.time += dt; return true;
      case 'sound': return true;
      default: return false;
    }
  },
  render() { draw(); if (++tick % 15 === 0 && shell.tab === 'vibrations') updateMeasures(); },
});
let drag = null;
canvas.addEventListener('pointerdown', (ev) => {
  const p = view.toLogical(ev);
  const st = cur();
  if (shell.tab === 'vibrations') {
    for (const [id, h] of Object.entries(swHits)) if (Math.hypot(p.x - h.x, p.y - h.y) < Math.max(h.r, 22)) { press(id); ev.preventDefault(); return; }
  } else if (shell.tab === 'ripple') {
    if (p.x > st.rulerX - 10 && p.x < st.rulerX + 180 && p.y > st.rulerY && p.y < st.rulerY + 34) { drag = { dx: p.x - st.rulerX, dy: p.y - st.rulerY }; ev.preventDefault(); canvas.setPointerCapture(ev.pointerId); }
  }
});
canvas.addEventListener('pointermove', (ev) => {
  if (!drag) return;
  const p = view.toLogical(ev); const st = cur();
  st.rulerX = Math.max(10, Math.min(W - 180, p.x - drag.dx)); st.rulerY = Math.max(40, Math.min(H - 70, p.y - drag.dy)); requestDraw();
});
canvas.addEventListener('pointerup', () => { drag = null; });
function press(id) {
  const st = cur();
  st.pressed = id; st.pressT = st.time;
  if (id === 'start') st.running = true;
  else if (id === 'stop') st.running = false;
  else if (id === 'reset' && !st.running) st.sw = 0;
  updateMeasures();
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
const slider = (o) => createSlider(o).root;

function build() {
  const tab = shell.tab, st = cur();
  const items = [];
  if (tab === 'vibrations') {
    items.push(seg('ctl.body', [['pendulum', 'body.pendulum'], ['spring', 'body.spring']], st.body, (v) => { st.body = v; st.time = 0; st.rows = []; st.calc = {}; st.fb = null; buildTab(); }));
    if (st.body === 'spring') items.push(slider({ labelKey: 'ctl.amp', min: 2, max: 10, step: 1, value: st.amp, format: (x) => `${num(x, 0)} cm`, onInput: (x) => { st.amp = x; st.time = 0; ui.sig = null; updateMeasures(); } }));
    items.push(seg('ctl.damped', [['no', 'damped.no'], ['yes', 'damped.yes']], st.damped ? 'yes' : 'no', (v) => { st.damped = v === 'yes'; st.time = 0; updateMeasures(); }));
    items.push(btnRow(
      createButton({ labelKey: 'ctl.record', variant: 'primary', onClick: () => record(st) }),
      createButton({ labelKey: 'ctl.restart', onClick: () => { st.time = 0; updateMeasures(); } }),
      resetBtn(tab)));
    items.push(hintP('hint.vibCtl'));
  } else if (tab === 'rope') {
    items.push(seg('ctl.ropeMode', [['pulse', 'mode.pulse'], ['wave', 'mode.wave']], st.mode, (v) => { st.mode = v; st.time = 0; st.pulseT = null; st.frozen = false; st.calc = {}; st.fb = null; buildTab(); }));
    if (st.mode === 'pulse') items.push(btnRow(createButton({ labelKey: 'ctl.snap', variant: 'primary', onClick: () => { st.time = 0; st.pulseT = 0.05; st.frozen = false; } })));
    else {
      items.push(slider({ labelKey: 'ctl.f', min: 0.5, max: 3, step: 0.25, value: st.f, format: (x) => `${num(x, 2)} Hz`, onInput: (x) => { st.f = x; st.time = 0; st.frozen = false; st.calc = {}; st.fb = null; ui.sig = null; buildTab(); } }));
      items.push(btnRow(createButton({ labelKey: st.frozen ? 'ctl.unfreeze' : 'ctl.freeze', variant: 'primary', onClick: () => { st.frozen = !st.frozen; buildTab(); } })));
    }
    items.push(slider({ labelKey: 'ctl.A', min: 10, max: 50, step: 5, value: st.A, format: (x) => `${num(x / 100, 2)} m`, onInput: (x) => { st.A = x; } }));
    items.push(btnRow(resetBtn(tab)));
    items.push(hintP(`hint.${st.mode}Ctl`));
  } else if (tab === 'ripple') {
    items.push(seg('ctl.dipper', [['point', 'dipper.point'], ['line', 'dipper.line']], st.dipper, (v) => { st.dipper = v; st.time = 0; updateMeasures(); }));
    items.push(slider({ labelKey: 'ctl.fDipper', min: 4, max: 16, step: 1, value: st.f, format: (x) => `${num(x, 0)} Hz`, onInput: (x) => { st.f = x; st.time = 0; st.calc = {}; st.fb = null; ui.sig = null; updateMeasures(); } }));
    items.push(seg('ctl.strobe', [['off', 'strobe.off'], ['on', 'strobe.on']], st.strobe ? 'on' : 'off', (v) => { st.strobe = v === 'on'; updateMeasures(); }));
    items.push(btnRow(resetBtn(tab)));
    items.push(hintP('hint.rippleCtl'));
  } else if (tab === 'types') {
    items.push(seg('ctl.typeMode', [['transverse', 'type.transverse'], ['longitudinal', 'type.longitudinal'], ['sound', 'type.sound']], st.mode, (v) => { st.mode = v; st.time = 0; buildTab(); }));
    items.push(btnRow(createButton({ labelKey: 'ctl.restart', onClick: () => { st.time = 0; } })));
    items.push(hintP('hint.typesCtl'));
  } else {
    items.push(slider({ labelKey: 'ctl.fLfg', min: 50, max: 1000, step: 10, value: st.f, format: (x) => `${num(x, 0)} Hz`, onInput: (x) => { st.f = x; st.calc = {}; st.fb = null; ui.sig = null; updateVoice(st); updateMeasures(); } }));
    items.push(slider({ labelKey: 'ctl.ampLfg', min: 0.5, max: 3.5, step: 0.5, value: st.amp, format: (x) => num(x, 1), onInput: (x) => { st.amp = x; updateVoice(st); } }));
    items.push(seg('ctl.vb', VB_SOUND.map((v) => [v, `vb.${Math.round(v * 1e4)}`]), st.vb, (v) => { st.vb = Number(v); st.calc = {}; st.fb = null; ui.sig = null; updateMeasures(); }));
    if (audioAvailable()) items.push(seg('ctl.sound', [['off', 'sound.off'], ['on', 'sound.on']], st.sound ? 'on' : 'off', (v) => { st.sound = v === 'on'; updateVoice(st); }));
    items.push(btnRow(resetBtn(tab)));
    items.push(hintP('hint.soundCtl'));
  }
  controlsBody.append(...items);
  ui.dl = el('dl', { class: 'meas' });
  ui.status = el('div', { class: 'status', hidden: '' });
  ui.tables = el('div');
  ui.clear = createButton({ labelKey: 'ctl.clearTable', variant: 'ghost', onClick: () => { const s = cur(); s.rows = []; s.fb = null; ui.sig = null; updateMeasures(); } });
  ui.clearRow = el('div', { class: 'btn-row', style: 'margin-top:8px' }, [ui.clear]);
  measuresBody.append(ui.dl, ui.status, ui.tables, ui.clearRow);
}

function record(st) {
  if (st.running || st.sw < 0.5) { st.fb = { type: 'warn', key: 'fb.stopFirst' }; updateMeasures(); return; }
  st.rows.push({ t: Math.round(st.sw * 100) / 100 });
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

function updateMeasures() {
  if (!shell || !ui.dl) return;
  const tab = shell.tab, st = cur();
  const rows = [];
  let tableBuilder = null;
  ui.clearRow.hidden = true;
  if (tab === 'vibrations') {
    rows.push([t('m.stopwatch'), fmtStopwatch(st.sw)]);
    if (st.body === 'spring') rows.push([t('m.segment'), `${num(2 * st.amp, 0)} cm`]);
    if (st.rows.length) ui.clearRow.hidden = false;
    tableBuilder = () => vibTables(st);
  } else if (tab === 'rope') {
    rows.push(['v', `${dec(num(ROPE.v, 1))} m/s`]);
    if (st.mode === 'wave') { rows.push(['f', `${num(st.f, 2)} Hz`]); tableBuilder = () => [qTable(st, [
      [`lam${st.f}`, t('row.lamRope'), ROPE.v / st.f, 2, Math.max(0.03, (ROPE.v / st.f) * 0.04)],
      [`T${st.f}`, t('row.Trope'), 1 / st.f, 2],
    ])]; }
  } else if (tab === 'ripple') {
    rows.push(['f', `${num(st.f, 0)} Hz`]);
    tableBuilder = () => [qTable(st, [
      [`lr${st.f}`, t('row.lamRipple'), lambdaCm(st), 1, Math.max(0.15, lambdaCm(st) * 0.05)],
      [`vr${st.f}`, t('row.vRipple'), TANK.v, 0, 1.5],
    ]), h3('tbl.book'), qTable(st, [
      ['e72T', t('row.e72T'), 4, 1], ['e72f', t('row.e72f'), 0.25, 2],
      ['p3T', t('row.p3T'), 0.2, 2], ['p3v', t('row.p3v'), 0.15, 2],
      ['p5v', t('row.p5v'), 2, 1], ['p5d', t('row.p5d'), 240, 0, 1],
    ])];
  } else if (tab === 'types') {
    rows.push([t('m.type'), t(st.mode === 'transverse' ? 'm.transverse' : 'm.longitudinal')]);
  } else {
    rows.push(['f (LFG)', `${num(st.f, 0)} Hz`]);
    tableBuilder = () => [qTable(st, [
      [`sT${st.f}_${st.vb}`, t('row.Tscope'), 1000 / st.f, 2, Math.max(0.05, 1000 / st.f * 0.03)],
      [`sf${st.f}_${st.vb}`, t('row.fScope'), st.f, 0, Math.max(2, st.f * 0.03)],
    ]), h3('tbl.em'), qTable(st, [
      ['p1T', t('row.p1T'), 1 / 9e7 * 1e8, 2, 0.02], ['p1v', t('row.p1v'), 3.0, 1, 0.03],
      ['p2', t('row.p2'), 0.03, 3, 0.0005], ['p4', t('row.p4'), 7, 1, 0.1], ['p6', t('row.p6'), 2.25e8 / 590e-9 / 1e14, 2, 0.03],
    ])];
  }
  ui.dl.replaceChildren(...rows.flatMap(([k, val]) => [el('dt', {}, k), el('dd', {}, val)]));
  if (!st.fb) ui.status.hidden = true;
  else { ui.status.hidden = false; ui.status.className = `status ${st.fb.type || ''}`; ui.status.textContent = t(st.fb.key); }
  if (tableBuilder) {
    const sig = JSON.stringify([tab, st.body, st.amp, st.rows?.length, st.f, st.vb, st.mode]) + calcSig([st, ...(st.rows || [])]);
    if (sig !== ui.sig) { ui.sig = sig; ui.tables.replaceChildren(...tableBuilder()); }
  } else { ui.sig = null; ui.tables.replaceChildren(); }
}
function vibTables(st) {
  const out = [];
  if (st.rows.length) {
    out.push(el('table', { class: 'data' }, [el('thead', {}, el('tr', {}, [th(t('col.trial')), th(t('col.t10')), th('T = t / 10 (s)')])),
      el('tbody', {}, st.rows.map((r, i) => el('tr', {}, [td(String(i + 1)), td(num(r.t, 2)), calcCell(r, 'T', { expected: r.t / 10, decimals: 3, tol: 0.002, onCheck: onCheckFor(st) })])))]));
  } else out.push(el('p', { class: 'muted', style: 'margin:8px 0 0;font-size:0.88rem' }, t('tbl.vibEmpty')));
  const T = st.body === 'pendulum' ? T_PEND : T_SPRING;
  const rows = [['f', t('row.f'), 1 / T, 2, Math.max(0.02, (1 / T) * 0.03)]];
  if (st.body === 'spring') rows.push([`a${st.amp}`, t('row.a'), st.amp, 0, 0.1]);
  out.push(h3('tbl.deduce'), qTable(st, rows));
  out.push(h3('tbl.book'), qTable(st, [['e71a', t('row.e71a'), 10, 0], ['e71f', t('row.e71f'), 2, 1], ['e71T', t('row.e71T'), 0.5, 2]]));
  return out;
}

function buildTab() {
  controlsBody.replaceChildren(); measuresBody.replaceChildren();
  ui = {};
  build(); updateMeasures();
  if (shell.tab !== 'sound') voice?.setGain(0); else updateVoice(cur());
  loop.start(); requestDraw();
}
onLangChange(() => { if (shell) buildTab(); });

shell = initSim({
  strings,
  tabs: TABS.map((id) => ({ id, labelKey: `tab.${id}` })),
  initialTab: 'vibrations',
  onTab: buildTab,
});
shell.start();

if (DEBUG) window.__sim = { get S() { return S; }, get tab() { return shell.tab; }, T_PEND };
