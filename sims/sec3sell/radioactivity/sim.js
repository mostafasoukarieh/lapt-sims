// Sec 3 SE-LH — Chapter 4: Radioactivity (whole chapter, with the Reading "Carbon dating" — owner, 11 Nov 2026).
import strings from './strings.js';
import { initSim, DEBUG } from '../../../shared/sim-shell.js';
import { t, onLangChange } from '../../../shared/i18n.js';
import { num, qty } from '../../../shared/format.js';
import { createButton, createSegmented, createSlider, el } from '../../../shared/controls.js';
import { setupCanvas, cssVar, onThemeChange, roundRect, arrow } from '../../../shared/draw.js';
import { createLoop } from '../../../shared/loop.js';
import { label } from '../../../shared/figures.js';
import { calcCell, calcSig, calcDone } from '../../../shared/calc-cell.js';
import { plotCurves } from '../../../shared/energy-bars.js';
import { SYM, drawNucleus } from '../../../shared/nuclide.js';

const TAU = 2 * Math.PI;
const W = 600;
const TABS = ['nuclide', 'deflect', 'penetrate', 'equations', 'halflife', 'dating'];
const HEIGHTS = { nuclide: 340, deflect: 360, penetrate: 340, equations: 300, halflife: 430, dating: 380 };
const PCOL = { alpha: 'rgb(214,120,30)', betaM: 'rgb(47,116,200)', betaP: 'rgb(200,60,160)', gamma: 'rgb(46,160,90)' };
const RAD = ['alpha', 'betaM', 'betaP', 'gamma'];
const rand = Math.random;
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

/* ================================================================
   Book data
   ================================================================ */
// [Z, A, natural abundance in % (or null), radioactive?] — p.40 and Table 4.1
const NUCLIDES = [
  [1, 1, 99.98, false], [1, 2, 0.02, false], [1, 3, null, true],
  [6, 12, null, false], [6, 14, null, true], [7, 14, null, false],
  [8, 16, 99.76, false], [8, 17, 0.04, false], [8, 18, 0.2, false],
  [11, 23, null, false], [11, 22, null, true], [53, 131, null, true],
  [88, 226, null, true], [92, 234, 0.01, true], [92, 235, 0.7, true], [92, 238, 99.29, true],
];
// Reactions of the book: [type, parent Z, A, daughter Z, A, source key]
const REACTIONS = [
  ['alpha', 92, 238, 90, 234, 'ex'], ['alpha', 92, 235, 90, 231, 'ex'], ['alpha', 88, 226, 86, 222, 'ex'], ['alpha', 90, 232, 88, 228, 'ex'],
  ['alpha', 84, 214, 82, 210, 'sp'], ['alpha', 84, 210, 82, 206, 'q9'], ['alpha', 90, 223, 88, 219, 'q9'],
  ['betaM', 3, 8, 4, 8, 'ex'], ['betaM', 6, 14, 7, 14, 'ex'], ['betaM', 15, 32, 16, 32, 'ex'], ['betaM', 55, 135, 56, 135, 'ex'],
  ['betaM', 83, 214, 84, 214, 'sp'], ['betaM', 53, 131, 54, 131, 'q10'],
  ['betaP', 15, 30, 14, 30, 'ex'], ['betaP', 6, 11, 5, 11, 'ex'], ['betaP', 9, 18, 8, 18, 'ex'], ['betaP', 35, 80, 34, 80, 'ex'],
  ['betaP', 7, 14, 6, 14, 'q9'], ['betaP', 27, 53, 26, 53, 'q9'],
];
const PART = { alpha: [2, 4], betaM: [-1, 0], betaP: [1, 0] }; // [Z, A] of the emitted particle
// Table 4.1 (chosen nuclides with a time unit easy to follow)
const HALF = { I131: { Z: 53, A: 131, T: 8.1, unit: 'days' }, Rn220: { Z: 86, A: 220, T: 55, unit: 's' }, Pb214: { Z: 82, A: 214, T: 27, unit: 'min' }, Na22: { Z: 11, A: 22, T: 2.6, unit: 'years' }, H3: { Z: 1, A: 3, T: 12.3, unit: 'years' } };
const N0 = 400;
const C14 = { A0: 15, T: 5730, limit: 50000 }; // Reading, p.48–49

function newDeck() {
  // 'nucleus' cards: type the missing A and Z; 'particle' cards: choose the particle emitted
  const d = [];
  REACTIONS.forEach((r, i) => {
    // as in Question 9: the parent is unknown for Th → Ra and Co → Fe; elsewhere the daughter
    const hideParent = r[5] === 'q9' && (r[1] === 90 || r[1] === 27);
    d.push({ i, kind: 'nucleus', hide: hideParent ? 'parent' : 'daughter' });
    if (r[5] === 'ex' || r[5] === 'sp' || r[5] === 'q10') d.push({ i, kind: 'particle' });
  });
  return shuffle(d);
}
function initialState(tab) {
  switch (tab) {
    case 'nuclide': return { k: 6, rows: [], fb: null };
    case 'deflect': return { field: 'electric', rad: 'all', mystery: null, picked: null, ok: 0, total: 0 };
    case 'penetrate': return { src: 'all', paper: false, alu: false, lead: false, air: 5, mystery: null, guess: { alpha: false, betaM: false, gamma: false }, checked: null, ok: 0, total: 0 };
    case 'equations': return { deck: newDeck(), i: 0, A: '', Z: '', state: 'ask', picked: null, ok: 0, total: 0 };
    case 'halflife': return { nuc: 'I131', m0: 1, temp: 20, pres: 1, tau: 0, run: false, target: null, alive: new Uint8Array(N0).fill(1), hist: [[0, N0]], rows: [], fb: null };
    default: return { mode: 'explore', age: 5730, myst: null, rows: [], fb: null };
  }
}
let S = Object.fromEntries(TABS.map((k) => [k, initialState(k)]));

/* ================================================================
   Canvas and loop
   ================================================================ */
let shell;
let drawQueued = false;
let now = 0;
const canvas = document.getElementById('stage');
const view = setupCanvas(canvas, { width: W, height: 360, maxHeightVh: () => (window.innerWidth < 880 ? 50 : 76), onResize: () => requestDraw() });
function requestDraw() {
  if (drawQueued) return;
  drawQueued = true;
  requestAnimationFrame(() => { drawQueued = false; draw(); });
}
onThemeChange(() => requestDraw());
const SEC_PER_T = 3; // one half-life lasts 3 s on the screen
const loop = createLoop({
  step(dt) {
    now += dt;
    if (!shell) return false;
    if (shell.tab === 'halflife') stepHalf(S.halflife, dt);
    return true;
  },
  render() { draw(); updateMeasures(); },
});
function stepHalf(st, dt) {
  if (!st.run) return;
  let d = dt / SEC_PER_T; // in half-lives
  if (st.target != null && st.tau + d >= st.target) { d = st.target - st.tau; st.run = false; }
  const p = 1 - Math.pow(0.5, d);
  for (let i = 0; i < N0; i++) if (st.alive[i] && rand() < p) st.alive[i] = 0;
  st.tau += d;
  if (!st.run && st.target != null) { st.tau = st.target; st.target = null; }
  const n = st.alive.reduce((s, v) => s + v, 0);
  st.hist.push([st.tau, n]);
  if (st.tau >= 6) st.run = false;
}
const aliveCount = (st) => st.alive.reduce((s, v) => s + v, 0);

/* ================================================================
   Drawing helpers
   ================================================================ */
function note(ctx, s, x, y, o = {}) { label(ctx, s, x, y, { size: 12, weight: 600, color: cssVar('--muted'), ...o }); }
// nuclide symbol: A up-left, Z down-left of the element symbol
function drawSymbol(ctx, x, y, Z, A, size = 30, color = cssVar('--text'), sym = null) {
  ctx.save();
  ctx.fillStyle = color; ctx.textBaseline = 'middle';
  ctx.font = `800 ${size}px system-ui, sans-serif`;
  const s = sym ?? SYM[Z] ?? '?';
  ctx.textAlign = 'left'; ctx.fillText(s, x, y);
  ctx.font = `700 ${Math.round(size * 0.5)}px system-ui, sans-serif`;
  ctx.textAlign = 'right';
  ctx.fillText(String(A), x - 2, y - size * 0.42);
  ctx.fillText(String(Z), x - 2, y + size * 0.42);
  const w = (ctx.font = `800 ${size}px system-ui, sans-serif`, ctx.measureText(s).width);
  ctx.restore();
  return w;
}
function partSym(type) { return type === 'alpha' ? [2, 4, 'He'] : type === 'betaM' ? [-1, 0, 'e'] : [1, 0, 'e']; }

function draw() {
  if (!shell) return;
  const tab = shell.tab;
  if (view.height !== HEIGHTS[tab]) view.setLogicalSize(W, HEIGHTS[tab]);
  const ctx = view.begin();
  ctx.fillStyle = cssVar('--scene-bg');
  roundRect(ctx, 0, 0, W, HEIGHTS[tab], 14);
  ctx.fill();
  ({ nuclide: drawNuclide, deflect: drawDeflect, penetrate: drawPenetrate, equations: drawEquations, halflife: drawHalf, dating: drawDating })[tab](ctx, S[tab]);
}

/* ---------- Tab 1: nuclide and isotopes ---------- */
function drawNuclide(ctx, st) {
  const [Z, A, ab, radio] = NUCLIDES[st.k];
  const r = Math.min(13, 115 / (1.05 * Math.sqrt(A)));
  drawNucleus(ctx, 160, 165, Z, A - Z, r);
  // legend
  ctx.fillStyle = '#c8352b'; ctx.beginPath(); ctx.arc(40, 315, 7, 0, TAU); ctx.fill();
  label(ctx, t('nu.proton'), 52, 315, { size: 12, weight: 700, align: 'left' });
  ctx.fillStyle = '#7d8994'; ctx.beginPath(); ctx.arc(140, 315, 7, 0, TAU); ctx.fill();
  label(ctx, t('nu.neutron'), 152, 315, { size: 12, weight: 700, align: 'left' });
  // symbol
  drawSymbol(ctx, 400, 80, Z, A, 52);
  label(ctx, t(`el.${SYM[Z]}`), 430, 130, { size: 15, weight: 800 });
  label(ctx, `A = ${A}  ·  Z = ${Z}`, 430, 162, { size: 14, weight: 700 });
  label(ctx, t(radio ? 'nu.radio' : 'nu.stable'), 430, 196, { size: 13, weight: 800, color: radio ? cssVar('--brand-red') : cssVar('--good') });
  if (ab != null) label(ctx, `${t('nu.abundance')} ${num(ab, ab < 1 ? 2 : 2)} %`, 430, 222, { size: 12, weight: 700, color: cssVar('--muted') });
  else if (Z === 1 && A === 3) label(ctx, t('nu.notNatural'), 430, 222, { size: 12, weight: 700, color: cssVar('--muted') });
  // isotopes of the same element
  const iso = NUCLIDES.filter((n) => n[0] === Z);
  if (iso.length > 1) {
    label(ctx, t('nu.isotopes'), 430, 258, { size: 12, weight: 700, color: cssVar('--muted') });
    iso.forEach((n, i) => {
      const x = 430 - ((iso.length - 1) * 70) / 2 + i * 70;
      drawSymbol(ctx, x - 6, 292, n[0], n[1], 20, n[1] === A ? cssVar('--brand-blue') : cssVar('--muted'));
    });
  }
}

/* ---------- Tab 2: deflection ---------- */
// deflection of each radiation after the field: electric (+ plate up, − plate down), magnetic (B into the screen)
// screen y offset (px) at the detector; negative = up. α less deflected than β (much heavier).
function deflection(type, field) {
  if (field === 'none' || type === 'gamma') return 0;
  const e = { alpha: 40, betaM: -110, betaP: 110 }[type]; // electric: α and β+ towards the − plate (down), β− towards + (up)
  return field === 'electric' ? e : -e; // magnetic (B ⊗): q v × B points up for a positive charge moving right
}
const DF = { x0: 70, y0: 180, f1: 190, f2: 400, xs: 540 };
function pathY(type, field, x) {
  const d = deflection(type, field);
  if (x <= DF.f1) return DF.y0;
  // parabola in the field, straight line after; total offset d at the screen
  const L = DF.f2 - DF.f1, D = DF.xs - DF.f2;
  const k = d / (L * L / 2 + L * D); // y = k (x − f1)² / 2 inside
  if (x <= DF.f2) return DF.y0 + (k * (x - DF.f1) ** 2) / 2;
  return DF.y0 + (k * L * L) / 2 + k * L * (x - DF.f2);
}
function drawDeflect(ctx, st) {
  // source in a lead block
  ctx.fillStyle = cssVar('--metal'); roundRect(ctx, 20, DF.y0 - 30, 50, 60, 6); ctx.fill();
  ctx.fillStyle = cssVar('--brand-red'); ctx.beginPath(); ctx.arc(50, DF.y0, 6, 0, TAU); ctx.fill();
  note(ctx, t('df.source'), 12, DF.y0 + 46, { size: 11, align: 'left' });
  // field
  if (st.field === 'electric') {
    ctx.fillStyle = cssVar('--plus'); ctx.fillRect(DF.f1, 60, DF.f2 - DF.f1, 10);
    ctx.fillStyle = cssVar('--minus'); ctx.fillRect(DF.f1, 290, DF.f2 - DF.f1, 10);
    for (let x = DF.f1 + 15; x < DF.f2; x += 30) { label(ctx, '+', x, 50, { size: 14, weight: 800, color: cssVar('--plus') }); label(ctx, '−', x, 312, { size: 16, weight: 800, color: cssVar('--minus') }); }
  } else if (st.field === 'magnetic') {
    ctx.fillStyle = 'rgba(120,120,140,0.12)'; ctx.fillRect(DF.f1, 60, DF.f2 - DF.f1, 240);
    ctx.strokeStyle = cssVar('--muted'); ctx.lineWidth = 1.4;
    for (let x = DF.f1 + 20; x < DF.f2; x += 40) for (let y = 80; y < 300; y += 40) {
      ctx.beginPath(); ctx.arc(x, y, 6, 0, TAU); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x - 4, y - 4); ctx.lineTo(x + 4, y + 4); ctx.moveTo(x + 4, y - 4); ctx.lineTo(x - 4, y + 4); ctx.stroke();
    }
    label(ctx, t('df.bInto'), (DF.f1 + DF.f2) / 2, 48, { size: 12, weight: 700 });
  }
  // screen
  ctx.fillStyle = cssVar('--paper'); ctx.fillRect(DF.xs, 40, 12, 280);
  note(ctx, t('df.screen'), DF.xs + 6, 335, { size: 11 });
  const types = st.mystery ? [st.mystery] : st.rad === 'all' ? RAD : [st.rad];
  types.forEach((ty) => {
    const col = st.mystery ? cssVar('--text') : PCOL[ty];
    ctx.strokeStyle = col; ctx.lineWidth = 1.5; ctx.globalAlpha = 0.45; ctx.setLineDash([5, 5]);
    ctx.beginPath(); for (let x = 50; x <= DF.xs; x += 4) { const y = pathY(ty, st.field, x); if (x === 50) ctx.moveTo(x, y); else ctx.lineTo(x, y); } ctx.stroke();
    ctx.setLineDash([]); ctx.globalAlpha = 1;
    // moving particles
    ctx.fillStyle = col;
    for (let k = 0; k < 5; k++) {
      const u = ((now * 0.5 + k / 5) % 1), x = 50 + u * (DF.xs - 50), y = pathY(ty, st.field, x);
      if (ty === 'gamma' && !st.mystery) { ctx.beginPath(); ctx.arc(x, y, 2.5, 0, TAU); ctx.fill(); }
      else { ctx.beginPath(); ctx.arc(x, y, ty === 'alpha' ? 5 : 3, 0, TAU); ctx.fill(); }
    }
    const ys = pathY(ty, st.field, DF.xs);
    ctx.beginPath(); ctx.arc(DF.xs + 6, ys, 6, 0, TAU); ctx.fill();
    label(ctx, st.mystery ? 'X' : t(`rad.${ty}`), DF.xs + 18, ys, { size: 12, weight: 800, color: col, align: 'left' });
  });
  if (st.mystery) label(ctx, t('df.which'), 300, 22, { size: 13, weight: 800 });
}

/* ---------- Tab 3: penetration ---------- */
// what each absorber stops (Fig. 4.3): paper stops α; aluminium stops α and β; lead stops α and β and weakens γ; more than 10 cm of air stops α
function reaches(type, st) {
  if (type === 'alpha') return !st.paper && !st.alu && !st.lead && st.air <= 10;
  if (type === 'betaM') return !st.alu && !st.lead;
  return true;
}
function rateOf(type, st) { return reaches(type, st) ? (type === 'gamma' && st.lead ? 50 : 100) : 0; }
const PN = { x0: 60, xd: 520 };
function emitted(st) { return st.mystery ? st.mystery : st.src === 'all' ? ['alpha', 'betaM', 'gamma'] : [st.src]; }
function drawPenetrate(ctx, st) {
  const lanes = st.mystery ? [{ y: 170, types: st.mystery }] : emitted(st).map((ty, i, a) => ({ y: 170 + (i - (a.length - 1) / 2) * 70, types: [ty] }));
  // source and detector
  ctx.fillStyle = cssVar('--metal'); roundRect(ctx, 14, 60, 46, 220, 6); ctx.fill();
  note(ctx, t('df.source'), 8, 298, { size: 11, align: 'left' });
  ctx.fillStyle = cssVar('--device'); roundRect(ctx, PN.xd, 70, 60, 200, 8); ctx.fill();
  label(ctx, t('pn.detector'), PN.xd + 30, 56, { size: 11, weight: 800 });
  // absorbers
  const ab = [['paper', 200, 4, cssVar('--paper')], ['alu', 300, 18, cssVar('--silver')], ['lead', 410, 34, cssVar('--soot')]];
  ab.forEach(([k, x, w, c]) => {
    if (!st[k]) { ctx.strokeStyle = cssVar('--border'); ctx.setLineDash([4, 4]); ctx.strokeRect(x, 70, w, 200); ctx.setLineDash([]); }
    else { ctx.fillStyle = c; ctx.fillRect(x, 70, w, 200); }
    label(ctx, t(`pn.${k}`), x + w / 2, 290, { size: 11, weight: 700, color: st[k] ? cssVar('--text') : cssVar('--muted') });
  });
  // air: α stops after about 10 cm of air (drawn scale: 10 cm ↔ 120 px)
  label(ctx, `${t('pn.air')} ${qty(st.air, 0, 'cm')}`, 300, 320, { size: 12, weight: 700 });
  lanes.forEach(({ y, types }) => {
    types.forEach((ty, j) => {
      const yy = y + (types.length > 1 ? (j - 1) * 6 : 0);
      // where does it stop?
      let xStop = PN.xd;
      if (ty === 'alpha') { if (st.paper) xStop = 200; else if (st.alu) xStop = 300; else if (st.lead) xStop = 410; if (st.air > 10) xStop = Math.min(xStop, PN.x0 + 120 + 10); }
      if (ty === 'betaM') { if (st.alu) xStop = 300; else if (st.lead) xStop = 410; }
      const col = st.mystery ? cssVar('--text') : PCOL[ty];
      ctx.fillStyle = col; ctx.strokeStyle = col;
      for (let k = 0; k < 7; k++) {
        const u = ((now * 0.45 + k / 7 + j * 0.13) % 1), x = PN.x0 + u * (PN.xd - PN.x0);
        if (x > xStop) continue;
        const faint = ty === 'gamma' && st.lead && x > 444;
        ctx.globalAlpha = faint ? 0.35 : 1;
        if (ty === 'gamma') { ctx.lineWidth = 2; ctx.beginPath(); for (let s = -8; s <= 8; s += 2) ctx.lineTo(x + s, yy + 4 * Math.sin((x + s) / 3)); ctx.stroke(); }
        else { ctx.beginPath(); ctx.arc(x, yy, ty === 'alpha' ? 5 : 3, 0, TAU); ctx.fill(); }
        ctx.globalAlpha = 1;
      }
      if (!st.mystery) label(ctx, t(`rad.${ty}`), PN.x0 + 22, yy - 14, { size: 12, weight: 800, color: col, align: 'left' });
    });
  });
  // counter
  const total = emitted(st).reduce((s, ty) => s + rateOf(ty, st), 0);
  ctx.fillStyle = cssVar('--lcd-bg'); ctx.fillRect(PN.xd + 6, 140, 48, 40);
  label(ctx, String(total), PN.xd + 30, 160, { size: 16, weight: 800, color: cssVar('--lcd-ink'), halo: false });
  label(ctx, t('pn.perS'), PN.xd + 30, 196, { size: 10, weight: 700, color: cssVar('--text'), halo: false });
  if (st.mystery) label(ctx, t('pn.whichEmits'), 300, 24, { size: 13, weight: 800 });
}

/* ---------- Tab 4: equations ---------- */
function drawEquations(ctx, st) {
  const card = st.deck[st.i];
  if (!card) return;
  const [type, Zp, Ap, Zd, Ad, src] = REACTIONS[card.i];
  const [Zx, Ax, sx] = partSym(type);
  label(ctx, t(card.kind === 'particle' ? 'eq.askParticle' : `eq.ask.${type}`), 300, 30, { size: 14, weight: 800 });
  label(ctx, t(`eq.src.${src}`), 300, 54, { size: 11, weight: 700, color: cssVar('--muted') });
  const y = 140, sz = 40;
  const done = st.state === 'done';
  const box = (x, A, Z, s, hidden) => {
    if (!hidden) return drawSymbol(ctx, x, y, Z, A, sz, cssVar('--text'), s);
    // the unknown numbers are boxes, the symbol is given (as in the book)
    ctx.strokeStyle = cssVar('--brand-blue'); ctx.lineWidth = 2;
    ctx.strokeRect(x - 34, y - 34, 30, 22); ctx.strokeRect(x - 34, y + 12, 30, 22);
    label(ctx, st.A || '?', x - 19, y - 23, { size: 13, weight: 800, color: cssVar('--brand-blue') });
    label(ctx, st.Z || '?', x - 19, y + 23, { size: 13, weight: 800, color: cssVar('--brand-blue') });
    ctx.save(); ctx.font = `800 ${sz}px system-ui, sans-serif`; ctx.fillStyle = cssVar('--text'); ctx.textBaseline = 'middle'; ctx.fillText(s, x, y); const w = ctx.measureText(s).width; ctx.restore();
    return w;
  };
  const hideP = card.kind === 'nucleus' && card.hide === 'parent' && !done;
  const hideD = card.kind === 'nucleus' && card.hide === 'daughter' && !done;
  let x = 90;
  x += box(x, Ap, Zp, SYM[Zp], hideP) + 24;
  ctx.strokeStyle = cssVar('--text'); ctx.fillStyle = cssVar('--text'); ctx.lineWidth = 2.5; arrow(ctx, x, y, x + 50, y, 10); x += 90;
  x += box(x, Ad, Zd, SYM[Zd], hideD) + 18;
  label(ctx, '+', x, y, { size: 30, weight: 800 }); x += 48;
  if (card.kind === 'particle' && !done) {
    ctx.strokeStyle = cssVar('--brand-blue'); ctx.lineWidth = 2; ctx.strokeRect(x - 10, y - 30, 70, 60);
    label(ctx, '?', x + 25, y, { size: 28, weight: 800, color: cssVar('--brand-blue') });
  } else drawSymbol(ctx, x, y, Zx, Ax, sz, PCOL[type], sx);
  if (done) label(ctx, t(`eq.is.${type}`), 300, 230, { size: 14, weight: 800, color: PCOL[type] });
  note(ctx, t('eq.soddy'), 300, 275, { size: 11 });
}

/* ---------- Tab 5: half-life ---------- */
function drawHalf(ctx, st) {
  const H = HALF[st.nuc];
  // nuclei grid 20 × 20
  const gx = 20, gy = 40, step = 13;
  for (let i = 0; i < N0; i++) {
    const x = gx + (i % 20) * step, y = gy + Math.floor(i / 20) * step;
    ctx.fillStyle = st.alive[i] ? cssVar('--brand-red') : cssVar('--border');
    ctx.beginPath(); ctx.arc(x + 6, y + 6, 4.5, 0, TAU); ctx.fill();
  }
  label(ctx, `${t('hl.left')} ${aliveCount(st)} / ${N0}`, 150, 26, { size: 12, weight: 800 });
  drawSymbol(ctx, 30, 330, H.Z, H.A, 26);
  label(ctx, `T = ${num(H.T, H.T < 10 ? 1 : 0)} ${t(`unit.${H.unit}`)}`, 80, 330, { size: 14, weight: 800, align: 'left' });
  label(ctx, `t = ${num(st.tau * H.T, H.T < 10 ? 1 : 0)} ${t(`unit.${H.unit}`)}`, 80, 360, { size: 14, weight: 800, color: cssVar('--brand-blue'), align: 'left' });
  note(ctx, t('hl.screen'), 150, 400, { size: 11 });
  // graph of the mass m as a function of t
  const tMax = 5 * H.T;
  const pts = st.hist.filter((_, i) => i % 3 === 0 || i === st.hist.length - 1).map(([tau, n]) => [tau * H.T, (n / N0) * st.m0]);
  plotCurves(ctx, {
    x: 290, y: 20, w: 300, h: 400, xMin: 0, xMax: tMax, yMin: 0, yMax: st.m0, xStep: H.T, yStep: st.m0 / 4, xDec: H.T < 10 ? 1 : 0, yDec: st.m0 === 1 ? 2 : 0,
    xLabel: `t (${t(`unit.${H.unit}`)})`, yLabel: `m (${st.m0 === 1 ? 'kg' : 'g'})`,
    curves: [{ f: (x) => st.m0 * Math.pow(0.5, x / H.T), color: cssVar('--muted') }],
    marker: Math.min(st.tau * H.T, tMax),
  });
  // measured points (dots counted)
  const X = (v) => 290 + 42 + (v / tMax) * (300 - 52), Y = (m) => 20 + 16 + (1 - m / st.m0) * (400 - 46);
  ctx.fillStyle = cssVar('--brand-red');
  pts.forEach(([tt, m]) => { if (tt <= tMax) { ctx.beginPath(); ctx.arc(X(tt), Y(m), 2.2, 0, TAU); ctx.fill(); } });
}

/* ---------- Tab 6: carbon dating (Reading) ---------- */
const activityAt = (age) => C14.A0 * Math.pow(0.5, age / C14.T);
function drawDating(ctx, st) {
  label(ctx, t('cd.reading'), 70, 22, { size: 12, weight: 800, color: cssVar('--brand-red') });
  const age = st.mode === 'explore' ? st.age : st.myst?.age ?? 0;
  const A = activityAt(age);
  // sample on a counter
  ctx.fillStyle = cssVar('--wood'); roundRect(ctx, 40, 90, 120, 40, 8); ctx.fill();
  label(ctx, t('cd.sample'), 100, 110, { size: 11, weight: 800, color: '#fff', halo: false });
  ctx.fillStyle = cssVar('--device'); roundRect(ctx, 40, 150, 120, 70, 8); ctx.fill();
  ctx.fillStyle = cssVar('--lcd-bg'); ctx.fillRect(52, 160, 96, 30);
  label(ctx, num(A, 2), 100, 175, { size: 16, weight: 800, color: cssVar('--lcd-ink'), halo: false });
  label(ctx, t('cd.perMin'), 100, 206, { size: 10, weight: 700, color: cssVar('--text'), halo: false });
  // a few β− electrons leaving the sample
  ctx.fillStyle = PCOL.betaM;
  const nE = Math.max(0, Math.round(A / 2));
  for (let k = 0; k < nE; k++) { const u = (now * 0.7 + k / Math.max(1, nE)) % 1; ctx.beginPath(); ctx.arc(100 + Math.cos(k * 2.3) * u * 60, 86 - u * 60, 2.5, 0, TAU); ctx.fill(); }
  label(ctx, 'A = A₀ e^(−λt)', 100, 260, { size: 14, weight: 800 });
  label(ctx, `A₀ = ${num(C14.A0, 0)} ${t('cd.perMin')} (1 g)`, 100, 286, { size: 11, weight: 700, color: cssVar('--muted') });
  label(ctx, `T = ${num(C14.T, 0)} ${t('unit.years')}`, 100, 306, { size: 11, weight: 700, color: cssVar('--muted') });
  label(ctx, `λ = 3.83 × 10⁻¹² s⁻¹`.replace('3.83', num(3.83, 2)), 100, 326, { size: 11, weight: 700, color: cssVar('--muted') });
  // curve A(t) with the limit of the method
  const box = { x: 200, y: 20, w: 390, h: 340 };
  plotCurves(ctx, {
    ...box, xMin: 0, xMax: 60000, yMin: 0, yMax: 15, xStep: 10000, yStep: 3,
    xLabel: `t (${t('unit.years')})`, yLabel: `A (${t('cd.perMinShort')})`,
    curves: [{ f: (x) => activityAt(x), color: PCOL.betaM }],
    marker: st.mode === 'explore' ? age : null,
  });
  const X = (v) => box.x + 42 + (v / 60000) * (box.w - 52);
  ctx.fillStyle = 'rgba(200,60,60,0.10)'; ctx.fillRect(X(C14.limit), box.y + 16, X(60000) - X(C14.limit), box.h - 46);
  label(ctx, t('cd.limit'), (X(C14.limit) + X(60000)) / 2, box.y + 40, { size: 10, weight: 800, color: cssVar('--brand-red') });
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
function showStatus(box, fb) {
  if (!fb) { box.hidden = true; return; }
  box.hidden = false; box.className = `status ${fb.type || ''}`; box.textContent = t(fb.key, fb.params);
}
function hint(key) { return el('p', { class: 'muted', style: 'font-size:0.88rem;margin:10px 0 0', dataset: { i18n: key } }, t(key)); }
const btnRow = (...b) => el('div', { class: 'btn-row' }, b);
const resetBtn = (id) => btnRow(createButton({ labelKey: 'ui.reset', variant: 'ghost', onClick: () => resetTab(id) }));
const fbOf = (res, okKey, badKey) => (res === 'invalid' ? { type: 'warn', key: 'calcInvalid' } : res === 'wrong' ? { type: 'bad', key: badKey } : { type: 'good', key: okKey });
function setLabel(btn, key) { if (btn && btn.dataset.i18n !== key) { btn.dataset.i18n = key; btn.textContent = t(key); } }
function tableBlock(st) {
  ui.dl = el('dl', { class: 'meas' });
  ui.tableWrap = el('div', { class: 'table-scroll' });
  ui.table = el('table', { class: 'data' });
  ui.tableWrap.append(ui.table);
  ui.clear = el('div', { class: 'btn-row', style: 'margin-top:8px' }, [createButton({ labelKey: 'ctl.clearTable', variant: 'ghost', onClick: () => { st.rows = []; st.fb = null; refresh(); } })]);
  ui.status = statusBox();
  measuresBody.append(ui.dl, ui.tableWrap, ui.clear, ui.status);
}
function renderTable(st, cols, rowFn) {
  const sig = calcSig(st.rows) + st.rows.length + cols.join();
  if (sig !== tableSig) {
    ui.table.replaceChildren(el('thead', {}, el('tr', {}, cols.map((k) => el('th', {}, t(k))))), el('tbody', {}, st.rows.map(rowFn)));
    tableSig = sig;
  }
  ui.tableWrap.hidden = st.rows.length === 0;
  ui.clear.hidden = ui.tableWrap.hidden;
  showStatus(ui.status, st.fb);
}
function dlOnly() { ui.dl = el('dl', { class: 'meas' }); measuresBody.append(ui.dl); }

/* ---------- Tab 1 ---------- */
const nucLabel = (n) => `${SYM[n[0]]}-${n[1]}`;
function buildNuclide() {
  const st = S.nuclide;
  const Zs = [...new Set(NUCLIDES.map((n) => n[0]))];
  const Zc = NUCLIDES[st.k][0];
  controlsBody.append(
    createSegmented({ labelKey: 'ctl.element', options: Zs.map((z) => ({ value: String(z), labelKey: `el.${SYM[z]}` })), value: String(Zc),
      onChange: (v) => { st.k = NUCLIDES.findIndex((n) => n[0] === Number(v)); buildTab('nuclide'); } }).root,
    createSegmented({ labelKey: 'ctl.massNumber', options: NUCLIDES.map((n, i) => [n, i]).filter(([n]) => n[0] === Zc).map(([n, i]) => ({ value: String(i), labelKey: `mass.${n[1]}` })), value: String(st.k),
      onChange: (v) => { st.k = Number(v); refresh(); } }).root,
    btnRow(createButton({ labelKey: 'ctl.record', variant: 'primary', onClick: () => { st.rows.push({ k: st.k }); st.fb = null; refresh(); } })),
    hint('hint.nuclide'), resetBtn('nuclide'));
  tableBlock(st);
}
function updateNuclide() {
  const st = S.nuclide, [Z, A] = NUCLIDES[st.k];
  measRows(ui.dl, [[t('m.nuclide'), nucLabel(NUCLIDES[st.k])], [t('m.A'), String(A)], [t('m.Z'), String(Z)]]);
  renderTable(st, ['col.nuclide', 'col.A', 'col.Z', 'col.N'], (r) => {
    const [z, a] = NUCLIDES[r.k];
    return el('tr', {}, [el('td', {}, nucLabel(NUCLIDES[r.k])), el('td', {}, String(a)), el('td', {}, String(z)),
      calcCell(r, 'N', { expected: a - z, decimals: 0, tol: 0.1, onCheck: (res) => { st.fb = fbOf(res, 'fb.NOk', 'fb.NWrong'); refresh(); } })]);
  });
}

/* ---------- Tab 2 ---------- */
function buildDeflect() {
  const st = S.deflect;
  controlsBody.append(
    createSegmented({ labelKey: 'ctl.field', options: ['none', 'electric', 'magnetic'].map((v) => ({ value: v, labelKey: `field.${v}` })), value: st.field, onChange: (v) => { st.field = v; refresh(); } }).root,
  );
  if (!st.mystery) {
    controlsBody.append(createSegmented({ labelKey: 'ctl.radiation', options: ['all', ...RAD].map((v) => ({ value: v, labelKey: v === 'all' ? 'rad.all' : `rad.${v}` })), value: st.rad, onChange: (v) => { st.rad = v; refresh(); } }).root);
    controlsBody.append(btnRow(createButton({ labelKey: 'ctl.mystery', variant: 'secondary', onClick: () => { st.mystery = RAD[Math.floor(rand() * 4)]; st.picked = null; buildTab('deflect'); } })));
  } else {
    ui.opts = el('div', { class: 'btn-row' });
    ui.fb = statusBox();
    controlsBody.append(el('p', { class: 'field-label', style: 'margin:8px 0 4px' }, t('ctl.itIs')), ui.opts, ui.fb,
      btnRow(createButton({ labelKey: 'ctl.newMystery', variant: 'primary', onClick: () => { st.mystery = RAD[Math.floor(rand() * 4)]; st.picked = null; buildTab('deflect'); } }),
        createButton({ labelKey: 'ctl.endMystery', variant: 'ghost', onClick: () => { st.mystery = null; buildTab('deflect'); } })));
    renderDeflectOpts();
  }
  controlsBody.append(hint('hint.deflect'), resetBtn('deflect'));
  dlOnly();
}
function renderDeflectOpts() {
  const st = S.deflect;
  ui.opts.replaceChildren(...RAD.map((r) => {
    const b = createButton({ labelKey: `rad.${r}`, variant: st.picked == null ? 'secondary' : r === st.mystery ? 'primary' : 'ghost', onClick: () => {
      if (st.picked != null) return;
      st.picked = r; st.total++; if (r === st.mystery) st.ok++;
      renderDeflectOpts(); refresh();
    } });
    return b;
  }));
  showStatus(ui.fb, st.picked == null ? null : { type: st.picked === st.mystery ? 'good' : 'bad', key: `why.df.${st.mystery}` });
}
function updateDeflect() {
  const st = S.deflect;
  const rows = [[t('m.field'), t(`field.${st.field}`)]];
  if (st.mystery) rows.push([t('m.score'), `${st.ok} / ${st.total}`]);
  else rows.push([t('m.charges'), t('df.charges')]);
  measRows(ui.dl, rows);
}

/* ---------- Tab 3 ---------- */
const MYST_SETS = [['alpha'], ['betaM'], ['gamma'], ['alpha', 'gamma'], ['betaM', 'gamma'], ['alpha', 'betaM'], ['alpha', 'betaM', 'gamma']];
function buildPenetrate() {
  const st = S.penetrate;
  if (!st.mystery) controlsBody.append(createSegmented({ labelKey: 'ctl.source', options: ['all', 'alpha', 'betaM', 'gamma'].map((v) => ({ value: v, labelKey: v === 'all' ? 'src.all' : `rad.${v}` })), value: st.src, onChange: (v) => { st.src = v; refresh(); } }).root);
  ['paper', 'alu', 'lead'].forEach((k) => controlsBody.append(createSegmented({ labelKey: `pn.${k}`, options: [{ value: 'no', labelKey: 'pn.out' }, { value: 'yes', labelKey: 'pn.in' }], value: st[k] ? 'yes' : 'no', onChange: (v) => { st[k] = v === 'yes'; refresh(); } }).root));
  controlsBody.append(createSlider({ labelKey: 'ctl.air', min: 2, max: 30, step: 1, value: st.air, unit: 'cm', onInput: (v) => { st.air = v; refresh(); } }).root);
  if (!st.mystery) {
    controlsBody.append(btnRow(createButton({ labelKey: 'ctl.mysterySrc', variant: 'secondary', onClick: () => { st.mystery = MYST_SETS[Math.floor(rand() * MYST_SETS.length)]; st.guess = { alpha: false, betaM: false, gamma: false }; st.checked = null; buildTab('penetrate'); } })));
  } else {
    ui.guess = el('div', {});
    ['alpha', 'betaM', 'gamma'].forEach((r) => ui.guess.append(createSegmented({ labelKey: `rad.${r}`, options: [{ value: 'no', labelKey: 'g.no' }, { value: 'yes', labelKey: 'g.yes' }], value: st.guess[r] ? 'yes' : 'no', onChange: (v) => { st.guess[r] = v === 'yes'; st.checked = null; refresh(); } }).root));
    ui.fb = statusBox();
    controlsBody.append(el('p', { class: 'field-label', style: 'margin:8px 0 4px' }, t('ctl.emits')), ui.guess,
      btnRow(createButton({ labelKey: 'ctl.check', variant: 'primary', onClick: () => {
        const ok = ['alpha', 'betaM', 'gamma'].every((r) => st.guess[r] === st.mystery.includes(r));
        st.checked = ok; st.total++; if (ok) st.ok++; refresh();
      } }), createButton({ labelKey: 'ctl.newMystery', variant: 'secondary', onClick: () => { st.mystery = MYST_SETS[Math.floor(rand() * MYST_SETS.length)]; st.guess = { alpha: false, betaM: false, gamma: false }; st.checked = null; buildTab('penetrate'); } }),
      createButton({ labelKey: 'ctl.endMystery', variant: 'ghost', onClick: () => { st.mystery = null; buildTab('penetrate'); } })), ui.fb);
  }
  controlsBody.append(hint('hint.penetrate'), resetBtn('penetrate'));
  dlOnly();
}
function updatePenetrate() {
  const st = S.penetrate;
  const total = emitted(st).reduce((s, ty) => s + rateOf(ty, st), 0);
  const rows = [[t('m.counts'), `${total} ${t('pn.perS')}`]];
  if (!st.mystery) emitted(st).forEach((ty) => rows.push([t(`rad.${ty}`), t(reaches(ty, st) ? (ty === 'gamma' && st.lead ? 'pn.weakened' : 'pn.passes') : 'pn.stopped')]));
  else rows.push([t('m.score'), `${st.ok} / ${st.total}`]);
  measRows(ui.dl, rows);
  if (ui.fb) showStatus(ui.fb, st.checked == null ? null : { type: st.checked ? 'good' : 'bad', key: st.checked ? 'fb.srcOk' : 'fb.srcWrong', params: { list: st.mystery.map((r) => t(`rad.${r}`)).join(', ') } });
}

/* ---------- Tab 4 ---------- */
function buildEquations() {
  const st = S.equations;
  const card = st.deck[st.i];
  ui.fb = statusBox();
  if (card.kind === 'nucleus') {
    const inA = el('input', { class: 'text-input', inputmode: 'numeric', value: st.A, 'aria-label': 'A', style: 'width:6em' });
    const inZ = el('input', { class: 'text-input', inputmode: 'numeric', value: st.Z, 'aria-label': 'Z', style: 'width:6em' });
    inA.addEventListener('input', () => { st.A = inA.value.trim(); requestDraw(); });
    inZ.addEventListener('input', () => { st.Z = inZ.value.trim(); requestDraw(); });
    ui.check = createButton({ labelKey: 'ctl.check', variant: 'primary', onClick: () => {
      if (st.state === 'done') return;
      const r = REACTIONS[card.i], [Zt, At] = card.hide === 'parent' ? [r[1], r[2]] : [r[3], r[4]];
      if (!/^-?\d+$/.test(st.A) || !/^-?\d+$/.test(st.Z)) { st.fb = { type: 'warn', key: 'fb.typeAZ' }; refresh(); return; }
      const ok = Number(st.A) === At && Number(st.Z) === Zt;
      st.total++; if (ok) { st.ok++; st.state = 'done'; st.fb = { type: 'good', key: 'fb.eqOk' }; }
      else { st.fb = { type: 'bad', key: 'fb.eqWrong' }; inA.classList.add('is-wrong'); inZ.classList.add('is-wrong'); }
      refresh();
    } });
    controlsBody.append(el('div', { class: 'btn-row' }, [el('label', {}, ['A ', inA]), el('label', {}, ['Z ', inZ]), ui.check]));
  } else {
    ui.opts = el('div', { class: 'btn-row' });
    controlsBody.append(el('p', { class: 'field-label', style: 'margin:8px 0 4px' }, t('ctl.particle')), ui.opts);
    renderParticleOpts();
  }
  ui.next = createButton({ labelKey: 'ctl.next', variant: 'secondary', onClick: () => {
    st.i = (st.i + 1) % st.deck.length; if (st.i === 0) st.deck = newDeck();
    Object.assign(st, { A: '', Z: '', state: 'ask', picked: null, fb: null }); buildTab('equations');
  } });
  controlsBody.append(ui.fb, btnRow(ui.next), hint('hint.equations'), resetBtn('equations'));
  dlOnly();
}
function renderParticleOpts() {
  const st = S.equations, card = st.deck[st.i], type = REACTIONS[card.i][0];
  ui.opts.replaceChildren(...['alpha', 'betaM', 'betaP'].map((r) => createButton({ labelKey: `eq.part.${r}`, variant: st.picked == null ? 'secondary' : r === type ? 'primary' : 'ghost', onClick: () => {
    if (st.picked != null) return;
    st.picked = r; st.total++;
    if (r === type) { st.ok++; st.fb = { type: 'good', key: 'fb.partOk' }; } else st.fb = { type: 'bad', key: 'fb.partWrong' };
    st.state = 'done'; renderParticleOpts(); refresh();
  } })));
}
function updateEquations() {
  const st = S.equations;
  measRows(ui.dl, [[t('m.card'), `${st.i + 1} / ${st.deck.length}`], [t('m.score'), `${st.ok} / ${st.total}`]]);
  showStatus(ui.fb, st.fb);
}

/* ---------- Tab 5 ---------- */
function resetSample(st) { Object.assign(st, { tau: 0, run: false, target: null, alive: new Uint8Array(N0).fill(1), hist: [[0, N0]] }); }
function buildHalf() {
  const st = S.halflife;
  controlsBody.append(
    createSegmented({ labelKey: 'ctl.nuc', options: Object.keys(HALF).map((v) => ({ value: v, labelKey: `hl.${v}` })), value: st.nuc, onChange: (v) => { st.nuc = v; resetSample(st); st.rows = []; refresh(); } }).root,
    createSegmented({ labelKey: 'ctl.m0', options: [{ value: '1', labelKey: 'm0.kg' }, { value: '8', labelKey: 'm0.g' }], value: String(st.m0), onChange: (v) => { st.m0 = Number(v); resetSample(st); st.rows = []; refresh(); } }).root,
  );
  ui.go = createButton({ labelKey: 'ctl.start', variant: 'primary', onClick: () => { if (st.tau >= 6) resetSample(st); st.target = null; st.run = !st.run; refresh(); } });
  const next = createButton({ labelKey: 'ctl.nextHalf', variant: 'secondary', onClick: () => { if (st.tau >= 5.999) return; st.target = Math.floor(st.tau + 1e-9) + 1; st.run = true; refresh(); } });
  const rec = createButton({ labelKey: 'ctl.record', variant: 'secondary', onClick: () => {
    const n = Math.round(st.tau);
    if (st.run || Math.abs(st.tau - n) > 1e-6 || n === 0) { st.fb = { type: 'warn', key: 'fb.atHalf' }; refresh(); return; }
    st.rows.push({ n, nuc: st.nuc, m0: st.m0, left: aliveCount(st) }); st.fb = null; refresh();
  } });
  controlsBody.append(btnRow(ui.go, next, rec),
    createSlider({ labelKey: 'ctl.temp', min: -50, max: 500, step: 10, value: st.temp, unit: '°C', onInput: (v) => { st.temp = v; refresh(); } }).root,
    createSlider({ labelKey: 'ctl.pres', min: 1, max: 100, step: 1, value: st.pres, unit: 'bar', onInput: (v) => { st.pres = v; refresh(); } }).root,
    hint('hint.halflife'), resetBtn('halflife'));
  tableBlock(st);
}
function updateHalf() {
  const st = S.halflife, H = HALF[st.nuc];
  setLabel(ui.go, st.run ? 'ctl.pause' : st.tau >= 6 ? 'ctl.again' : st.tau > 0 ? 'ctl.continue' : 'ctl.start');
  const u = t(`unit.${H.unit}`);
  measRows(ui.dl, [[t('m.T'), `${num(H.T, H.T < 10 ? 1 : 0)} ${u}`], [t('m.t'), `${num(st.tau * H.T, H.T < 10 ? 1 : 0)} ${u}`], [t('m.left'), `${aliveCount(st)} / ${N0}`], [t('m.tempPres'), `${qty(st.temp, 0, '°C')} · ${qty(st.pres, 0, 'bar')}`], [t('m.Tsame'), t('hl.same')]]);
  const unitM = st.m0 === 1 ? 'kg' : 'g';
  renderTable(st, ['col.n', 'col.t', 'col.m', 'col.dots'], (r) => {
    const h = HALF[r.nuc];
    return el('tr', {}, [el('td', {}, String(r.n)),
      calcCell(r, 't', { expected: r.n * h.T, decimals: 1, tol: 0.05, onCheck: (res) => { st.fb = fbOf(res, 'fb.tOk', 'fb.tWrong'); refresh(); } }),
      calcCell(r, 'm', { expected: r.m0 / 2 ** r.n, decimals: 4, tol: (r.m0 / 2 ** r.n) * 0.01, disabled: !calcDone(r, 't'), onCheck: (res) => { st.fb = fbOf(res, 'fb.mOk', 'fb.mWrong'); refresh(); } }),
      el('td', {}, String(r.left))]);
  });
  // the unit of the table columns follows the nuclide and the mass
  if (ui.table.tHead) { const th = ui.table.tHead.rows[0].cells; th[1].textContent = `${t('col.t')} (${u})`; th[2].textContent = `${t('col.m')} (${unitM})`; }
}

/* ---------- Tab 6 ---------- */
function newMyst(st) { const n = 1 + Math.floor(rand() * 4); st.myst = { n, age: n * C14.T, A: activityAt(n * C14.T) }; }
function buildDating() {
  const st = S.dating;
  controlsBody.append(createSegmented({ labelKey: 'ctl.mode', options: [{ value: 'explore', labelKey: 'cd.explore' }, { value: 'find', labelKey: 'cd.find' }], value: st.mode, onChange: (v) => { st.mode = v; if (v === 'find' && !st.myst) newMyst(st); buildTab('dating'); } }).root);
  if (st.mode === 'explore') controlsBody.append(createSlider({ labelKey: 'ctl.age', min: 0, max: 60000, step: 100, value: st.age, unit: t('unit.years'), onInput: (v) => { st.age = v; refresh(); } }).root);
  else controlsBody.append(btnRow(
    createButton({ labelKey: 'ctl.record', variant: 'primary', onClick: () => { st.rows.push({ A: Math.round(st.myst.A * 100) / 100, age: st.myst.age }); st.fb = null; refresh(); } }),
    createButton({ labelKey: 'ctl.newSample', variant: 'secondary', onClick: () => { newMyst(st); refresh(); } })));
  controlsBody.append(hint(`hint.dating.${st.mode}`), resetBtn('dating'));
  tableBlock(st);
}
function updateDating() {
  const st = S.dating;
  const age = st.mode === 'explore' ? st.age : st.myst.age;
  const rows = [[t('m.A0'), `${num(C14.A0, 0)} ${t('cd.perMinG')}`], [t('m.Act'), `${num(activityAt(age), 2)} ${t('cd.perMinG')}`]];
  if (st.mode === 'explore') rows.push([t('m.age'), `${num(age, 0)} ${t('unit.years')}`], [t('m.halves'), num(age / C14.T, 2)]);
  measRows(ui.dl, rows);
  renderTable(st, ['col.Act', 'col.age'], (r) => el('tr', {}, [el('td', {}, num(r.A, 2)),
    calcCell(r, 'a', { expected: r.age, decimals: 0, tol: r.age * 0.02, onCheck: (res) => { st.fb = fbOf(res, 'fb.ageOk', 'fb.ageWrong'); refresh(); } })]));
  ui.tableWrap.hidden = st.mode === 'explore' || st.rows.length === 0;
  ui.clear.hidden = ui.tableWrap.hidden;
}

/* ---------- Tab switching ---------- */
function buildTab(id) {
  controlsBody.replaceChildren();
  measuresBody.replaceChildren();
  ui = {};
  tableSig = '';
  ({ nuclide: buildNuclide, deflect: buildDeflect, penetrate: buildPenetrate, equations: buildEquations, halflife: buildHalf, dating: buildDating })[id]();
  loop.start();
  shell?.refreshActivity();
  refresh();
}
function updateMeasures() {
  if (!shell || !ui.dl) return;
  ({ nuclide: updateNuclide, deflect: updateDeflect, penetrate: updatePenetrate, equations: updateEquations, halflife: updateHalf, dating: updateDating })[shell.tab]();
}
function refresh() { updateMeasures(); requestDraw(); }
function resetTab(id) { S[id] = initialState(id); buildTab(id); }
onLangChange(() => { if (shell) buildTab(shell.tab); });
shell = initSim({
  strings,
  tabs: TABS.map((id) => ({ id, labelKey: `tab.${id}` })),
  initialTab: 'nuclide',
  onTab: buildTab,
});
shell.start();
if (DEBUG) window.__sim = { get S() { return S; }, REACTIONS };
