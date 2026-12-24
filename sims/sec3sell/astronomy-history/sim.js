// Sec 3 SE-LH — Chapter 7: History of development of astronomy.
// The chapter is descriptive (no experiments): each tab lets the student see what an astronomer saw or proposed.
// Book note: the EN book says Newton built "the first refracting telescope"; the FR book says "télescope à réflexion",
// which is right (a reflecting telescope avoids the dispersion of colours) → the sim says "reflecting".
import strings from './strings.js';
import { initSim, DEBUG } from '../../../shared/sim-shell.js';
import { t, onLangChange, getLang } from '../../../shared/i18n.js';
import { num, qty } from '../../../shared/format.js';
import { createButton, createSegmented, createSlider, el } from '../../../shared/controls.js';
import { setupCanvas, cssVar, onThemeChange, roundRect, arrow } from '../../../shared/draw.js';
import { createLoop } from '../../../shared/loop.js';
import { label } from '../../../shared/figures.js';
import { calcCell, calcSig, calcDone } from '../../../shared/calc-cell.js';
import { SKY, PLANET_COLORS, seeded, makeStars, spaceBg, drawSun, drawPlanet, drawEarth, drawPhase, orbit, keplerPos } from '../../../shared/sky-draw.js';

const TAU = 2 * Math.PI;
const DEG = Math.PI / 180;
const W = 600;
const TABS = ['sky', 'ptolemy', 'copernicus', 'kepler', 'galileo', 'newton', 'who'];
const HEIGHTS = { sky: 400, ptolemy: 420, copernicus: 420, kepler: 420, galileo: 400, newton: 380, who: 320 };
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

/* ================================================================
   Data
   ================================================================ */
// periods of revolution in years (not in Ch.7; same values as Table 8.1 of the book, rounded)
const PER = { Mercury: 0.24, Venus: 0.62, Earth: 1, Mars: 1.88, Jupiter: 11.86, Saturn: 29.46 };
const DIST = { Mercury: 0.39, Venus: 0.72, Earth: 1, Mars: 1.52, Jupiter: 5.2, Saturn: 9.54 }; // AU
const OUTER = ['Mars', 'Jupiter', 'Saturn'];
// Jupiter's four moons seen by Galileo: period (days), radius (Jupiter radii)
const JMOONS = [[1.77, 5.9, 0.3], [3.55, 9.4, 2.1], [7.15, 15, 4.0], [16.69, 26.4, 5.3]];
// cards "who? / true or false?" (Questions 5 and 6, and the text of the chapter)
const NAMES4 = (...n) => n.map((x) => `nm.${x}`);
const CARDS = [
  { id: 'q6i', opts: NAMES4('galileo', 'brahe', 'ptolemy', 'copernicus'), a: 1 },
  { id: 'q6ii', opts: NAMES4('newton', 'brahe', 'galileo', 'kepler'), a: 2 },
  { id: 'q6iii', opts: ['sh.circular', 'sh.parabolic', 'sh.rectilinear', 'sh.elliptic'], a: 3 },
  { id: 'q6iv', opts: NAMES4('ptolemy', 'copernicus', 'kepler', 'newton'), a: 2 },
  { id: 'q6v', opts: NAMES4('newton', 'galileo', 'aristotle', 'copernicus'), a: 0 },
  { id: 'q5a', opts: ['tf.true', 'tf.false'], a: 1 },
  { id: 'q5b', opts: ['tf.true', 'tf.false'], a: 1 },
  { id: 'q5c', opts: ['tf.true', 'tf.false'], a: 0 },
  { id: 'q5d', opts: ['tf.true', 'tf.false'], a: 1 },
  { id: 'q5e', opts: ['tf.true', 'tf.false'], a: 1 },
  { id: 'almagest', opts: NAMES4('aristotle', 'ptolemy', 'copernicus', 'kepler'), a: 1 },
  { id: 'revol', opts: NAMES4('ptolemy', 'brahe', 'copernicus', 'galileo'), a: 2 },
  { id: 'uranus', opts: NAMES4('halley', 'herschel', 'leverrier', 'newton'), a: 1 },
  { id: 'neptune', opts: NAMES4('halley', 'herschel', 'leverrier', 'kepler'), a: 2 },
  { id: 'fixed', opts: NAMES4('halley', 'brahe', 'herschel', 'galileo'), a: 0 },
];

/* ---------- worksheets ---------- */
const mk = (rows) => rows.map(([key, expected, tol, pow, unit, dec]) => ({ key, expected, tol, pow, unit, dec }));
const SUN_STEPS = () => mk([['alpha', 0.5 * DEG, 0.00006, null, 'rad', 5], ['D', (150e6 * 0.5 * DEG) / 1e6, 0.01, 6, 'km', 2]]);
const JUP_STEPS = () => {
  const T = 42.5 * 3600, d = 422e6, M = (4 * Math.PI ** 2 * d ** 3) / (6.67e-11 * T * T);
  return mk([['T', T, 1, null, 's', 0], ['d', d / 1e8, 0.001, 8, 'm', 2], ['M', M / 1e27, 0.02, 27, 'kg', 2]]);
};
const SEASON_STEPS = () => mk([['spring', 186, 0.1, null, 'days', 0], ['autumn', 179, 0.1, null, 'days', 0], ['diff', 7, 0.1, null, 'days', 0]]);

/* ================================================================
   State
   ================================================================ */
function initialState(tab) {
  switch (tab) {
    case 'sky': return { mode: 'night', run: true, h: 20, t: 0, trails: false, t0: 0, gh: 9 };
    case 'ptolemy': return { planet: 'Mars', ratio: 0.66, k: 1.88, t: 0, run: true, speed: 0.25, hist: [], showPath: true };
    case 'copernicus': return { planet: 'Mars', t: 0, run: true, speed: 0.25, hist: [] };
    case 'kepler': return { mode: 'ellipse', L: 10, c: 3, phi: 0, run: true, rows: [], fb: null, e: 0.5, M: 0, body: 'any', es: 'real', day: 80, work: SEASON_STEPS() };
    case 'galileo': return { mode: 'moon', scope: true, model: 'copernicus', t: 0.1, run: false, day: 0, notes: [] };
    case 'newton': return { mode: 'gravity', m1: 1, m2: 1, d: 2, rows: [], fb: null, sun: SUN_STEPS(), jup: JUP_STEPS(), io: 0 };
    default: return { deck: shuffle(CARDS.map((_, i) => i)), i: 0, picked: null, ok: 0, total: 0 };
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
const view = setupCanvas(canvas, { width: W, height: 400, maxHeightVh: () => (window.innerWidth < 880 ? 50 : 76), onResize: () => requestDraw() });
function requestDraw() {
  if (drawQueued) return;
  drawQueued = true;
  requestAnimationFrame(() => { drawQueued = false; draw(); });
}
onThemeChange(() => requestDraw());

const STARS_NIGHT = (() => {
  const r = seeded(11);
  return Array.from({ length: 230 }, () => ({ r: 14 + Math.sqrt(r()) * 430, a: r() * TAU, m: r() }));
})();
// two constellations (polar coordinates around the pole star): a "dipper" and a "W"
const CONST = [
  [[150, 0.3], [170, 0.42], [185, 0.55], [205, 0.62], [212, 0.78], [245, 0.74], [240, 0.58]],
  [[120, 3.4], [140, 3.6], [118, 3.75], [140, 3.95], [122, 4.12]],
];
const STARS_BG = makeStars(120, 600, 420, 5);
const STARS_DENSE = makeStars(900, 300, 300, 9);

function apparentLon(xp, yp, xe, ye) { return Math.atan2(-(yp - ye), xp - xe); }
function pushHist(st, lon) {
  const h = st.hist;
  if (h.length) {
    let l = lon; const prev = h[h.length - 1].lon;
    while (l - prev > Math.PI) l -= TAU;
    while (l - prev < -Math.PI) l += TAU;
    h.push({ t: st.t, lon: l });
  } else h.push({ t: st.t, lon });
  while (h.length && st.t - h[0].t > 4) h.shift();
}
function ptolemyPos(st, t) {
  const T = PER[st.planet], R = 1, td = (TAU * t) / T, te = td * st.k;
  return { cx: R * Math.cos(td), cy: R * Math.sin(td), x: R * Math.cos(td) + st.ratio * Math.cos(te), y: R * Math.sin(td) + st.ratio * Math.sin(te) };
}
const helio = (p, t) => { const a = (TAU * t) / PER[p] + (p === 'Earth' ? 0 : 1.1 + p.length); return { x: DIST[p] * Math.cos(a), y: DIST[p] * Math.sin(a) }; };

const loop = createLoop({
  step(dt) {
    now += dt;
    if (!shell) return false;
    const st = S[shell.tab];
    switch (shell.tab) {
      case 'sky': if (st.run) { if (st.mode === 'night') st.t += dt; else { st.gh += dt * 0.5; if (st.gh > 18) st.gh = 6; } } break;
      case 'ptolemy': if (st.run) { st.t += dt * st.speed; const p = ptolemyPos(st, st.t); pushHist(st, Math.atan2(-p.y, p.x)); } break;
      case 'copernicus': if (st.run) { st.t += dt * st.speed; const p = helio(st.planet, st.t), e = helio('Earth', st.t); pushHist(st, apparentLon(p.x, -p.y, e.x, -e.y)); } break;
      case 'kepler':
        if (st.run) {
          if (st.mode === 'ellipse') { st.phi = Math.min(TAU, st.phi + dt * 0.8); if (st.phi >= TAU) st.run = false; }
          else if (st.mode === 'laws') st.M = (st.M + dt * (TAU / 8)) % TAU;
          else { st.day += dt * 30; if (st.day >= 365) st.day -= 365; }
        }
        break;
      case 'galileo': if (st.run) { if (st.mode === 'venus') st.t += dt * 0.15; else if (st.mode === 'jupiter') { st.day += dt * 0.5; if (st.day > 30) st.day = 0; } } break;
      case 'newton': st.io += dt; break;
      default: break;
    }
    return true;
  },
  render() { draw(); updateMeasures(); },
});

/* ================================================================
   Drawing helpers
   ================================================================ */
const sl = (ctx, s, x, y, o = {}) => label(ctx, s, x, y, { size: 12, weight: 700, color: SKY.text, halo: false, ...o });
function note(ctx, s, x, y, o = {}) { label(ctx, s, x, y, { size: 12, weight: 600, color: cssVar('--muted'), ...o }); }
function wrap(ctx, text, x, y, maxW, lh, o = {}) {
  ctx.save(); ctx.font = `${o.weight || 700} ${o.size || 15}px system-ui, sans-serif`;
  const words = String(text).split(' '); const lines = []; let line = '';
  for (const w of words) { const tst = line ? `${line} ${w}` : w; if (ctx.measureText(tst).width > maxW && line) { lines.push(line); line = w; } else line = tst; }
  if (line) lines.push(line);
  ctx.restore();
  lines.forEach((l, i) => label(ctx, l, x, y + i * lh - ((lines.length - 1) * lh) / 2, { size: o.size || 15, weight: o.weight || 700, color: o.color }));
}
// longitude–time graph "seen from Earth" (retrograde parts in red)
function lonPlot(ctx, x, y, w, h, hist, tNow) {
  ctx.fillStyle = 'rgba(255,255,255,0.06)'; roundRect(ctx, x, y, w, h, 8); ctx.fill();
  sl(ctx, t('pl.title'), x + w / 2, y - 26, { size: 12 });
  sl(ctx, t('pl.sub'), x + w / 2, y - 11, { size: 10, weight: 600, color: SKY.muted });
  if (hist.length < 2) return;
  let lo = Infinity, hi = -Infinity;
  for (const p of hist) { lo = Math.min(lo, p.lon); hi = Math.max(hi, p.lon); }
  if (hi - lo < 0.3) { const m = (hi + lo) / 2; lo = m - 0.15; hi = m + 0.15; }
  const X = (tt) => x + 6 + ((tt - (tNow - 4)) / 4) * (w - 12);
  const Y = (l) => y + h - 8 - ((l - lo) / (hi - lo)) * (h - 16);
  ctx.lineWidth = 2.5;
  for (let i = 1; i < hist.length; i++) {
    const a = hist[i - 1], b = hist[i];
    ctx.strokeStyle = b.lon < a.lon ? '#ff6b6b' : SKY.line;
    ctx.beginPath(); ctx.moveTo(X(a.t), Y(a.lon)); ctx.lineTo(X(b.t), Y(b.lon)); ctx.stroke();
  }
  sl(ctx, t('pl.time'), x + w - 4, y + h + 12, { size: 10, align: 'right', color: SKY.muted });
  ctx.save(); ctx.translate(x - 8, y + h / 2); ctx.rotate(-Math.PI / 2); sl(ctx, t('pl.dir'), 0, 0, { size: 10, color: SKY.muted }); ctx.restore();
}
function isRetro(hist) { if (hist.length < 3) return false; const a = hist[hist.length - 3], b = hist[hist.length - 1]; return b.lon < a.lon; }

function draw() {
  if (!shell) return;
  const tab = shell.tab;
  if (view.height !== HEIGHTS[tab]) view.setLogicalSize(W, HEIGHTS[tab]);
  const ctx = view.begin();
  ctx.fillStyle = cssVar('--scene-bg');
  roundRect(ctx, 0, 0, W, HEIGHTS[tab], 14);
  ctx.fill();
  ({ sky: drawSky, ptolemy: drawPtolemy, copernicus: drawCopernicus, kepler: drawKepler, galileo: drawGalileo, newton: drawNewton, who: drawWho })[tab](ctx, S[tab]);
}

/* ---------- Tab 1: the sky of the ancients ---------- */
const POLE = { x: 300, y: 120 }, HORIZON = 330;
function drawSky(ctx, st) {
  if (st.mode === 'gnomon') { drawGnomon(ctx, st); return; }
  spaceBg(ctx, 0, 0, W, HEIGHTS.sky, [], 14);
  const rot = (-TAU * (st.h + st.t)) / 24;
  ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, HORIZON); ctx.clip();
  const pos = (r, a) => ({ x: POLE.x + r * Math.cos(a + rot), y: POLE.y + r * Math.sin(a + rot) });
  if (st.trails) {
    const da = (-TAU * (st.t - st.t0)) / 24;
    ctx.strokeStyle = 'rgba(200,215,255,0.35)'; ctx.lineWidth = 1;
    for (const s of STARS_NIGHT) { const a1 = s.a + rot; ctx.beginPath(); ctx.arc(POLE.x, POLE.y, s.r, a1, a1 - da, false); ctx.stroke(); }
  }
  for (const s of STARS_NIGHT) { const p = pos(s.r, s.a); ctx.fillStyle = `rgba(255,255,255,${0.4 + 0.6 * s.m})`; ctx.beginPath(); ctx.arc(p.x, p.y, 0.6 + s.m * 1.2, 0, TAU); ctx.fill(); }
  ctx.strokeStyle = 'rgba(140,180,255,0.55)'; ctx.lineWidth = 1.2;
  for (const c of CONST) {
    ctx.beginPath(); c.forEach(([r, a], i) => { const p = pos(r, a); if (i) ctx.lineTo(p.x, p.y); else ctx.moveTo(p.x, p.y); }); ctx.stroke();
    for (const [r, a] of c) { const p = pos(r, a); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(p.x, p.y, 2.4, 0, TAU); ctx.fill(); }
  }
  const p0 = pos(CONST[0][3][0], CONST[0][3][1]);
  sl(ctx, t('sky.constellation'), p0.x, p0.y - 16, { size: 11, color: '#9cc0ff' });
  // the wandering star: moves slowly among the fixed stars from one night to the next
  const pa = 2.2 - (st.t / 24) * 0.06, pp = pos(205, pa);
  ctx.fillStyle = '#ffd27a'; ctx.beginPath(); ctx.arc(pp.x, pp.y, 4, 0, TAU); ctx.fill();
  sl(ctx, t('sky.planet'), pp.x + 8, pp.y - 10, { size: 11, align: 'left', color: '#ffd27a' });
  ctx.restore();
  // pole star
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(POLE.x, POLE.y, 4, 0, TAU); ctx.fill();
  sl(ctx, t('sky.pole'), POLE.x + 10, POLE.y - 10, { size: 11, align: 'left' });
  // ground
  ctx.fillStyle = '#10201a'; ctx.beginPath(); ctx.moveTo(0, HORIZON);
  for (let x = 0; x <= W; x += 20) ctx.lineTo(x, HORIZON - 6 * Math.sin(x * 0.03) - 4 * Math.sin(x * 0.11));
  ctx.lineTo(W, HEIGHTS.sky); ctx.lineTo(0, HEIGHTS.sky); ctx.closePath(); ctx.fill();
  sl(ctx, t('sky.north'), POLE.x, HORIZON + 22, { size: 12 });
  const hour = (st.h + st.t) % 24;
  sl(ctx, t('sky.clock', { h: String(Math.floor(hour)).padStart(2, '0'), m: String(Math.floor((hour % 1) * 60)).padStart(2, '0'), n: Math.floor(st.t / 24) + 1 }), 16, 20, { align: 'left' });
}
function sunAlt(h) { return 70 * Math.sin((Math.PI * (h - 6)) / 12); } // degrees (illustrative, summer in Lebanon)
function drawGnomon(ctx, st) {
  const h = st.gh, alt = Math.max(0, sunAlt(h)), up = alt > 3;
  const g = ctx.createLinearGradient(0, 0, 0, 300);
  g.addColorStop(0, up ? '#8cc7f2' : '#24385c'); g.addColorStop(1, up ? '#d9eefc' : '#3a4f73');
  ctx.fillStyle = g; roundRect(ctx, 0, 0, W, 300, 14); ctx.fill();
  ctx.fillStyle = cssVar('--scene-bg'); ctx.fillRect(0, 286, W, 20);
  // side view (left): the Sun on its arc, the stick and its shadow
  const gx = 150, gy = 270, H = 70;
  ctx.fillStyle = '#c9b27c'; ctx.fillRect(10, gy, 280, 14);
  ctx.strokeStyle = SKY.orbit; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.arc(gx, gy, 130, Math.PI, TAU); ctx.stroke(); ctx.setLineDash([]);
  const sx = gx - 130 * Math.cos(alt * DEG), sy = gy - 130 * Math.sin(alt * DEG);
  if (up) drawSun(ctx, h < 12 ? sx : 2 * gx - sx, sy, 11);
  const L = up ? Math.min(140, H / Math.tan(alt * DEG)) : 0;
  const dir = h < 12 ? 1 : -1;
  ctx.fillStyle = 'rgba(40,40,40,0.55)'; ctx.fillRect(dir > 0 ? gx : gx - L, gy + 1, L, 6);
  ctx.fillStyle = '#5b3a1e'; ctx.fillRect(gx - 3, gy - H, 6, H);
  if (up) { ctx.strokeStyle = 'rgba(255,200,60,0.7)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(h < 12 ? sx : 2 * gx - sx, sy); ctx.lineTo(gx + dir * L, gy); ctx.stroke(); }
  label(ctx, t('gn.side'), 150, 16, { size: 12, weight: 800 });
  label(ctx, t('gn.stick'), gx + 8, gy - H + 6, { size: 11, weight: 700, align: 'left' });
  // top view (right): the shadow turns and the hours are marked
  const cx = 450, cy = 160;
  ctx.fillStyle = '#e8dcbc'; ctx.beginPath(); ctx.arc(cx, cy, 120, 0, TAU); ctx.fill();
  ctx.strokeStyle = cssVar('--border'); ctx.lineWidth = 1; ctx.stroke();
  const tip = (hh) => { const a = sunAlt(hh); if (a <= 3) return null; const len = Math.min(112, 48 / Math.tan(a * DEG)); const az = (90 + 15 * (hh - 6)) * DEG; return { x: cx - len * Math.sin(az), y: cy + len * Math.cos(az) }; };
  for (let hh = 7; hh <= 17; hh++) { const p = tip(hh); if (!p) continue; ctx.fillStyle = '#5b3a1e'; ctx.beginPath(); ctx.arc(p.x, p.y, 2.5, 0, TAU); ctx.fill(); if (hh <= 9 || hh >= 15 || hh === 12) label(ctx, String(hh), p.x, p.y - 10, { size: 10, weight: 700 }); }
  const p = tip(h);
  if (p) { ctx.strokeStyle = 'rgba(40,40,40,0.7)'; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(p.x, p.y); ctx.stroke(); ctx.lineCap = 'butt'; }
  ctx.fillStyle = '#5b3a1e'; ctx.beginPath(); ctx.arc(cx, cy, 5, 0, TAU); ctx.fill();
  label(ctx, t('gn.N'), cx, cy - 132, { size: 12, weight: 800 }); label(ctx, t('gn.S'), cx, cy + 134, { size: 12, weight: 800 });
  label(ctx, t('gn.E'), cx + 132, cy, { size: 12, weight: 800 }); label(ctx, t('gn.W'), cx - 132, cy, { size: 12, weight: 800 });
  label(ctx, t('gn.top'), cx, 16, { size: 12, weight: 800 });
  const hh = Math.floor(h), mm = Math.round((h % 1) * 60) % 60;
  label(ctx, t('gn.clock', { h: String(hh).padStart(2, '0'), m: String(mm).padStart(2, '0') }), 300, 318, { size: 14, weight: 800 });
  note(ctx, t('gn.note'), 300, 346, { size: 11 });
}

/* ---------- Tab 2: Ptolemy ---------- */
const PT = { x: 200, y: 212, R: 112 };
function drawPtolemy(ctx, st) {
  spaceBg(ctx, 0, 0, W, HEIGHTS.ptolemy, STARS_BG, 14);
  const { x: ox, y: oy, R } = PT;
  // sphere of the fixed stars
  ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.setLineDash([2, 5]); ctx.beginPath(); ctx.arc(ox, oy, 198, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
  sl(ctx, t('pt.sphere'), ox, oy - 186, { size: 10, color: SKY.muted });
  // Moon and Sun on circles around the Earth
  orbit(ctx, ox, oy, 26); orbit(ctx, ox, oy, 70);
  const am = (TAU * st.t * 365.25) / 27.3, as = TAU * st.t;
  drawPhase(ctx, ox + 26 * Math.cos(am), oy - 26 * Math.sin(am), 4, 0, 0, '#ddd', '#ddd');
  drawSun(ctx, ox + 70 * Math.cos(as), oy - 70 * Math.sin(as), 8);
  // deferent and epicycle
  orbit(ctx, ox, oy, R, R, 'rgba(255,209,102,0.55)');
  const p = ptolemyPos(st, st.t);
  const cx = ox + R * p.cx, cy = oy - R * p.cy;
  ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.arc(cx, cy, 2.5, 0, TAU); ctx.fill();
  orbit(ctx, cx, cy, R * st.ratio, R * st.ratio, 'rgba(120,200,255,0.7)');
  if (st.showPath) {
    ctx.strokeStyle = 'rgba(255,140,120,0.75)'; ctx.lineWidth = 1.3; ctx.beginPath();
    for (let k = 0; k <= 600; k++) { const tt = st.t - (k / 600) * Math.min(PER[st.planet], 12); const q = ptolemyPos(st, tt); const X = ox + R * q.x, Y = oy - R * q.y; if (k) ctx.lineTo(X, Y); else ctx.moveTo(X, Y); }
    ctx.stroke();
  }
  const px = ox + R * p.x, py = oy - R * p.y;
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.setLineDash([3, 4]); ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(px, py); ctx.stroke(); ctx.setLineDash([]);
  drawPlanet(ctx, px, py, 6, PLANET_COLORS[st.planet], { ring: st.planet === 'Saturn' });
  sl(ctx, t(`pn.${st.planet}`), px + 10, py - 10, { size: 11, align: 'left' });
  drawEarth(ctx, ox, oy, 9);
  // legend
  sl(ctx, t('pt.deferent'), 14, 376, { size: 11, align: 'left', color: '#ffd166' });
  sl(ctx, t('pt.epicycle'), 14, 394, { size: 11, align: 'left', color: '#78c8ff' });
  sl(ctx, t('pt.path'), 14, 412, { size: 11, align: 'left', color: '#ff8c78' });
  lonPlot(ctx, 420, 70, 165, 250, st.hist, st.t);
  sl(ctx, t(isRetro(st.hist) ? 'pl.retro' : 'pl.direct'), 502, 346, { size: 11, color: isRetro(st.hist) ? '#ff6b6b' : SKY.line });
}

/* ---------- Tab 3: Copernicus ---------- */
const CP = { x: 205, y: 212 };
const rpx = (a) => 20 + 53 * Math.sqrt(a);
function drawCopernicus(ctx, st) {
  spaceBg(ctx, 0, 0, W, HEIGHTS.copernicus, STARS_BG, 14);
  const { x: ox, y: oy } = CP;
  ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.setLineDash([2, 5]); ctx.beginPath(); ctx.arc(ox, oy, 200, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
  sl(ctx, t('pt.sphere'), ox, oy - 190, { size: 10, color: SKY.muted });
  drawSun(ctx, ox, oy, 10);
  const scr = (p, name) => { const r = rpx(DIST[name]) / DIST[name]; return { x: ox + p.x * r, y: oy - p.y * r }; };
  const E = scr(helio('Earth', st.t), 'Earth');
  for (const name of Object.keys(PER)) {
    orbit(ctx, ox, oy, rpx(DIST[name]), rpx(DIST[name]), name === st.planet || name === 'Earth' ? 'rgba(255,209,102,0.5)' : SKY.orbit);
    const q = scr(helio(name, st.t), name);
    if (name === 'Earth') drawEarth(ctx, q.x, q.y, 6); else drawPlanet(ctx, q.x, q.y, name === 'Jupiter' || name === 'Saturn' ? 6 : 4, PLANET_COLORS[name], { ring: name === 'Saturn', lx: ox, ly: oy });
    if (name === 'Earth' || name === st.planet || name === 'Jupiter' || name === 'Saturn') sl(ctx, t(`pn.${name}`), q.x + 8, q.y - 9, { size: 10, align: 'left' });
  }
  // line of sight from the Earth through the planet to the fixed stars
  const P = scr(helio(st.planet, st.t), st.planet);
  const dx = P.x - E.x, dy = P.y - E.y, d = Math.hypot(dx, dy) || 1;
  ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.setLineDash([4, 4]); ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(E.x, E.y); ctx.lineTo(E.x + (dx / d) * 420, E.y + (dy / d) * 420); ctx.stroke(); ctx.setLineDash([]);
  sl(ctx, t('cp.sight'), 14, 404, { size: 11, align: 'left', color: SKY.muted });
  lonPlot(ctx, 420, 70, 165, 250, st.hist, st.t);
  sl(ctx, t(isRetro(st.hist) ? 'pl.retro' : 'pl.direct'), 502, 346, { size: 11, color: isRetro(st.hist) ? '#ff6b6b' : SKY.line });
  if (isRetro(st.hist)) sl(ctx, t('cp.overtake'), 502, 366, { size: 10, weight: 600, color: SKY.muted });
}

/* ---------- Tab 4: Kepler ---------- */
const CM = 22; // pixels per cm (string and pins)
function drawKepler(ctx, st) {
  if (st.mode === 'ellipse') return drawEllipse(ctx, st);
  spaceBg(ctx, 0, 0, W, HEIGHTS.kepler, STARS_BG, 14);
  if (st.mode === 'laws') return drawLaws(ctx, st);
  return drawSeasons(ctx, st);
}
function ellipsePoint(st, phi) { const a = (st.L / 2) * CM, c = (st.c / 2) * CM, b = Math.sqrt(Math.max(0, a * a - c * c)); return { x: 300 + a * Math.cos(phi), y: 200 - b * Math.sin(phi), a, b, c }; }
function drawEllipse(ctx, st) {
  // board, two pins, a loop of string and a pencil
  ctx.fillStyle = '#f4efe2'; roundRect(ctx, 20, 20, 560, 340, 10); ctx.fill();
  const { a, c } = ellipsePoint(st, 0);
  ctx.strokeStyle = '#2a63b8'; ctx.lineWidth = 2.5; ctx.beginPath();
  for (let k = 0; k <= 200; k++) { const q = ellipsePoint(st, (k / 200) * st.phi); if (k) ctx.lineTo(q.x, q.y); else ctx.moveTo(q.x, q.y); }
  ctx.stroke();
  const P = ellipsePoint(st, st.phi), F = { x: 300 - c, y: 200 }, F2 = { x: 300 + c, y: 200 };
  ctx.strokeStyle = '#b5651d'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(F.x, F.y); ctx.lineTo(P.x, P.y); ctx.lineTo(F2.x, F2.y); ctx.stroke();
  for (const [q, n] of [[F, 'F'], [F2, 'F′']]) { ctx.fillStyle = '#444'; ctx.beginPath(); ctx.arc(q.x, q.y, 4, 0, TAU); ctx.fill(); label(ctx, n, q.x, q.y + 16, { size: 13, weight: 800 }); }
  ctx.fillStyle = '#e0b030'; ctx.beginPath(); ctx.arc(P.x, P.y, 5, 0, TAU); ctx.fill();
  label(ctx, 'P', P.x + 12, P.y - 10, { size: 13, weight: 800 });
  const PF = Math.hypot(P.x - F.x, P.y - F.y) / CM, PF2 = Math.hypot(P.x - F2.x, P.y - F2.y) / CM;
  label(ctx, `PF = ${num(PF, 1)} cm`, 40, 336, { size: 13, weight: 800, align: 'left', color: '#b5651d' });
  label(ctx, `PF′ = ${num(PF2, 1)} cm`, 200, 336, { size: 13, weight: 800, align: 'left', color: '#b5651d' });
  label(ctx, t('el.rule'), 560, 336, { size: 12, weight: 700, align: 'right' });
  note(ctx, st.c === 0 ? t('el.circle') : t('el.scale'), 300, 40, { size: 11 });
  if (a < 0) return;
}
function drawLaws(ctx, st) {
  const earth = st.body === 'earth', e = earth ? 0.02 : st.e, a = 175, b = a * Math.sqrt(1 - e * e);
  const sx = 300 + a * e * (earth ? 0 : 0.6), sy = 205;
  const cxE = sx - a * e;
  orbit(ctx, cxE, sy, a, b);
  // positions at equal time intervals (1/24 of the period)
  for (let k = 0; k < 24; k++) { const q = keplerPos(a, e, (k * TAU) / 24); ctx.fillStyle = 'rgba(255,209,102,0.85)'; ctx.beginPath(); ctx.arc(sx + q.x, sy - q.y, 2.5, 0, TAU); ctx.fill(); }
  drawSun(ctx, sx, sy, 12);
  const q = keplerPos(a, e, st.M), x = sx + q.x, y = sy - q.y;
  const v = Math.sqrt(Math.max(0, (2 * a) / q.r - 1)); // speed / speed on a circle of radius a
  const q2 = keplerPos(a, e, st.M + 0.01), vx = q2.x - q.x, vy = -(q2.y - q.y), vn = Math.hypot(vx, vy) || 1;
  ctx.strokeStyle = '#7fe08a'; ctx.fillStyle = '#7fe08a'; ctx.lineWidth = 2.5; arrow(ctx, x, y, x + (vx / vn) * 40 * v, y + (vy / vn) * 40 * v, 8);
  ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.setLineDash([3, 4]); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(x, y); ctx.stroke(); ctx.setLineDash([]);
  if (earth) drawEarth(ctx, x, y, 7); else drawPlanet(ctx, x, y, 7, PLANET_COLORS.Mars, { lx: sx, ly: sy });
  sl(ctx, t('kp.dots'), 14, 404, { size: 11, align: 'left', color: '#ffd166' });
  sl(ctx, t('kp.speed'), 586, 404, { size: 11, align: 'right', color: '#7fe08a' });
  if (earth) {
    sl(ctx, t('kp.peri'), sx + a * (1 - e) + 4, sy + 30, { size: 11, align: 'right' });
    sl(ctx, t('kp.aph'), sx - a * (1 + e) - 4, sy + 30, { size: 11, align: 'left' });
    sl(ctx, t('kp.exag'), 300, 22, { size: 11, color: SKY.muted });
  } else if (e > 0) { sl(ctx, t('kp.near'), sx + a * (1 - e), sy - 26, { size: 11, align: 'right' }); sl(ctx, t('kp.far'), sx - a * (1 + e) + 4, sy - 26, { size: 11, align: 'left' }); }
}
// seasons (Question 15): the Earth on its ellipse, perihelion about 3 January, equinoxes 21 March and 23 September
const DAY_EQ1 = 79.5; // 21 March
function earthOrbit(e) {
  const M = (d) => (TAU * (d - 2.5)) / 365.25;
  const nu = (d) => { const q = keplerPos(1, e, M(d)); return Math.atan2(q.y, q.x); };
  const w = Math.PI - nu(DAY_EQ1); // heliocentric longitude of the Earth = π at the March equinox
  const lon = (d) => nu(d) + w;
  // day of the September equinox: longitude = 2π (search)
  let d2 = DAY_EQ1 + 150;
  for (let d = DAY_EQ1 + 120; d < DAY_EQ1 + 250; d += 0.05) { const L = ((lon(d) % TAU) + TAU) % TAU; if (L < 0.01 || L > TAU - 0.01) { d2 = d; break; } }
  return { M, w, lon, d2 };
}
function drawSeasons(ctx, st) {
  const eReal = 0.0167, e = st.es === 'real' ? eReal : 0.3, a = e > 0.1 ? 128 : 160, sx = 300, sy = 212;
  const o = earthOrbit(e), w = o.w;
  const toScr = (d) => { const q = keplerPos(a, e, o.M(d)); const c = Math.cos(w), s = Math.sin(w); return { x: sx + q.x * c - q.y * s, y: sy - (q.x * s + q.y * c) }; };
  // the two halves of the orbit, cut by the line of the equinoxes (through the Sun)
  const arc = (d1, d2, color) => { ctx.strokeStyle = color; ctx.lineWidth = 4; ctx.beginPath(); for (let d = d1; d <= d2; d += 1) { const p = toScr(d); if (d === d1) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y); } const p = toScr(d2); ctx.lineTo(p.x, p.y); ctx.stroke(); };
  arc(DAY_EQ1, o.d2, 'rgba(255,170,60,0.9)');
  arc(o.d2, DAY_EQ1 + 365.25, 'rgba(110,170,255,0.9)');
  ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.setLineDash([5, 4]); ctx.lineWidth = 1;
  const A = toScr(DAY_EQ1), B = toScr(o.d2);
  ctx.beginPath(); ctx.moveTo(A.x, A.y); ctx.lineTo(B.x, B.y); ctx.stroke(); ctx.setLineDash([]);
  drawSun(ctx, sx, sy, 12);
  sl(ctx, t('ss.mar'), A.x, A.y + 18, { size: 11 }); sl(ctx, t('ss.sep'), B.x, B.y - 16, { size: 11 });
  const pj = toScr(2.5), ap = toScr(185);
  sl(ctx, t('ss.peri'), pj.x, pj.y + (pj.y > sy ? 18 : -18), { size: 11 });
  sl(ctx, t('ss.aph'), ap.x, ap.y + (ap.y > sy ? 18 : -18), { size: 11 });
  const E = toScr(st.day);
  drawEarth(ctx, E.x, E.y, 8);
  sl(ctx, dateText(st.day), E.x + 12, E.y - 12, { size: 12, align: 'left' });
  sl(ctx, t('ss.half1', { n: num(o.d2 - DAY_EQ1, 1) }), 14, 20, { size: 11, align: 'left', color: '#ffaa3c' });
  sl(ctx, t('ss.half2', { n: num(365.25 - (o.d2 - DAY_EQ1), 1) }), 14, 38, { size: 11, align: 'left', color: '#6eaaff' });
  if (e > 0.1) sl(ctx, t('ss.exag'), 586, 404, { size: 11, align: 'right', color: SKY.muted });
}
function dateText(day) {
  const dt = new Date(Date.UTC(2026, 0, 1) + Math.floor(day) * 86400000);
  return dt.toLocaleDateString(getLang() === 'fr' ? 'fr-FR' : 'en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' });
}

/* ---------- Tab 5: Galileo's telescope ---------- */
const TV = { x: 430, y: 200, r: 150 };
function telescopeFrame(ctx, inner) {
  ctx.save();
  ctx.fillStyle = '#05070d'; ctx.beginPath(); ctx.arc(TV.x, TV.y, TV.r, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.arc(TV.x, TV.y, TV.r, 0, TAU); ctx.clip();
  inner();
  ctx.restore();
  ctx.strokeStyle = '#555'; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(TV.x, TV.y, TV.r, 0, TAU); ctx.stroke();
}
const CRATERS = (() => { const r = seeded(3); return Array.from({ length: 46 }, () => ({ a: r() * TAU, d: Math.sqrt(r()) * 0.92, s: 0.03 + r() * 0.12 })); })();
function moonDisc(ctx, x, y, R, detail) {
  ctx.save();
  ctx.fillStyle = '#d9d6cc'; ctx.beginPath(); ctx.arc(x, y, R, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.arc(x, y, R, 0, TAU); ctx.clip();
  ctx.fillStyle = 'rgba(120,120,115,0.35)';
  ctx.beginPath(); ctx.ellipse(x - R * 0.25, y - R * 0.2, R * 0.35, R * 0.25, 0.4, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.ellipse(x + R * 0.2, y + R * 0.25, R * 0.3, R * 0.2, -0.2, 0, TAU); ctx.fill();
  if (detail) for (const c of CRATERS) {
    const cx = x + Math.cos(c.a) * c.d * R, cy = y + Math.sin(c.a) * c.d * R, cr = c.s * R;
    ctx.strokeStyle = 'rgba(90,90,85,0.6)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(cx, cy, cr, 0, TAU); ctx.stroke();
    ctx.fillStyle = 'rgba(80,80,75,0.25)'; ctx.beginPath(); ctx.arc(cx + cr * 0.2, cy + cr * 0.2, cr * 0.8, 0, TAU); ctx.fill();
  }
  // night side (first quarter + a little): terminator with mountain peaks lit beyond it
  ctx.fillStyle = 'rgba(10,12,20,0.92)'; ctx.beginPath(); ctx.moveTo(x - R * 0.15, y - R);
  for (let k = 0; k <= 40; k++) { const yy = y - R + (2 * R * k) / 40; ctx.lineTo(x - R * 0.15 + (detail ? 4 * Math.sin(k * 1.7) : 0), yy); }
  ctx.lineTo(x - R - 2, y + R); ctx.lineTo(x - R - 2, y - R); ctx.closePath(); ctx.fill();
  if (detail) { ctx.fillStyle = '#e9e5da'; for (let k = 0; k < 6; k++) { ctx.beginPath(); ctx.arc(x - R * 0.24 - (k % 3) * 5, y - R * 0.6 + k * R * 0.22, 2, 0, TAU); ctx.fill(); } }
  ctx.restore();
}
function venusState(st) {
  const tv = st.t;
  if (st.model === 'copernicus') {
    const v = { x: 0.72 * Math.cos(TAU * tv / 0.615), y: 0.72 * Math.sin(TAU * tv / 0.615) }, e = { x: Math.cos(TAU * tv), y: Math.sin(TAU * tv) }, s = { x: 0, y: 0 };
    return { v, e, s };
  }
  // Ptolemy: the Earth at the centre; the centre of Venus' epicycle stays on the line Earth–Sun
  const e = { x: 0, y: 0 }, sa = TAU * tv, s = { x: Math.cos(sa), y: Math.sin(sa) };
  const c = { x: 0.62 * s.x, y: 0.62 * s.y }, va = TAU * tv / 0.6 * 1.6;
  return { v: { x: c.x + 0.24 * Math.cos(va), y: c.y + 0.24 * Math.sin(va) }, e, s, c };
}
function venusPhase(st) {
  const { v, e, s } = venusState(st);
  const toS = Math.atan2(s.y - v.y, s.x - v.x), toE = Math.atan2(e.y - v.y, e.x - v.x);
  let ph = Math.abs(toS - toE); if (ph > Math.PI) ph = TAU - ph;
  return { ph, dist: Math.hypot(v.x - e.x, v.y - e.y), v, e, s };
}
function drawGalileo(ctx, st) {
  spaceBg(ctx, 0, 0, W, HEIGHTS.galileo, STARS_BG, 14);
  const L = { x: 135, y: 200 };
  if (st.mode === 'moon') {
    sl(ctx, t('gl.naked'), L.x, 60, { size: 12 });
    moonDisc(ctx, L.x, 150, 18, false);
    sl(ctx, t('gl.moonNaked'), L.x, 200, { size: 11, weight: 600, color: SKY.muted });
    telescopeFrame(ctx, () => moonDisc(ctx, TV.x, TV.y, st.scope ? 125 : 18, st.scope));
    sl(ctx, t('gl.moonScope'), TV.x, 380, { size: 12 });
  } else if (st.mode === 'venus') {
    const { ph, dist, v, e, s } = venusPhase(st);
    const sc = 75, o = st.model === 'copernicus' ? { x: L.x, y: 200 } : { x: L.x, y: 200 };
    const P = (q) => ({ x: o.x + q.x * sc, y: o.y - q.y * sc });
    if (st.model === 'copernicus') { orbit(ctx, o.x, o.y, 0.72 * sc); orbit(ctx, o.x, o.y, sc); }
    else { orbit(ctx, o.x, o.y, sc); const { c } = venusState(st); const C = P(c); orbit(ctx, C.x, C.y, 0.24 * sc, 0.24 * sc, 'rgba(120,200,255,0.7)'); orbit(ctx, o.x, o.y, 0.62 * sc, 0.62 * sc, 'rgba(255,209,102,0.4)'); }
    const S2 = P(s), V2 = P(v), E2 = P(e);
    drawSun(ctx, S2.x, S2.y, 9);
    drawPlanet(ctx, V2.x, V2.y, 4, PLANET_COLORS.Venus, { lx: S2.x, ly: S2.y });
    drawEarth(ctx, E2.x, E2.y, 5);
    ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.moveTo(E2.x, E2.y); ctx.lineTo(V2.x, V2.y); ctx.stroke(); ctx.setLineDash([]);
    sl(ctx, t(`gl.model.${st.model}`), 14, 24, { size: 11, align: 'left' });
    sl(ctx, t('pn.Venus'), V2.x + 8, V2.y - 8, { size: 10, align: 'left' });
    // in the telescope: phase and apparent size (∝ 1 / distance)
    // lit side in the telescope: towards the Sun as seen from the Earth (left or right)
    const rel = (((Math.atan2(s.y - e.y, s.x - e.x) - Math.atan2(v.y - e.y, v.x - e.x)) % TAU) + TAU) % TAU;
    const R = Math.min(70, 20 / dist), sunDir = rel > Math.PI ? 0 : Math.PI;
    telescopeFrame(ctx, () => drawPhase(ctx, TV.x, TV.y, R, ph, sunDir, '#f3e3b5', '#1a1d26'));
    sl(ctx, t(`gl.ph.${phaseName(ph)}`), TV.x, 380, { size: 12 });
  } else if (st.mode === 'jupiter') {
    telescopeFrame(ctx, () => {
      drawPlanet(ctx, TV.x, TV.y, 9, PLANET_COLORS.Jupiter);
      for (const [P, r, ph] of JMOONS) { const a = (TAU * st.day) / P + ph, x = TV.x + r * 5 * Math.cos(a), behind = Math.sin(a) > 0 && Math.abs(x - TV.x) < 9; if (!behind) { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x, TV.y, 2.5, 0, TAU); ctx.fill(); } }
    });
    sl(ctx, t('gl.jupDay', { n: num(st.day, 1) }), TV.x, 380, { size: 12 });
    // Galileo's notebook: one line per night recorded
    ctx.fillStyle = '#f3ead2'; roundRect(ctx, 14, 40, 245, 320, 8); ctx.fill();
    label(ctx, t('gl.notebook'), 136, 58, { size: 12, weight: 800, color: '#4a3a1a', halo: false });
    st.notes.slice(-9).forEach((n, i) => {
      const y = 86 + i * 30;
      label(ctx, t('gl.night', { n: num(n.day, 1) }), 22, y, { size: 10, weight: 700, align: 'left', color: '#4a3a1a', halo: false });
      ctx.strokeStyle = '#4a3a1a'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(165, y, 5, 0, TAU); ctx.stroke();
      for (const x of n.xs) { ctx.fillStyle = '#4a3a1a'; label(ctx, '*', 165 + x * 0.55, y + 2, { size: 14, weight: 800, color: '#4a3a1a', halo: false }); }
    });
  } else {
    sl(ctx, t('gl.naked'), L.x, 60, { size: 12 });
    const g = ctx.createLinearGradient(30, 300, 240, 100); g.addColorStop(0, 'rgba(200,210,255,0)'); g.addColorStop(0.5, 'rgba(200,210,255,0.35)'); g.addColorStop(1, 'rgba(200,210,255,0)');
    ctx.fillStyle = g; ctx.save(); ctx.translate(L.x, 200); ctx.rotate(-0.7); ctx.fillRect(-120, -22, 240, 44); ctx.restore();
    sl(ctx, t('gl.milkyNaked'), L.x, 300, { size: 11, weight: 600, color: SKY.muted });
    telescopeFrame(ctx, () => {
      if (st.scope) for (const s of STARS_DENSE) { ctx.fillStyle = `rgba(255,255,255,${0.35 + 0.65 * s.m})`; ctx.beginPath(); ctx.arc(TV.x - 150 + s.x, TV.y - 150 + s.y, 0.5 + s.m, 0, TAU); ctx.fill(); }
      else { ctx.fillStyle = 'rgba(200,210,255,0.3)'; ctx.fillRect(TV.x - 150, TV.y - 40, 300, 80); }
    });
    sl(ctx, t('gl.milkyScope'), TV.x, 380, { size: 12 });
  }
}
function phaseName(ph) { const k = Math.cos(ph); return k > 0.85 ? 'full' : k > 0.15 ? 'gibbous' : k > -0.15 ? 'half' : k > -0.92 ? 'crescent' : 'new'; }

/* ---------- Tab 6: Newton ---------- */
function drawNewton(ctx, st) {
  if (st.mode === 'gravity') {
    const cx = 300, d = st.d * 60, x1 = cx - d / 2, x2 = cx + d / 2, y = 170;
    const r1 = 10 + 6 * st.m1, r2 = 10 + 6 * st.m2, F = (st.m1 * st.m2) / (st.d * st.d);
    ctx.fillStyle = cssVar('--brand-blue'); ctx.beginPath(); ctx.arc(x1, y, r1, 0, TAU); ctx.fill();
    ctx.fillStyle = cssVar('--brand-red'); ctx.beginPath(); ctx.arc(x2, y, r2, 0, TAU); ctx.fill();
    label(ctx, `m₁ = ${num(st.m1, 0)}`, x1, y + r1 + 18, { size: 12, weight: 800 });
    label(ctx, `m₂ = ${num(st.m2, 0)}`, x2, y + r2 + 18, { size: 12, weight: 800 });
    const len = Math.min(170, 100 * F);
    ctx.strokeStyle = cssVar('--warn'); ctx.fillStyle = cssVar('--warn'); ctx.lineWidth = 3;
    arrow(ctx, x1 + r1, y - 34, x1 + r1 + len, y - 34, 9); arrow(ctx, x2 - r2, y - 34, x2 - r2 - len, y - 34, 9);
    label(ctx, 'F', x1 + r1 + len / 2, y - 50, { size: 13, weight: 800, color: cssVar('--warn') });
    ctx.strokeStyle = cssVar('--muted'); ctx.fillStyle = cssVar('--muted'); ctx.lineWidth = 1.2;
    arrow(ctx, x1, y + 60, x2, y + 60, 6); arrow(ctx, x2, y + 60, x1, y + 60, 6);
    label(ctx, `d = ${num(st.d, 1)}`, cx, y + 76, { size: 12, weight: 800 });
    label(ctx, t('nw.law'), 300, 30, { size: 14, weight: 800 });
    note(ctx, t('nw.units'), 300, 300, { size: 11 });
    note(ctx, t('nw.apple'), 300, 340, { size: 11 });
    return;
  }
  spaceBg(ctx, 0, 0, W, HEIGHTS.newton, STARS_BG, 14);
  if (st.mode === 'sun') {
    const ex = 60, ey = 190, sx = 450, sr = 60;
    drawSun(ctx, sx, ey, sr);
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(ex, ey, 14, 8, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#3d6fb5'; ctx.beginPath(); ctx.arc(ex + 3, ey, 5, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 1.3;
    ctx.beginPath(); ctx.moveTo(ex + 10, ey); ctx.lineTo(sx, ey - sr); ctx.moveTo(ex + 10, ey); ctx.lineTo(sx, ey + sr); ctx.stroke();
    ctx.beginPath(); ctx.arc(ex + 10, ey, 60, -0.14, 0.14); ctx.stroke();
    sl(ctx, '0.5°', ex + 82, ey, { size: 13, align: 'left' });
    ctx.strokeStyle = SKY.line; ctx.fillStyle = SKY.line; arrow(ctx, ex + 10, ey + 100, sx, ey + 100, 7); arrow(ctx, sx, ey + 100, ex + 10, ey + 100, 7);
    sl(ctx, t('nw.dSun'), (ex + sx) / 2, ey + 116, { size: 12, color: SKY.line });
    ctx.strokeStyle = '#7fe08a'; ctx.fillStyle = '#7fe08a'; arrow(ctx, sx + sr + 16, ey - sr, sx + sr + 16, ey + sr, 6); arrow(ctx, sx + sr + 16, ey + sr, sx + sr + 16, ey - sr, 6);
    sl(ctx, 'D ?', sx + sr + 24, ey, { size: 13, align: 'left', color: '#7fe08a' });
    sl(ctx, t('nw.q11'), 300, 28, { size: 13 });
    sl(ctx, t('nw.notScale'), 300, 360, { size: 11, weight: 600, color: SKY.muted });
    return;
  }
  const cx = 300, cy = 200;
  drawPlanet(ctx, cx, cy, 34, PLANET_COLORS.Jupiter);
  orbit(ctx, cx, cy, 130, 130);
  const a = (TAU * st.io) / 8, ix = cx + 130 * Math.cos(a), iy = cy - 130 * Math.sin(a);
  drawPlanet(ctx, ix, iy, 5, '#e9d36b', { lx: cx, ly: cy });
  sl(ctx, t('nw.io'), ix + 10, iy - 10, { size: 12, align: 'left' });
  ctx.strokeStyle = SKY.line; ctx.fillStyle = SKY.line; ctx.lineWidth = 1.2; arrow(ctx, cx, cy, cx - 130, cy, 7);
  sl(ctx, 'd = 422 × 10³ km', cx - 65, cy + 14, { size: 11, color: SKY.line });
  sl(ctx, t('nw.q12'), 300, 28, { size: 13 });
  sl(ctx, 'T² / d³ = 4π² / (G M)   ·   T = 42.5 h   ·   G = 6.67 × 10⁻¹¹ N·m²/kg²', 300, 360, { size: 12 });
}

/* ---------- Tab 7: who? ---------- */
function drawWho(ctx, st) {
  const c = CARDS[st.deck[st.i]];
  if (!c) { label(ctx, t('who.end', { ok: st.ok, total: st.total }), 300, 150, { size: 16, weight: 800 }); return; }
  note(ctx, t(`who.src.${c.id}`), 300, 30, { size: 11 });
  wrap(ctx, t(`who.q.${c.id}`), 300, 110, 520, 24, { size: 17 });
  if (st.picked != null) {
    const ok = st.picked === c.a;
    label(ctx, ok ? t('who.right') : t('who.wrong', { a: t(c.opts[c.a]) }), 300, 200, { size: 15, weight: 800, color: ok ? cssVar('--good') : cssVar('--bad') });
    wrap(ctx, t(`who.why.${c.id}`), 300, 250, 540, 19, { size: 13, weight: 600, color: cssVar('--muted') });
  }
}

/* ================================================================
   Panels
   ================================================================ */
const controlsBody = document.getElementById('controls-body');
const measuresBody = document.getElementById('measures-body');
let ui = {};
let tableSig = '';
function measRows(dl, rows) { dl.replaceChildren(...rows.flatMap(([k, v]) => [el('dt', {}, k), el('dd', {}, v)])); }
function statusBox() { return el('p', { class: 'status', hidden: '' }); }
function showStatus(box, fb) { if (!fb) { box.hidden = true; return; } box.hidden = false; box.className = `status ${fb.type || ''}`; box.textContent = t(fb.key, fb.params); }
function hint(key) { return el('p', { class: 'muted', style: 'font-size:0.88rem;margin:10px 0 0', dataset: { i18n: key } }, t(key)); }
const btnRow = (...b) => el('div', { class: 'btn-row' }, b);
const resetBtn = (id) => btnRow(createButton({ labelKey: 'ui.reset', variant: 'ghost', onClick: () => resetTab(id) }));
function setLabel(btn, key) { if (btn && btn.dataset.i18n !== key) { btn.dataset.i18n = key; btn.textContent = t(key); } }
function dlOnly() { ui.dl = el('dl', { class: 'meas' }); measuresBody.append(ui.dl); }
const SUPD = { '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };
const powTxt = (p) => (p == null ? '' : `× 10${String(p).split('').map((ch) => SUPD[ch]).join('')}`);
function playBtn(st) { ui.play = createButton({ labelKey: st.run ? 'ctl.pause' : 'ctl.play', variant: 'primary', onClick: () => { st.run = !st.run; refresh(); } }); return ui.play; }
function sheetBlock() {
  ui.sheetWrap = el('div', { class: 'table-scroll' }); ui.sheet = el('table', { class: 'data' }); ui.sheetWrap.append(ui.sheet);
  ui.status = statusBox(); measuresBody.append(ui.sheetWrap, ui.status);
}
function renderSheet(st, work, prefix) {
  const sig = calcSig(work) + prefix;
  if (sig !== tableSig) {
    tableSig = sig;
    ui.sheet.replaceChildren(
      el('thead', {}, el('tr', {}, [el('th', {}, t('col.qty')), el('th', {}, t('col.answer')), el('th', {}, '')])),
      el('tbody', {}, work.map((w, i) => el('tr', {}, [
        el('td', {}, t(`${prefix}.${w.key}`)),
        calcCell(w, 'v', { expected: w.expected, decimals: w.dec, tol: w.tol, disabled: i > 0 && !calcDone(work[i - 1], 'v'),
          onCheck: (res) => { st.fb = res === 'invalid' ? { type: 'warn', key: 'calcInvalid' } : res === 'wrong' ? { type: 'bad', key: `${prefix}.w.${w.key}` } : { type: 'good', key: 'fb.ok' }; refresh(); } }),
        el('td', {}, [powTxt(w.pow), w.unit ? t(`unit.${w.unit}`) : ''].filter(Boolean).join(' ')),
      ]))));
  }
  showStatus(ui.status, st.fb);
}

/* ---------- Tab 1 ---------- */
function buildSky() {
  const st = S.sky;
  const modeSeg = createSegmented({ labelKey: 'ctl.view', options: ['night', 'gnomon'].map((v) => ({ value: v, labelKey: `sky.m.${v}` })), value: st.mode, onChange: (v) => { st.mode = v; buildTab('sky'); } });
  controlsBody.append(modeSeg.root, btnRow(playBtn(st)));
  if (st.mode === 'night') {
    controlsBody.append(
      createSegmented({ labelKey: 'ctl.trails', options: [{ value: 'off', labelKey: 'sky.trailOff' }, { value: 'on', labelKey: 'sky.trailOn' }], value: st.trails ? 'on' : 'off', onChange: (v) => { st.trails = v === 'on'; st.t0 = st.t; refresh(); } }).root,
      btnRow(createButton({ labelKey: 'ctl.nextNight', variant: 'secondary', onClick: () => { st.t += 24; st.t0 = st.t; refresh(); } })),
      hint('hint.sky.night'));
  } else {
    ui.hour = createSlider({ labelKey: 'ctl.hour', min: 6, max: 18, step: 0.25, value: st.gh, decimals: 2, unit: 'h', onInput: (v) => { st.gh = v; st.run = false; refresh(); } });
    controlsBody.append(ui.hour.root, hint('hint.sky.gnomon'));
  }
  controlsBody.append(resetBtn('sky'));
  dlOnly();
}
function updateSky() {
  const st = S.sky;
  setLabel(ui.play, st.run ? 'ctl.pause' : 'ctl.play');
  if (st.mode === 'night') {
    measRows(ui.dl, [[t('m.hours'), qty(st.t, 1, 'h')], [t('m.nights'), String(Math.floor(st.t / 24) + 1)], [t('m.turn'), t('sky.turn')], [t('m.fixed'), t('sky.fixed')], [t('m.wander'), t('sky.wander')]]);
  } else {
    const alt = sunAlt(st.gh), L = alt > 3 ? 1 / Math.tan(alt * DEG) : null;
    if (ui.hour && st.run) ui.hour.set?.(st.gh);
    measRows(ui.dl, [[t('m.hour'), t('gn.clock', { h: String(Math.floor(st.gh)).padStart(2, '0'), m: String(Math.round((st.gh % 1) * 60) % 60).padStart(2, '0') })], [t('m.alt'), qty(Math.max(0, alt), 0, '°')], [t('m.shadow'), L == null ? '—' : qty(L, 2, 'm')], [t('m.shadowDir'), t(st.gh < 11.9 ? 'gn.dirW' : st.gh > 12.1 ? 'gn.dirE' : 'gn.dirN')]]);
  }
}

/* ---------- Tabs 2–3 ---------- */
const speedSeg = (st) => createSegmented({ labelKey: 'ctl.speedTime', options: [0.1, 0.25, 0.6].map((v) => ({ value: String(v), labelKey: `spd.${v}` })), value: String(st.speed), onChange: (v) => { st.speed = Number(v); } }).root;
function buildPtolemy() {
  const st = S.ptolemy;
  controlsBody.append(
    createSegmented({ labelKey: 'ctl.planet', options: OUTER.map((p) => ({ value: p, labelKey: `pn.${p}` })), value: st.planet, onChange: (v) => { st.planet = v; st.ratio = Math.round((1 / DIST[v]) * 100) / 100; st.k = PER[v]; st.hist = []; buildTab('ptolemy'); } }).root,
    createSlider({ labelKey: 'ctl.ratio', min: 0, max: 0.75, step: 0.01, value: st.ratio, decimals: 2, onInput: (v) => { st.ratio = v; st.hist = []; refresh(); } }).root,
    createSlider({ labelKey: 'ctl.k', min: 0, max: 30, step: 0.01, value: st.k, decimals: 2, onInput: (v) => { st.k = v; st.hist = []; refresh(); } }).root,
    speedSeg(st),
    createSegmented({ labelKey: 'ctl.path', options: [{ value: 'on', labelKey: 'pt.pathOn' }, { value: 'off', labelKey: 'pt.pathOff' }], value: st.showPath ? 'on' : 'off', onChange: (v) => { st.showPath = v === 'on'; refresh(); } }).root,
    btnRow(playBtn(st)), hint('hint.ptolemy'), resetBtn('ptolemy'));
  dlOnly();
}
function updatePtolemy() {
  const st = S.ptolemy, p = ptolemyPos(st, st.t);
  setLabel(ui.play, st.run ? 'ctl.pause' : 'ctl.play');
  measRows(ui.dl, [[t('m.time'), qty(st.t, 2, t('unit.years'))], [t('m.order'), t('pt.order')], [t('m.distEarth'), `${num(Math.hypot(p.x, p.y), 2)} ${t('pt.rDef')}`], [t('m.motion'), t(isRetro(st.hist) ? 'pl.retro' : 'pl.direct')]]);
}
function buildCopernicus() {
  const st = S.copernicus;
  controlsBody.append(
    createSegmented({ labelKey: 'ctl.planet', options: OUTER.map((p) => ({ value: p, labelKey: `pn.${p}` })), value: st.planet, onChange: (v) => { st.planet = v; st.hist = []; refresh(); } }).root,
    speedSeg(st), btnRow(playBtn(st)), hint('hint.copernicus'), resetBtn('copernicus'));
  dlOnly();
  ui.tableWrap = el('div', { class: 'table-scroll' }); ui.table = el('table', { class: 'data' }); ui.tableWrap.append(ui.table); measuresBody.append(ui.tableWrap);
  ui.table.replaceChildren(el('thead', {}, el('tr', {}, ['col.planet', 'col.dist', 'col.period'].map((k) => el('th', {}, t(k))))),
    el('tbody', {}, Object.keys(PER).map((p) => el('tr', {}, [el('td', {}, t(`pn.${p}`)), el('td', {}, num(DIST[p], 2)), el('td', {}, num(PER[p], 2))]))));
}
function updateCopernicus() {
  const st = S.copernicus;
  setLabel(ui.play, st.run ? 'ctl.pause' : 'ctl.play');
  measRows(ui.dl, [[t('m.time'), qty(st.t, 2, t('unit.years'))], [t('m.motion'), t(isRetro(st.hist) ? 'pl.retro' : 'pl.direct')], [t('m.order'), t('cp.order')]]);
}

/* ---------- Tab 4 ---------- */
function buildKepler() {
  const st = S.kepler;
  controlsBody.append(createSegmented({ labelKey: 'ctl.view', options: ['ellipse', 'laws', 'seasons'].map((v) => ({ value: v, labelKey: `kp.m.${v}` })), value: st.mode, onChange: (v) => { st.mode = v; st.run = true; st.fb = null; buildTab('kepler'); } }).root);
  if (st.mode === 'ellipse') {
    controlsBody.append(
      createSlider({ labelKey: 'ctl.L', min: 8, max: 12, step: 1, value: st.L, unit: 'cm', onInput: (v) => { st.L = v; if (st.c > v - 1) st.c = v - 1; st.phi = 0; st.run = true; buildTab('kepler'); } }).root,
      createSlider({ labelKey: 'ctl.c', min: 0, max: st.L - 1, step: 1, value: st.c, unit: 'cm', onInput: (v) => { st.c = v; st.phi = 0; st.run = true; refresh(); } }).root,
      btnRow(playBtn(st), createButton({ labelKey: 'ctl.drawAgain', variant: 'secondary', onClick: () => { st.phi = 0; st.run = true; refresh(); } })),
      btnRow(createButton({ labelKey: 'ctl.record', variant: 'secondary', onClick: () => { const P = ellipsePoint(st, st.phi), F = 300 - (st.c / 2) * CM, F2 = 300 + (st.c / 2) * CM; st.rows.push({ PF: Math.round((Math.hypot(P.x - F, P.y - 200) / CM) * 10) / 10, PF2: Math.round((Math.hypot(P.x - F2, P.y - 200) / CM) * 10) / 10 }); refresh(); } }),
        createButton({ labelKey: 'ctl.clearTable', variant: 'ghost', onClick: () => { st.rows = []; st.fb = null; refresh(); } })),
      hint('hint.kepler.ellipse'));
    dlOnly();
    ui.tableWrap = el('div', { class: 'table-scroll' }); ui.table = el('table', { class: 'data' }); ui.tableWrap.append(ui.table);
    ui.status = statusBox(); measuresBody.append(ui.tableWrap, ui.status);
  } else if (st.mode === 'laws') {
    controlsBody.append(
      createSegmented({ labelKey: 'ctl.body', options: [{ value: 'any', labelKey: 'kp.any' }, { value: 'earth', labelKey: 'kp.earth' }], value: st.body, onChange: (v) => { st.body = v; buildTab('kepler'); } }).root);
    if (st.body === 'any') controlsBody.append(createSlider({ labelKey: 'ctl.e', min: 0, max: 0.8, step: 0.05, value: st.e, decimals: 2, onInput: (v) => { st.e = v; refresh(); } }).root);
    controlsBody.append(btnRow(playBtn(st)), hint('hint.kepler.laws'));
    dlOnly();
  } else {
    controlsBody.append(
      createSegmented({ labelKey: 'ctl.drawing', options: [{ value: 'real', labelKey: 'ss.real' }, { value: 'exag', labelKey: 'ss.exagBtn' }], value: st.es, onChange: (v) => { st.es = v; refresh(); } }).root,
      createSlider({ labelKey: 'ctl.day', min: 0, max: 364, step: 1, value: Math.floor(st.day), onInput: (v) => { st.day = v; st.run = false; refresh(); } }).root,
      btnRow(playBtn(st)), hint('hint.kepler.seasons'));
    dlOnly(); sheetBlock();
  }
  controlsBody.append(resetBtn('kepler'));
}
function updateKepler() {
  const st = S.kepler;
  setLabel(ui.play, st.run ? 'ctl.pause' : 'ctl.play');
  if (st.mode === 'ellipse') {
    const P = ellipsePoint(st, st.phi);
    measRows(ui.dl, [[t('m.L'), qty(st.L, 0, 'cm')], [t('m.FF'), qty(st.c, 0, 'cm')], [t('m.shape'), t(st.c === 0 ? 'el.isCircle' : 'el.isEllipse')], [t('m.angle'), qty((st.phi / DEG), 0, '°')]]);
    const sig = calcSig(st.rows) + st.rows.length + t('col.sum');
    if (sig !== tableSig) {
      tableSig = sig;
      ui.table.replaceChildren(el('thead', {}, el('tr', {}, ['PF (cm)', 'PF′ (cm)', t('col.sum')].map((k) => el('th', {}, k)))),
        el('tbody', {}, st.rows.map((r) => el('tr', {}, [el('td', {}, num(r.PF, 1)), el('td', {}, num(r.PF2, 1)),
          calcCell(r, 's', { expected: r.PF + r.PF2, decimals: 1, tol: 0.05, onCheck: (res) => { st.fb = res === 'invalid' ? { type: 'warn', key: 'calcInvalid' } : res === 'wrong' ? { type: 'bad', key: 'fb.sumWrong' } : { type: 'good', key: 'fb.sumOk', params: { L: num(st.L, 0) } }; refresh(); } })]))));
    }
    ui.tableWrap.hidden = !st.rows.length;
    showStatus(ui.status, st.fb);
    if (P.a < 0) return;
  } else if (st.mode === 'laws') {
    const earth = st.body === 'earth', e = earth ? 0.02 : st.e, q = keplerPos(1, e, st.M), v = Math.sqrt(Math.max(0, 2 / q.r - 1));
    measRows(ui.dl, earth
      ? [[t('m.dist'), `${num(1.49 * q.r, 2)} × 10⁸ km`], [t('m.fig78'), t('kp.fig78')], [t('m.law2'), t('kp.law2')]]
      : [[t('m.e'), num(e, 2)], [t('m.dist'), `${num(q.r, 2)} a`], [t('m.speedRel'), `${num(v, 2)} ${t('kp.vref')}`], [t('m.law1'), t('kp.law1')], [t('m.law2'), t('kp.law2')]]);
  } else {
    const o = earthOrbit(st.es === 'real' ? 0.0167 : 0.3), q = keplerPos(1, st.es === 'real' ? 0.0167 : 0.3, o.M(st.day));
    measRows(ui.dl, [[t('m.date'), dateText(st.day)], [t('m.dist'), `${num(q.r, 3)} a`], [t('m.half1'), qty(o.d2 - DAY_EQ1, 1, t('unit.days'))], [t('m.half2'), qty(365.25 - (o.d2 - DAY_EQ1), 1, t('unit.days'))]]);
    renderSheet(st, st.work, 'ws.ss');
  }
}

/* ---------- Tab 5 ---------- */
function buildGalileo() {
  const st = S.galileo;
  controlsBody.append(createSegmented({ labelKey: 'ctl.observe', options: ['moon', 'venus', 'jupiter', 'milky'].map((v) => ({ value: v, labelKey: `gl.m.${v}` })), value: st.mode, onChange: (v) => { st.mode = v; st.run = v !== 'moon' && v !== 'milky'; buildTab('galileo'); } }).root);
  if (st.mode === 'moon' || st.mode === 'milky') controlsBody.append(createSegmented({ labelKey: 'ctl.with', options: [{ value: 'eye', labelKey: 'gl.eye' }, { value: 'scope', labelKey: 'gl.scope' }], value: st.scope ? 'scope' : 'eye', onChange: (v) => { st.scope = v === 'scope'; refresh(); } }).root);
  if (st.mode === 'venus') controlsBody.append(createSegmented({ labelKey: 'ctl.model', options: [{ value: 'copernicus', labelKey: 'gl.mc' }, { value: 'ptolemy', labelKey: 'gl.mp' }], value: st.model, onChange: (v) => { st.model = v; refresh(); } }).root, btnRow(playBtn(st)));
  if (st.mode === 'jupiter') controlsBody.append(btnRow(playBtn(st), createButton({ labelKey: 'ctl.note', variant: 'secondary', onClick: () => {
    st.notes.push({ day: st.day, xs: JMOONS.map(([P, r, ph]) => { const a = (TAU * st.day) / P + ph; return Math.sin(a) > 0 && Math.abs(r * 5 * Math.cos(a)) < 9 ? null : r * 5 * Math.cos(a); }).filter((x) => x != null) }); refresh();
  } })));
  controlsBody.append(hint(`hint.galileo.${st.mode}`), resetBtn('galileo'));
  dlOnly();
}
function updateGalileo() {
  const st = S.galileo;
  if (ui.play) setLabel(ui.play, st.run ? 'ctl.pause' : 'ctl.play');
  const rows = [[t('m.year'), '1609'], [t('m.instrument'), t('gl.instrument')]];
  if (st.mode === 'venus') { const { ph, dist } = venusPhase(st); rows.push([t('m.phase'), t(`gl.ph.${phaseName(ph)}`)], [t('m.size'), num(1 / dist, 2)], [t('m.supports'), t(`gl.sup.${st.model}`)]); }
  if (st.mode === 'jupiter') rows.push([t('m.day'), num(st.day, 1)], [t('m.moons'), t('gl.moons')]);
  if (st.mode === 'moon') rows.push([t('m.saw'), t('gl.sawMoon')]);
  if (st.mode === 'milky') rows.push([t('m.saw'), t('gl.sawMilky')]);
  measRows(ui.dl, rows);
}

/* ---------- Tab 6 ---------- */
function buildNewton() {
  const st = S.newton;
  controlsBody.append(createSegmented({ labelKey: 'ctl.view', options: ['gravity', 'sun', 'jupiter'].map((v) => ({ value: v, labelKey: `nw.m.${v}` })), value: st.mode, onChange: (v) => { st.mode = v; st.fb = null; buildTab('newton'); } }).root);
  if (st.mode === 'gravity') {
    controlsBody.append(
      createSlider({ labelKey: 'ctl.m1', min: 1, max: 4, step: 1, value: st.m1, onInput: (v) => { st.m1 = v; refresh(); } }).root,
      createSlider({ labelKey: 'ctl.m2', min: 1, max: 4, step: 1, value: st.m2, onInput: (v) => { st.m2 = v; refresh(); } }).root,
      createSlider({ labelKey: 'ctl.d', min: 1, max: 4, step: 0.5, value: st.d, decimals: 1, onInput: (v) => { st.d = v; refresh(); } }).root,
      btnRow(createButton({ labelKey: 'ctl.record', variant: 'primary', onClick: () => { st.rows.push({ m1: st.m1, m2: st.m2, d: st.d }); refresh(); } }),
        createButton({ labelKey: 'ctl.clearTable', variant: 'ghost', onClick: () => { st.rows = []; st.fb = null; refresh(); } })),
      hint('hint.newton.gravity'));
    dlOnly();
    ui.tableWrap = el('div', { class: 'table-scroll' }); ui.table = el('table', { class: 'data' }); ui.tableWrap.append(ui.table);
    ui.status = statusBox(); measuresBody.append(ui.tableWrap, ui.status);
  } else {
    controlsBody.append(hint(`hint.newton.${st.mode}`));
    dlOnly(); sheetBlock();
  }
  controlsBody.append(resetBtn('newton'));
}
function updateNewton() {
  const st = S.newton;
  if (st.mode === 'gravity') {
    measRows(ui.dl, [[t('m.F0'), t('nw.F0')], [t('m.law'), t('nw.lawShort')]]);
    const sig = calcSig(st.rows) + st.rows.length + t('col.ratio');
    if (sig !== tableSig) {
      tableSig = sig;
      ui.table.replaceChildren(el('thead', {}, el('tr', {}, ['m₁', 'm₂', 'd', t('col.ratio')].map((k) => el('th', {}, k)))),
        el('tbody', {}, st.rows.map((r) => el('tr', {}, [el('td', {}, num(r.m1, 0)), el('td', {}, num(r.m2, 0)), el('td', {}, num(r.d, 1)),
          calcCell(r, 'f', { expected: (r.m1 * r.m2) / (r.d * r.d), decimals: 3, tol: 0.006, onCheck: (res) => { st.fb = res === 'invalid' ? { type: 'warn', key: 'calcInvalid' } : res === 'wrong' ? { type: 'bad', key: 'fb.ratioWrong' } : { type: 'good', key: 'fb.ok' }; refresh(); } })]))));
    }
    ui.tableWrap.hidden = !st.rows.length;
    showStatus(ui.status, st.fb);
  } else if (st.mode === 'sun') {
    measRows(ui.dl, [[t('m.angle'), '0.5°'], [t('m.dSun'), '150 × 10⁶ km'], [t('m.rule'), t('nw.small')], ['π rad', '180°']]);
    renderSheet(st, st.sun, 'ws.sun');
  } else {
    measRows(ui.dl, [['T', '42.5 h'], ['d', '422 × 10³ km'], ['G', '6.67 × 10⁻¹¹ N·m²/kg²'], [t('m.formula'), 'M = 4π² d³ / (G T²)']]);
    renderSheet(st, st.jup, 'ws.jup');
  }
}

/* ---------- Tab 7 ---------- */
function buildWho() {
  const st = S.who, c = CARDS[st.deck[st.i]];
  ui.opts = el('div', { class: 'btn-row' });
  if (c) c.opts.forEach((k, i) => ui.opts.append(createButton({ labelKey: k, variant: 'secondary', onClick: () => { if (st.picked != null) return; st.picked = i; st.total++; if (i === c.a) st.ok++; refresh(); } })));
  ui.next = createButton({ labelKey: 'ctl.next', variant: 'primary', onClick: () => { if (st.picked == null) return; st.i++; st.picked = null; buildTab('who'); } });
  controlsBody.append(el('p', { style: 'margin:0 0 6px;font-weight:700', dataset: { i18n: 'who.choose' } }, t('who.choose')), ui.opts, btnRow(ui.next),
    createButton({ labelKey: 'ctl.newDeck', variant: 'ghost', onClick: () => resetTab('who') }), hint('hint.who'));
  dlOnly();
}
function updateWho() {
  const st = S.who;
  measRows(ui.dl, [[t('m.card'), `${Math.min(st.i + 1, CARDS.length)} / ${CARDS.length}`], [t('m.score'), `${st.ok} / ${st.total}`]]);
  ui.next.disabled = st.picked == null;
  ui.opts.querySelectorAll('button').forEach((b) => { b.disabled = st.picked != null; });
}

/* ---------- Tab switching ---------- */
const BUILD = { sky: buildSky, ptolemy: buildPtolemy, copernicus: buildCopernicus, kepler: buildKepler, galileo: buildGalileo, newton: buildNewton, who: buildWho };
const UPDATE = { sky: updateSky, ptolemy: updatePtolemy, copernicus: updateCopernicus, kepler: updateKepler, galileo: updateGalileo, newton: updateNewton, who: updateWho };
function buildTab(id) {
  controlsBody.replaceChildren(); measuresBody.replaceChildren();
  ui = {}; tableSig = '';
  BUILD[id]();
  loop.start();
  shell?.refreshActivity();
  refresh();
}
function updateMeasures() { if (shell && ui.dl) UPDATE[shell.tab](); }
function refresh() { updateMeasures(); requestDraw(); }
function resetTab(id) { S[id] = initialState(id); buildTab(id); }
onLangChange(() => { if (shell) buildTab(shell.tab); });
shell = initSim({
  strings,
  tabs: TABS.map((id) => ({ id, labelKey: `tab.${id}` })),
  initialTab: 'sky',
  onTab: buildTab,
  activityKey: (tab) => {
    if (tab === 'sky') return `act.sky.${S.sky.mode}`;
    if (tab === 'kepler') return `act.kepler.${S.kepler.mode}`;
    if (tab === 'galileo') return `act.galileo.${S.galileo.mode}`;
    if (tab === 'newton') return `act.newton.${S.newton.mode}`;
    return `act.${tab}`;
  },
});
shell.start();
if (DEBUG) window.__sim = { get S() { return S; }, earthOrbit, venusPhase };
