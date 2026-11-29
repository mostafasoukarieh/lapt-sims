// Sec 1 — Chapter 16, section 16.6 only: Resultant of two forces (Résultante de deux forces) — p.182–183.
import strings from './strings.js';
import { initSim, DEBUG } from '../../../shared/sim-shell.js';
import { t, onLangChange } from '../../../shared/i18n.js';
import { num } from '../../../shared/format.js';
import { createButton, createSegmented, createSlider, el } from '../../../shared/controls.js';
import { setupCanvas, cssVar, onThemeChange, roundRect, font, arrow } from '../../../shared/draw.js';
import { createLoop } from '../../../shared/loop.js';
import { calcCell, calcSig } from '../../../shared/calc-cell.js';
import { label } from '../../../shared/figures.js';

const W = 600, H = 440;
const TABS = ['collinear', 'experiment', 'construction'];
const DEG = Math.PI / 180;
const rnd1 = (x) => Math.round(x * 10) / 10;

function initialState(tab) {
  switch (tab) {
    case 'collinear': return { mode: 'same', F1: 30, F2: 20, replaced: false, dir: null, calc: {}, fb: null };
    case 'experiment': return { T1: 3, a1: 125, T2: 4, a2: 50, paper: false, para: false, replaced: false, calc: {}, fb: null };
    case 'construction': return { F1: 3, F2: 4, theta: 90, show: false, calc: {}, fb: null };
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
function vec(ctx, x1, y1, x2, y2, color, w = 3, dash = false) {
  if (Math.hypot(x2 - x1, y2 - y1) < 2) return;
  ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = w; ctx.lineCap = 'round';
  if (dash) ctx.setLineDash([6, 5]);
  arrow(ctx, x1, y1, x2, y2, 11);
  ctx.setLineDash([]);
}
// symbol with a small arrow above (vector notation), e.g. F1 → "F" with index "1"
function vname(ctx, base, idx, x, y, color, size = 15) {
  ctx.font = font(size, 800);
  const wb = ctx.measureText(base).width;
  ctx.font = font(size * 0.7, 800);
  const wi = ctx.measureText(idx).width;
  const x0 = x - (wb + wi) / 2;
  ctx.fillStyle = color; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
  ctx.font = font(size, 800); ctx.fillText(base, x0, y);
  ctx.font = font(size * 0.7, 800); ctx.fillText(idx, x0 + wb, y + size * 0.3);
  ctx.strokeStyle = color; ctx.lineWidth = 1.5;
  arrow(ctx, x0, y - size * 0.8, x0 + wb + wi * 0.6, y - size * 0.8, 4);
}

/* ================================================================
   Tab 1 — Two collinear forces (Fig. 16.22–16.23, Question 16.1)
   ================================================================ */
const PX_N1 = 2.4;   // px per newton for the rope forces (up to 80 N)
function person(ctx, x, y, facing) {
  // stick figure pulling a rope; facing = +1 pulls to the right, −1 to the left
  ctx.strokeStyle = cssVar('--text'); ctx.lineWidth = 3; ctx.lineCap = 'round';
  const lean = 14 * facing;
  ctx.beginPath(); ctx.arc(x + lean, y - 66, 9, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + lean, y - 56); ctx.lineTo(x, y - 22);
  ctx.moveTo(x, y - 22); ctx.lineTo(x - 12 * facing, y); ctx.moveTo(x, y - 22); ctx.lineTo(x + 8 * facing, y);
  ctx.moveTo(x + lean * 0.7, y - 46); ctx.lineTo(x - 18 * facing, y - 36); ctx.stroke();
}
function collinearResult(st) {
  if (st.mode === 'same') return { R: st.F1 + st.F2, dir: 'right' };
  const d = st.F1 - st.F2;
  return { R: Math.abs(d), dir: d > 0 ? 'right' : d < 0 ? 'left' : 'none' };
}
function drawCollinear(ctx, st) {
  board(ctx);
  const Y = 220, GROUND = 290;
  ctx.fillStyle = cssVar('--wood'); ctx.fillRect(30, GROUND, W - 60, 8);
  if (st.mode === 'same') {
    // T3 on the left balances T1 and T2 on the right (or T4 alone)
    line(ctx, 80, Y, 520, Y);
    person(ctx, 90, GROUND, -1);
    if (!st.replaced) { person(ctx, 420, GROUND, 1); person(ctx, 500, GROUND, 1); }
    else person(ctx, 470, GROUND, 1);
    const O = [300, Y];
    ctx.fillStyle = cssVar('--minus'); ctx.beginPath(); ctx.arc(O[0], O[1], 6, 0, Math.PI * 2); ctx.fill();
    const T3 = st.F1 + st.F2;
    vec(ctx, O[0], O[1] - 30, O[0] - T3 * PX_N1, O[1] - 30, cssVar('--meter-a'));
    vname(ctx, 'T', '3', O[0] - T3 * PX_N1 - 16, O[1] - 52, cssVar('--meter-a'));
    if (!st.replaced) {
      vec(ctx, O[0], O[1] + 30, O[0] + st.F1 * PX_N1, O[1] + 30, cssVar('--accent'));
      vname(ctx, 'T', '1', O[0] + st.F1 * PX_N1 + 18, O[1] + 30, cssVar('--accent'));
      vec(ctx, O[0], O[1] + 56, O[0] + st.F2 * PX_N1, O[1] + 56, '#2e9e4a');
      vname(ctx, 'T', '2', O[0] + st.F2 * PX_N1 + 18, O[1] + 56, '#2e9e4a');
    } else {
      vec(ctx, O[0], O[1] + 30, O[0] + T3 * PX_N1, O[1] + 30, cssVar('--meter-v'), 3.5);
      vname(ctx, 'T', '4', O[0] + T3 * PX_N1 + 18, O[1] + 30, cssVar('--meter-v'));
    }
    label(ctx, t('lbl.equilibrium'), W / 2, 50, { size: 15, weight: 800 });
    hint(ctx, t(st.replaced ? 'hint.replaced' : 'hint.same'));
  } else {
    // a body pulled in opposite directions (Question 16.1)
    line(ctx, 70, Y, 530, Y);
    person(ctx, 80, GROUND, -1); person(ctx, 520, GROUND, 1);
    ctx.fillStyle = cssVar('--plastic-rod'); roundRect(ctx, 270, Y - 26, 60, 52, 8); ctx.fill();
    const O = [300, Y];
    vec(ctx, O[0] + 30, O[1] - 40, O[0] + 30 + st.F1 * PX_N1, O[1] - 40, cssVar('--accent'));
    vname(ctx, 'F', '1', O[0] + 30 + st.F1 * PX_N1 + 18, O[1] - 40, cssVar('--accent'));
    vec(ctx, O[0] - 30, O[1] - 40, O[0] - 30 - st.F2 * PX_N1, O[1] - 40, '#2e9e4a');
    vname(ctx, 'F', '2', O[0] - 30 - st.F2 * PX_N1 - 18, O[1] - 40, '#2e9e4a');
    if (st.calc?.R?.ok && st.dir === collinearResult(st).dir) {
      const r = collinearResult(st), s = r.dir === 'left' ? -1 : 1;
      if (r.R > 0) { vec(ctx, O[0], O[1] + 46, O[0] + s * r.R * PX_N1, O[1] + 46, cssVar('--meter-v'), 3.5); vname(ctx, 'R', '', O[0] + s * (r.R * PX_N1 + 16), O[1] + 46, cssVar('--meter-v')); }
    }
    hint(ctx, t('hint.opposite'));
  }
}
function line(ctx, x1, y1, x2, y2) { ctx.strokeStyle = '#b08a4a'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); }

/* ================================================================
   Tab 2 — Experiment 16.3: three spring balances on a table
   ================================================================ */
const O = [300, 215];
const L0 = 70, KPX = 9;     // spring balance: length at 0 N (px) and extension per newton (px)
const PX_N = 22;            // scale on the paper: 1 N ↔ 22 px
const unit = (a) => [Math.cos(a * DEG), -Math.sin(a * DEG)];   // angle measured anticlockwise from →
function expForces(st) {
  const u1 = unit(st.a1), u2 = unit(st.a2);
  const R = [st.T1 * u1[0] + st.T2 * u2[0], st.T1 * u1[1] + st.T2 * u2[1]];
  const T4 = Math.hypot(R[0], R[1]);
  const a4 = Math.atan2(-R[1], R[0]) / DEG;
  let theta = Math.abs(st.a1 - st.a2) % 360; if (theta > 180) theta = 360 - theta;
  let alpha = Math.abs(st.a1 - a4) % 360; if (alpha > 180) alpha = 360 - alpha;
  return { T3: T4, a3: a4 + 180, T4, a4, theta, alpha };
}
function balance(ctx, a, T, name, color) {
  // tubular spring balance from the ring O to its fixed end; returns the end point
  const u = unit(a);
  const len = L0 + KPX * Math.min(T, 12);
  const end = [O[0] + u[0] * (len + 70), O[1] + u[1] * (len + 70)];
  ctx.save(); ctx.translate(O[0], O[1]); ctx.rotate(-a * DEG);
  // hook and spring inside a transparent tube
  ctx.strokeStyle = cssVar('--metal'); ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(6, 0); ctx.lineTo(22, 0); ctx.stroke();
  ctx.fillStyle = 'rgba(200,220,240,0.55)'; ctx.strokeStyle = cssVar('--text'); ctx.lineWidth = 1.5;
  roundRect(ctx, 22, -11, len + 48, 22, 6); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = cssVar('--metal'); ctx.lineWidth = 1.5; ctx.beginPath();
  const turns = 14;
  for (let k = 0; k <= turns * 8; k++) { const x = 30 + (k / (turns * 8)) * (len - 10); const y = 7 * Math.sin((k / 8) * Math.PI * 2); if (k) ctx.lineTo(x, y); else ctx.moveTo(x, y); }
  ctx.stroke();
  ctx.fillStyle = color; ctx.fillRect(len + 22, -10, 46, 20);
  ctx.restore();
  // fixed end (nail)
  ctx.fillStyle = cssVar('--text'); ctx.beginPath(); ctx.arc(end[0], end[1], 6, 0, Math.PI * 2); ctx.fill();
  // reading
  const rp = [O[0] + u[0] * (len * 0.55 + 30), O[1] + u[1] * (len * 0.55 + 30)];
  const nx = -u[1], ny = u[0];
  const lx = rp[0] + nx * 26, ly = rp[1] + ny * 26;
  ctx.fillStyle = cssVar('--surface'); roundRect(ctx, lx - 34, ly - 12, 68, 24, 6); ctx.fill();
  ctx.strokeStyle = color; ctx.lineWidth = 2; roundRect(ctx, lx - 34, ly - 12, 68, 24, 6); ctx.stroke();
  tag(ctx, `${name} : ${dec(num(T, 1))} N`, lx, ly + 1, cssVar('--text'), 12);
  return end;
}
let handles = [];
function drawExperiment(ctx, st) {
  board(ctx); handles = [];
  const f = expForces(st);
  if (st.paper) {
    ctx.fillStyle = '#fbfbf7'; ctx.fillRect(140, 60, 320, 310);
    ctx.strokeStyle = 'rgba(0,0,0,0.12)'; ctx.strokeRect(140, 60, 320, 310);
  }
  const colors = { 1: cssVar('--accent'), 2: '#2e9e4a', 3: cssVar('--meter-a'), 4: cssVar('--meter-v') };
  ctx.save();
  if (st.paper) ctx.globalAlpha = 0.4;   // the forces drawn on the paper stay readable
  if (!st.replaced) {
    const e1 = balance(ctx, st.a1, st.T1, 'S1', colors[1]);
    const e2 = balance(ctx, st.a2, st.T2, 'S2', colors[2]);
    handles.push({ id: 1, x: e1[0], y: e1[1] }, { id: 2, x: e2[0], y: e2[1] });
  } else balance(ctx, f.a4, f.T4, 'S4', colors[4]);
  balance(ctx, f.a3, f.T3, 'S3', colors[3]);
  ctx.restore();
  // ring
  ctx.strokeStyle = cssVar('--text'); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(O[0], O[1], 7, 0, Math.PI * 2); ctx.stroke();
  if (st.paper) {
    // directions drawn on the paper and the forces to scale
    const vecF = (a, T, c, n) => { const u = unit(a); vec(ctx, O[0], O[1], O[0] + u[0] * T * PX_N, O[1] + u[1] * T * PX_N, c, 3); vname(ctx, 'T', n, O[0] + u[0] * (T * PX_N + 18), O[1] + u[1] * (T * PX_N + 18), c, 14); };
    vecF(st.a1, st.T1, colors[1], '1'); vecF(st.a2, st.T2, colors[2], '2');
    if (st.para) {
      const u1 = unit(st.a1), u2 = unit(st.a2);
      const A = [O[0] + u1[0] * st.T1 * PX_N, O[1] + u1[1] * st.T1 * PX_N], B = [O[0] + u2[0] * st.T2 * PX_N, O[1] + u2[1] * st.T2 * PX_N];
      const C = [A[0] + B[0] - O[0], A[1] + B[1] - O[1]];
      ctx.strokeStyle = cssVar('--muted'); ctx.lineWidth = 1.5; ctx.setLineDash([5, 5]);
      ctx.beginPath(); ctx.moveTo(A[0], A[1]); ctx.lineTo(C[0], C[1]); ctx.lineTo(B[0], B[1]); ctx.stroke(); ctx.setLineDash([]);
      vec(ctx, O[0], O[1], C[0], C[1], colors[4], 3.5);
      vname(ctx, 'T', '4', C[0] + (C[0] - O[0]) * 0.08 + 6, C[1] + (C[1] - O[1]) * 0.08, colors[4], 14);
    }
    // scale bar: 1 N
    ctx.strokeStyle = cssVar('--text'); ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(440 - PX_N, 352); ctx.lineTo(440, 352); ctx.moveTo(440 - PX_N, 347); ctx.lineTo(440 - PX_N, 357); ctx.moveTo(440, 347); ctx.lineTo(440, 357); ctx.stroke();
    tag(ctx, `${t('lbl.scale')} : 1 N`, 440 - PX_N - 8, 352, cssVar('--muted'), 11, 'right', 700);
  }
  hint(ctx, t(st.replaced ? 'hint.exp4' : 'hint.exp'));
}

/* ================================================================
   Tab 3 — Construction of the resultant (parallelogram), Question 16.2
   ================================================================ */
const PX_C = 34;   // 1 N ↔ 34 px
function consValues(st) {
  const th = st.theta * DEG;
  const R = Math.sqrt(st.F1 ** 2 + st.F2 ** 2 + 2 * st.F1 * st.F2 * Math.cos(th));
  const alpha = R < 1e-9 ? 0 : Math.atan2(st.F2 * Math.sin(th), st.F1 + st.F2 * Math.cos(th)) / DEG;
  return { R, alpha };
}
function drawConstruction(ctx, st) {
  board(ctx);
  // grid paper
  ctx.strokeStyle = 'rgba(0,0,0,0.06)'; ctx.lineWidth = 1;
  for (let x = 20; x < W - 10; x += PX_C) { ctx.beginPath(); ctx.moveTo(x, 16); ctx.lineTo(x, H - 40); ctx.stroke(); }
  for (let y = 16; y < H - 40; y += PX_C) { ctx.beginPath(); ctx.moveTo(16, y); ctx.lineTo(W - 16, y); ctx.stroke(); }
  // F1 vertical upwards from O (as in Fig. 16.27); F2 at the angle θ measured clockwise from F1
  const P = [190, 330];
  const a1 = 90, a2 = 90 - st.theta;
  const u1 = unit(a1), u2 = unit(a2);
  const A = [P[0] + u1[0] * st.F1 * PX_C, P[1] + u1[1] * st.F1 * PX_C];
  const B = [P[0] + u2[0] * st.F2 * PX_C, P[1] + u2[1] * st.F2 * PX_C];
  vec(ctx, P[0], P[1], A[0], A[1], cssVar('--accent'), 3.5);
  vname(ctx, 'F', '1', A[0] - 20, A[1] + 4, cssVar('--accent'));
  vec(ctx, P[0], P[1], B[0], B[1], '#2e9e4a', 3.5);
  vname(ctx, 'F', '2', B[0] + 4, B[1] + 22, '#2e9e4a');
  ctx.fillStyle = cssVar('--text'); ctx.beginPath(); ctx.arc(P[0], P[1], 4, 0, Math.PI * 2); ctx.fill();
  tag(ctx, 'O', P[0] - 14, P[1] + 12, cssVar('--text'), 14);
  // angle θ between the two forces
  ctx.strokeStyle = cssVar('--muted'); ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(P[0], P[1], 30, -a1 * DEG, -a2 * DEG); ctx.stroke();
  tag(ctx, `θ = ${st.theta}°`, P[0] + 36 * Math.cos(((a1 + a2) / 2) * DEG) + 22, P[1] - 36 * Math.sin(((a1 + a2) / 2) * DEG) - 6, cssVar('--muted'), 12, 'center', 700);
  if (st.show) {
    const C = [A[0] + B[0] - P[0], A[1] + B[1] - P[1]];
    ctx.strokeStyle = cssVar('--muted'); ctx.lineWidth = 1.5; ctx.setLineDash([5, 5]);
    ctx.beginPath(); ctx.moveTo(A[0], A[1]); ctx.lineTo(C[0], C[1]); ctx.lineTo(B[0], B[1]); ctx.stroke(); ctx.setLineDash([]);
    vec(ctx, P[0], P[1], C[0], C[1], cssVar('--meter-v'), 4);
    vname(ctx, 'R', '', C[0] + 14, C[1] - 10, cssVar('--meter-v'), 16);
    const { alpha } = consValues(st);
    if (alpha > 1) { ctx.strokeStyle = cssVar('--meter-v'); ctx.beginPath(); ctx.arc(P[0], P[1], 52, -a1 * DEG, -(a1 - alpha) * DEG); ctx.stroke(); }
  }
  tag(ctx, `${t('lbl.scale')} : 1 N ↔ ${t('lbl.oneSquare')}`, W - 24, 30, cssVar('--muted'), 12, 'right', 700);
  hint(ctx, t(st.show ? 'hint.consShown' : 'hint.cons'));
}

/* ================================================================
   Draw, pointer
   ================================================================ */
function draw() {
  if (!shell) return;
  const ctx = view.begin();
  const st = cur();
  if (shell.tab === 'collinear') drawCollinear(ctx, st);
  else if (shell.tab === 'experiment') drawExperiment(ctx, st);
  else drawConstruction(ctx, st);
}
const loop = createLoop({ dt: 1 / 60, step() { return false; }, render() { draw(); } });
let drag = null;
canvas.addEventListener('pointerdown', (ev) => {
  if (shell.tab !== 'experiment') return;
  const p = view.toLogical(ev);
  const h = handles.find((q) => Math.hypot(p.x - q.x, p.y - q.y) < 30);
  if (!h) return;
  drag = h.id; ev.preventDefault(); canvas.setPointerCapture(ev.pointerId);
});
canvas.addEventListener('pointermove', (ev) => {
  if (!drag) return;
  const st = cur();
  const p = view.toLogical(ev);
  const dx = p.x - O[0], dy = O[1] - p.y;
  const a = Math.round(Math.atan2(dy, dx) / DEG);
  const T = Math.max(0.5, Math.min(8, rnd1((Math.hypot(dx, dy) - 70 - L0) / KPX)));
  st[`a${drag}`] = (a + 360) % 360; st[`T${drag}`] = T;
  st.calc = {}; st.fb = null; ui.sig = null; updateMeasures(); requestDraw();
});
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
const slider = (o) => createSlider(o).root;
const changed = (st) => { st.calc = {}; st.fb = null; st.dir = null; ui.sig = null; updateMeasures(); requestDraw(); };

function build() {
  const tab = shell.tab, st = cur();
  const items = [];
  if (tab === 'collinear') {
    items.push(seg('ctl.mode', [['same', 'mode.same'], ['opposite', 'mode.opposite']], st.mode, (v) => { st.mode = v; st.replaced = false; st.calc = {}; st.fb = null; st.dir = null; buildTab(); }));
    items.push(slider({ labelKey: st.mode === 'same' ? 'ctl.T1' : 'ctl.F1', min: 5, max: 50, step: 5, value: st.F1, format: (x) => `${num(x, 0)} N`, onInput: (x) => { st.F1 = x; st.replaced = false; changed(st); } }));
    items.push(slider({ labelKey: st.mode === 'same' ? 'ctl.T2' : 'ctl.F2', min: 5, max: 50, step: 5, value: st.F2, format: (x) => `${num(x, 0)} N`, onInput: (x) => { st.F2 = x; st.replaced = false; changed(st); } }));
    if (st.mode === 'same') items.push(btnRow(createButton({ labelKey: st.replaced ? 'ctl.back' : 'ctl.replace', variant: 'primary', onClick: () => { st.replaced = !st.replaced; buildTab(); } }), resetBtn(tab)));
    else {
      items.push(el('p', { style: 'margin:10px 0 4px;font-weight:700' }, t('ctl.dirAsk')));
      items.push(btnRow(...['right', 'left', 'none'].map((d) => createButton({ labelKey: `dir.${d}`, variant: st.dir === d ? 'primary' : undefined, onClick: () => {
        st.dir = d; const ok = d === collinearResult(st).dir;
        st.fb = { type: ok ? 'good' : 'bad', key: ok ? 'fb.dirOk' : 'fb.dirWrong' }; buildTab();
      } }))));
      items.push(btnRow(resetBtn(tab)));
    }
    items.push(hintP(`hint.${st.mode}Ctl`));
  } else if (tab === 'experiment') {
    items.push(seg('ctl.paper', [['no', 'paper.no'], ['yes', 'paper.yes']], st.paper ? 'yes' : 'no', (v) => { st.paper = v === 'yes'; if (!st.paper) st.para = false; buildTab(); }));
    if (st.paper) items.push(btnRow(createButton({ labelKey: st.para ? 'ctl.hidePara' : 'ctl.showPara', onClick: () => { st.para = !st.para; buildTab(); } })));
    items.push(btnRow(createButton({ labelKey: st.replaced ? 'ctl.back12' : 'ctl.replace12', variant: 'primary', onClick: () => { st.replaced = !st.replaced; buildTab(); } }), resetBtn(tab)));
    items.push(hintP('hint.expCtl'));
  } else {
    items.push(slider({ labelKey: 'ctl.cF1', min: 1, max: 6, step: 0.5, value: st.F1, format: (x) => `${num(x, 1)} N`, onInput: (x) => { st.F1 = x; st.show = false; changed(st); } }));
    items.push(slider({ labelKey: 'ctl.cF2', min: 1, max: 6, step: 0.5, value: st.F2, format: (x) => `${num(x, 1)} N`, onInput: (x) => { st.F2 = x; st.show = false; changed(st); } }));
    items.push(slider({ labelKey: 'ctl.theta', min: 0, max: 180, step: 5, value: st.theta, format: (x) => `${num(x, 0)}°`, onInput: (x) => { st.theta = x; st.show = false; changed(st); } }));
    const preset = (key, F1, F2, th) => createButton({ labelKey: key, onClick: () => { Object.assign(st, { F1, F2, theta: th, show: false }); st.calc = {}; st.fb = null; buildTab(); } });
    items.push(btnRow(preset('pre.q162', 3, 4, 90), preset('pre.0', st.F1, st.F2, 0), preset('pre.180', st.F1, st.F2, 180)));
    items.push(btnRow(
      createButton({ labelKey: 'ctl.newForces', onClick: () => { const r = () => Math.round(1 + Math.random() * 10) / 2; Object.assign(st, { F1: r(), F2: r(), theta: 5 * Math.round(Math.random() * 36), show: false }); st.calc = {}; st.fb = null; buildTab(); } }),
      createButton({ labelKey: st.show ? 'ctl.hideCons' : 'ctl.showCons', variant: 'primary', onClick: () => { st.show = !st.show; buildTab(); } }),
      resetBtn(tab)));
    items.push(hintP('hint.consCtl'));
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
    ui.sig = null; updateMeasures(); requestDraw();
  };
}
const cell = (st, key, v, d, tol) => calcCell(st, key, { expected: v, decimals: d, tol, onCheck: onCheckFor(st) });
const qTable = (st, rows) => el('table', { class: 'data' }, [el('thead', {}, el('tr', {}, [th(t('col.q')), th(t('col.answer'))])),
  el('tbody', {}, rows.map(([k, lab, v, d, tol]) => el('tr', {}, [td(lab), cell(st, k, v, d, tol)])))]);

function updateMeasures() {
  if (!shell || !ui.dl) return;
  const tab = shell.tab, st = cur();
  const rows = [];
  let tableBuilder = null;
  if (tab === 'collinear') {
    if (st.mode === 'same') {
      rows.push(['T1', `${st.F1} N`], ['T2', `${st.F2} N`], ['T3', `${st.F1 + st.F2} N`]);
      tableBuilder = () => [qTable(st, [['R', t('row.T4'), st.F1 + st.F2, 0, 0.5]])];
    } else {
      rows.push(['F1', `${st.F1} N`], ['F2', `${st.F2} N`]);
      tableBuilder = () => [qTable(st, [['R', t('row.Ropp'), collinearResult(st).R, 0, 0.5]])];
    }
  } else if (tab === 'experiment') {
    const f = expForces(st);
    rows.push(['S1', `${num(st.T1, 1)} N`], ['S2', `${num(st.T2, 1)} N`], ['S3', `${num(f.T3, 1)} N`]);
    if (st.replaced) rows.push(['S4', `${num(f.T4, 1)} N`]);
    rows.push([t('m.theta'), `${Math.round(f.theta)}°`]);
    tableBuilder = () => [qTable(st, [
      ['T4', t('row.T4exp'), f.T4, 1, Math.max(0.15, f.T4 * 0.03)],
      ['alpha', t('row.alpha'), f.alpha, 0, 3],
      ['sum', t('row.sum'), st.T1 + st.T2, 1, 0.05],
    ]), el('p', { class: 'muted', style: 'margin:8px 0 0;font-size:0.88rem' }, t('tbl.expNote'))];
  } else {
    const v = consValues(st);
    rows.push(['F1', `${num(st.F1, 1)} N`], ['F2', `${num(st.F2, 1)} N`], ['θ', `${st.theta}°`]);
    if (st.show) rows.push(['R', `${num(v.R, 2)} N`], ['α', `${num(v.alpha, 0)}°`]);
    tableBuilder = () => [qTable(st, [
      ['R', t('row.R'), v.R, 1, Math.max(0.1, v.R * 0.03)],
      ['a', t('row.a'), v.alpha, 0, 3],
    ])];
  }
  ui.dl.replaceChildren(...rows.flatMap(([k, val]) => [el('dt', {}, k), el('dd', {}, val)]));
  if (!st.fb) ui.status.hidden = true;
  else { ui.status.hidden = false; ui.status.className = `status ${st.fb.type || ''}`; ui.status.textContent = t(st.fb.key); }
  if (tableBuilder) {
    const sig = JSON.stringify([tab, st.mode, st.F1, st.F2, st.theta, st.T1, st.T2, st.a1, st.a2]) + calcSig([st]);
    if (sig !== ui.sig) { ui.sig = sig; ui.tables.replaceChildren(...tableBuilder()); }
  } else { ui.sig = null; ui.tables.replaceChildren(); }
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
  initialTab: 'collinear',
  onTab: buildTab,
});
shell.start();

if (DEBUG) window.__sim = { get S() { return S; }, get tab() { return shell.tab; }, expForces, consValues };
