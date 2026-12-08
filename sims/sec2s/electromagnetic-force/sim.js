// Sec 2 S — Chapter 19: the electromagnetic force (Laplace's force): Experiment 19.1, Laplace's law, Laplace's rails,
// suspended rods, interaction of currents, the electrodynamic loudspeaker (real sound) and the DC motor.
import strings from './strings.js';
import { initSim, DEBUG } from '../../../shared/sim-shell.js';
import { t, onLangChange } from '../../../shared/i18n.js';
import { num, qty, sci } from '../../../shared/format.js';
import { createButton, createSegmented, createSlider, el } from '../../../shared/controls.js';
import { setupCanvas, cssVar, onThemeChange, roundRect, arrow } from '../../../shared/draw.js';
import { createLoop } from '../../../shared/loop.js';
import { label } from '../../../shared/figures.js';
import { calcCell, calcSig, calcDone } from '../../../shared/calc-cell.js';
import { symCell, symSwitch, symMeter } from '../../../shared/circuit-draw.js';
import { drawSoundArcs } from '../../../shared/sound-draw.js';
import { audioAvailable, createVoice, setMuted, isMuted, setVolume, getVolume } from '../../../shared/audio.js';

const TAU2 = 2 * Math.PI, DEG = Math.PI / 180, PI = Math.PI, G = 9.8;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const hyp = Math.hypot;
const sgn = (x) => (x > 0 ? 1 : x < 0 ? -1 : 0);

/* ================================================================
   Physics and fixed values
   ================================================================ */
// Experiment 19.1 (values approved by the owner): rod 20 cm, 10 g, field 0.10 T over 3 cm centred 17.5 cm below O
const EXP = { L: 0.2, m: 0.01, l: 0.03, d: 0.175 };
const expB = (st) => (st.strong ? 0.2 : 0.1);
const expF = (st) => (st.on && st.mag ? st.I * EXP.l * expB(st) * Math.sin(st.th * DEG) : 0);
const expAlpha = (F) => Math.asin(clamp((F * EXP.d) / (EXP.m * G * EXP.L / 2), -1, 1)) / DEG;
const RAIL = { l: 0.1, m: 0.02, len: 0.4 };
const INC = { l: 0.1, m: 0.02 };
const HANG = { l: 0.1, m: 0.01 };
const SPR = { l: 0.2, m: 0.02, k: 10 };
const Fpar = (I1, I2, dm) => (2e-7 * I1 * I2) / dm;
const MOT = { L: 0.1, l: 0.05, I: 2, B: 0.1 };
const SPK = { I: 0.2, R: 0.02, B: 0.5 };
const TRI = { I: 2, B: 0.5, CA: 0.04, CD: 0.03 };

/* ================================================================
   State
   ================================================================ */
function initialState(tab) {
  switch (tab) {
    case 'exp': return { on: false, mag: true, I: 2, sI: 1, sB: 1, strong: false, th: 90, a: 0, w: 0, rows: [], fb: null };
    case 'law': return { sc: 'free', I: 5, l: 20, B: 0.1, phi: 60, bdir: 'plane', c7: 'a', q: '5a', ans: null, rows: [], fb: null };
    case 'rails': return { sc: 'rails', on: false, bdir: 'down', I: 5, B: 0.1, u: 0.5, v: 0, h: 0, vh: 0, Ii: 5, Bi: 0.1, al: 20, s: 0.5, vs: 0, rows: [], fb: null };
    case 'hang': return { sc: 'ex14', I: 1.7, B: 0.2, bup: true, a: 0, w: 0, on: false, sB: 1, Is: 2, Bs: 0.3, rows: [], fb: null };
    case 'wires': return { sc: 'two', I1: 5, I2: 10, d: 10, same: true, rows: [], fb: null };
    case 'speaker': return { sc: 'speaker', sup: 'off', f: 440, amp: 0.6, sense: 1, x: 0, rows: [], fb: null };
    default: return { sc: 'motor', on: false, comm: true, sense: 1, I: 2, phi: 20 * DEG, w: 0, phi12: 0, ccw: true, rows: [], fb: null };
  }
}
const TABS = ['exp', 'law', 'rails', 'hang', 'wires', 'speaker', 'motor'];
let S = Object.fromEntries(TABS.map((k) => [k, initialState(k)]));

/* ================================================================
   Canvas and loop
   ================================================================ */
const HEIGHTS = { exp: 380, law: 400, rails: 380, hang: 380, wires: 380, speaker: 400, motor: 420 };
let shell;
let drawQueued = false;
let now = 0;
const canvas = document.getElementById('stage');
canvas.style.touchAction = 'none';
const view = setupCanvas(canvas, { width: 600, height: 380, maxHeightVh: () => (window.innerWidth < 880 ? 50 : 74), onResize: () => requestDraw() });
function requestDraw() { if (drawQueued) return; drawQueued = true; requestAnimationFrame(() => { drawQueued = false; draw(); }); }
onThemeChange(() => requestDraw());

function stepExp(st, dt) {
  const F = expF(st), dir = -st.sI * st.sB, J = (EXP.m * EXP.L * EXP.L) / 3;
  const tq = dir * F * EXP.d - EXP.m * G * (EXP.L / 2) * Math.sin(st.a);
  st.w += (tq / J - 5 * st.w) * dt; st.a += st.w * dt;
}
function railsForce(st) {
  // current from D (back rail) to C (front rail): ℓ = +z (towards the viewer); x along the rails, y up
  const F = st.on && st.h <= 0.003 ? st.I * RAIL.l * st.B : 0;
  return { F, dir: { down: 'right', up: 'left', right: 'upF', left: 'downF' }[st.bdir] };
}
function stepRails(st, dt) {
  if (st.sc === 'ex15') {
    const a = st.al * DEG, Fx = (st.bup2 === false ? -1 : 1) * st.Ii * INC.l * st.Bi;
    const acc = (Fx * Math.cos(a) - INC.m * G * Math.sin(a)) / INC.m;
    st.vs += (acc - 2 * st.vs) * dt; st.s += (st.vs * dt) / 0.35;
    if (st.s < 0.2) { st.s = 0.2; st.vs = Math.max(0, st.vs); } if (st.s > 0.92) { st.s = 0.92; st.vs = Math.min(0, st.vs); }
    return;
  }
  const { F, dir } = railsForce(st);
  if (dir === 'right' || dir === 'left') {
    st.v += ((dir === 'right' ? 1 : -1) * F / RAIL.m) * dt; st.u += (st.v * dt) / RAIL.len;
    if (st.u < 0.04) { st.u = 0.04; st.v = 0; } if (st.u > 0.96) { st.u = 0.96; st.v = 0; }
  } else {
    const up = dir === 'upF' ? F : -F;
    if (st.h > 0 || up > RAIL.m * G) { st.vh += (up / RAIL.m - G) * dt; st.h += st.vh * dt; if (st.h <= 0) { st.h = 0; st.vh = 0; } }
  }
}
function hangF(st) { return st.I * HANG.l * st.B * (st.bup ? 1 : -1); }
function stepHang(st, dt) {
  if (st.sc !== 'ex14') return;
  const F = hangF(st), Lm = 0.2;
  st.w += ((F * Math.cos(st.a) - HANG.m * G * Math.sin(st.a)) / (HANG.m * Lm) - 4 * st.w) * dt; st.a += st.w * dt;
}
function motorSign(st, phi) {
  if (!st.on) return 0;
  if (!st.comm) return st.sense;
  const c = Math.cos(phi);
  return Math.abs(c) < 0.2 ? 0 : st.sense * sgn(c);
}
function stepMotor(st, dt) {
  if (st.sc !== 'motor') return;
  const s = motorSign(st, st.phi), G0 = s * Math.cos(st.phi) * (st.I / 2);
  st.w += (14 * G0 - 1.1 * st.w) * dt; st.phi += st.w * dt;
}
const loop = createLoop({
  step(dt) {
    now += dt;
    if (!shell) return false;
    const st = S[shell.tab];
    for (let k = 0; k < 4; k++) {
      const h = dt / 4;
      if (shell.tab === 'exp') stepExp(st, h);
      if (shell.tab === 'rails') stepRails(st, h);
      if (shell.tab === 'hang') stepHang(st, h);
      if (shell.tab === 'motor') stepMotor(st, h);
    }
    return true;
  },
  render() { draw(); updateMeasures(); },
});

/* ---------- real sound of the loudspeaker ---------- */
let tone = null;
function updateAudio() {
  const st = S.speaker;
  const want = shell && shell.tab === 'speaker' && st.sc === 'speaker' && st.sup === 'ac' && st.amp > 0 && !isMuted();
  if (want) {
    if (!tone) tone = createVoice({ freq: st.f });
    if (tone) { tone.setFreq(st.f); tone.setGain(0.22 * st.amp); }
  } else if (tone) { tone.stop(); tone = null; }
}

/* ================================================================
   Drawing helpers
   ================================================================ */
function note(ctx, s, x, y, align = 'center', size = 11, color = cssVar('--muted'), weight = 700) { label(ctx, s, x, y, { size, weight, color, align, halo: color !== '#fff' }); }
const INK = () => cssVar('--text');
const CB = '#e07b00', CU = '#c47a3a', CF = '#d6342c', CI = '#2f6fd6', CG = '#2e8b57';
function vec(ctx, x, y, dx, dy, color, name, width = 2.6) {
  if (hyp(dx, dy) < 2) return;
  ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = width; arrow(ctx, x, y, x + dx, y + dy, 9);
  if (name) { const L = hyp(dx, dy); note(ctx, name, x + dx + (dx / L) * 14, y + dy + (dy / L) * 14, 'center', 12, color, 800); }
}
const dashed = (ctx, x1, y1, x2, y2, c = cssVar('--muted')) => { ctx.strokeStyle = c; ctx.lineWidth = 1.2; ctx.setLineDash([5, 4]); ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); ctx.setLineDash([]); };
// ⊙ (out of the page) or ⊗ (into the page); color of the symbol, filled disc when bg given
function dotCross(ctx, x, y, out, r = 8, color = CB, bg = null) {
  if (bg) { ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU2); ctx.fill(); }
  ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = Math.max(1.3, r / 5);
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU2); ctx.stroke();
  if (out) { ctx.beginPath(); ctx.arc(x, y, Math.max(1.6, r * 0.25), 0, TAU2); ctx.fill(); }
  else { const k = r * 0.6; ctx.beginPath(); ctx.moveTo(x - k, y - k); ctx.lineTo(x + k, y + k); ctx.moveTo(x + k, y - k); ctx.lineTo(x - k, y + k); ctx.stroke(); }
}
// wire seen end-on, copper disc with ⊙ / ⊗ (current)
function endOn(ctx, x, y, out, r = 9) {
  ctx.fillStyle = CU; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU2); ctx.fill(); ctx.strokeStyle = '#5a3a1a'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.strokeStyle = '#fff';
  if (out) { ctx.beginPath(); ctx.arc(x, y, r * 0.3, 0, TAU2); ctx.fill(); } else { ctx.lineWidth = 2; const k = r * 0.5; ctx.beginPath(); ctx.moveTo(x - k, y - k); ctx.lineTo(x + k, y + k); ctx.moveTo(x + k, y - k); ctx.lineTo(x - k, y + k); ctx.stroke(); }
}
function grid(ctx, x0, y0, x1, y1, step, out, r = 4, color = 'rgba(224,123,0,0.45)') {
  for (let x = x0; x <= x1; x += step) for (let y = y0; y <= y1; y += step) dotCross(ctx, x, y, out, r, color);
}
function rod(ctx, x1, y1, x2, y2, w = 7) { ctx.strokeStyle = CU; ctx.lineCap = 'round'; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); ctx.lineCap = 'butt'; }
// current arrow head on a segment, at fraction f, pointing from 1 to 2
function curArrow(ctx, x1, y1, x2, y2, f = 0.5, color = CI, s = 9) {
  const x = x1 + (x2 - x1) * f, y = y1 + (y2 - y1) * f, a = Math.atan2(y2 - y1, x2 - x1);
  ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * s, y + Math.sin(a) * s);
  ctx.lineTo(x - Math.cos(a) * s * 0.6 - Math.sin(a) * s * 0.7, y - Math.sin(a) * s * 0.6 + Math.cos(a) * s * 0.7);
  ctx.lineTo(x - Math.cos(a) * s * 0.6 + Math.sin(a) * s * 0.7, y - Math.sin(a) * s * 0.6 - Math.cos(a) * s * 0.7); ctx.closePath(); ctx.fill();
}
function spring(ctx, x, y1, y2, n = 12, w = 12) {
  ctx.strokeStyle = cssVar('--metal'); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, y1); ctx.lineTo(x, y1 + 8);
  const h = (y2 - y1 - 16) / n; for (let i = 0; i < n; i++) ctx.lineTo(x + (i % 2 ? -w : w), y1 + 8 + h * (i + 0.5));
  ctx.lineTo(x, y2 - 8); ctx.lineTo(x, y2); ctx.stroke();
}
function ceiling(ctx, x1, x2, y) { ctx.strokeStyle = INK(); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x1, y); ctx.lineTo(x2, y); ctx.stroke(); ctx.lineWidth = 1; for (let x = x1; x < x2; x += 10) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 8, y - 8); ctx.stroke(); } }
function arc(ctx, x, y, r, a1, a2, name) { ctx.strokeStyle = INK(); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(x, y, r, a1, a2, a2 < a1); ctx.stroke(); if (name) { const m = (a1 + a2) / 2; note(ctx, name, x + Math.cos(m) * (r + 13), y + Math.sin(m) * (r + 13), 'center', 11, INK(), 800); } }
function boxed(ctx, x, y, w, h, title) { ctx.fillStyle = cssVar('--surface'); roundRect(ctx, x, y, w, h, 8); ctx.fill(); ctx.strokeStyle = cssVar('--border'); ctx.lineWidth = 1; ctx.stroke(); if (title) note(ctx, title, x + 8, y + 11, 'left', 10, cssVar('--muted'), 700); }
const fmtF = (F) => (F === 0 ? '0' : Math.abs(F) >= 0.01 ? qty(F, 3, 'N') : `${sci(F, 3)} N`);

function draw() {
  if (!shell) return;
  const tab = shell.tab;
  if (view.height !== HEIGHTS[tab]) view.setLogicalSize(600, HEIGHTS[tab]);
  const ctx = view.begin();
  ctx.fillStyle = cssVar('--scene-bg'); roundRect(ctx, 0, 0, 600, HEIGHTS[tab], 14); ctx.fill();
  ({ exp: drawExp, law: drawLaw, rails: drawRails, hang: drawHang, wires: drawWires, speaker: drawSpeakerTab, motor: drawMotor })[tab](ctx, S[tab]);
}

/* ---------- Experiment 19.1 ---------- */
function drawExp(ctx, st) {
  const O = { x: 190, y: 54 }, Lp = 230, k = Lp / 20, a = st.a, sa = Math.sin(a), ca = Math.cos(a);
  const A = { x: O.x + Lp * sa, y: O.y + Lp * ca }, mid = { x: O.x + 17.5 * k * sa, y: O.y + 17.5 * k * ca }, gy = O.y + 17.5 * k;
  const F = expF(st), I = st.on ? st.I : 0;
  // circuit: O → top wire → right side → bottom → C ; flexible lead C … A
  const C = { x: 330, y: 350 };
  ctx.strokeStyle = INK(); ctx.fillStyle = INK(); ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(O.x, O.y); ctx.lineTo(300, O.y); ctx.moveTo(352, O.y); ctx.lineTo(420, O.y); ctx.moveTo(460, O.y); ctx.lineTo(560, O.y); ctx.lineTo(560, 156); ctx.moveTo(560, 184); ctx.lineTo(560, 350); ctx.lineTo(475, 350); ctx.moveTo(425, 350); ctx.lineTo(C.x, C.y); ctx.stroke();
  symCell(ctx, 326, O.y, st.sI > 0); symSwitch(ctx, 420, 460, O.y, !st.on); note(ctx, 'K', 440, O.y + 18, 'center', 12, INK(), 800);
  ctx.lineWidth = 2; symMeter(ctx, 560, 170, 'A'); note(ctx, `${num(I, 2)} A`, 545, 200, 'right', 12, CI, 800);
  ctx.strokeStyle = INK(); ctx.strokeRect(425, 343, 50, 14); ctx.beginPath(); ctx.moveTo(430, 368); ctx.lineTo(470, 330); ctx.stroke(); arrow(ctx, 466, 334, 472, 328, 6);
  note(ctx, t('lab.rheo'), 450, 376, 'center', 10);
  ctx.strokeStyle = '#555'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(A.x, A.y); ctx.bezierCurveTo(A.x + 10, A.y + 70, C.x - 60, C.y + 20, C.x, C.y); ctx.stroke();
  ctx.fillStyle = INK(); ctx.beginPath(); ctx.arc(C.x, C.y, 3.5, 0, TAU2); ctx.fill(); note(ctx, 'C', C.x - 4, C.y + 14, 'center', 12, INK(), 800);
  if (st.on) { curArrow(ctx, 240, O.y, 290, O.y); curArrow(ctx, 560, 240, 560, 300); curArrow(ctx, 400, 350, 340, 350); }
  // support
  ctx.fillStyle = cssVar('--metal'); ctx.fillRect(110, 36, 160, 8); ctx.fillRect(112, 36, 8, 300); ctx.fillRect(106, 334, 44, 8);
  ctx.fillStyle = INK(); ctx.beginPath(); ctx.arc(O.x, O.y, 4, 0, TAU2); ctx.fill(); note(ctx, 'O', O.x - 14, O.y + 2, 'center', 12, INK(), 800);
  // magnet: arms along x, in front of and behind the rod (oblique view), base on the right
  const arm = (dx, dy, isN, alpha) => {
    ctx.globalAlpha = alpha; ctx.fillStyle = cssVar(isN ? '--mag-n' : '--mag-s'); roundRect(ctx, 120 + dx, gy - 11 + dy, 230, 22, 3); ctx.fill(); ctx.globalAlpha = 1;
    note(ctx, isN ? 'N' : 'S', 134 + dx, gy + dy, 'center', 12, '#fff', 800);
  };
  const frontN = st.sB > 0;
  if (st.mag) {
    arm(14, -14, !frontN, 1);
    ctx.fillStyle = cssVar('--metal'); ctx.beginPath(); ctx.moveTo(350 + 14, gy - 25); ctx.lineTo(372, gy - 25); ctx.lineTo(358, gy + 25); ctx.lineTo(336, gy + 25); ctx.closePath(); ctx.fill();
  }
  rod(ctx, O.x, O.y, A.x, A.y, 6); note(ctx, 'A', A.x + 12, A.y + 6, 'left', 12, INK(), 800);
  if (st.on) { if (st.sI > 0) curArrow(ctx, A.x, A.y, O.x, O.y, 0.42, CI, 10); else curArrow(ctx, O.x, O.y, A.x, A.y, 0.58, CI, 10); }
  if (st.mag) {
    arm(-14, 14, frontN, 0.82);
    // B symbol in the gap (seen from the front)
    if (st.th === 90) { dotCross(ctx, 160, gy + 46, st.sB < 0, 9, CB); note(ctx, t('lab.Bgap'), 176, gy + 46, 'left', 11, CB, 800); }
  } else note(ctx, t('lab.noMag'), 330, gy, 'center', 11);
  // force at the middle of the part in the field
  if (F > 0) { const dir = -st.sI * st.sB; vec(ctx, mid.x, mid.y, dir * Math.min(90, 18 + 55 * (F / 0.009)), 0, CF, 'F', 3); }
  // angle
  if (Math.abs(a) > 0.4 * DEG) {
    dashed(ctx, O.x, O.y, O.x, O.y + 120);
    arc(ctx, O.x, O.y, 70, PI / 2, PI / 2 - a, 'α');
  }
  // side view of the field direction w.r.t. the rod
  boxed(ctx, 8, 268, 92, 104, t('lab.side'));
  ctx.strokeStyle = CU; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(40, 290); ctx.lineTo(40, 362); ctx.stroke();
  if (st.mag) { const th = st.th * DEG; vec(ctx, 40, 330, st.sB * Math.sin(th) * 34, -Math.cos(th) * 34, CB, 'B', 2.4); note(ctx, `θ = ${st.th}°`, 64, 360, 'center', 10, INK(), 800); }
}

/* ---------- Laplace's law ---------- */
function lawParams(st) {
  if (st.sc === 'ex191') return { I: 10, l: 20, B: 0.1, phi: 30, bdir: 'plane', bs: 1 };
  if (st.sc === 'ex7') return { I: 2, l: 50, B: 0.01, phi: 0, ...{ a: { bdir: 'out', bs: 1 }, b: { bdir: 'in', bs: 1 }, c: { bdir: 'plane', bs: 1 }, d: { bdir: 'plane', bs: -1 } }[st.c7] };
  return { I: st.I, l: st.l, B: st.B, phi: st.phi, bdir: st.bdir, bs: 1 };
}
// returns F (N) and its direction: z = +1 out / −1 in, or an in-plane unit vector (math axes, y up)
function laplace(p) {
  const lx = Math.cos(p.phi * DEG), ly = Math.sin(p.phi * DEG);
  if (p.bdir === 'plane') { const s = -ly * p.bs, F = p.I * (p.l / 100) * p.B * Math.abs(ly); return { F: Math.abs(ly) < 1e-9 ? 0 : F, z: sgn(s), sinT: Math.abs(ly) }; }
  const o = p.bdir === 'out' ? 1 : -1;
  return { F: p.I * (p.l / 100) * p.B, ux: o * ly, uy: -o * lx, sinT: 1 };
}
function proj3(cx, cy, s) { return (x, y, z) => [cx + s * (x - 0.5 * z), cy - s * y + s * 0.38 * z]; }
function draw3D(ctx, p, r) {
  boxed(ctx, 414, 16, 176, 206, t('lab.3d'));
  const P = proj3(505, 120, 56);
  ctx.strokeStyle = cssVar('--border'); ctx.lineWidth = 1;
  for (const [v, n] of [[[1, 0, 0], 'x'], [[0, 1, 0], 'y'], [[0, 0, 1], 'z']]) { const [x0, y0] = P(0, 0, 0), [x1, y1] = P(...v.map((c) => c * 1.15)); ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); void n; }
  const lv = [Math.cos(p.phi * DEG), Math.sin(p.phi * DEG), 0];
  const bv = p.bdir === 'plane' ? [p.bs, 0, 0] : [0, 0, p.bdir === 'out' ? 1 : -1];
  const fv = [lv[1] * bv[2] - lv[2] * bv[1], lv[2] * bv[0] - lv[0] * bv[2], lv[0] * bv[1] - lv[1] * bv[0]], fn = hyp(...fv);
  const draw1 = (v, c, n) => { const [x0, y0] = P(0, 0, 0), [x1, y1] = P(...v); vec(ctx, x0, y0, x1 - x0, y1 - y0, c, n, 2.6); };
  draw1(lv.map((c) => c * 0.9), CI, 'Iℓ'); draw1(bv.map((c) => c * 0.9), CB, 'B');
  if (r.F > 0 && fn > 1e-6) draw1(fv.map((c) => (c / fn) * 0.9), CF, 'F');
  note(ctx, t('lab.hand1'), 502, 194, 'center', 10, INK(), 700); note(ctx, t('lab.hand2'), 502, 208, 'center', 10, INK(), 700);
}
function drawLawFigure(ctx, st) {
  const p = lawParams(st), r = laplace(p), cx = 210, cy = 210;
  if (p.bdir === 'plane') {
    ctx.strokeStyle = 'rgba(224,123,0,0.5)'; ctx.fillStyle = 'rgba(224,123,0,0.5)'; ctx.lineWidth = 1.3;
    for (let y = 60; y <= 360; y += 50) { ctx.beginPath(); ctx.moveTo(24, y); ctx.lineTo(396, y); ctx.stroke(); for (const x of [120, 300]) { const d = p.bs; ctx.beginPath(); ctx.moveTo(x + d * 7, y); ctx.lineTo(x - d * 4, y - 5); ctx.lineTo(x - d * 4, y + 5); ctx.closePath(); ctx.fill(); } }
    note(ctx, 'B', p.bs > 0 ? 386 : 34, 48, 'center', 13, CB, 800);
  } else { grid(ctx, 40, 50, 390, 370, 46, p.bdir === 'out'); note(ctx, 'B', 30, 34, 'center', 13, CB, 800); }
  const Lp = clamp(p.l * 7, 70, 300), ux = Math.cos(p.phi * DEG), uy = -Math.sin(p.phi * DEG);
  const C = [cx - (ux * Lp) / 2, cy - (uy * Lp) / 2], D = [cx + (ux * Lp) / 2, cy + (uy * Lp) / 2];
  rod(ctx, C[0], C[1], D[0], D[1], 6); curArrow(ctx, C[0], C[1], D[0], D[1], 0.78, CI, 10);
  note(ctx, 'C', C[0] - ux * 16, C[1] - uy * 16, 'center', 12, INK(), 800); note(ctx, 'D', D[0] + ux * 16, D[1] + uy * 16, 'center', 12, INK(), 800);
  note(ctx, 'I', cx - ux * Lp * 0.3 + uy * 18, cy - uy * Lp * 0.3 - ux * 18, 'center', 12, CI, 800);
  if (p.bdir === 'plane' && Math.abs(p.phi % 180) > 0.5) { dashed(ctx, cx, cy, cx + 90 * p.bs, cy); const a0 = p.bs > 0 ? 0 : PI, a1 = Math.atan2(uy, ux); const d = ((a1 - a0 + 3 * PI) % TAU2) - PI; arc(ctx, cx, cy, 40, a0, a0 + d, 'θ'); }
  if (r.F > 0) {
    const sz = clamp(8 + 26 * Math.sqrt(r.F / 0.3), 8, 30);
    if (r.z) { dotCross(ctx, cx, cy, r.z > 0, sz * 0.7, CF, cssVar('--scene-bg')); note(ctx, 'F', cx + sz * 0.7 + 10, cy - sz * 0.7, 'center', 13, CF, 800); }
    else { const L = 30 + 60 * Math.min(1, r.F / 0.3); vec(ctx, cx, cy, r.ux * L, -r.uy * L, CF, 'F', 3); }
  } else note(ctx, 'F = 0', cx, cy - 26, 'center', 13, CF, 800);
  ctx.fillStyle = INK(); ctx.beginPath(); ctx.arc(cx, cy, 3, 0, TAU2); ctx.fill();
  draw3D(ctx, p, r);
}
const QUIZ = {
  '5a': { opts: ['left', 'right', 'up', 'down', 'out', 'in', 'zero'], ok: 'left' },
  '5b': { opts: ['left', 'right', 'up', 'down', 'out', 'in', 'zero'], ok: 'left' },
  '5c': { opts: ['left', 'right', 'up', 'down', 'out', 'in', 'zero'], ok: 'zero' },
  '5d': { opts: ['left', 'right', 'up', 'down', 'out', 'in', 'zero'], ok: 'in' },
  '6a': { opts: ['ur', 'dl'], ok: 'dl' },
  '6b': { opts: ['cright', 'cleft'], ok: 'cleft' },
};
function drawQuiz(ctx, st) {
  const q = st.q, done = st.ans === QUIZ[q].ok, cx = 260;
  note(ctx, t(`qz.${q}`), 300, 24, 'center', 12, INK(), 800);
  const Fshow = (x, y, dx, dy) => vec(ctx, x, y, dx, dy, done ? CG : CF, 'F', 3);
  if (q === '5a' || q === '5b') {
    rod(ctx, cx, 330, cx, 70, 5); const up = q === '5a';
    curArrow(ctx, cx, up ? 330 : 70, cx, up ? 70 : 330, 0.5, CI, 10); note(ctx, 'I', cx - 16, 200, 'center', 12, CI, 800);
    note(ctx, 'C', cx, 344, 'center', 12, INK(), 800); note(ctx, 'D', cx, 56, 'center', 12, INK(), 800);
    dotCross(ctx, cx + 70, 130, !up, 10, CB); note(ctx, 'B', cx + 92, 130, 'center', 13, CB, 800);
    if (done) Fshow(cx, 250, -80, 0);
  } else if (q === '5c') {
    rod(ctx, 150, 320, 380, 90, 5); curArrow(ctx, 150, 320, 380, 90, 0.6, CI, 10); note(ctx, 'I', 290, 196, 'center', 12, CI, 800);
    note(ctx, 'C', 138, 334, 'center', 12, INK(), 800); note(ctx, 'D', 394, 78, 'center', 12, INK(), 800); vec(ctx, 170, 180, 70, -70, CB, 'B', 2.4);
    if (done) note(ctx, 'F = 0', 330, 250, 'center', 14, CG, 800);
  } else if (q === '5d') {
    const a = 60 * DEG, x1 = 200, y1 = 330, x2 = x1 + 300 * Math.cos(a), y2 = y1 - 300 * Math.sin(a);
    rod(ctx, x1, y1, x2, y2, 5); curArrow(ctx, x1, y1, x2, y2, 0.8, CI, 10); note(ctx, 'I', x1 + 230 * Math.cos(a) - 16, y1 - 230 * Math.sin(a), 'center', 12, CI, 800);
    note(ctx, 'C', x1 - 12, y1 + 6, 'center', 12, INK(), 800); note(ctx, 'D', x2 + 12, y2, 'center', 12, INK(), 800);
    dashed(ctx, x1 + 80, y1, x1 + 80 + 170 * Math.cos(a), y1 - 170 * Math.sin(a)); vec(ctx, x1 + 80 + 110 * Math.cos(a), y1 - 110 * Math.sin(a), 80, 0, CB, 'B', 2.4);
    arc(ctx, x1 + 80 + 110 * Math.cos(a), y1 - 110 * Math.sin(a), 30, 0, -a, '60°');
    if (done) { dotCross(ctx, x1 + 150 * Math.cos(a) - 40, y1 - 150 * Math.sin(a), false, 13, CG, cssVar('--scene-bg')); note(ctx, 'F', x1 + 150 * Math.cos(a) - 66, y1 - 150 * Math.sin(a), 'center', 13, CG, 800); }
  } else if (q === '6a') {
    rod(ctx, 150, 330, 380, 100, 5); vec(ctx, 265, 215, -60, -60, CF, 'F', 3); dotCross(ctx, 360, 150, true, 10, CB); note(ctx, 'B', 382, 150, 'center', 13, CB, 800);
    if (done) { curArrow(ctx, 380, 100, 150, 330, 0.3, CG, 12); note(ctx, 'I', 330, 170, 'center', 13, CG, 800); }
  } else {
    rod(ctx, 120, 150, 420, 150, 5); vec(ctx, 270, 150, 0, 90, CF, 'F', 3); dotCross(ctx, 400, 200, false, 10, CB); note(ctx, 'B', 400, 224, 'center', 13, CB, 800);
    if (done) { curArrow(ctx, 420, 150, 120, 150, 0.2, CG, 12); note(ctx, 'I', 180, 132, 'center', 13, CG, 800); }
  }
}
function drawEx8(ctx) {
  // perspective of the horizontal circuit
  ctx.strokeStyle = INK(); ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(40, 160); ctx.lineTo(80, 160); ctx.moveTo(100, 160); ctx.lineTo(290, 160); ctx.moveTo(20, 270); ctx.lineTo(270, 270); ctx.moveTo(40, 160); ctx.lineTo(20, 270); ctx.stroke();
  ctx.fillStyle = INK(); symCell(ctx, 90, 160, true);
  rod(ctx, 200, 150, 170, 282, 6); note(ctx, 'C', 205, 136, 'center', 12, INK(), 800); note(ctx, 'D', 160, 294, 'center', 12, INK(), 800);
  curArrow(ctx, 200, 150, 170, 282, 0.55, CI, 10);
  vec(ctx, 230, 250, 60, -60, CB, 'B', 2.6); dashed(ctx, 230, 250, 300, 250); arc(ctx, 230, 250, 26, 0, -PI / 4, '45°');
  note(ctx, t('lab.persp'), 150, 330, 'center', 10);
  // section perpendicular to CD
  boxed(ctx, 320, 40, 264, 300, t('lab.section'));
  const x = 450, y = 230;
  ctx.strokeStyle = INK(); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(340, y + 12); ctx.lineTo(570, y + 12); ctx.stroke(); note(ctx, t('lab.hplane'), 560, y + 26, 'right', 9.5);
  vec(ctx, x, y, 75, -75, CB, 'B', 2.6); vec(ctx, x, y, -64, -64, CF, 'F', 3); dashed(ctx, x, y, x, y - 110); arc(ctx, x, y, 34, -PI / 2, -3 * PI / 4, '45°');
  endOn(ctx, x, y, false, 9);
  note(ctx, t('lab.ex8'), 452, 320, 'center', 10, INK(), 700);
}
function drawLaw(ctx, st) {
  if (st.sc === 'q5') return drawQuiz(ctx, st);
  if (st.sc === 'ex8') return drawEx8(ctx);
  drawLawFigure(ctx, st);
}

/* ---------- Laplace's rails ---------- */
function drawRails(ctx, st) {
  if (st.sc === 'ex15') return drawIncline(ctx, st);
  const { F, dir } = railsForce(st), contact = st.h <= 0.003, hp = st.h * 2600;
  // B
  ctx.strokeStyle = 'rgba(224,123,0,0.55)'; ctx.fillStyle = 'rgba(224,123,0,0.55)';
  const bdir = st.bdir;
  if (bdir === 'up' || bdir === 'down') for (const [x, y] of [[150, 200], [330, 200], [520, 200], [240, 330], [420, 330]]) { const d = bdir === 'up' ? -1 : 1; ctx.lineWidth = 2; arrow(ctx, x, y - d * 34, x, y + d * 34, 8); }
  else for (const y of [96, 330]) { const d = bdir === 'right' ? 1 : -1; ctx.lineWidth = 2; arrow(ctx, 300 - d * 140, y, 300 + d * 140, y, 8); }
  note(ctx, 'B', bdir === 'up' || bdir === 'down' ? 164 : 300, bdir === 'up' || bdir === 'down' ? 200 : 82, 'center', 13, CB, 800);
  // rails
  ctx.strokeStyle = cssVar('--metal'); ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(200, 150); ctx.lineTo(560, 150); ctx.moveTo(120, 270); ctx.lineTo(480, 270); ctx.stroke();
  note(ctx, 'M', 200, 134, 'center', 12, INK(), 800); note(ctx, 'N', 572, 150, 'center', 12, INK(), 800); note(ctx, 'P', 120, 290, 'center', 12, INK(), 800); note(ctx, 'Q', 494, 270, 'center', 12, INK(), 800);
  // generator, switch
  ctx.strokeStyle = INK(); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(200, 150); ctx.lineTo(126, 150); ctx.moveTo(106, 150); ctx.lineTo(70, 150); ctx.lineTo(70, 270); ctx.lineTo(80, 270); ctx.moveTo(110, 270); ctx.lineTo(120, 270); ctx.stroke();
  ctx.fillStyle = INK(); symCell(ctx, 116, 150, true); symSwitch(ctx, 80, 110, 270, !st.on); note(ctx, 'K', 95, 292, 'center', 12, INK(), 800);
  const on = st.on && contact;
  if (on) { curArrow(ctx, 160, 150, 196, 150); curArrow(ctx, 110, 270, 80, 270); }
  // rod CD
  const u = st.u, D = [200 + 360 * u, 150 - hp], C = [120 + 360 * u, 270 - hp];
  rod(ctx, D[0], D[1], C[0], C[1], 7); note(ctx, 'D', D[0] + 14, D[1] - 10, 'center', 12, INK(), 800); note(ctx, 'C', C[0] - 14, C[1] + 12, 'center', 12, INK(), 800);
  if (on) curArrow(ctx, D[0], D[1], C[0], C[1], 0.62, CI, 10);
  const mx = (C[0] + D[0]) / 2, my = (C[1] + D[1]) / 2, L = 30 + 50 * Math.min(1, F / 0.3);
  if (F > 0) vec(ctx, mx, my, dir === 'right' ? L : dir === 'left' ? -L : 0, dir === 'upF' ? -L : dir === 'downF' ? L : 0, CF, 'F', 3);
  if (!contact) note(ctx, t('lab.noContact'), mx, my - 30, 'center', 11, CF, 800);
}
function drawIncline(ctx, st) {
  const a = st.al * DEG, P0 = [60, 300], Lp = 440, dx = Math.cos(a), dy = -Math.sin(a), n = [-Math.sin(a), -Math.cos(a)];
  ctx.fillStyle = cssVar('--surface'); ctx.beginPath(); ctx.moveTo(P0[0], P0[1]); ctx.lineTo(P0[0] + Lp * dx, P0[1] + Lp * dy); ctx.lineTo(P0[0] + Lp * dx, P0[1]); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = cssVar('--metal'); ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(P0[0], P0[1]); ctx.lineTo(P0[0] + Lp * dx, P0[1] + Lp * dy); ctx.stroke();
  arc(ctx, P0[0], P0[1], 56, 0, -a, 'α');
  // vertical field
  ctx.strokeStyle = 'rgba(224,123,0,0.55)'; ctx.lineWidth = 2; const up = st.bup2 !== false;
  for (const x of [110, 250, 390, 540]) arrow(ctx, x, up ? 120 : 40, x, up ? 40 : 120, 8);
  note(ctx, 'B', 560, 80, 'center', 13, CB, 800);
  const s = st.s * Lp, c = [P0[0] + s * dx + 11 * n[0], P0[1] + s * dy + 11 * n[1]];
  const Fx = (up ? 1 : -1) * st.Ii * INC.l * st.Bi, mg = INC.m * G, k = 70 / mg;
  const R = mg * Math.cos(a) - Fx * Math.sin(a) * -1;
  vec(ctx, c[0], c[1], 0, mg * k, CG, 'mg', 2.6);
  vec(ctx, c[0], c[1], Fx * k, 0, CF, 'F', 3);
  vec(ctx, c[0], c[1], n[0] * R * k, n[1] * R * k, '#7b5bd6', 'R', 2.4);
  endOn(ctx, c[0], c[1], false, 10);
  note(ctx, t('lab.incl'), 330, 340, 'center', 10);
}

/* ---------- suspended rods ---------- */
function drawHang(ctx, st) {
  if (st.sc === 'ex13') return drawSprings(ctx, st);
  const O = [200, 64], Lp = 200, a = st.a, P = [O[0] + Lp * Math.sin(a), O[1] + Lp * Math.cos(a)];
  ceiling(ctx, 110, 290, 56);
  ctx.strokeStyle = 'rgba(224,123,0,0.5)'; ctx.lineWidth = 2;
  for (const x of [60, 340]) arrow(ctx, x, st.bup ? 330 : 120, x, st.bup ? 120 : 330, 8);
  note(ctx, 'B', 340, st.bup ? 104 : 346, 'center', 13, CB, 800);
  dashed(ctx, O[0], O[1], O[0], O[1] + Lp + 30);
  ctx.strokeStyle = INK(); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(O[0], O[1]); ctx.lineTo(P[0], P[1]); ctx.stroke();
  if (Math.abs(a) > 0.5 * DEG) arc(ctx, O[0], O[1], 60, PI / 2, PI / 2 - a, 'α');
  const F = hangF(st), mg = HANG.m * G, k = 60 / mg;
  vec(ctx, P[0], P[1], 0, 60, CG, 'mg', 2.6); vec(ctx, P[0], P[1], F * k, 0, CF, 'F', 3);
  const T = hyp(F, mg); vec(ctx, P[0], P[1], -Math.sin(a) * T * k, -Math.cos(a) * T * k, '#7b5bd6', 'T', 2.2);
  endOn(ctx, P[0], P[1], false, 10);
  note(ctx, t('lab.seenC'), 200, 360, 'center', 10);
  // front view
  boxed(ctx, 392, 30, 194, 300, t('lab.front'));
  ceiling(ctx, 412, 566, 70); const yC = 70 + 190 * Math.cos(a);
  ctx.strokeStyle = INK(); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(430, 70); ctx.lineTo(430, yC); ctx.moveTo(548, 70); ctx.lineTo(548, yC); ctx.stroke();
  note(ctx, 'B', 420, 82, 'center', 11, INK(), 800); note(ctx, 'A', 558, 82, 'center', 11, INK(), 800);
  rod(ctx, 430, yC, 548, yC, 6); curArrow(ctx, 430, yC, 548, yC, 0.5, CI, 9);
  note(ctx, 'C', 422, yC + 14, 'center', 11, INK(), 800); note(ctx, 'D', 556, yC + 14, 'center', 11, INK(), 800); note(ctx, 'I', 489, yC - 14, 'center', 11, CI, 800);
}
function springsDl(st) { const Fup = st.on ? st.sB * st.Is * SPR.l * st.Bs : 0; return ((SPR.m * G - Fup) / (2 * SPR.k)) * 100; }
function drawSprings(ctx, st) {
  const dl = springsDl(st), y0 = 46, nat = 150, k = 25, yr = y0 + nat + k * dl;
  ceiling(ctx, 120, 480, y0);
  grid(ctx, 130, 110, 470, 360, 48, st.sB < 0, 4);
  note(ctx, 'B', 116, 96, 'center', 13, CB, 800);
  spring(ctx, 200, y0, yr); spring(ctx, 400, y0, yr);
  // natural length mark
  dashed(ctx, 456, y0 + nat, 590, y0 + nat); note(ctx, t('lab.nat'), 590, y0 + nat - 10, 'right', 10);
  if (Math.abs(dl) > 0.02) { ctx.strokeStyle = INK(); ctx.lineWidth = 1.2; arrow(ctx, 520, y0 + nat, 520, yr, 5); }
  note(ctx, `Δℓ = ${num(dl, 2)} cm`, 590, Math.max(y0 + nat, yr) + 18, 'right', 11, INK(), 800);
  rod(ctx, 150, yr, 450, yr, 7);
  ctx.strokeStyle = '#555'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(150, yr); ctx.bezierCurveTo(110, yr + 40, 90, 340, 60, 360); ctx.moveTo(450, yr); ctx.bezierCurveTo(490, yr + 40, 520, 340, 560, 360); ctx.stroke();
  if (st.on) { curArrow(ctx, 150, yr, 450, yr, 0.3, CI, 9); note(ctx, 'I', 240, yr - 14, 'center', 12, CI, 800); }
  const mg = SPR.m * G, kk = 60 / mg, Fup = st.on ? st.sB * st.Is * SPR.l * st.Bs : 0;
  vec(ctx, 300, yr, 0, 60, CG, 'mg', 2.6); if (Fup) vec(ctx, 316, yr, 0, -Fup * kk, CF, 'F', 3);
}

/* ---------- interaction of parallel currents ---------- */
function wireV(ctx, x, up, name, y1 = 50, y2 = 340) {
  ctx.strokeStyle = CU; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x, y1); ctx.lineTo(x, y2); ctx.stroke();
  for (const y of [100, 300]) curArrow(ctx, x, up ? y + 10 : y - 10, x, up ? y - 10 : y + 10, 0.5, CI, 9);
  note(ctx, name, x, y1 - 14, 'center', 12, INK(), 800);
}
function wiresGeom(st) {
  if (st.sc === 'ex16') return [{ x: 140, I: 5, up: true, n: 'D₁' }, { x: 260, I: 10, up: true, n: 'D₂' }, { x: 500, I: 5, up: false, n: 'D₃' }];
  const h = st.d * 7.5; return [{ x: 300 - h, I: st.I1, up: true, n: 'I₁' }, { x: 300 + h, I: st.I2, up: st.same, n: 'I₂' }];
}
// force per unit length on wire i from all others (x component, N/m), positions in cm
function forcesOn(ws, k) {
  return ws.map((w, i) => { let f = 0; ws.forEach((o, j) => { if (i === j) return; const d = Math.abs(w.x - o.x) / k / 100, same = w.up === o.up, toward = sgn(o.x - w.x); f += (same ? 1 : -1) * toward * Fpar(w.I, o.I, d); }); return f; });
}
function drawWires(ctx, st) {
  if (st.sc === 'ex17') return drawEx17(ctx);
  const ws = wiresGeom(st), k = st.sc === 'ex16' ? 12 : 15, f = forcesOn(ws, k);
  ws.forEach((w) => wireV(ctx, w.x, w.up, w.n));
  if (st.sc === 'two') {
    const [a, b] = ws;
    dotCross(ctx, b.x + 22, 150, false, 8, CB); note(ctx, 'B₁', b.x + 42, 150, 'center', 12, CB, 800);
    dotCross(ctx, a.x - 22, 150, b.up, 8, CB); note(ctx, 'B₂', a.x - 42, 150, 'center', 12, CB, 800);
    ctx.strokeStyle = INK(); ctx.lineWidth = 1; arrow(ctx, a.x + 4, 330, b.x - 4, 330, 6); arrow(ctx, b.x - 4, 330, a.x + 4, 330, 6); note(ctx, `d = ${num(st.d, 1)} cm`, 300, 318, 'center', 11, INK(), 800);
    const L = 34 + 30 * Math.min(1, Math.abs(f[0]) / 5e-4);
    vec(ctx, a.x, 220, sgn(f[0]) * L, 0, CF, 'F₂/₁', 3); vec(ctx, b.x, 220, sgn(f[1]) * L, 0, CF, 'F₁/₂', 3);
  } else {
    ctx.strokeStyle = INK(); ctx.lineWidth = 1; arrow(ctx, 144, 330, 256, 330, 5); arrow(ctx, 256, 330, 144, 330, 5); arrow(ctx, 264, 330, 496, 330, 5); arrow(ctx, 496, 330, 264, 330, 5);
    note(ctx, '10 cm', 200, 318, 'center', 11, INK(), 800); note(ctx, '20 cm', 380, 318, 'center', 11, INK(), 800);
    ws.forEach((w, i) => vec(ctx, w.x, i === 1 ? 240 : 180, sgn(f[i]) * (26 + 70 * Math.abs(f[i]) / 1.5e-4), 0, CF, `F${'₁₂₃'[i]}`, 3));
    ws.forEach((w) => note(ctx, `${w.I} A`, w.x + 18, 70, 'left', 11, CI, 800));
  }
}
function drawEx17(ctx) {
  const xw = 110, k = 12, x1 = xw + 10 * k, x2 = xw + 30 * k, y1 = 120, y2 = 240;
  grid(ctx, 150, 60, 560, 350, 46, false, 3.5, 'rgba(224,123,0,0.3)'); note(ctx, 'B₁', 560, 44, 'center', 12, CB, 800);
  wireV(ctx, xw, true, '(D)', 40, 360); note(ctx, 'I₁ = 5 A', xw - 8, 200, 'right', 11, CI, 800);
  ctx.strokeStyle = CU; ctx.lineWidth = 4; ctx.strokeRect(x1, y1, x2 - x1, y2 - y1);
  curArrow(ctx, x1, y2, x1, y1, 0.5); curArrow(ctx, x1, y1, x2, y1, 0.5); curArrow(ctx, x2, y1, x2, y2, 0.5); curArrow(ctx, x2, y2, x1, y2, 0.5);
  note(ctx, 'I₂ = 10 A', x2 - 50, y1 - 14, 'center', 11, CI, 800);
  vec(ctx, x1, (y1 + y2) / 2, -60, 0, CF, 'F₁', 3); vec(ctx, x2, (y1 + y2) / 2, 20, 0, CF, 'F₂', 3);
  vec(ctx, (x1 + x2) / 2, y1, 0, -44, CF, 'F₃', 2.4); vec(ctx, (x1 + x2) / 2, y2, 0, 44, CF, 'F₄', 2.4);
  ctx.strokeStyle = INK(); ctx.lineWidth = 1; arrow(ctx, xw + 3, 320, x1 - 3, 320, 5); arrow(ctx, x1 - 3, 320, xw + 3, 320, 5); note(ctx, '10 cm', (xw + x1) / 2, 334, 'center', 10, INK(), 800);
  dashed(ctx, x1, y2, x1, 350); dashed(ctx, x2, y2, x2, 350);
  arrow(ctx, x1, 345, x2, 345, 5); arrow(ctx, x2, 345, x1, 345, 5); note(ctx, '20 cm', (x1 + x2) / 2, 359, 'center', 10, INK(), 800);
  arrow(ctx, x2 + 60, y1, x2 + 60, y2, 5); arrow(ctx, x2 + 60, y2, x2 + 60, y1, 5); note(ctx, '10 cm', x2 + 66, (y1 + y2) / 2, 'left', 10, INK(), 800);
}

/* ---------- loudspeaker ---------- */
function spkCurrent(st) { return st.sup === 'ac' ? Math.sin(TAU2 * 0.8 * now) * st.amp : st.sup === 'dc' ? st.sense * 0.8 : 0; }
function drawSpeakerTab(ctx, st) {
  if (st.sc === 'ex10') return drawRadial(ctx, 300, 200, 150, 1, true);
  const i = spkCurrent(st), xd = -16 * i, ay = 200;
  // magnet: back plate, central pole N, outer pole S (section)
  ctx.fillStyle = '#3a3f48'; ctx.fillRect(70, 90, 26, 220);
  ctx.fillStyle = cssVar('--mag-n'); ctx.fillRect(96, 172, 140, 56); note(ctx, 'N', 120, ay, 'center', 13, '#fff', 800);
  ctx.fillStyle = cssVar('--mag-s'); ctx.fillRect(96, 90, 140, 58); ctx.fillRect(96, 252, 140, 58); note(ctx, 'S', 120, 118, 'center', 13, '#fff', 800); note(ctx, 'S', 120, 282, 'center', 13, '#fff', 800);
  // radial field in the gaps
  ctx.strokeStyle = CB; ctx.fillStyle = CB; ctx.lineWidth = 1.6;
  for (const x of [140, 165]) { arrow(ctx, x, 171, x, 150, 5); arrow(ctx, x, 229, x, 250, 5); }
  note(ctx, 'B', 152, 160, 'left', 10, CB, 800);
  // coil, former and cone
  const cx0 = 190 + xd;
  ctx.fillStyle = 'rgba(196,122,58,0.35)'; ctx.fillRect(cx0, 151, 44, 20); ctx.fillRect(cx0, 229, 44, 20);
  for (const k of [0, 1, 2]) { dotCross(ctx, cx0 + 8 + k * 14, 161, i >= 0, 5, i ? CI : cssVar('--muted')); dotCross(ctx, cx0 + 8 + k * 14, 239, i < 0, 5, i ? CI : cssVar('--muted')); }
  ctx.strokeStyle = cssVar('--muted'); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(cx0 + 44, 151); ctx.lineTo(252 + xd, 151); ctx.moveTo(cx0 + 44, 249); ctx.lineTo(252 + xd, 249); ctx.stroke();
  ctx.fillStyle = '#6b5644'; ctx.beginPath(); ctx.moveTo(250 + xd, 146); ctx.lineTo(425 + xd * 0.5, 52); ctx.lineTo(431 + xd * 0.5, 52); ctx.lineTo(258 + xd, 152); ctx.lineTo(258 + xd, 248); ctx.lineTo(431 + xd * 0.5, 348); ctx.lineTo(425 + xd * 0.5, 348); ctx.lineTo(250 + xd, 254); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#2b2f36'; ctx.beginPath(); ctx.ellipse(262 + xd, ay, 10, 46, 0, -PI / 2, PI / 2); ctx.fill();
  ctx.strokeStyle = cssVar('--metal'); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(236, 90); ctx.lineTo(430, 44); ctx.moveTo(236, 310); ctx.lineTo(430, 356); ctx.stroke();
  note(ctx, t('lab.membrane'), 340, 30, 'center', 10, INK(), 700); note(ctx, t('lab.coil'), 300, 228, 'left', 10, INK(), 700); ctx.strokeStyle = cssVar('--muted'); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(298, 230); ctx.lineTo(cx0 + 40, 242); ctx.stroke();
  dashed(ctx, 60, ay, 470, ay); note(ctx, 'X′', 52, ay, 'center', 11, INK(), 800); note(ctx, 'X', 478, ay, 'center', 11, INK(), 800);
  if (Math.abs(i) > 0.05) { const L = 46 * i; vec(ctx, cx0 + 22, 136 - 8, -L, 0, CF, 'F', 2.6); vec(ctx, cx0 + 22, 268, -L, 0, CF, '', 2.6); }
  if (st.sup === 'ac') drawSoundArcs(ctx, { x: 440, y: 300, dir: 1, amp: st.amp, phase: (now * 0.8) % 1, n: 3, step: 15, spread: 0.5 });
  // generator
  ctx.fillStyle = st.sup === 'off' ? '#5a6068' : st.sup === 'dc' ? '#2f6fd6' : '#2e8b57'; roundRect(ctx, 14, 350, 240, 36, 8); ctx.fill();
  note(ctx, t(`gen.${st.sup}`), 134, 368, 'center', 11, '#fff', 800);
  ctx.strokeStyle = '#555'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(150, 350); ctx.bezierCurveTo(170, 320, cx0, 300, cx0 + 10, 249); ctx.stroke();
  // front view: radial field
  boxed(ctx, 452, 12, 136, 180, t('lab.frontSpk'));
  drawRadial(ctx, 520, 108, 54, i, false);
}
// radial field seen along the axis (from the membrane side): central N pole, outer S ring, loop of radius r
function drawRadial(ctx, cx, cy, R, i, big) {
  ctx.strokeStyle = cssVar('--mag-s'); ctx.lineWidth = big ? 16 : 7; ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU2); ctx.stroke();
  ctx.fillStyle = cssVar('--mag-n'); ctx.beginPath(); ctx.arc(cx, cy, R * 0.32, 0, TAU2); ctx.fill(); note(ctx, 'N', cx, cy, 'center', big ? 16 : 11, '#fff', 800);
  ctx.strokeStyle = CB; ctx.fillStyle = CB; ctx.lineWidth = big ? 2 : 1.3;
  for (let k = 0; k < 8; k++) { const a = (k * TAU2) / 8 + PI / 8; arrow(ctx, cx + Math.cos(a) * R * 0.38, cy + Math.sin(a) * R * 0.38, cx + Math.cos(a) * R * 0.86, cy + Math.sin(a) * R * 0.86, big ? 8 : 5); }
  const r = R * 0.64; ctx.strokeStyle = CU; ctx.lineWidth = big ? 5 : 3; ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU2); ctx.stroke();
  if (Math.abs(i) > 0.05) {
    // seen from the membrane side (axis X′X towards the viewer): the top conductor (⊙ in the section) runs to the left
    const s = i > 0 ? 1 : -1, w = big ? 22 : 12;
    curArrow(ctx, cx + s * w, cy - r, cx - s * w, cy - r, 0.5, CI, big ? 11 : 7); curArrow(ctx, cx - s * w, cy + r, cx + s * w, cy + r, 0.5, CI, big ? 11 : 7);
    for (const a of [0, PI / 2, PI, 3 * PI / 2]) dotCross(ctx, cx + Math.cos(a + PI / 4) * r, cy + Math.sin(a + PI / 4) * r, i < 0, big ? 10 : 6, CF, cssVar('--scene-bg'));
    if (big) { note(ctx, 'I', cx + 8, cy - r - 18, 'center', 13, CI, 800); note(ctx, t('lab.Fin'), cx, cy + R + 32, 'center', 11, CF, 800); note(ctx, 'B', cx + R * 0.62, cy - R * 0.2, 'center', 13, CB, 800); note(ctx, 'R', cx - r * 0.78, cy + 14, 'center', 12, INK(), 800); dashed(ctx, cx, cy, cx - r, cy); }
  }
}

/* ---------- motor, couple on a loop ---------- */
function drawMotor(ctx, st) {
  if (st.sc === 'ex9') return drawCircleLoop(ctx, st);
  if (st.sc === 'ex18') return drawTriangle(ctx, st);
  const cx = 300, cy = 170, r = 95, phi = st.sc === 'ex12' ? st.phi12 * DEG : st.phi;
  ctx.fillStyle = cssVar('--mag-n'); roundRect(ctx, 60, 50, 80, 240, 6); ctx.fill(); note(ctx, 'N', 100, 170, 'center', 18, '#fff', 800);
  ctx.fillStyle = cssVar('--mag-s'); roundRect(ctx, 460, 50, 80, 240, 6); ctx.fill(); note(ctx, 'S', 500, 170, 'center', 18, '#fff', 800);
  ctx.strokeStyle = 'rgba(224,123,0,0.35)'; ctx.fillStyle = 'rgba(224,123,0,0.35)'; ctx.lineWidth = 1.3;
  for (let y = 70; y <= 270; y += 40) { ctx.beginPath(); ctx.moveTo(142, y); ctx.lineTo(458, y); ctx.stroke(); ctx.beginPath(); ctx.moveTo(176, y); ctx.lineTo(168, y - 4); ctx.lineTo(168, y + 4); ctx.closePath(); ctx.fill(); }
  note(ctx, 'B', 440, 58, 'center', 13, CB, 800);
  ctx.strokeStyle = cssVar('--border'); ctx.setLineDash([3, 4]); ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU2); ctx.stroke(); ctx.setLineDash([]);
  const p1 = [cx + r * Math.cos(phi), cy - r * Math.sin(phi)], p2 = [cx - r * Math.cos(phi), cy + r * Math.sin(phi)];
  ctx.strokeStyle = 'rgba(196,122,58,0.55)'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(...p1); ctx.lineTo(...p2); ctx.stroke();
  ctx.fillStyle = INK(); ctx.beginPath(); ctx.arc(cx, cy, 4, 0, TAU2); ctx.fill();
  const s = st.sc === 'ex12' ? 1 : motorSign(st, phi), Ir = st.sc === 'ex12' ? 1 : st.I / 3;
  if (s) {
    endOn(ctx, ...p1, s > 0, 11); endOn(ctx, ...p2, s < 0, 11);
    const L = 30 + 34 * Ir; vec(ctx, p1[0], p1[1], 0, -s * L, CF, 'F', 3); vec(ctx, p2[0], p2[1], 0, s * L, CF, 'F′', 3);
    if (st.sc === 'ex12' && Math.abs(Math.cos(phi)) > 0.05) { dashed(ctx, p1[0], p1[1] + 30, p1[0], 340); dashed(ctx, p2[0], p2[1] - 30, p2[0], 340); ctx.strokeStyle = INK(); ctx.lineWidth = 1; arrow(ctx, p2[0], 334, p1[0], 334, 5); arrow(ctx, p1[0], 334, p2[0], 334, 5); note(ctx, 'ℓ cos φ', cx, 348, 'center', 10, INK(), 800); }
  } else { endOn(ctx, ...p1, true, 11); ctx.fillStyle = CU; ctx.beginPath(); ctx.arc(...p1, 11, 0, TAU2); ctx.fill(); ctx.beginPath(); ctx.arc(...p2, 11, 0, TAU2); ctx.fill(); }
  note(ctx, st.sc === 'ex12' ? 'M' : '1', p1[0] + 18, p1[1] - 14, 'center', 12, INK(), 800); note(ctx, st.sc === 'ex12' ? 'N' : '2', p2[0] - 18, p2[1] + 14, 'center', 12, INK(), 800);
  if (st.sc === 'ex12') { dashed(ctx, cx, cy, cx + 70, cy); arc(ctx, cx, cy, 34, 0, -phi, 'φ'); note(ctx, t('lab.axis'), cx, cy + 22, 'center', 10, INK(), 700); return; }
  // commutator (seen along the axis) and graph of the couple
  boxed(ctx, 14, 304, 210, 110, t(st.comm ? 'lab.comm' : 'lab.rings'));
  const kx = 118, ky = 356, rr = 22;
  if (st.comm) {
    for (const [h, col] of [[0, '#b0703a'], [PI, '#d8a070']]) { ctx.strokeStyle = col; ctx.lineWidth = 8; const g = 0.2; ctx.beginPath(); ctx.arc(kx, ky, rr, -(phi + h) - PI / 2 + g, -(phi + h) + PI / 2 - g); ctx.stroke(); }
    note(ctx, '1', kx + (rr + 12) * Math.cos(-phi) , ky + (rr + 12) * Math.sin(-phi), 'center', 10, INK(), 800);
  } else { ctx.strokeStyle = '#b0703a'; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(kx, ky, rr, 0, TAU2); ctx.stroke(); ctx.strokeStyle = '#d8a070'; ctx.beginPath(); ctx.arc(kx, ky, rr - 9, 0, TAU2); ctx.stroke(); }
  ctx.fillStyle = '#333'; ctx.fillRect(kx - rr - 16, ky - 6, 12, 12); ctx.fillRect(kx + rr + 4, ky - 6, 12, 12);
  ctx.strokeStyle = INK(); ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(kx - rr - 16, ky); ctx.lineTo(40, ky); ctx.lineTo(40, 398); ctx.lineTo(108, 398); ctx.moveTo(128, 398); ctx.lineTo(196, 398); ctx.lineTo(196, ky); ctx.lineTo(kx + rr + 16, ky); ctx.stroke();
  ctx.fillStyle = INK(); ctx.strokeStyle = INK(); symCell(ctx, 118, 398, st.sense > 0);
  if (!st.on) note(ctx, t('lab.Kopen'), 60, 330, 'left', 10, CF, 800);
  // graph Γ(φ)
  const b = { x: 248, y: 316, w: 334, h: 92 };
  boxed(ctx, b.x - 6, b.y - 12, b.w + 10, b.h + 22, '');
  const X = (p) => b.x + (p / TAU2) * b.w, Y = (g) => b.y + b.h / 2 - g * (b.h / 2 - 8);
  ctx.strokeStyle = cssVar('--border'); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(b.x, Y(0)); ctx.lineTo(b.x + b.w, Y(0)); ctx.stroke();
  ctx.strokeStyle = CF; ctx.lineWidth = 2; ctx.beginPath();
  for (let k2 = 0; k2 <= 200; k2++) { const p = (k2 / 200) * TAU2, g = st.on ? motorSign({ ...st, on: true }, p) * Math.cos(p) : 0; if (k2) ctx.lineTo(X(p), Y(g)); else ctx.moveTo(X(p), Y(g)); }
  ctx.stroke();
  const pm = ((phi % TAU2) + TAU2) % TAU2; ctx.fillStyle = '#7b5bd6'; ctx.beginPath(); ctx.arc(X(pm), Y(motorSign(st, pm) * Math.cos(pm)), 4, 0, TAU2); ctx.fill();
  note(ctx, 'Γ', b.x + 4, b.y + 2, 'left', 11, INK(), 800); note(ctx, 'φ', b.x + b.w - 4, Y(0) + 12, 'right', 11, INK(), 800);
  for (const [p, s2] of [[PI / 2, '90°'], [PI, '180°'], [1.5 * PI, '270°']]) note(ctx, s2, X(p), b.y + b.h + 4, 'center', 9);
}
function drawCircleLoop(ctx, st) {
  grid(ctx, 40, 40, 560, 380, 52, true, 4); note(ctx, 'B', 30, 28, 'center', 13, CB, 800);
  const cx = 300, cy = 205, R = 120, s = st.ccw ? 1 : -1;
  ctx.strokeStyle = CU; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU2); ctx.stroke();
  for (const a of [PI / 2, -PI / 2]) { const x = cx + R * Math.cos(a), y = cy + R * Math.sin(a); curArrow(ctx, x - s * Math.sin(a) * 10, y, x + s * Math.sin(a) * 10, y, 0.5, CI, 11); }
  for (let k = 0; k < 12; k++) { const a = (k * TAU2) / 12, x = cx + R * Math.cos(a), y = cy + R * Math.sin(a); vec(ctx, x, y, s * Math.cos(a) * 34, s * Math.sin(a) * 34, CF, k === 0 ? 'dF' : k === 6 ? 'dF′' : '', 2.2); }
  note(ctx, 'ΣF = 0', cx, cy, 'center', 16, INK(), 800);
}
function triForces(st) {
  const s = st.ccw ? 1 : -1, IB = TRI.I * TRI.B;
  // current C → A → D → C (s = 1); F = I ℓ × B with B out of the page: (ℓy, −ℓx)
  const sides = [['CA', [TRI.CA, 0]], ['AD', [-TRI.CA, TRI.CD]], ['DC', [0, -TRI.CD]]];
  return sides.map(([n, [lx, ly]]) => ({ n, f: [s * IB * ly, -s * IB * lx] }));
}
function drawTriangle(ctx, st) {
  grid(ctx, 40, 40, 380, 380, 48, true, 4); note(ctx, 'B', 30, 28, 'center', 13, CB, 800);
  const k = 5000, C = [110, 320], A = [C[0] + TRI.CA * k, C[1]], D = [C[0], C[1] - TRI.CD * k], s = st.ccw ? 1 : -1;
  ctx.strokeStyle = CU; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(...C); ctx.lineTo(...A); ctx.lineTo(...D); ctx.closePath(); ctx.stroke();
  const pts = { C, A, D };
  const seq = s > 0 ? [['C', 'A'], ['A', 'D'], ['D', 'C']] : [['A', 'C'], ['D', 'A'], ['C', 'D']];
  for (const [p, q] of seq) curArrow(ctx, ...pts[p], ...pts[q], 0.3, CI, 10);
  note(ctx, 'C', C[0] - 14, C[1] + 12, 'center', 13, INK(), 800); note(ctx, 'A', A[0] + 12, A[1] + 12, 'center', 13, INK(), 800); note(ctx, 'D', D[0] - 14, D[1] - 8, 'center', 13, INK(), 800);
  ctx.strokeStyle = INK(); ctx.lineWidth = 1; ctx.strokeRect(C[0], C[1] - 12, 12, 12);
  const fs = triForces(st), kf = 1500, mids = { CA: [(C[0] + A[0]) / 2, C[1]], AD: [(A[0] + D[0]) / 2, (A[1] + D[1]) / 2], DC: [C[0], (C[1] + D[1]) / 2] };
  fs.forEach(({ n, f }) => vec(ctx, ...mids[n], f[0] * kf, -f[1] * kf, CF, `F_${n}`, 2.6));
  // vector polygon
  boxed(ctx, 404, 60, 182, 230, t('lab.poly'));
  const kp = 2800; let x = 495 - (s > 0 ? 0.015 : -0.015) * kp, y = s > 0 ? 110 : 230; ctx.fillStyle = INK(); ctx.beginPath(); ctx.arc(x, y, 3, 0, TAU2); ctx.fill();
  fs.forEach(({ n, f }) => { vec(ctx, x, y, f[0] * kp, -f[1] * kp, CF, '', 2.4); const L = hyp(...f); note(ctx, `F_${n}`, x + (f[0] * kp) / 2 + (f[1] / L) * 22, y - (f[1] * kp) / 2 + (f[0] / L) * 16, 'center', 10, CF, 800); x += f[0] * kp; y -= f[1] * kp; });
  note(ctx, 'ΣF = 0', 495, 274, 'center', 12, INK(), 800);
}

/* ================================================================
   Dragging
   ================================================================ */
let drag = null;
function pick(p) {
  const tab = shell.tab, st = S[tab];
  if (tab === 'law' && st.sc === 'free' && p.x < 410 && hyp(p.x - 210, p.y - 210) > 24) return 'phi';
  return null;
}
function moveDrag(p) {
  const st = S[shell.tab];
  if (drag === 'phi') { let a = Math.round(Math.atan2(210 - p.y, p.x - 210) / DEG / 5) * 5; if (a < 0) a += 360; st.phi = a % 360; syncPhi?.(); }
  refresh();
}
let syncPhi = null;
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
  if (Math.abs(x) < 1e-12) x = 0;
  const { m, e } = sciParts(x);
  const c = calcCell(r, key, { expected: m, decimals: e ? 2 : dec, tol: Math.max(Math.abs(m) * rel, e ? 0.005 : 10 ** -dec / 2), disabled: prev ? !calcDone(r, prev) : false, onCheck: (res) => { st.fb = fbOf(res, okKey, badKey); refresh(); } });
  if (e) c.append(el('span', { class: 'muted', style: 'white-space:nowrap;font-size:0.9em' }, ` × 10${String(e).split('').map((ch) => SUP[ch]).join('')}`));
  return c;
}
const recordBtn = (fn) => createButton({ labelKey: 'ctl.record', variant: 'secondary', onClick: fn });
function sceneSeg(st, tab, list, onSet) { return seg('ctl.scene', list.map((k) => [k, `sc.${k}`]), st.sc, (v) => { st.sc = v; st.rows = []; st.fb = null; onSet?.(v); buildTab(tab); }).root; }
const once = (st, row) => { if (!st.rows.length) st.rows.push(row); st.fb = null; refresh(); };
const dirTxt = (k) => t(`dir.${k}`);
function soundControls() {
  const s = seg('ctl.sound', [['off', 'snd.off'], ['on', 'snd.on']], isMuted() ? 'off' : 'on', (v) => { setMuted(v === 'off'); updateAudio(); });
  const vol = sl('ctl.volume', 0, 100, 5, Math.round(getVolume() * 100), '%', 0, (v) => setVolume(v / 100));
  return [s.root, vol.root, hint(audioAvailable() ? 'snd.note' : 'noAudio')];
}

/* ---------- Experiment 19.1 ---------- */
function buildExp() {
  const st = S.exp;
  controlsBody.append(
    seg('ctl.mag', [[1, 'mag.in'], [0, 'mag.out']], st.mag ? 1 : 0, (v) => { st.mag = v === '1'; refresh(); }).root,
    seg('ctl.switch', [[0, 'sw.open'], [1, 'sw.closed']], st.on ? 1 : 0, (v) => { st.on = v === '1'; refresh(); }).root,
    sl('ctl.Irh', 0, 3, 0.1, st.I, 'A', 1, (v) => { st.I = v; refresh(); }).root,
    seg('ctl.sI', [[1, 'sI.AO'], [-1, 'sI.OA']], st.sI, (v) => { st.sI = +v; refresh(); }).root,
    seg('ctl.sB', [[1, 'sB.in'], [-1, 'sB.out']], st.sB, (v) => { st.sB = +v; refresh(); }).root,
    seg('ctl.strong', [[0, 'mag.normal'], [1, 'mag.strong']], st.strong ? 1 : 0, (v) => { st.strong = v === '1'; refresh(); }).root,
    sl('ctl.th', 0, 90, 5, st.th, '°', 0, (v) => { st.th = v; refresh(); }).root,
    btnRow(recordBtn(() => { if (!st.on || !st.mag || st.I === 0) { st.fb = { type: 'warn', key: 'fb.expNeed' }; refresh(); return; } st.rows.push({ I: st.I, B: expB(st), th: st.th }); st.fb = null; refresh(); })), resetBtn('exp'));
  ui.dl = el('dl', { class: 'meas' });
  measuresBody.append(ui.dl, hint('m.expVals'), ...tableParts(st));
}
function updateExp() {
  const st = S.exp, F = expF(st), dev = Math.abs(st.a / DEG);
  const state = !st.mag && !st.on ? 'exp.none' : !st.mag ? 'exp.noMag' : !st.on || st.I === 0 ? 'exp.noI' : F < 1e-9 ? 'exp.par' : -st.sI * st.sB < 0 ? 'exp.left' : 'exp.right';
  measRows(ui.dl, [[t('m.obs'), t(state)], [t('m.I'), qty(st.on ? st.I : 0, 1, 'A')], [t('m.B'), st.mag ? qty(expB(st), 2, 'T') : '0'], [t('m.F'), fmtF(F)], [t('m.alpha'), `${num(dev, 1)}°`]]);
  renderTable(st, ['col.I', 'col.Bt', 'col.th', 'col.F', 'col.al'], (r) => { const F2 = r.I * EXP.l * r.B * Math.sin(r.th * DEG); return [td(num(r.I, 1)), td(num(r.B, 2)), td(String(r.th)), cc(r, 'F', F2, 0.01, 'fb.expOk', 'fb.expWrong', st), cc(r, 'a', expAlpha(F2), 0.015, 'fb.expAOk', 'fb.expAWrong', st, 'F', 1)]; });
}

/* ---------- Laplace's law ---------- */
function buildLaw() {
  const st = S.law;
  controlsBody.append(sceneSeg(st, 'law', ['free', 'ex191', 'ex7', 'ex8', 'q5'], () => { st.ans = null; }));
  if (st.sc === 'free') {
    const phiS = sl('ctl.phi', 0, 355, 5, st.phi, '°', 0, (v) => { st.phi = v; refresh(); });
    syncPhi = () => phiS.set(st.phi);
    controlsBody.append(hint('hintRotate'), seg('ctl.bdir', [['plane', 'bd.plane'], ['out', 'bd.out'], ['in', 'bd.in']], st.bdir, (v) => { st.bdir = v; refresh(); }).root,
      phiS.root, sl('ctl.I', 0.5, 10, 0.5, st.I, 'A', 1, (v) => { st.I = v; refresh(); }).root,
      sl('ctl.l', 5, 40, 1, st.l, 'cm', 0, (v) => { st.l = v; refresh(); }).root,
      sl('ctl.B', 0.01, 0.5, 0.01, st.B, 'T', 2, (v) => { st.B = v; refresh(); }).root);
  }
  if (st.sc === 'ex7') controlsBody.append(seg('ctl.c7', [['a', 'c7.a'], ['b', 'c7.b'], ['c', 'c7.c'], ['d', 'c7.d']], st.c7, (v) => { st.c7 = v; refresh(); }).root);
  if (st.sc === 'q5') {
    controlsBody.append(seg('ctl.q', Object.keys(QUIZ).map((k) => [k, `q.${k}`]), st.q, (v) => { st.q = v; st.ans = null; st.fb = null; buildTab('law'); }).root);
    controlsBody.append(el('div', { class: 'ctl' }, [el('div', { class: 'ctl-head' }, el('span', { class: 'ctl-label' }, t(st.q[0] === '5' ? 'ctl.ansF' : 'ctl.ansI'))),
      btnRow(...QUIZ[st.q].opts.map((o) => createButton({ labelKey: `ans.${o}`, variant: st.ans === o ? 'primary' : 'secondary', onClick: () => { st.ans = o; st.fb = o === QUIZ[st.q].ok ? { type: 'good', key: `fbq.${st.q}` } : { type: 'bad', key: 'fbq.wrong' }; buildTab('law'); } })))]));
    controlsBody.append(resetBtn('law'));
    ui.dl = el('dl', { class: 'meas' }); ui.status = statusBox();
    measuresBody.append(ui.dl, ui.status);
    return;
  }
  controlsBody.append(btnRow(recordBtn(() => {
    if (st.sc === 'free') { st.rows.push({ ...lawParams(st) }); st.fb = null; refresh(); }
    else if (st.sc === 'ex7') { if (!st.rows.some((r) => r.c7 === st.c7)) st.rows.push({ c7: st.c7 }); st.fb = null; refresh(); }
    else once(st, { sc: st.sc });
  })), resetBtn('law'));
  ui.dl = el('dl', { class: 'meas' });
  measuresBody.append(ui.dl, ...tableParts(st));
}
function lawDir(r) { return r.F === 0 ? t('dir.none') : r.z ? t(r.z > 0 ? 'dir.out' : 'dir.in') : t('dir.inplane'); }
function updateLaw() {
  const st = S.law;
  if (st.sc === 'q5') { measRows(ui.dl, [['', t(`qq.${st.q}`)]]); showStatus(ui.status, st.fb); return; }
  if (st.sc === 'ex8') {
    measRows(ui.dl, [['', t('m.ex8')], [t('m.F'), fmtF(5e-3 * 0.2 * 0.1)], [t('m.dirF'), t('dir.ex8')]]);
    renderTable(st, ['col.F'], (r) => [cc(r, 'F', 1e-4, 0.01, 'fb.8Ok', 'fb.8Wrong', st)]);
    return;
  }
  const p = lawParams(st), r = laplace(p), th = p.bdir === 'plane' ? Math.round(Math.acos(Math.cos(p.phi * DEG) * p.bs) / DEG) : 90;
  const rows = [[t('m.theta'), `${th}°`], [t('m.F'), fmtF(r.F)], [t('m.dirF'), lawDir(r)], [t('m.orig'), t('m.origTxt')]];
  if (st.sc === 'ex191') rows.unshift(['', t('m.ex191')]);
  if (st.sc === 'ex7') rows.unshift(['', t('m.ex7')]);
  measRows(ui.dl, rows);
  if (st.sc === 'free') renderTable(st, ['col.I', 'col.l', 'col.Bt', 'col.theta', 'col.F'], (row) => { const rr = laplace(row), th2 = row.bdir === 'plane' ? Math.round(Math.acos(Math.cos(row.phi * DEG)) / DEG) : 90; return [td(num(row.I, 1)), td(String(row.l)), td(num(row.B, 2)), td(String(th2)), cc(row, 'F', rr.F, 0.01, 'fb.lawOk', 'fb.lawWrong', st, null, 3)]; });
  else if (st.sc === 'ex191') renderTable(st, ['col.F'], (row) => [cc(row, 'F', 0.1, 0.01, 'fb.191Ok', 'fb.191Wrong', st, null, 3)]);
  else renderTable(st, ['col.case', 'col.F'], (row) => [td(t(`c7.${row.c7}`)), cc(row, 'F', laplace(lawParams({ sc: 'ex7', c7: row.c7 })).F, 0.01, 'fb.7Ok', 'fb.7Wrong', st, null, 3)]);
}

/* ---------- rails ---------- */
function buildRails() {
  const st = S.rails;
  controlsBody.append(sceneSeg(st, 'rails', ['rails', 'ex15']));
  if (st.sc === 'rails') {
    controlsBody.append(
      seg('ctl.switch', [[0, 'sw.open'], [1, 'sw.closed']], st.on ? 1 : 0, (v) => { st.on = v === '1'; refresh(); }).root,
      seg('ctl.bdirR', [['down', 'bR.down'], ['up', 'bR.up'], ['right', 'bR.right'], ['left', 'bR.left']], st.bdir, (v) => { st.bdir = v; st.h = 0; st.vh = 0; refresh(); }).root,
      sl('ctl.I', 1, 10, 0.5, st.I, 'A', 1, (v) => { st.I = v; refresh(); }).root,
      sl('ctl.B', 0.05, 0.5, 0.01, st.B, 'T', 2, (v) => { st.B = v; refresh(); }).root,
      btnRow(createButton({ labelKey: 'ctl.back', variant: 'secondary', onClick: () => { st.u = 0.5; st.v = 0; st.h = 0; st.vh = 0; refresh(); } }), recordBtn(() => { st.rows.push({ I: st.I, B: st.B }); st.fb = null; refresh(); })), resetBtn('rails'));
  } else {
    controlsBody.append(hint('hint15'),
      seg('ctl.bdirV', [[1, 'bV.up'], [0, 'bV.down']], st.bup2 === false ? 0 : 1, (v) => { st.bup2 = v === '1'; refresh(); }).root,
      sl('ctl.al', 10, 40, 1, st.al, '°', 0, (v) => { st.al = v; refresh(); }).root,
      sl('ctl.I', 1, 10, 0.5, st.Ii, 'A', 1, (v) => { st.Ii = v; refresh(); }).root,
      sl('ctl.B', 0, 0.4, 0.005, st.Bi, 'T', 3, (v) => { st.Bi = v; refresh(); }).root,
      btnRow(recordBtn(() => { st.rows.push({ I: st.Ii, al: st.al }); st.fb = null; refresh(); })), resetBtn('rails'));
  }
  ui.dl = el('dl', { class: 'meas' });
  measuresBody.append(ui.dl, ...tableParts(st));
}
function updateRails() {
  const st = S.rails;
  if (st.sc === 'ex15') {
    const a = st.al * DEG, up = st.bup2 !== false, Fx = (up ? 1 : -1) * st.Ii * INC.l * st.Bi, net = Fx * Math.cos(a) - INC.m * G * Math.sin(a);
    const Beq = (INC.m * G * Math.tan(a)) / (st.Ii * INC.l);
    measRows(ui.dl, [['', t('m.ex15')], [t('m.F'), fmtF(Math.abs(Fx))], [t('m.along'), `${num(Fx * Math.cos(a), 4)} N ↗ ; ${num(INC.m * G * Math.sin(a), 4)} N ↙`], [t('m.state'), t(Math.abs(net) < 0.003 ? 'st.eq' : net > 0 ? 'st.up' : 'st.down')], [t('m.Beq'), qty(Beq, 3, 'T')]]);
    renderTable(st, ['col.I', 'col.alpha', 'col.Beq'], (r) => [td(num(r.I, 1)), td(String(r.al)), cc(r, 'B', (INC.m * G * Math.tan(r.al * DEG)) / (r.I * INC.l), 0.01, 'fb.15Ok', 'fb.15Wrong', st, null, 3)]);
    return;
  }
  const { F, dir } = railsForce(st), mg = RAIL.m * G;
  let mot = !st.on ? 'mv.off' : dir === 'right' ? 'mv.right' : dir === 'left' ? 'mv.left' : dir === 'downF' ? 'mv.press' : st.I * RAIL.l * st.B > mg ? 'mv.jump' : 'mv.stay';
  measRows(ui.dl, [[t('m.F'), fmtF(st.on ? st.I * RAIL.l * st.B : 0)], [t('m.dirF'), st.on ? dirTxt(dir) : '—'], [t('m.mg'), qty(mg, 3, 'N')], [t('m.motion'), t(mot)], ['', t('m.railsVals')]]);
  renderTable(st, ['col.I', 'col.Bt', 'col.F'], (r) => [td(num(r.I, 1)), td(num(r.B, 2)), cc(r, 'F', r.I * RAIL.l * r.B, 0.01, 'fb.rOk', 'fb.rWrong', st, null, 3)]);
  void F;
}

/* ---------- suspended rods ---------- */
function buildHang() {
  const st = S.hang;
  controlsBody.append(sceneSeg(st, 'hang', ['ex14', 'ex13'], () => { st.a = 0; st.w = 0; }));
  if (st.sc === 'ex14') controlsBody.append(hint('hint14'),
    seg('ctl.bdirV', [[1, 'bV.up'], [0, 'bV.down']], st.bup ? 1 : 0, (v) => { st.bup = v === '1'; refresh(); }).root,
    sl('ctl.I', 0, 3, 0.1, st.I, 'A', 1, (v) => { st.I = v; refresh(); }).root,
    sl('ctl.B', 0, 0.6, 0.005, st.B, 'T', 3, (v) => { st.B = v; refresh(); }).root);
  else controlsBody.append(hint('hint13'),
    seg('ctl.switch', [[0, 'sw.open'], [1, 'sw.closed']], st.on ? 1 : 0, (v) => { st.on = v === '1'; refresh(); }).root,
    seg('ctl.sB2', [[1, 'sB.in'], [-1, 'sB.out']], st.sB, (v) => { st.sB = +v; refresh(); }).root,
    sl('ctl.I', 0, 5, 0.1, st.Is, 'A', 1, (v) => { st.Is = v; refresh(); }).root,
    sl('ctl.B', 0, 1, 0.01, st.Bs, 'T', 2, (v) => { st.Bs = v; refresh(); }).root);
  controlsBody.append(btnRow(recordBtn(() => once(st, { sc: st.sc }))), resetBtn('hang'));
  ui.dl = el('dl', { class: 'meas' });
  measuresBody.append(ui.dl, ...tableParts(st));
}
function updateHang() {
  const st = S.hang;
  if (st.sc === 'ex14') {
    const F = hangF(st), mg = HANG.m * G, Fb = mg * Math.tan(30 * DEG);
    measRows(ui.dl, [['', t('m.ex14')], [t('m.alpha'), `${num(Math.abs(st.a) / DEG, 1)}°`], [t('m.F'), fmtF(Math.abs(F))], [t('m.mg'), qty(mg, 3, 'N')]]);
    renderTable(st, ['col.F30', 'col.B14'], (r) => [cc(r, 'F', Fb, 0.01, 'fb.14Ok', 'fb.14Wrong', st, null, 4), cc(r, 'B', Fb / (1.7 * HANG.l), 0.01, 'fb.14Ok', 'fb.14Wrong', st, 'F', 3)]);
    return;
  }
  const dl = springsDl(st);
  measRows(ui.dl, [['', t('m.ex13')], [t('m.dl'), `${num(dl, 2)} cm`], [t('m.state'), t(Math.abs(dl) < 0.03 ? 'sp.nat' : dl > 0 ? 'sp.ext' : 'sp.comp')]]);
  const mg = SPR.m * G;
  renderTable(st, ['col.dl0', 'col.B13', 'col.dl2'], (r) => [cc(r, 'a', (mg / (2 * SPR.k)) * 100, 0.01, 'fb.13Ok', 'fb.13Wrong', st), cc(r, 'B', mg / (2 * SPR.l), 0.01, 'fb.13Ok', 'fb.13Wrong', st, 'a'), cc(r, 'c', (mg / SPR.k) * 100, 0.01, 'fb.13Ok', 'fb.13Wrong', st, 'B')]);
}

/* ---------- interaction of currents ---------- */
function buildWires() {
  const st = S.wires;
  controlsBody.append(sceneSeg(st, 'wires', ['two', 'ex16', 'ex17']));
  if (st.sc === 'two') controlsBody.append(
    seg('ctl.same', [[1, 'same'], [0, 'opp']], st.same ? 1 : 0, (v) => { st.same = v === '1'; refresh(); }).root,
    sl('ctl.I1', 1, 10, 0.5, st.I1, 'A', 1, (v) => { st.I1 = v; refresh(); }).root,
    sl('ctl.I2', 1, 10, 0.5, st.I2, 'A', 1, (v) => { st.I2 = v; refresh(); }).root,
    sl('ctl.d', 2, 30, 1, st.d, 'cm', 0, (v) => { st.d = v; refresh(); }).root);
  controlsBody.append(btnRow(recordBtn(() => { if (st.sc === 'two') { st.rows.push({ I1: st.I1, I2: st.I2, d: st.d, same: st.same }); st.fb = null; refresh(); } else once(st, { sc: st.sc }); })), resetBtn('wires'));
  ui.dl = el('dl', { class: 'meas' });
  measuresBody.append(ui.dl, ...tableParts(st));
}
function updateWires() {
  const st = S.wires;
  if (st.sc === 'two') {
    const F = Fpar(st.I1, st.I2, st.d / 100);
    measRows(ui.dl, [[t('m.int'), t(st.same ? 'att' : 'rep')], [t('m.Fl'), `${sci(F, 3)} N/m`], ['', t('m.newton3')]]);
    renderTable(st, ['col.I1', 'col.I2', 'col.d', 'col.Fl'], (r) => [td(num(r.I1, 1)), td(num(r.I2, 1)), td(String(r.d)), cc(r, 'F', Fpar(r.I1, r.I2, r.d / 100), 0.01, 'fb.wOk', 'fb.wWrong', st)]);
  } else if (st.sc === 'ex16') {
    const f = forcesOn(wiresGeom(st), 12);
    measRows(ui.dl, [['', t('m.ex16')], [t('m.dirs'), f.map((x, i) => `F${i + 1} ${x > 0 ? '→' : '←'}`).join(' ; ')]]);
    renderTable(st, ['col.F1', 'col.F2', 'col.F3'], (r) => [cc(r, 'a', Math.abs(f[0]), 0.01, 'fb.16Ok', 'fb.16Wrong', st), cc(r, 'b', Math.abs(f[1]), 0.01, 'fb.16Ok', 'fb.16Wrong', st, 'a'), cc(r, 'c', Math.abs(f[2]), 0.01, 'fb.16Ok', 'fb.16Wrong', st, 'b')]);
  } else {
    const F1 = Fpar(5, 10 * 0.1, 0.1), F2 = Fpar(5, 10 * 0.1, 0.3);
    measRows(ui.dl, [['', t('m.ex17')], [t('m.F34'), t('m.F34txt')]]);
    renderTable(st, ['col.F1n', 'col.F2f', 'col.Fsum'], (r) => [cc(r, 'a', F1, 0.01, 'fb.17Ok', 'fb.17Wrong', st), cc(r, 'b', F2, 0.01, 'fb.17Ok', 'fb.17Wrong', st, 'a'), cc(r, 'c', F1 - F2, 0.01, 'fb.17Ok', 'fb.17Wrong', st, 'b')]);
  }
}

/* ---------- loudspeaker ---------- */
function buildSpeaker() {
  const st = S.speaker;
  controlsBody.append(sceneSeg(st, 'speaker', ['speaker', 'ex10']));
  if (st.sc === 'speaker') {
    controlsBody.append(seg('ctl.sup', [['off', 'sup.off'], ['dc', 'sup.dc'], ['ac', 'sup.ac']], st.sup, (v) => { st.sup = v; buildTab('speaker'); }).root);
    if (st.sup === 'dc') controlsBody.append(seg('ctl.pol', [[1, 'pol.a'], [-1, 'pol.b']], st.sense, (v) => { st.sense = +v; refresh(); }).root);
    if (st.sup === 'ac') controlsBody.append(sl('ctl.f', 100, 2000, 10, st.f, 'Hz', 0, (v) => { st.f = v; refresh(); }).root, sl('ctl.amp', 0, 100, 5, st.amp * 100, '%', 0, (v) => { st.amp = v / 100; refresh(); }).root, ...soundControls(), hint('hintSlow'));
    controlsBody.append(resetBtn('speaker'));
    ui.dl = el('dl', { class: 'meas' });
    measuresBody.append(ui.dl);
    return;
  }
  controlsBody.append(btnRow(recordBtn(() => once(st, { sc: 'ex10' }))), resetBtn('speaker'));
  ui.dl = el('dl', { class: 'meas' });
  measuresBody.append(ui.dl, ...tableParts(st));
}
function updateSpeaker() {
  const st = S.speaker;
  if (st.sc === 'ex10') {
    measRows(ui.dl, [['', t('m.ex10')], [t('m.dirF'), t('dir.axis')]]);
    renderTable(st, ['col.F'], (r) => [cc(r, 'F', SPK.I * TAU2 * SPK.R * SPK.B, 0.01, 'fb.10Ok', 'fb.10Wrong', st, null, 4)]);
    return;
  }
  const rows = [[t('m.sup'), t(`sup.${st.sup}`)], [t('m.coil'), t(`spk.${st.sup}`)]];
  if (st.sup === 'ac') rows.push([t('m.fm'), `${num(st.f, 0)} Hz`]);
  measRows(ui.dl, rows);
}

/* ---------- motor ---------- */
function buildMotor() {
  const st = S.motor;
  controlsBody.append(sceneSeg(st, 'motor', ['motor', 'ex12', 'ex9', 'ex18']));
  if (st.sc === 'motor') controlsBody.append(
    seg('ctl.switch', [[0, 'sw.open'], [1, 'sw.closed']], st.on ? 1 : 0, (v) => { st.on = v === '1'; refresh(); }).root,
    seg('ctl.comm', [[1, 'comm.split'], [0, 'comm.rings']], st.comm ? 1 : 0, (v) => { st.comm = v === '1'; refresh(); }).root,
    seg('ctl.pol', [[1, 'pol.a'], [-1, 'pol.b']], st.sense, (v) => { st.sense = +v; refresh(); }).root,
    sl('ctl.I', 0.5, 3, 0.1, st.I, 'A', 1, (v) => { st.I = v; refresh(); }).root,
    btnRow(createButton({ labelKey: 'ctl.push', variant: 'secondary', onClick: () => { st.w += 3 * (st.sense || 1); refresh(); } })), resetBtn('motor'));
  if (st.sc === 'ex12') controlsBody.append(hint('hint12'), sl('ctl.phi12', 0, 90, 5, st.phi12, '°', 0, (v) => { st.phi12 = v; refresh(); }).root, btnRow(recordBtn(() => { st.rows.push({ phi: st.phi12 }); st.fb = null; refresh(); })), resetBtn('motor'));
  if (st.sc === 'ex9' || st.sc === 'ex18') controlsBody.append(seg('ctl.loopSense', [[1, 'ls.ccw'], [0, 'ls.cw']], st.ccw ? 1 : 0, (v) => { st.ccw = v === '1'; refresh(); }).root);
  if (st.sc === 'ex18') controlsBody.append(hint('hint18'), btnRow(recordBtn(() => once(st, { sc: 'ex18' }))), resetBtn('motor'));
  if (st.sc === 'ex9') controlsBody.append(resetBtn('motor'));
  ui.dl = el('dl', { class: 'meas' });
  measuresBody.append(ui.dl);
  if (st.sc === 'ex12' || st.sc === 'ex18') measuresBody.append(...tableParts(st));
}
function updateMotor() {
  const st = S.motor;
  if (st.sc === 'motor') {
    const s = motorSign(st, st.phi), rot = Math.abs(st.w) < 0.3 ? 'rot.still' : st.w > 0 ? 'rot.ccw' : 'rot.cw';
    measRows(ui.dl, [[t('m.cur1'), s ? t(s > 0 ? 'cur.out' : 'cur.in') : t('cur.none')], [t('m.couple'), t('m.coupleTxt')], [t('m.rot'), t(rot)], ['', t(st.comm ? 'm.comm' : 'm.rings')]]);
    return;
  }
  if (st.sc === 'ex12') {
    const Fs = MOT.I * MOT.L * MOT.B;
    measRows(ui.dl, [['', t('m.ex12')], [t('m.F12'), fmtF(Fs)], [t('m.couple'), `${sci(Fs * MOT.l * Math.cos(st.phi12 * DEG), 3)} N·m`], ['', t('m.sides12')]]);
    renderTable(st, ['col.phi', 'col.G'], (r) => [td(String(r.phi)), cc(r, 'G', MOT.I * MOT.L * MOT.B * MOT.l * Math.cos(r.phi * DEG), 0.01, 'fb.12Ok', 'fb.12Wrong', st)]);
    return;
  }
  if (st.sc === 'ex9') { measRows(ui.dl, [['', t('m.ex9')], [t('m.sum'), '0']]); return; }
  const fs = triForces(st), fmtV = ([x, y]) => `${num(x, 2)} i ${y < 0 ? '−' : '+'} ${num(Math.abs(y), 2)} j`;
  measRows(ui.dl, [['', t('m.ex18')], ...fs.map(({ n, f }) => [`F_${n} (N)`, fmtV(f)]), [t('m.sum'), '0']]);
  renderTable(st, ['col.FCA', 'col.FCD', 'col.FAD'], (r) => [cc(r, 'a', TRI.I * TRI.CA * TRI.B, 0.01, 'fb.18Ok', 'fb.18Wrong', st), cc(r, 'b', TRI.I * TRI.CD * TRI.B, 0.01, 'fb.18Ok', 'fb.18Wrong', st, 'a'), cc(r, 'c', TRI.I * 0.05 * TRI.B, 0.01, 'fb.18Ok', 'fb.18Wrong', st, 'b')]);
}

/* ---------- tabs ---------- */
const BUILD = { exp: buildExp, law: buildLaw, rails: buildRails, hang: buildHang, wires: buildWires, speaker: buildSpeaker, motor: buildMotor };
const UPDATE = { exp: updateExp, law: updateLaw, rails: updateRails, hang: updateHang, wires: updateWires, speaker: updateSpeaker, motor: updateMotor };
function buildTab(id) { controlsBody.replaceChildren(); measuresBody.replaceChildren(); ui = {}; tableSig = ''; syncPhi = null; BUILD[id](); loop.start(); refresh(); }
function updateMeasures() { if (shell && ui.dl) UPDATE[shell.tab](); }
function refresh() { updateMeasures(); updateAudio(); requestDraw(); }
function resetTab(id) { S[id] = initialState(id); buildTab(id); }
onLangChange(() => { if (shell) buildTab(shell.tab); });

shell = initSim({ strings, tabs: TABS.map((id) => ({ id, labelKey: `tab.${id}` })), initialTab: 'exp', onTab: buildTab });
shell.start();

if (DEBUG) window.__sim = { get S() { return S; }, laplace, lawParams, expAlpha, forcesOn, wiresGeom, triForces };
