// Sec 2 S — Chapter 11: work, work of the weight, couple and power, work-energy theorem, mechanical energy, spring and stick.
import strings from './strings.js';
import { initSim, DEBUG } from '../../../shared/sim-shell.js';
import { t, onLangChange } from '../../../shared/i18n.js';
import { num, qty } from '../../../shared/format.js';
import { createButton, createSegmented, createSlider, el } from '../../../shared/controls.js';
import { setupCanvas, cssVar, onThemeChange, roundRect, font, arrow } from '../../../shared/draw.js';
import { createLoop } from '../../../shared/loop.js';
import { label, person } from '../../../shared/figures.js';
import { calcCell, calcSig, calcDone } from '../../../shared/calc-cell.js';
import { drawPuck, drawDots } from '../../../shared/air-table.js';

const TAU2 = 2 * Math.PI;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const DEG = Math.PI / 180;
const hyp = Math.hypot;
const G = 9.8;
const relTol = (x, r = 0.01, min = 0.01) => Math.max(Math.abs(x) * r, min);
const r4 = (x) => Math.round(x * 1e4) / 1e4;
const sgnTxt = (W) => `${W >= 0 ? '+' : '−'}${num(Math.abs(W), 2)}`;

/* ================================================================
   Model
   ================================================================ */
// Experiment 11.1 (values approved): 0.60 kg, α = 5°, τ = 20 or 40 ms, table 0.60 m long
const EXP = { m: 0.6, al: 5, L: 0.6 };
const expA = () => G * Math.sin(EXP.al * DEG);
function recording(tau) {
  const a = expA(), pts = [];
  for (let i = 0; ; i++) { const x = 0.5 * a * (i * tau) ** 2; if (x > EXP.L) break; pts.push(r4(x)); }
  return pts;
}
function pairData(pts, tau, i, j) {
  const ci = r4(pts[i + 1] - pts[i - 1]), cj = r4(pts[j + 1] - pts[j - 1]), d = r4(pts[j] - pts[i]);
  const vi = ci / (2 * tau), vj = cj / (2 * tau);
  return { ci, cj, d, vi, vj, dEk: 0.5 * EXP.m * (vj * vj - vi * vi), W: EXP.m * G * d * Math.sin(EXP.al * DEG) };
}
// winch and labourer
const WINCH = { tw: 10, tl: 240, floor: 3 };
// mechanical energy
const GIRL = 30, PBALL = 0.1, PARA = 70, PEND_L = 0.5, LOOP = { h: 1, r: 0.05 }, ICE_R = 5;
const PARA_A2 = (15 ** 2 - 2 * G * 10) / (2 * 10); // acceleration after the parachute opens (so that v = 15 m/s at 20 m)
// stick of Exercise 21
const STICK = { L: 0.5, M: 0.1 };

let now = 0;
function initialState(tab) {
  switch (tab) {
    case 'work': return { sc: 'box', F: 50, al: 30, l: 5, f: 10, m: 2, inc: 30, li: 10, fi: 5, mc: 1000, tr: 0, run: false, rows: [], fb: null };
    case 'weight': return { sc: 'paths', path: 'straight', m: 2, h1: 8, h2: 2, me: 20, le: 20, ae: 30, v0: 10, hs: 2, tr: 0, run: false, rows: [], fb: null };
    case 'power': return { sc: 'wheel', F: 20, r: 0.2, th: 90, Fd: 10, rd: 0.2, thd: 30, load: 100, floors: 8, v: 20, Fc: 2000, ang: 0, tr: 0, run: false, rows: [], fb: null };
    case 'theorem': return { sc: 'air', tau: 0.04, i: 3, j: 10, rec: false, tr: 0, pts: [], v0: 2, h: 5, M: 100, mh: 20, d: 10, run: false, rows: [], fb: null };
    case 'conservation': return { sc: 'fall', h: 10, hs: 5.1, fric: false, para: 'closed', s: 0, v: 0, ph: Math.PI / 2, w: 0, x: 0, y: 0, vx: 0, vy: 0, mode: 0, lost: 0, run: false, rows: [], fb: null };
    default: return { sc: 'gun', mb: 10, vout: 50, dir: 'h', th: 0, tw: 0, fall: false, tr: 0, run: false, rows: [], fb: null };
  }
}
const TABS = ['work', 'weight', 'power', 'theorem', 'conservation', 'other'];
let S = Object.fromEntries(TABS.map((k) => [k, initialState(k)]));

/* ================================================================
   Canvas and loop
   ================================================================ */
const HEIGHTS = { work: 340, weight: 380, power: 380, theorem: 380, conservation: 400, other: 400 };
let shell;
let drawQueued = false;
const canvas = document.getElementById('stage');
canvas.style.touchAction = 'none';
const view = setupCanvas(canvas, { width: 600, height: 340, maxHeightVh: () => (window.innerWidth < 880 ? 50 : 74), onResize: () => requestDraw() });
function requestDraw() { if (drawQueued) return; drawQueued = true; requestAnimationFrame(() => { drawQueued = false; draw(); }); }
onThemeChange(() => requestDraw());

const loop = createLoop({
  step(dt) {
    now += dt;
    if (!shell) return false;
    const st = S[shell.tab];
    if (shell.tab === 'theorem' && st.sc === 'air' && st.rec) {
      st.tr += dt * 0.5;
      const all = recording(st.tau), n = Math.min(all.length, Math.floor(st.tr / st.tau) + 1);
      st.pts = all.slice(0, n);
      if (n >= all.length) { st.rec = false; }
    } else if (shell.tab === 'conservation') stepCons(st, dt);
    else if (shell.tab === 'other') stepOther(st, dt);
    else if (st.run) { st.tr += dt; if (st.tr > 6) st.run = false; }
    return true;
  },
  render() { draw(); updateMeasures(); },
});

/* ---------- integration of the energy scenes ---------- */
function consReset(st) {
  st.s = 0; st.v = 0; st.lost = 0; st.mode = 0; st.run = false; st.tr = 0;
  st.ph = st.sc === 'ice' ? 0.02 : Math.PI / 2; st.w = 0; st.x = 0; st.y = 0; st.vx = 0; st.vy = 0;
}
// slide profile (Example 11.4): x from 0 to 1.6 h, y = h (1 − u)², u = x / (1.6 h)
const slideY = (h, u) => h * (1 - u) ** 2;
function stepCons(st, dt) {
  if (!st.run) return;
  const sub = 8, h = dt / sub;
  for (let k = 0; k < sub; k++) {
    st.tr += h;
    switch (st.sc) {
      case 'fall': { st.v += G * h; st.y += st.v * h; if (st.y >= st.h) { st.y = st.h; st.run = false; } break; }
      case 'para': {
        const a = st.para === 'open' && st.y >= 10 ? PARA_A2 : G;
        st.v += a * h; st.y += st.v * h;
        if (st.para === 'open' && st.y >= 10) st.lost = PARA * G * st.y - 0.5 * PARA * st.v * st.v;
        if (st.y >= 20) { st.y = 20; st.run = false; }
        break;
      }
      case 'slide': {
        // u along the profile; energy: v² = 2 g (h − y) × (0.8 with friction)
        const L = 1.6 * st.hs, u = st.s / L, y = slideY(st.hs, Math.min(1, u)), eff = st.fric ? 0.8 : 1;
        st.v = Math.sqrt(Math.max(0, 2 * G * (st.hs - y) * eff));
        st.lost = st.fric ? GIRL * G * (st.hs - y) * 0.2 : 0;
        const slope = (2 * st.hs * (1 - u)) / L; // |dy/dx|
        st.s += (Math.max(st.v, 0.3) * h) / Math.sqrt(1 + slope * slope);
        if (st.s >= L) { st.s = L; st.run = false; }
        break;
      }
      case 'pend': {
        const damp = st.fric ? 0.25 : 0;
        st.w += (-(G / PEND_L) * Math.sin(st.ph) - damp * st.w) * h; st.ph += st.w * h;
        const em0 = PBALL * G * PEND_L, em = 0.5 * PBALL * (PEND_L * st.w) ** 2 + PBALL * G * PEND_L * (1 - Math.cos(st.ph));
        st.lost = Math.max(0, em0 - em);
        if (st.tr > 12) st.run = false;
        break;
      }
      case 'loop': { // s: 0 → 1 ramp, 1 → 2 loop, 2 → 3 exit
        const y = loopY(st.s), v = Math.sqrt(Math.max(0, 2 * G * (LOOP.h - y)));
        st.v = v;
        const vv = Math.max(v, 0.3), dsdt = st.s < 1 ? vv / 1.8 : st.s < 2 ? vv / (TAU2 * LOOP.r) : vv / 0.6;
        st.s += dsdt * h;
        if (st.s >= 3) { st.s = 3; st.run = false; }
        break;
      }
      case 'ice': {
        if (st.mode === 0) {
          // on the ice: angle θ from the top, θ'' = (g/R) sin θ, leaves when cos θ = 2/3
          st.w += (G / ICE_R) * Math.sin(st.ph) * h; st.ph += st.w * h;
          if (Math.cos(st.ph) <= 2 / 3) {
            st.mode = 1; const v = ICE_R * st.w;
            st.x = ICE_R * Math.sin(st.ph); st.y = ICE_R * Math.cos(st.ph); st.vx = v * Math.cos(st.ph); st.vy = -v * Math.sin(st.ph);
          }
        } else {
          st.vy -= G * h; st.x += st.vx * h; st.y += st.vy * h;
          if (st.y <= 0) { st.y = 0; st.run = false; }
        }
        break;
      }
    }
  }
}
function loopY(s) {
  if (s < 1) return LOOP.h * (1 - s) ** 2; // ramp
  if (s < 2) { const a = (s - 1) * TAU2; return LOOP.r * (1 - Math.cos(a)); }
  return 0;
}
function consState(st) {
  // returns v, height y (m above the lowest level), m, Em0 and labels
  switch (st.sc) {
    case 'fall': return { m: 1, v: st.v, y: st.h - st.y, em0: 1 * G * st.h };
    case 'para': return { m: PARA, v: st.v, y: 20 - st.y, em0: PARA * G * 20 };
    case 'slide': { const L = 1.6 * st.hs; return { m: GIRL, v: st.v, y: slideY(st.hs, Math.min(1, st.s / L)), em0: GIRL * G * st.hs }; }
    case 'pend': return { m: PBALL, v: Math.abs(PEND_L * st.w), y: PEND_L * (1 - Math.cos(st.ph)), em0: PBALL * G * PEND_L };
    case 'loop': return { m: 0.1, v: st.v, y: loopY(st.s), em0: 0.1 * G * LOOP.h };
    default: {
      const y = st.mode === 0 ? ICE_R * Math.cos(st.ph) : st.y;
      const v = st.mode === 0 ? ICE_R * st.w : hyp(st.vx, st.vy);
      return { m: GIRL, v, y, em0: GIRL * G * ICE_R };
    }
  }
}
function stepOther(st, dt) {
  if (st.sc === 'gun') { if (st.run) { st.tr += dt; if (st.tr > 6) st.run = false; } return; }
  if (!st.fall) return;
  const sub = 8, h = dt / sub;
  for (let k = 0; k < sub; k++) {
    st.tw += ((3 * G) / (2 * STICK.L)) * Math.sin(st.th) * h; st.th += st.tw * h;
    if (st.th >= Math.PI / 2) { st.th = Math.PI / 2; st.tw = 0; st.fall = false; break; }
  }
  ui.thS?.set(Math.round(st.th / DEG));
}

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
  ({ work: drawWork, weight: drawWeight, power: drawPower, theorem: drawTheorem, conservation: drawCons, other: drawOther })[tab](ctx, S[tab]);
}
function note(ctx, s, x, y, align = 'center', size = 11, color = cssVar('--muted'), weight = 700) { label(ctx, s, x, y, { size, weight, color, align, halo: color !== '#fff' }); }
const C = { F: '#e07b00', f: '#b0469c', W: '#2e8b57', N: '#7b5bd6', v: '#1f6fd1' };
function vec(ctx, x, y, dx, dy, color, name, width = 2.6) {
  if (hyp(dx, dy) < 2) return;
  ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = width;
  arrow(ctx, x, y, x + dx, y + dy, 9);
  if (name) { const L = hyp(dx, dy); note(ctx, name, x + dx + (dx / L) * 13, y + dy + (dy / L) * 13, 'center', 12, color, 800); }
}
function dashed(ctx, x1, y1, x2, y2, color = cssVar('--muted'), w = 1.2) {
  ctx.strokeStyle = color; ctx.lineWidth = w; ctx.setLineDash([5, 4]);
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); ctx.setLineDash([]);
}
function dimLine(ctx, x1, y1, x2, y2, txt, color = cssVar('--text'), off = 12) {
  ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = 1.3;
  const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
  if (hyp(x2 - x1, y2 - y1) > 14) { arrow(ctx, mx, my, x1, y1, 6); arrow(ctx, mx, my, x2, y2, 6); }
  const L = hyp(x2 - x1, y2 - y1) || 1, nx = -(y2 - y1) / L, ny = (x2 - x1) / L;
  note(ctx, txt, mx + nx * off, my + ny * off, 'center', 11, color);
}
function box(ctx, x, y, w, h, ang = 0, color = '#c48a4a') {
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
  ctx.fillStyle = color; ctx.fillRect(-w / 2, -h, w, h); ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 1.5; ctx.strokeRect(-w / 2, -h, w, h);
  ctx.restore();
}
function ballAt(ctx, x, y, r, color = '#e07b00') {
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r);
  g.addColorStop(0, '#fff'); g.addColorStop(0.3, color); g.addColorStop(1, color);
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU2); ctx.fill();
}
// energy bars: Ek, Ep, Em (and lost)
function bars(ctx, x, yTop, yBot, Ek, Ep, Emax, lost = 0) {
  const h = yBot - yTop, k = h / (Emax || 1), w = 22;
  const items = [['bar.Ek', Ek, '#1f6fd1'], ['bar.Ep', Ep, '#2e8b57'], ['bar.Em', Ek + Ep, '#e07b00']];
  ctx.strokeStyle = cssVar('--border'); ctx.lineWidth = 1; ctx.strokeRect(x - 8, yTop - 6, 3 * (w + 10) + 6, h + 30);
  items.forEach(([key, v, col], i) => {
    const bx = x + i * (w + 10), bh = Math.max(0, v) * k;
    ctx.fillStyle = col; ctx.fillRect(bx, yBot - bh, w, bh);
    if (i === 2 && lost > 0) { ctx.fillStyle = 'rgba(179,38,30,0.25)'; ctx.fillRect(bx, yBot - bh - lost * k, w, lost * k); }
    note(ctx, t(key), bx + w / 2, yBot + 12, 'center', 11, col, 800);
  });
  dashed(ctx, x - 6, yTop, x + 3 * (w + 10) - 6, yTop, '#e07b00');
}

/* ---------- work of a force ---------- */
function drawWork(ctx, st) {
  const sym = t('sym.W');
  if (st.sc === 'box') {
    const y = 250, k = 44, x0 = 70, p = st.run ? clamp(st.tr / 3, 0, 1) : 0, x = x0 + st.l * k * p;
    ctx.fillStyle = '#b9a07a'; ctx.fillRect(0, y, 600, 14);
    dimLine(ctx, x0, y + 40, x0 + st.l * k, y + 40, `ℓ = ${qty(st.l, 1, 'm')}`, cssVar('--text'), 12);
    box(ctx, x, y, 70, 50);
    const kF = 1.3, a = st.al * DEG;
    vec(ctx, x + 35, y - 25, Math.cos(a) * st.F * kF, -Math.sin(a) * st.F * kF, C.F, 'F', 3);
    ctx.strokeStyle = cssVar('--accent'); ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(x + 35, y - 25, 30, -a, 0); ctx.stroke();
    note(ctx, 'α', x + 35 + 40 * Math.cos(a / 2), y - 25 - 40 * Math.sin(a / 2), 'center', 12, cssVar('--accent'), 800);
    if (st.f > 0) vec(ctx, x - 35, y - 8, -st.f * kF, 0, C.f, 'f');
    vec(ctx, x, y - 25, 0, 40, C.W, sym); vec(ctx, x, y - 50, 0, -40, C.N, 'N');
    vec(ctx, x + 50, y - 70, 50, 0, C.v, '', 1.6); note(ctx, 'ℓ', x + 108, y - 70, 'left', 12, C.v, 800);
    return;
  }
  // incline: down (Example 11.1) or up (car, Exercise 11)
  const al = st.inc * DEG, x0 = 560, y0 = 320, L = 470;
  const xt = x0 - L * Math.cos(al), yt = y0 - L * Math.sin(al);
  ctx.fillStyle = '#c9b48f'; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(xt, yt); ctx.lineTo(xt, y0); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = cssVar('--text'); ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(x0, y0, 44, Math.PI, Math.PI + al); ctx.stroke();
  note(ctx, `${num(st.inc, 0)}°`, x0 - 60 * Math.cos(al / 2), y0 - 60 * Math.sin(al / 2) + 4, 'center', 12, cssVar('--text'));
  const ux = Math.cos(al), uy = Math.sin(al); // down the slope on the screen
  const len = st.sc === 'inc' ? st.li : st.li;
  const k = (L - 140) / 10, p = st.run ? clamp(st.tr / 3, 0, 1) : 0;
  const up = st.sc === 'car';
  const s0 = up ? 20 + len * k : 60, s = up ? s0 - len * k * p : s0 + len * k * p;
  const bx = xt + ux * s, by = yt + uy * s;
  if (up) {
    ctx.save(); ctx.translate(bx, by); ctx.rotate(al); ctx.fillStyle = '#3a7bd5'; roundRect(ctx, -30, -24, 60, 18, 5); ctx.fill(); roundRect(ctx, -16, -36, 32, 14, 4); ctx.fill();
    ctx.fillStyle = '#222'; ctx.beginPath(); ctx.arc(-18, -6, 6, 0, TAU2); ctx.arc(18, -6, 6, 0, TAU2); ctx.fill(); ctx.restore();
  } else box(ctx, bx, by, 50, 34, al);
  const sA = up ? s0 : s0, sB = up ? s0 - len * k : s0 + len * k;
  const off = up ? 64 : 40;
  dimLine(ctx, xt + ux * sA + uy * off, yt + uy * sA - ux * off, xt + ux * sB + uy * off, yt + uy * sB - ux * off, `ℓ = ${qty(len, 1, 'm')}`, cssVar('--text'), -12);
  const gx = bx + Math.sin(al) * 17, gy = by - Math.cos(al) * 17;
  const m = up ? st.mc : st.m, Wk = up ? 0.004 : 1.6;
  vec(ctx, gx, gy, 0, Math.min(90, m * G * Wk), C.W, t('sym.W'));
  vec(ctx, gx, gy, Math.sin(al) * 45, -Math.cos(al) * 45, C.N, 'N');
  if (!up && st.fi > 0) vec(ctx, bx - ux * 25, by - uy * 25, -ux * st.fi * 4, -uy * st.fi * 4, C.f, 'f');
  vec(ctx, gx + Math.sin(al) * 70, gy - Math.cos(al) * 70, (up ? -ux : ux) * 50, (up ? -uy : uy) * 50, C.v, 'ℓ', 1.6);
}

/* ---------- work of the weight ---------- */
const WP = { x1: 90, x2: 470, y0: 340, k: 30 }; // heights: 30 px per metre
function pathPoint(st, u) {
  const xa = WP.x1, xb = WP.x2, ya = WP.y0 - st.h1 * WP.k, yb = WP.y0 - st.h2 * WP.k;
  if (st.path === 'straight') return [xa + (xb - xa) * u, ya + (yb - ya) * u];
  if (st.path === 'curve') { const x = xa + (xb - xa) * u, base = ya + (yb - ya) * u; return [x, base - 90 * Math.sin(Math.PI * u)]; }
  // stairs: 5 steps (horizontal then vertical)
  const n = 5, q = u * n * 2, kStep = Math.floor(q), f = q - kStep, step = Math.floor(kStep / 2);
  const xs = (i) => xa + ((xb - xa) * i) / n, ys = (i) => ya + ((yb - ya) * i) / n;
  if (kStep >= 2 * n) return [xb, yb];
  return kStep % 2 === 0 ? [xs(step) + (xs(step + 1) - xs(step)) * f, ys(step)] : [xs(step + 1), ys(step) + (ys(step + 1) - ys(step)) * f];
}
function drawWeight(ctx, st) {
  if (st.sc === 'paths') {
    ctx.fillStyle = 'rgba(120,170,90,0.35)'; ctx.fillRect(0, WP.y0, 600, HEIGHTS.weight - WP.y0);
    // height axis
    ctx.strokeStyle = cssVar('--text'); ctx.fillStyle = cssVar('--text'); ctx.lineWidth = 1.2; arrow(ctx, 40, WP.y0, 40, WP.y0 - 10.8 * WP.k, 6);
    ctx.font = font(10, 600); ctx.fillStyle = cssVar('--muted'); ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    for (let h = 0; h <= 10; h += 2) ctx.fillText(String(h), 34, WP.y0 - h * WP.k);
    note(ctx, 'h (m)', 46, WP.y0 - 10.8 * WP.k, 'left', 11, cssVar('--text'));
    for (const p of ['straight', 'stairs', 'curve']) {
      const sp = { ...st, path: p };
      ctx.strokeStyle = p === st.path ? cssVar('--primary') : 'rgba(0,0,0,0.15)'; ctx.lineWidth = p === st.path ? 3 : 2; ctx.beginPath();
      for (let i = 0; i <= 200; i++) { const [x, y] = pathPoint(sp, i / 200); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); }
      ctx.stroke();
    }
    dashed(ctx, 40, WP.y0 - st.h1 * WP.k, WP.x1, WP.y0 - st.h1 * WP.k); dashed(ctx, 40, WP.y0 - st.h2 * WP.k, WP.x2, WP.y0 - st.h2 * WP.k);
    note(ctx, 'G₁', WP.x1 - 14, WP.y0 - st.h1 * WP.k - 12, 'center', 12, cssVar('--text'), 800);
    note(ctx, 'G₂', WP.x2 + 14, WP.y0 - st.h2 * WP.k - 12, 'center', 12, cssVar('--text'), 800);
    const u = st.run || st.tr > 0 ? clamp(st.tr / 4, 0, 1) : 0, [x, y] = pathPoint(st, u);
    ballAt(ctx, x, y - 10, 10, '#3a7bd5');
    vec(ctx, x, y - 10, 0, 40, C.W, t('sym.W'));
    // running work
    const hNow = (WP.y0 - y) / WP.k, W = st.m * G * (st.h1 - hNow);
    note(ctx, `W = ${sgnTxt(W)} J`, 588, 20, 'right', 13, W >= 0 ? '#2e8b57' : '#b3261e', 800);
    return;
  }
  if (st.sc === 'ex112') {
    const al = st.ae * DEG, x0 = 560, y0 = 330, L = 480, xt = x0 - L * Math.cos(al), yt = y0 - L * Math.sin(al);
    ctx.fillStyle = '#c9b48f'; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(xt, yt); ctx.lineTo(xt, y0); ctx.closePath(); ctx.fill();
    const k = (L - 120) / 30, p = st.run ? clamp(st.tr / 3, 0, 1) : 0, s = 50 + st.le * k * p, ux = Math.cos(al), uy = Math.sin(al);
    const bx = xt + ux * s, by = yt + uy * s; box(ctx, bx, by, 50, 34, al);
    const sB = 50 + st.le * k, Ax = xt + ux * 50, Ay = yt + uy * 50, Bx = xt + ux * sB, By = yt + uy * sB;
    dashed(ctx, Ax, Ay, Bx, Ay); dashed(ctx, Bx, Ay, Bx, By, '#d6342c', 1.6);
    note(ctx, `h = ℓ sin ${num(st.ae, 0)}° = ${qty(st.le * Math.sin(al), 2, 'm')}`, Bx + 8, (Ay + By) / 2, 'left', 11, '#d6342c');
    vec(ctx, bx + Math.sin(al) * 17, by - Math.cos(al) * 17, 0, 60, C.W, t('sym.W'));
    return;
  }
  if (st.sc === 'stone') {
    const g0 = 340, k = 300 / Math.max(st.hs + st.v0 ** 2 / (2 * G), 1), x = 250;
    ctx.fillStyle = 'rgba(120,170,90,0.35)'; ctx.fillRect(0, g0, 600, 40);
    const T = (2 * st.v0) / G, tt = st.run || st.tr > 0 ? Math.min(st.tr, T) : 0;
    const y = st.hs + st.v0 * tt - 0.5 * G * tt * tt, Y = (h) => g0 - h * k;
    dashed(ctx, x - 80, Y(st.hs), x + 80, Y(st.hs));
    note(ctx, 'A', x - 30, Y(st.hs), 'center', 13, cssVar('--text'), 800); note(ctx, 'B', x + 30, Y(st.hs), 'center', 13, cssVar('--text'), 800);
    const hc = st.hs + st.v0 ** 2 / (2 * G); note(ctx, 'C', x + 22, Y(hc), 'left', 13, cssVar('--text'), 800); dashed(ctx, x - 40, Y(hc), x + 40, Y(hc));
    const up = tt < T / 2;
    ballAt(ctx, up ? x - 10 : x + 10, Y(y), 9, '#6b7078');
    vec(ctx, up ? x - 10 : x + 10, Y(y), 0, 40, C.W, t('sym.W'));
    dimLine(ctx, x - 120, g0, x - 120, Y(st.hs), `h = ${qty(st.hs, 1, 'm')}`, cssVar('--text'), -14);
    return;
  }
  // satellite
  const cx = 300, cy = 195, R = 140, a = now * 0.6;
  ctx.fillStyle = '#2f6fa8'; ctx.beginPath(); ctx.arc(cx, cy, 60, 0, TAU2); ctx.fill();
  ctx.strokeStyle = cssVar('--muted'); ctx.setLineDash([5, 5]); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU2); ctx.stroke(); ctx.setLineDash([]);
  note(ctx, 'A', cx + R + 12, cy, 'left', 13, cssVar('--text'), 800); note(ctx, 'B', cx - R - 12, cy, 'right', 13, cssVar('--text'), 800);
  const sx = cx + R * Math.cos(a), sy = cy - R * Math.sin(a);
  ctx.fillStyle = '#c9ced6'; ctx.fillRect(sx - 6, sy - 6, 12, 12);
  vec(ctx, sx, sy, (cx - sx) / R * 50, (cy - sy) / R * 50, C.W, t('sym.W'));
  vec(ctx, sx, sy, -Math.sin(a) * 50, -Math.cos(a) * 50, C.v, 'v');
}

/* ---------- couple and power ---------- */
function drawPower(ctx, st) {
  if (st.sc === 'wheel' || st.sc === 'door') {
    const isW = st.sc === 'wheel', cx = isW ? 300 : 120, cy = 200;
    const thMax = (isW ? st.th : st.thd) * DEG, p = st.run ? clamp(st.tr / 3, 0, 1) : 0, a = thMax * p;
    if (isW) {
      const R = st.r * 700;
      ctx.strokeStyle = '#3a3f48'; ctx.lineWidth = 14; ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU2); ctx.stroke();
      ctx.lineWidth = 7; for (let k = 0; k < 3; k++) { const b = -a + (k * TAU2) / 3 + Math.PI / 2; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + R * Math.cos(b), cy + R * Math.sin(b)); ctx.stroke(); }
      const ex = Math.cos(-a), ey = Math.sin(-a);
      vec(ctx, cx - ex * R, cy - ey * R, ey * st.F * 3, -ex * st.F * 3, C.F, 'F₁', 3);
      vec(ctx, cx + ex * R, cy + ey * R, -ey * st.F * 3, ex * st.F * 3, C.F, 'F₂', 3);
    } else {
      ctx.fillStyle = '#9aa0a8'; ctx.fillRect(0, cy - 4, cx - 8, 14);
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(-a); ctx.fillStyle = '#b07a4a'; ctx.fillRect(0, -6, 380, 12); ctx.restore();
      const ax = cx + Math.cos(-a) * st.rd * 400, ay = cy + Math.sin(-a) * st.rd * 400;
      vec(ctx, ax, ay, Math.sin(-a) * st.Fd * 5, -Math.cos(-a) * st.Fd * 5, C.F, 'F', 3);
      note(ctx, `r = ${qty(st.rd, 2, 'm')}`, (cx + ax) / 2, (cy + ay) / 2 + 18, 'center', 11, cssVar('--text'));
    }
    ctx.fillStyle = '#fff'; ctx.strokeStyle = '#222'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx, cy, 7, 0, TAU2); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = cssVar('--accent'); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx, cy, 40, -a, 0); ctx.stroke();
    note(ctx, `θ = ${num(a / DEG, 0)}°`, cx + 52, cy - 30, 'left', 12, cssVar('--accent'), 800);
    return;
  }
  if (st.sc === 'winch') {
    const h = st.floors * WINCH.floor, base = 360, k = 300 / Math.max(h, 24), speed = 12; // the animation runs 12 times faster than real time
    const tt = st.run || st.tr > 0 ? st.tr * speed : 0;
    // building
    ctx.fillStyle = '#d9dee6'; ctx.fillRect(140, base - h * k - 10, 320, h * k + 10);
    for (let f = 1; f <= st.floors; f++) { dashed(ctx, 140, base - f * WINCH.floor * k, 460, base - f * WINCH.floor * k, 'rgba(0,0,0,0.2)'); }
    const yw = base - Math.min(1, tt / WINCH.tw) * h * k, yl = base - Math.min(1, tt / WINCH.tl) * h * k;
    ctx.strokeStyle = '#333'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(200, base - h * k - 20); ctx.lineTo(200, yw - 30); ctx.stroke();
    ctx.fillStyle = '#5a6068'; ctx.fillRect(185, base - h * k - 30, 30, 14);
    ctx.fillStyle = '#c48a4a'; ctx.fillRect(184, yw - 30, 32, 30);
    person(ctx, 390, yl, { color: cssVar('--primary'), h: 40 });
    ctx.fillStyle = '#c48a4a'; ctx.fillRect(398, yl - 46, 18, 14);
    note(ctx, t('winch'), 200, base + 14, 'center', 11, cssVar('--text'));
    note(ctx, t('labourer'), 390, base + 14, 'center', 11, cssVar('--text'));
    note(ctx, `t = ${qty(Math.min(tt, WINCH.tl), 0, 's')} (× 12)`, 590, 20, 'right', 12, cssVar('--text'), 800);
    return;
  }
  // instantaneous power
  const y = 230, x = 120 + ((now * 60) % 380), a = st.ang * DEG;
  ctx.fillStyle = '#6b6f76'; ctx.fillRect(0, y + 10, 600, 30);
  ctx.fillStyle = '#3a7bd5'; roundRect(ctx, x - 40, y - 24, 80, 30, 6); ctx.fill(); roundRect(ctx, x - 20, y - 44, 40, 22, 5); ctx.fill();
  ctx.fillStyle = '#222'; ctx.beginPath(); ctx.arc(x - 24, y + 8, 9, 0, TAU2); ctx.arc(x + 24, y + 8, 9, 0, TAU2); ctx.fill();
  vec(ctx, x + 40, y - 70, st.v * 3, 0, C.v, 'v');
  vec(ctx, x, y - 10, Math.cos(a) * st.Fc / 30, -Math.sin(a) * st.Fc / 30, C.F, 'F', 3);
}

/* ---------- work-energy theorem ---------- */
const AIR = { x0: 50, y: 150, k: 820 }; // px per metre along the table (top view)
function drawTheorem(ctx, st) {
  if (st.sc === 'air') {
    // top view of the inclined table, with a side view inset
    ctx.fillStyle = '#1d3b52'; roundRect(ctx, 24, 60, 552, 180, 10); ctx.fill();
    ctx.fillStyle = '#245273'; roundRect(ctx, 34, 70, 532, 160, 6); ctx.fill();
    const pts = st.pts.length ? st.pts : [0];
    const dots = pts.map((x) => [AIR.x0 + x * AIR.k, AIR.y + 40]);
    drawDots(ctx, dots, '#fff', { r: 2.2 });
    const all = recording(st.tau), done = !st.rec && st.pts.length >= all.length;
    if (done) {
      for (const [n, key] of [[st.i, 'i'], [st.j, 'j']]) {
        if (n >= dots.length) continue;
        ctx.strokeStyle = '#ffd54a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(dots[n][0], dots[n][1], 6, 0, TAU2); ctx.stroke();
        note(ctx, `A${key === 'i' ? 'ᵢ' : 'ⱼ'}`, dots[n][0], dots[n][1] + 18, 'center', 12, '#ffd54a', 800);
      }
    }
    const xp = st.rec ? 0.5 * expA() * (st.tr) ** 2 : pts[pts.length - 1];
    drawPuck(ctx, AIR.x0 + Math.min(xp, EXP.L) * AIR.k, AIR.y, 16);
    // side view
    const sx = 400, sy = 340, L = 170, al = 5 * DEG * 4; // the angle is drawn × 4 so that it can be seen
    ctx.fillStyle = '#c9b48f'; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + L, sy); ctx.lineTo(sx, sy - L * Math.tan(al)); ctx.closePath(); ctx.fill();
    note(ctx, `α = 5° (× 4)`, sx + L - 10, sy - 12, 'right', 10, cssVar('--text'));
    note(ctx, t('m.air'), 24, 260, 'left', 11, cssVar('--text'));
    note(ctx, `τ = ${num(st.tau * 1000, 0)} ms`, 24, 280, 'left', 11, cssVar('--text'));
    return;
  }
  if (st.sc === 'ball') {
    const g0 = 350, k = 290 / st.h, x = 260;
    ctx.fillStyle = 'rgba(120,170,90,0.35)'; ctx.fillRect(0, g0, 600, 30);
    const tEnd = (-st.v0 + Math.sqrt(st.v0 ** 2 + 2 * G * st.h)) / G, tt = Math.min(st.run || st.tr > 0 ? st.tr : 0, tEnd);
    const y = st.v0 * tt + 0.5 * G * tt * tt, v = st.v0 + G * tt;
    for (let s = 0; s <= tt + 1e-9; s += 0.1) { const yy = st.v0 * s + 0.5 * G * s * s; ctx.fillStyle = 'rgba(224,123,0,0.4)'; ctx.beginPath(); ctx.arc(x, 60 + yy * k, 4, 0, TAU2); ctx.fill(); }
    ballAt(ctx, x, 60 + y * k, 9);
    vec(ctx, x + 18, 60 + y * k, 0, v * 4, C.v, 'v');
    dimLine(ctx, x - 80, 60, x - 80, g0, `h = ${qty(st.h, 1, 'm')}`, cssVar('--text'), -16);
    note(ctx, `v = ${qty(v, 2, 'm/s')}`, 588, 20, 'right', 13, cssVar('--text'), 800);
    return;
  }
  // block and hanging mass (Exercise 22)
  const ty = 160, ex = 420, k = 900; // px per metre
  const a = (st.mh / 1000 * G) / ((st.M + st.mh) / 1000), dd = st.d / 100;
  const tEnd = Math.sqrt((2 * dd) / a), tt = Math.min(st.run || st.tr > 0 ? st.tr : 0, tEnd), s = 0.5 * a * tt * tt;
  ctx.fillStyle = '#b9a07a'; ctx.fillRect(40, ty, ex - 40, 14); ctx.fillRect(60, ty + 14, 12, 180); ctx.fillRect(ex - 30, ty + 14, 12, 180);
  ctx.fillStyle = '#6b7078'; ctx.beginPath(); ctx.arc(ex + 10, ty - 6, 12, 0, TAU2); ctx.fill();
  const bx = 160 + s * k;
  ctx.fillStyle = '#3a7bd5'; ctx.fillRect(bx - 30, ty - 34, 60, 34);
  note(ctx, `M = ${num(st.M, 0)} g`, bx, ty - 17, 'center', 10, '#fff');
  ctx.strokeStyle = '#333'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(bx + 30, ty - 18); ctx.lineTo(ex + 10, ty - 18); ctx.moveTo(ex + 22, ty - 6); ctx.lineTo(ex + 22, ty + 40 + s * k); ctx.stroke();
  ctx.fillStyle = '#2e8b57'; ctx.fillRect(ex + 10, ty + 40 + s * k, 24, 24);
  note(ctx, `m = ${num(st.mh, 0)} g`, ex + 40, ty + 52 + s * k, 'left', 10, cssVar('--text'));
  dashed(ctx, 160 + 30, ty - 44, 160 + 30 + dd * k, ty - 44, '#d6342c', 1.6);
  note(ctx, `d = ${qty(st.d, 0, 'cm')}`, 190 + (dd * k) / 2, ty - 56, 'center', 11, '#d6342c');
  note(ctx, `v = ${qty(a * tt, 3, 'm/s')}`, 588, 20, 'right', 13, cssVar('--text'), 800);
}

/* ---------- mechanical energy ---------- */
function drawCons(ctx, st) {
  const cs = consState(st), Ek = 0.5 * cs.m * cs.v * cs.v, Ep = cs.m * G * cs.y;
  const lost = st.sc === 'para' || st.sc === 'slide' || st.sc === 'pend' ? st.lost : 0;
  bars(ctx, 470, 60, 330, Ek, Ep, cs.em0, Math.max(0, cs.em0 - Ek - Ep));
  void lost;
  const W = 440;
  if (st.sc === 'fall' || st.sc === 'para') {
    const H = st.sc === 'fall' ? st.h : 20, k = 300 / H, top = 40, x = 200;
    ctx.fillStyle = 'rgba(120,170,90,0.35)'; ctx.fillRect(0, top + H * k, W, 40);
    const y = st.y;
    if (st.sc === 'para') {
      dashed(ctx, 60, top + 10 * k, 380, top + 10 * k);
      note(ctx, '10 m', 380, top + 10 * k - 10, 'right', 10);
      const open = st.para === 'open' && y >= 10;
      if (open) { ctx.fillStyle = '#d6342c'; ctx.beginPath(); ctx.arc(x, top + y * k - 60, 40, Math.PI, 0); ctx.fill(); ctx.strokeStyle = '#333'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x - 40, top + y * k - 60); ctx.lineTo(x, top + y * k - 20); ctx.lineTo(x + 40, top + y * k - 60); ctx.stroke(); }
      person(ctx, x, top + y * k, { color: '#3a3f48', h: 30 });
    } else ballAt(ctx, x, top + y * k - 9, 9);
    dimLine(ctx, 100, top, 100, top + H * k, `${num(H, 1)} m`, cssVar('--text'), -16);
    note(ctx, `v = ${qty(cs.v, 2, 'm/s')}`, 380, 24, 'right', 13, cssVar('--text'), 800);
    return;
  }
  if (st.sc === 'slide') {
    const L = 1.6 * st.hs, k = Math.min(300 / st.hs, 380 / L), x0 = 40, y0 = 360;
    ctx.fillStyle = 'rgba(120,170,90,0.35)'; ctx.fillRect(0, y0, W, 40);
    ctx.strokeStyle = '#d6842c'; ctx.lineWidth = 5; ctx.beginPath();
    for (let i = 0; i <= 80; i++) { const u = i / 80; const X = x0 + u * L * k, Y = y0 - slideY(st.hs, u) * k; if (i) ctx.lineTo(X, Y); else ctx.moveTo(X, Y); }
    ctx.stroke();
    ctx.strokeStyle = '#8a8f96'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x0, y0 - st.hs * k); ctx.lineTo(x0, y0); ctx.stroke();
    const u = Math.min(1, st.s / L), X = x0 + u * L * k, Y = y0 - slideY(st.hs, u) * k;
    person(ctx, X, Y - 2, { color: cssVar('--primary'), h: 30 });
    dimLine(ctx, x0 - 18, y0 - st.hs * k, x0 - 18, y0, `h = ${qty(st.hs, 1, 'm')}`, cssVar('--text'), -12);
    note(ctx, `v = ${qty(cs.v, 2, 'm/s')}`, 430, 24, 'right', 13, cssVar('--text'), 800);
    return;
  }
  if (st.sc === 'pend') {
    const px = 220, py = 80, k = 440;
    ctx.fillStyle = '#5a6068'; ctx.fillRect(px - 60, py - 8, 120, 8);
    dashed(ctx, px, py, px, py + PEND_L * k + 20); dashed(ctx, px, py, px + PEND_L * k + 10, py);
    const bx = px + PEND_L * k * Math.sin(st.ph), by = py + PEND_L * k * Math.cos(st.ph);
    ctx.strokeStyle = '#333'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(bx, by); ctx.stroke();
    ballAt(ctx, bx, by, 10, '#3a7bd5');
    const b30 = 30 * DEG; ctx.strokeStyle = 'rgba(0,0,0,0.2)'; ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + PEND_L * k * Math.sin(b30), py + PEND_L * k * Math.cos(b30)); ctx.stroke(); ctx.setLineDash([]);
    note(ctx, '30°', px + 40, py + 90, 'center', 10);
    note(ctx, `v = ${qty(cs.v, 2, 'm/s')}`, 430, 24, 'right', 13, cssVar('--text'), 800);
    return;
  }
  if (st.sc === 'loop') {
    const k = 280, x0 = 40, yB = 340, r = LOOP.r * k * 4; // the loop is drawn 4 times larger
    ctx.strokeStyle = '#6b7078'; ctx.lineWidth = 4; ctx.beginPath();
    for (let i = 0; i <= 60; i++) { const s = i / 60; ctx.lineTo(x0 + s * 1.2 * k, yB - LOOP.h * (1 - s) ** 2 * k); }
    ctx.stroke();
    const cx = x0 + 1.2 * k, cy = yB - r;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx, yB); ctx.lineTo(cx + 80, yB); ctx.stroke();
    let X, Y;
    if (st.s < 1) { X = x0 + st.s * 1.2 * k; Y = yB - LOOP.h * (1 - st.s) ** 2 * k; } else if (st.s < 2) { const a = (st.s - 1) * TAU2; X = cx + r * Math.sin(a); Y = cy + r * Math.cos(a); } else { X = cx + (st.s - 2) * 80; Y = yB; }
    ballAt(ctx, X, Y - 6, 6, '#3a7bd5');
    note(ctx, 'B', cx, yB + 14, 'center', 12, cssVar('--text'), 800); note(ctx, 'C', cx + r + 12, cy, 'left', 12, cssVar('--text'), 800); note(ctx, 'D', cx, cy - r - 12, 'center', 12, cssVar('--text'), 800);
    note(ctx, 'A', x0, yB - LOOP.h * k - 12, 'center', 12, cssVar('--text'), 800);
    note(ctx, '× 4', cx, cy, 'center', 10);
    dimLine(ctx, x0 - 18, yB - LOOP.h * k, x0 - 18, yB, 'h = 1 m', cssVar('--text'), -12);
    note(ctx, `v = ${qty(cs.v, 2, 'm/s')}`, 430, 24, 'right', 13, cssVar('--text'), 800);
    return;
  }
  // hemisphere of ice
  const k = 40, cx = 225, cy = 330, R = ICE_R * k;
  ctx.fillStyle = 'rgba(190,225,245,0.9)'; ctx.beginPath(); ctx.arc(cx, cy, R, Math.PI, 0); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#6fa8c9'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = 'rgba(120,170,90,0.35)'; ctx.fillRect(0, cy, W, 70);
  note(ctx, 'A', cx - R - 12, cy - 8, 'center', 12, cssVar('--text'), 800); note(ctx, 'B', cx + R + 12, cy - 8, 'center', 12, cssVar('--text'), 800);
  const x = st.mode === 0 ? ICE_R * Math.sin(st.ph) : st.x, y = st.mode === 0 ? ICE_R * Math.cos(st.ph) : st.y;
  // point where she leaves the surface
  const tl = Math.acos(2 / 3); ctx.fillStyle = '#d6342c'; ctx.beginPath(); ctx.arc(cx + R * Math.sin(tl), cy - R * Math.cos(tl), 3.5, 0, TAU2); ctx.fill();
  person(ctx, cx + x * k, cy - y * k, { color: cssVar('--primary'), h: 26 });
  note(ctx, `v = ${qty(cs.v, 2, 'm/s')}`, 430, 24, 'right', 13, cssVar('--text'), 800);
}

/* ---------- spring and stick ---------- */
function drawOther(ctx, st) {
  if (st.sc === 'gun') {
    const E = 0.5 * (st.mb / 1000) * st.vout ** 2;
    const shot = st.run || st.tr > 0, tt = st.tr;
    if (st.dir === 'h') {
      const y = 220, gx = 60;
      ctx.fillStyle = '#5a6068'; roundRect(ctx, gx, y - 18, 160, 36, 6); ctx.fill();
      const comp = shot ? 0 : 1, sx2 = gx + 30 + (comp ? 40 : 110);
      ctx.strokeStyle = '#ffd54a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(gx + 10, y);
      for (let i = 1; i < 14; i++) ctx.lineTo(gx + 10 + ((sx2 - gx - 10) * i) / 14, y + (i % 2 ? 8 : -8));
      ctx.lineTo(sx2, y); ctx.stroke();
      const bx = shot ? Math.min(600, gx + 160 + tt * 250) : sx2 + 8;
      ballAt(ctx, bx, y, 8, '#d6342c');
      if (shot && bx < 590) vec(ctx, bx + 12, y - 24, 60, 0, C.v, 'v');
      return;
    }
    const g0 = 360, H = (st.vout ** 2) / (2 * G), k = 230 / H, x = 250;
    ctx.fillStyle = 'rgba(120,170,90,0.35)'; ctx.fillRect(0, g0, 600, 40);
    ctx.fillStyle = '#5a6068'; roundRect(ctx, x - 16, g0 - 80, 32, 80, 6); ctx.fill();
    const T = st.vout / G, s = shot ? Math.min(tt * 4, 2 * T) : 0, y = st.vout * s - 0.5 * G * s * s;
    ballAt(ctx, x, g0 - 86 - y * k, 8, '#d6342c');
    dashed(ctx, x - 80, g0 - 86 - H * k, x + 80, g0 - 86 - H * k, '#d6342c');
    note(ctx, `h = ${qty(H, 1, 'm')}`, x + 86, g0 - 86 - H * k, 'left', 12, '#d6342c', 800);
    void E;
    return;
  }
  // stick
  const bx = 220, by = 340, k = 520, Lp = STICK.L * k;
  ctx.fillStyle = 'rgba(120,170,90,0.35)'; ctx.fillRect(0, by, 600, 60);
  const tx = bx + Lp * Math.sin(st.th), ty = by - Lp * Math.cos(st.th);
  ctx.strokeStyle = '#8a6a4a'; ctx.lineWidth = 10; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(bx, by - 5); ctx.lineTo(tx, ty - 5); ctx.stroke(); ctx.lineCap = 'butt';
  const gx = (bx + tx) / 2, gy = (by + ty) / 2 - 5;
  ctx.fillStyle = '#d6342c'; ctx.beginPath(); ctx.arc(gx, gy, 5, 0, TAU2); ctx.fill(); note(ctx, 'G', gx + 10, gy - 10, 'left', 12, '#d6342c', 800);
  dashed(ctx, gx, gy, gx, by, '#d6342c');
  note(ctx, 'B', bx - 12, by + 14, 'center', 12, cssVar('--text'), 800); note(ctx, 'A', tx + 12, ty - 12, 'center', 12, cssVar('--text'), 800);
  dashed(ctx, bx, by, bx, by - Lp - 20);
  ctx.strokeStyle = cssVar('--accent'); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(bx, by, 60, -Math.PI / 2, -Math.PI / 2 + st.th); ctx.stroke();
  note(ctx, 'θ', bx + 70 * Math.sin(st.th / 2), by - 70 * Math.cos(st.th / 2), 'center', 13, cssVar('--accent'), 800);
  const Ep = STICK.M * G * (STICK.L / 2) * Math.cos(st.th), Ek = STICK.M * G * (STICK.L / 2) - Ep;
  bars(ctx, 470, 60, 330, Ek, Ep, STICK.M * G * STICK.L / 2);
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
function showStatus(box2, fb) { if (!fb) { box2.hidden = true; return; } box2.hidden = false; box2.className = `status ${fb.type || ''}`; box2.textContent = t(fb.key, fb.params); }
const btnRow = (...b) => el('div', { class: 'btn-row' }, b);
const resetBtn = (id) => btnRow(createButton({ labelKey: 'ui.reset', variant: 'ghost', onClick: () => resetTab(id) }));
const seg = (labelKey, opts, value, onChange) => createSegmented({ labelKey, options: opts.map(([v, k]) => ({ value: String(v), labelKey: k })), value: String(value), onChange });
const fbOf = (res, okKey, badKey) => (res === 'invalid' ? { type: 'warn', key: 'calcInvalid' } : res === 'wrong' ? { type: 'bad', key: badKey } : { type: 'good', key: okKey });
const sl = (labelKey, min, max, step, value, unit, decimals, onInput, extra = {}) => createSlider({ labelKey, min, max, step, value, unit, decimals, onInput, ...extra });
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
const cc = (r, key, expected, decimals, tol, okKey, badKey, st, prev) => calcCell(r, key, { expected, decimals, tol, disabled: prev ? !calcDone(r, prev) : false, onCheck: (res) => { st.fb = fbOf(res, okKey, badKey); refresh(); } });
const kindOf = (W) => t(Math.abs(W) < 1e-9 ? 'zero' : W > 0 ? 'motive' : 'resistive');
function startBtn(st, extra) { return createButton({ labelKey: 'ctl.go', variant: 'primary', onClick: () => { st.tr = 0; st.run = true; extra?.(); } }); }
function recordBtn(fn) { return createButton({ labelKey: 'ctl.record', variant: 'secondary', onClick: fn }); }
function sceneSeg(st, tab, list, onSet) {
  return seg('ctl.scene', list.map((k) => [k, `sc.${k}`]), st.sc, (v) => { st.sc = v; st.rows = []; st.fb = null; st.run = false; st.tr = 0; onSet?.(v); buildTab(tab); }).root;
}

/* ---------- work ---------- */
function buildWork() {
  const st = S.work;
  controlsBody.append(sceneSeg(st, 'work', ['box', 'inc', 'car']));
  if (st.sc === 'box') controlsBody.append(
    sl('ctl.F', 0, 100, 5, st.F, 'N', 0, (v) => { st.F = v; refresh(); }).root,
    sl('ctl.al', 0, 180, 5, st.al, '°', 0, (v) => { st.al = v; refresh(); }).root,
    sl('ctl.l', 1, 10, 0.5, st.l, 'm', 1, (v) => { st.l = v; refresh(); }).root,
    sl('ctl.f', 0, 40, 1, st.f, 'N', 0, (v) => { st.f = v; refresh(); }).root);
  else controlsBody.append(
    st.sc === 'inc' ? sl('ctl.m', 1, 10, 0.5, st.m, 'kg', 1, (v) => { st.m = v; refresh(); }).root : sl('ctl.m', 500, 2000, 100, st.mc, 'kg', 0, (v) => { st.mc = v; refresh(); }).root,
    sl('ctl.inc', 5, 45, 1, st.inc, '°', 0, (v) => { st.inc = v; refresh(); }).root,
    sl('ctl.l', 1, 10, 0.5, st.li, 'm', 1, (v) => { st.li = v; refresh(); }).root);
  if (st.sc === 'inc') controlsBody.append(sl('ctl.f', 0, 15, 0.5, st.fi, 'N', 1, (v) => { st.fi = v; refresh(); }).root);
  controlsBody.append(btnRow(startBtn(st), recordBtn(() => { st.rows.push(st.sc === 'box' ? { F: st.F, al: st.al, l: st.l } : { up: st.sc === 'car', m: st.sc === 'car' ? st.mc : st.m, inc: st.inc, l: st.li, f: st.sc === 'car' ? 0 : st.fi }); st.fb = null; refresh(); })), resetBtn('work'));
  ui.dl = el('dl', { class: 'meas' });
  measuresBody.append(ui.dl, ...tableParts(st));
}
function updateWork() {
  const st = S.work;
  if (st.sc === 'box') {
    const WF = st.F * st.l * Math.cos(st.al * DEG);
    measRows(ui.dl, [[t('m.W.F'), `${sgnTxt(WF)} J`], [t('m.kind'), kindOf(Math.abs(WF) < 1e-6 ? 0 : WF)], [t('m.W.f'), `${sgnTxt(-st.f * st.l)} J`], [t('m.W.mg'), '0 J'], [t('m.W.N'), '0 J']]);
    renderTable(st, ['col.F', 'col.al', 'col.l', 'col.WF'], (r) => { const W = r.F * r.l * Math.cos(r.al * DEG); return [el('td', {}, String(r.F)), el('td', {}, String(r.al)), el('td', {}, num(r.l, 1)),
      cc(r, 'W', W, 1, relTol(W, 0.01, 0.1), 'fb.WFOk', 'fb.WFWrong', st)]; });
    return;
  }
  const up = st.sc === 'car', m = up ? st.mc : st.m, f = up ? 0 : st.fi;
  const Wmg = (up ? -1 : 1) * m * G * st.li * Math.sin(st.inc * DEG);
  measRows(ui.dl, [[t('m.W.mg'), `${sgnTxt(Wmg)} J (${kindOf(Wmg)})`], [t('m.W.f'), `${sgnTxt(-f * st.li)} J`], [t('m.W.N'), '0 J']]);
  renderTable(st, ['col.m', 'col.inc', 'col.l', 'col.f', 'col.Wmg', 'col.Wf'], (r) => {
    const W = (r.up ? -1 : 1) * r.m * G * r.l * Math.sin(r.inc * DEG), Wf = -r.f * r.l;
    return [el('td', {}, num(r.m, 1)), el('td', {}, String(r.inc)), el('td', {}, num(r.l, 1)), el('td', {}, num(r.f, 1)),
      cc(r, 'W', W, 1, relTol(W, 0.01, 0.1), 'fb.WmgOk', 'fb.WmgWrong', st), cc(r, 'Wf', Wf, 1, relTol(Wf, 0.01, 0.05), 'fb.WfOk', 'fb.WfWrong', st, 'W')];
  });
}

/* ---------- weight ---------- */
function buildWeight() {
  const st = S.weight;
  controlsBody.append(sceneSeg(st, 'weight', ['paths', 'ex112', 'stone', 'sat']));
  if (st.sc === 'paths') controlsBody.append(
    seg('ctl.path', [['straight', 'path.straight'], ['stairs', 'path.stairs'], ['curve', 'path.curve']], st.path, (v) => { st.path = v; st.tr = 0; st.run = false; refresh(); }).root,
    sl('ctl.m', 1, 10, 0.5, st.m, 'kg', 1, (v) => { st.m = v; refresh(); }).root,
    sl('ctl.h1', 0, 10, 0.5, st.h1, 'm', 1, (v) => { st.h1 = v; st.tr = 0; refresh(); }).root,
    sl('ctl.h2', 0, 10, 0.5, st.h2, 'm', 1, (v) => { st.h2 = v; st.tr = 0; refresh(); }).root);
  if (st.sc === 'ex112') controlsBody.append(
    sl('ctl.m', 5, 50, 5, st.me, 'kg', 0, (v) => { st.me = v; refresh(); }).root,
    sl('ctl.l', 5, 30, 1, st.le, 'm', 0, (v) => { st.le = v; refresh(); }).root,
    sl('ctl.inc', 10, 45, 5, st.ae, '°', 0, (v) => { st.ae = v; refresh(); }).root);
  if (st.sc === 'stone') controlsBody.append(
    sl('ctl.m', 0.1, 2, 0.1, st.m, 'kg', 1, (v) => { st.m = v; refresh(); }).root,
    sl('ctl.v0', 2, 15, 1, st.v0, 'm/s', 0, (v) => { st.v0 = v; st.tr = 0; refresh(); }).root,
    sl('ctl.hb', 0.5, 5, 0.5, st.hs, 'm', 1, (v) => { st.hs = v; st.tr = 0; refresh(); }).root);
  const btns = [startBtn(st)];
  if (st.sc === 'paths' || st.sc === 'ex112') btns.push(recordBtn(() => { st.rows.push(st.sc === 'paths' ? { m: st.m, h1: st.h1, h2: st.h2 } : { m: st.me, h1: st.le * Math.sin(st.ae * DEG), h2: 0, ex: true }); st.fb = null; refresh(); }));
  if (st.sc !== 'sat') controlsBody.append(btnRow(...btns));
  controlsBody.append(resetBtn('weight'));
  ui.dl = el('dl', { class: 'meas' });
  measuresBody.append(ui.dl);
  if (st.sc === 'paths' || st.sc === 'ex112') measuresBody.append(...tableParts(st));
}
function updateWeight() {
  const st = S.weight;
  if (st.sc === 'paths') {
    const W = st.m * G * (st.h1 - st.h2);
    measRows(ui.dl, [[t('m.h'), `h₁ = ${qty(st.h1, 1, 'm')} ; h₂ = ${qty(st.h2, 1, 'm')}`], [t('m.Wtot'), `${sgnTxt(W)} J (${kindOf(W)})`], ['', t('m.note.path')]]);
  } else if (st.sc === 'ex112') {
    const W = st.me * G * st.le * Math.sin(st.ae * DEG);
    measRows(ui.dl, [[t('m.W.mg'), `${sgnTxt(W)} J (${kindOf(W)})`]]);
  } else if (st.sc === 'stone') {
    const hc = st.v0 ** 2 / (2 * G), W1 = -st.m * G * hc;
    measRows(ui.dl, [[t('m.stone'), `${sgnTxt(W1)} J ; ${sgnTxt(-W1)} J ; 0 J`]]);
    return;
  } else { measRows(ui.dl, [[t('m.sat'), t('sat.zero')]]); return; }
  renderTable(st, ['col.m', 'col.h1', 'col.h2', 'col.Wg'], (r) => { const W = r.m * G * (r.h1 - r.h2); return [el('td', {}, num(r.m, 1)), el('td', {}, num(r.h1, 2)), el('td', {}, num(r.h2, 2)),
    cc(r, 'W', W, 1, relTol(W, 0.01, 0.1), 'fb.WgOk', 'fb.WgWrong', st)]; });
}

/* ---------- couple and power ---------- */
function buildPower() {
  const st = S.power;
  controlsBody.append(sceneSeg(st, 'power', ['wheel', 'door', 'winch', 'pinst']));
  if (st.sc === 'wheel') controlsBody.append(
    sl('ctl.Fc', 5, 50, 1, st.F, 'N', 0, (v) => { st.F = v; refresh(); }).root,
    sl('ctl.r', 0.10, 0.25, 0.01, st.r, 'm', 2, (v) => { st.r = v; refresh(); }).root,
    sl('ctl.theta', 0, 360, 15, st.th, '°', 0, (v) => { st.th = v; refresh(); }).root);
  if (st.sc === 'door') controlsBody.append(
    sl('ctl.Fd', 5, 20, 1, st.Fd, 'N', 0, (v) => { st.Fd = v; refresh(); }).root,
    sl('ctl.r', 0.1, 0.9, 0.05, st.rd, 'm', 2, (v) => { st.rd = v; refresh(); }).root,
    sl('ctl.theta', 0, 90, 5, st.thd, '°', 0, (v) => { st.thd = v; refresh(); }).root);
  if (st.sc === 'winch') controlsBody.append(
    sl('ctl.load', 50, 200, 10, st.load, 'kg', 0, (v) => { st.load = v; refresh(); }).root,
    sl('ctl.floors', 1, 10, 1, st.floors, '', 0, (v) => { st.floors = v; refresh(); }).root);
  if (st.sc === 'pinst') controlsBody.append(
    sl('ctl.vcar', 5, 30, 1, st.v, 'm/s', 0, (v) => { st.v = v; refresh(); }).root,
    sl('ctl.Fcar', 500, 3000, 100, st.Fc, 'N', 0, (v) => { st.Fc = v; refresh(); }).root,
    sl('ctl.ang', 0, 180, 5, st.ang, '°', 0, (v) => { st.ang = v; refresh(); }).root);
  const rec = {
    wheel: () => ({ M: 2 * st.r * st.F, th: st.th, F: st.F, r: st.r }), door: () => ({ M: st.Fd * st.rd, th: st.thd, F: st.Fd, r: st.rd }),
    winch: () => ({ load: st.load, h: st.floors * WINCH.floor }), pinst: () => ({ F: st.Fc, v: st.v, ang: st.ang }),
  };
  controlsBody.append(btnRow(...(st.sc === 'pinst' ? [] : [startBtn(st)]), recordBtn(() => { st.rows.push({ sc: st.sc, ...rec[st.sc]() }); st.fb = null; refresh(); })), resetBtn('power'));
  ui.dl = el('dl', { class: 'meas' });
  measuresBody.append(ui.dl, ...tableParts(st));
}
function updatePower() {
  const st = S.power;
  if (st.sc === 'wheel' || st.sc === 'door') {
    const M = st.sc === 'wheel' ? 2 * st.r * st.F : st.Fd * st.rd, th = (st.sc === 'wheel' ? st.th : st.thd) * DEG;
    measRows(ui.dl, [[st.sc === 'wheel' ? t('m.Mc') : 'ℳ = F r', qty(M, 2, 'N·m')], [t('m.Wc'), `${num(M, 2)} × ${num(th, 3)} = ${qty(M * th, 3, 'J')}`]]);
    renderTable(st, ['col.Fd', 'col.rd', 'col.th', 'col.W'], (r) => { const W = r.M * r.th * DEG; return [el('td', {}, String(r.F)), el('td', {}, num(r.r, 2)), el('td', {}, String(r.th)),
      cc(r, 'W', W, 3, relTol(W, 0.01, 0.005), 'fb.WcOk', 'fb.WcWrong', st)]; });
    return;
  }
  if (st.sc === 'winch') {
    const h = st.floors * WINCH.floor, W = st.load * G * h;
    measRows(ui.dl, [[t('m.Wload'), qty(W, 0, 'J')], [t('m.Pw'), qty(W / WINCH.tw, 0, 'W')], [t('m.Pl'), qty(W / WINCH.tl, 1, 'W')]]);
    renderTable(st, ['col.mload', 'col.h', 'col.Pw', 'col.Pl'], (r) => { const W2 = r.load * G * r.h; return [el('td', {}, String(r.load)), el('td', {}, String(r.h)),
      cc(r, 'Pw', W2 / WINCH.tw, 0, relTol(W2 / WINCH.tw, 0.01, 1), 'fb.PwOk', 'fb.PwWrong', st), cc(r, 'Pl', W2 / WINCH.tl, 1, relTol(W2 / WINCH.tl, 0.01, 0.1), 'fb.PwOk', 'fb.PwWrong', st, 'Pw')]; });
    return;
  }
  const P = st.Fc * st.v * Math.cos(st.ang * DEG);
  measRows(ui.dl, [[t('m.P'), `${sgnTxt(P)} W`], ['', t('m.Pnote')]]);
  renderTable(st, ['col.F', 'col.al', 'col.P'], (r) => { const P2 = r.F * r.v * Math.cos(r.ang * DEG); return [el('td', {}, `${r.F} N · ${r.v} m/s`), el('td', {}, String(r.ang)),
    cc(r, 'P', P2, 0, relTol(P2, 0.01, 1), 'fb.WFOk', 'fb.WFWrong', st)]; });
}

/* ---------- theorem ---------- */
function buildTheorem() {
  const st = S.theorem;
  controlsBody.append(sceneSeg(st, 'theorem', ['air', 'ball', 'pulley'], () => { st.pts = []; st.rec = false; }));
  if (st.sc === 'air') {
    const n = recording(st.tau).length;
    ui.i = sl('ctl.i', 1, n - 3, 1, Math.min(st.i, n - 3), '', 0, (v) => { st.i = v; if (st.j <= v) { st.j = v + 1; ui.j.set(st.j); } refresh(); });
    ui.j = sl('ctl.j', 2, n - 2, 1, Math.min(st.j, n - 2), '', 0, (v) => { st.j = v; if (st.i >= v) { st.i = v - 1; ui.i.set(st.i); } refresh(); });
    controlsBody.append(
      seg('ctl.tau', [['0.02', 'tau.20'], ['0.04', 'tau.40']], String(st.tau), (v) => { st.tau = +v; st.pts = []; st.rec = false; st.i = 3; st.j = Math.min(10, recording(st.tau).length - 2); buildTab('theorem'); }).root,
      btnRow(createButton({ labelKey: 'ctl.release', variant: 'primary', onClick: () => { st.pts = []; st.tr = 0; st.rec = true; } })),
      ui.i.root, ui.j.root,
      btnRow(recordBtn(() => { if (st.rec || st.pts.length < n) return; st.rows.push({ sc: 'air', tau: st.tau, i: st.i, j: st.j, ...pairData(st.pts, st.tau, st.i, st.j) }); st.fb = null; refresh(); })));
  } else if (st.sc === 'ball') controlsBody.append(
    sl('ctl.v0b', 0, 10, 1, st.v0, 'm/s', 0, (v) => { st.v0 = v; st.tr = 0; refresh(); }).root,
    sl('ctl.hb', 1, 20, 1, st.h, 'm', 0, (v) => { st.h = v; st.tr = 0; refresh(); }).root,
    btnRow(startBtn(st), recordBtn(() => { st.rows.push({ sc: 'ball', v0: st.v0, h: st.h }); st.fb = null; refresh(); })));
  else controlsBody.append(
    sl('ctl.M', 50, 200, 10, st.M, 'g', 0, (v) => { st.M = v; st.tr = 0; refresh(); }).root,
    sl('ctl.mh', 10, 50, 5, st.mh, 'g', 0, (v) => { st.mh = v; st.tr = 0; refresh(); }).root,
    sl('ctl.d', 5, 25, 1, st.d, 'cm', 0, (v) => { st.d = v; st.tr = 0; refresh(); }).root,
    btnRow(startBtn(st), recordBtn(() => { st.rows.push({ sc: 'pulley', M: st.M, mh: st.mh, d: st.d }); st.fb = null; refresh(); })));
  controlsBody.append(resetBtn('theorem'));
  ui.dl = el('dl', { class: 'meas' });
  measuresBody.append(ui.dl, ...tableParts(st));
}
function updateTheorem() {
  const st = S.theorem;
  if (st.sc === 'air') {
    const n = recording(st.tau).length, done = !st.rec && st.pts.length >= n;
    if (!done) measRows(ui.dl, [[t('m.ci'), t('m.none')]]);
    else { const p = pairData(st.pts, st.tau, st.i, st.j); measRows(ui.dl, [[t('m.ci'), `${num(p.ci * 100, 2)} cm ; ${num(p.cj * 100, 2)} cm`], [t('m.dij'), qty(p.d * 100, 2, 'cm')]]); }
    renderTable(st, ['col.ij', 'col.d', 'col.vi', 'col.vj', 'col.dEk', 'col.Wd'], (r) => [
      el('td', {}, [`${r.i} → ${r.j}`, el('br'), el('small', { class: 'muted' }, `${num(r.ci * 100, 2)} ; ${num(r.cj * 100, 2)} cm`)]), el('td', {}, num(r.d * 100, 2)),
      cc(r, 'vi', r.vi, 3, relTol(r.vi, 0.01, 0.002), 'fb.viOk', 'fb.viWrong', st),
      cc(r, 'vj', r.vj, 3, relTol(r.vj, 0.01, 0.002), 'fb.viOk', 'fb.viWrong', st, 'vi'),
      cc(r, 'dEk', r.dEk, 4, relTol(r.dEk, 0.02, 0.0005), 'fb.dEkOk', 'fb.dEkWrong', st, 'vj'),
      cc(r, 'W', r.W, 4, relTol(r.W, 0.02, 0.0005), 'fb.WdOk', 'fb.WdWrong', st, 'dEk')]);
    return;
  }
  if (st.sc === 'ball') {
    const v = Math.sqrt(st.v0 ** 2 + 2 * G * st.h);
    measRows(ui.dl, [[t('m.vEnd'), qty(v, 2, 'm/s')]]);
  } else {
    const v = Math.sqrt((2 * (st.mh / 1000) * G * (st.d / 100)) / ((st.M + st.mh) / 1000));
    measRows(ui.dl, [[t('m.vEnd'), qty(v, 3, 'm/s')]]);
  }
  const ball = st.sc === 'ball';
  renderTable(st, ball ? ['col.v0', 'col.hb', 'col.v'] : ['col.Mm', 'col.dd', 'col.v'], (r) => {
    const v = ball ? Math.sqrt(r.v0 ** 2 + 2 * G * r.h) : Math.sqrt((2 * (r.mh / 1000) * G * (r.d / 100)) / ((r.M + r.mh) / 1000));
    return [el('td', {}, ball ? String(r.v0) : `${r.M} ; ${r.mh}`), el('td', {}, String(ball ? r.h : r.d)),
      cc(r, 'v', v, 3, relTol(v, 0.01, 0.003), 'fb.vOk', ball ? 'fb.vWrongBall' : 'fb.vWrongPul', st)];
  });
}

/* ---------- mechanical energy ---------- */
function buildCons() {
  const st = S.conservation;
  controlsBody.append(sceneSeg(st, 'conservation', ['fall', 'slide', 'pend', 'loop', 'ice', 'para'], () => consReset(st)));
  if (st.sc === 'fall') controlsBody.append(sl('ctl.hs', 1, 20, 1, st.h, 'm', 0, (v) => { st.h = v; consReset(st); refresh(); }).root);
  if (st.sc === 'slide') controlsBody.append(sl('ctl.hs', 1, 10, 0.1, st.hs, 'm', 1, (v) => { st.hs = v; consReset(st); refresh(); }).root);
  if (st.sc === 'slide' || st.sc === 'pend') controlsBody.append(seg('ctl.friction', [[0, 'fr.off'], [1, 'fr.on']], st.fric ? 1 : 0, (v) => { st.fric = v === '1'; consReset(st); refresh(); }).root);
  if (st.sc === 'para') controlsBody.append(seg('ctl.para', [['closed', 'para.closed'], ['open', 'para.open']], st.para, (v) => { st.para = v; consReset(st); refresh(); }).root);
  controlsBody.append(btnRow(createButton({ labelKey: 'ctl.go', variant: 'primary', onClick: () => { consReset(st); st.run = true; } }),
    recordBtn(() => {
      if (st.fric || (st.sc === 'para' && st.para === 'open')) { st.fb = { type: 'warn', key: 'm.notkept' }; refresh(); return; }
      for (const p of consPoints(st)) st.rows.push({ sc: st.sc, ...p });
      st.fb = null; refresh();
    })), resetBtn('conservation'));
  ui.dl = el('dl', { class: 'meas' });
  measuresBody.append(ui.dl, ...tableParts(st));
}
// points to calculate, with the height lost from the start
function consPoints(st) {
  switch (st.sc) {
    case 'fall': return [{ pt: 'pt.end', dh: st.h, par: `h = ${num(st.h, 0)} m` }];
    case 'slide': return [{ pt: 'pt.end', dh: st.hs, par: `h = ${num(st.hs, 1)} m` }];
    case 'pend': return [{ pt: 'pt.30', dh: PEND_L * Math.cos(30 * DEG), par: `L = ${num(0.5, 1)} m` }, { pt: 'pt.0', dh: PEND_L, par: `L = ${num(0.5, 1)} m` }];
    case 'loop': return [{ pt: 'pt.B', dh: 1, par: 'h = 1 m' }, { pt: 'pt.C', dh: 1 - LOOP.r, par: `r = 5 cm` }, { pt: 'pt.D', dh: 1 - 2 * LOOP.r, par: 'r = 5 cm' }];
    case 'ice': return [{ pt: 'pt.AB', dh: ICE_R, par: 'R = 5 m' }];
    default: return [{ pt: 'pt.20', dh: 20, par: '70 kg' }];
  }
}
function updateCons() {
  const st = S.conservation, cs = consState(st), Ek = 0.5 * cs.m * cs.v * cs.v, Ep = cs.m * G * cs.y, lost = Math.max(0, cs.em0 - Ek - Ep);
  const rows = [[t('m.v'), qty(cs.v, 2, 'm/s')], [t('m.Ekv'), qty(Ek, 2, 'J')], [t('m.Epv'), qty(Ep, 2, 'J')], [t('m.Emv'), qty(Ek + Ep, 2, 'J')]];
  if (lost > cs.em0 * 0.002) rows.push([t('m.lost'), qty(lost, 1, 'J')], ['', t('m.notkept')]); else rows.push(['', t('m.kept')]);
  if (st.sc === 'ice') rows.push([t('m.leave'), `cos θ = 2/3 (θ ≈ ${num(Math.acos(2 / 3) / DEG, 1)}°)`]);
  measRows(ui.dl, rows);
  renderTable(st, ['col.pt', 'col.vpt'], (r) => { const v = Math.sqrt(2 * G * r.dh); return [el('td', {}, [t(`sc.${r.sc}`).split(' (')[0], el('br'), el('small', { class: 'muted' }, `${t(r.pt)} · ${r.par}`)]),
    cc(r, 'v', v, 2, relTol(v, 0.01, 0.02), 'fb.vcOk', 'fb.vcWrong', st)]; });
}

/* ---------- spring and stick ---------- */
function buildOther() {
  const st = S.other;
  controlsBody.append(sceneSeg(st, 'other', ['gun', 'stick'], () => { st.th = 0; st.tw = 0; st.fall = false; }));
  if (st.sc === 'gun') controlsBody.append(
    seg('ctl.dir', [['h', 'dir.h'], ['v', 'dir.v']], st.dir, (v) => { st.dir = v; st.tr = 0; st.run = false; refresh(); }).root,
    sl('ctl.mb', 5, 50, 5, st.mb, 'g', 0, (v) => { st.mb = v; refresh(); }).root,
    sl('ctl.vout', 5, 60, 1, st.vout, 'm/s', 0, (v) => { st.vout = v; st.tr = 0; refresh(); }).root,
    btnRow(createButton({ labelKey: 'ctl.shoot', variant: 'primary', onClick: () => { st.tr = 0; st.run = true; } }), recordBtn(() => { st.rows.push({ sc: 'gun', mb: st.mb, vout: st.vout }); st.fb = null; refresh(); })));
  else {
    ui.thS = sl('ctl.thS', 0, 90, 1, Math.round(st.th / DEG), '°', 0, (v) => { st.th = v * DEG; st.fall = false; st.tw = 0; refresh(); });
    controlsBody.append(ui.thS.root, btnRow(createButton({ labelKey: 'ctl.fall', variant: 'primary', onClick: () => { if (st.th >= Math.PI / 2 - 1e-6) st.th = 0.02; st.th = Math.max(st.th, 0.02); st.tw = 0; st.fall = true; } }),
      recordBtn(() => { st.rows.push({ sc: 'stick', th: Math.round(st.th / DEG) }); st.fb = null; refresh(); })));
  }
  controlsBody.append(resetBtn('other'));
  ui.dl = el('dl', { class: 'meas' });
  measuresBody.append(ui.dl, ...tableParts(st));
}
function updateOther() {
  const st = S.other;
  if (st.sc === 'gun') {
    const E = 0.5 * (st.mb / 1000) * st.vout ** 2;
    measRows(ui.dl, [[t('m.Eel'), qty(E, 3, 'J')], [t('m.hmax'), qty(E / ((st.mb / 1000) * G), 2, 'm')]]);
    renderTable(st, ['col.mb', 'col.vout', 'col.E', 'col.hmax'], (r) => { const E2 = 0.5 * (r.mb / 1000) * r.vout ** 2, h = E2 / ((r.mb / 1000) * G); return [el('td', {}, String(r.mb)), el('td', {}, String(r.vout)),
      cc(r, 'E', E2, 3, relTol(E2, 0.01, 0.002), 'fb.EOk', 'fb.EWrong', st), cc(r, 'h', h, 2, relTol(h, 0.01, 0.01), 'fb.hOk', 'fb.hWrong', st, 'E')]; });
    return;
  }
  const Ep = STICK.M * G * (STICK.L / 2) * Math.cos(st.th);
  measRows(ui.dl, [[t('m.EpS'), qty(Math.abs(Ep) < 1e-9 ? 0 : Ep, 4, 'J')], ['', t('m.EpS0')]]);
  renderTable(st, ['col.thS', 'col.EpS'], (r) => { const E2 = STICK.M * G * (STICK.L / 2) * Math.cos(r.th * DEG); return [el('td', {}, String(r.th)),
    cc(r, 'E', Math.abs(E2) < 1e-9 ? 0 : E2, 4, relTol(E2, 0.01, 0.001), 'fb.EpSOk', 'fb.EpSWrong', st)]; });
}

/* ---------- tabs ---------- */
const BUILD = { work: buildWork, weight: buildWeight, power: buildPower, theorem: buildTheorem, conservation: buildCons, other: buildOther };
const UPDATE = { work: updateWork, weight: updateWeight, power: updatePower, theorem: updateTheorem, conservation: updateCons, other: updateOther };
function buildTab(id) {
  controlsBody.replaceChildren();
  measuresBody.replaceChildren();
  ui = {};
  tableSig = '';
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
  initialTab: 'work',
  onTab: buildTab,
});
shell.start();

if (DEBUG) window.__sim = { get S() { return S; }, recording, pairData, consState };
