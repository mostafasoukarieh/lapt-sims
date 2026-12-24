// Sky and solar-system drawings (Sec 3 SE-LH Ch.7–8; reusable).
// Space scenes keep a dark background in both themes; labels on them use SKY.text with halo: false.
const TAU = 2 * Math.PI;

export const SKY = { bg: '#0b1530', bg2: '#16244a', text: '#e8eefc', muted: '#9fb0d6', orbit: 'rgba(160,180,230,0.35)', line: '#ffd166' };
export const PLANET_COLORS = {
  Mercury: '#a8a29a', Venus: '#e8c27a', Earth: '#3d8fd6', Moon: '#c9ccd3', Mars: '#d1603d',
  Jupiter: '#d8a36b', Saturn: '#e3cc8b', Uranus: '#8fd3df', Neptune: '#4f6fd8', Pluto: '#bfa792',
};

// deterministic pseudo-random numbers so that the stars stay in place
export function seeded(seed = 1) {
  let s = seed >>> 0 || 1;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}
export function makeStars(n, w, h, seed = 7) {
  const r = seeded(seed);
  return Array.from({ length: n }, () => ({ x: r() * w, y: r() * h, m: r() }));
}
// dark background with stars (stars from makeStars); rounded panel if r > 0
export function spaceBg(ctx, x, y, w, h, stars = [], r = 14) {
  ctx.save();
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, SKY.bg); g.addColorStop(1, SKY.bg2);
  ctx.fillStyle = g;
  ctx.beginPath();
  if (ctx.roundRect && r) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h);
  ctx.fill();
  ctx.clip();
  for (const s of stars) {
    ctx.fillStyle = `rgba(255,255,255,${0.35 + 0.6 * s.m})`;
    ctx.beginPath(); ctx.arc(x + s.x, y + s.y, 0.5 + s.m * 1.1, 0, TAU); ctx.fill();
  }
  ctx.restore();
}
export function drawSun(ctx, x, y, r) {
  const g = ctx.createRadialGradient(x, y, r * 0.2, x, y, r * 2.2);
  g.addColorStop(0, 'rgba(255,214,90,0.9)'); g.addColorStop(0.45, 'rgba(255,170,40,0.35)'); g.addColorStop(1, 'rgba(255,150,30,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r * 2.2, 0, TAU); ctx.fill();
  const c = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r);
  c.addColorStop(0, '#fff6c2'); c.addColorStop(1, '#ffb020');
  ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
}
// planet as a shaded ball; ring for Saturn; lit from (lx, ly) if given
export function drawPlanet(ctx, x, y, r, color, { ring = false, lx = null, ly = null } = {}) {
  if (ring) {
    ctx.save(); ctx.strokeStyle = 'rgba(230,210,160,0.85)'; ctx.lineWidth = Math.max(1, r * 0.3);
    ctx.beginPath(); ctx.ellipse(x, y, r * 2, r * 0.6, -0.35, Math.PI, TAU); ctx.stroke(); ctx.restore();
  }
  let ox = -0.35, oy = -0.35;
  if (lx != null) { const d = Math.hypot(lx - x, ly - y) || 1; ox = ((lx - x) / d) * 0.45; oy = ((ly - y) / d) * 0.45; }
  const g = ctx.createRadialGradient(x + ox * r, y + oy * r, r * 0.1, x, y, r * 1.05);
  g.addColorStop(0, '#ffffff'); g.addColorStop(0.25, color); g.addColorStop(1, shade(color, 0.45));
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  if (ring) {
    ctx.save(); ctx.strokeStyle = 'rgba(230,210,160,0.85)'; ctx.lineWidth = Math.max(1, r * 0.3);
    ctx.beginPath(); ctx.ellipse(x, y, r * 2, r * 0.6, -0.35, 0, Math.PI); ctx.stroke(); ctx.restore();
  }
}
export function drawEarth(ctx, x, y, r, opts = {}) {
  drawPlanet(ctx, x, y, r, PLANET_COLORS.Earth, opts);
  if (r < 6) return;
  ctx.save(); ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.clip();
  ctx.fillStyle = 'rgba(80,170,90,0.85)';
  ctx.beginPath(); ctx.ellipse(x - r * 0.3, y - r * 0.15, r * 0.35, r * 0.5, 0.4, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.ellipse(x + r * 0.4, y + r * 0.3, r * 0.3, r * 0.22, -0.3, 0, TAU); ctx.fill();
  ctx.restore();
}
// a body seen lit from one side: phase = angle between the Sun direction and the observer direction
// (0 → full, π → new). dir = direction of the Sun on the screen (radians).
export function drawPhase(ctx, x, y, r, phase, dir = 0, lit = '#f2f2ea', dark = '#2a2f3d') {
  ctx.save();
  ctx.translate(x, y); ctx.rotate(dir);
  ctx.fillStyle = dark; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
  const k = Math.cos(phase); // 1 full, −1 new
  ctx.fillStyle = lit;
  ctx.beginPath();
  ctx.arc(0, 0, r, -Math.PI / 2, Math.PI / 2); // lit half towards the Sun (+x)
  ctx.ellipse(0, 0, Math.abs(k) * r, r, 0, Math.PI / 2, -Math.PI / 2, k < 0);
  ctx.fill();
  ctx.restore();
}
export function orbit(ctx, x, y, rx, ry = rx, color = SKY.orbit, dash = []) {
  ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = 1.2; ctx.setLineDash(dash);
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, TAU); ctx.stroke(); ctx.restore();
}
// Kepler: position on an ellipse (semi-major axis a, eccentricity e) at mean anomaly M,
// with the focus (Sun) at the origin and the perihelion on +x. Returns {x, y, r, E}.
export function keplerPos(a, e, M) {
  let E = M;
  for (let i = 0; i < 30; i++) E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
  const x = a * (Math.cos(E) - e), y = a * Math.sqrt(1 - e * e) * Math.sin(E);
  return { x, y, r: Math.hypot(x, y), E };
}
function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.round(v * f));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}
