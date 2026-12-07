// Shadows of round bodies lit by an extended source (umbra, penumbra) and the Sun / Earth discs
// used for eclipses (Grade 8 light-propagation, Sec 1 light-propagation-sec1).
import { drawRay } from './optics-draw.js';

// Umbra and penumbra behind a round body, the source and the body seen as segments (half sizes rs, rb).
// ys, yb: heights of the centres (the body may be off the axis, as the Moon in an eclipse of the Sun).
export function cones(xs, ys, rs, xb, yb, rb, x) {
  const at = (x1, y1, x2, y2) => y1 + ((y2 - y1) * (x - x1)) / (x2 - x1);
  const uTop = at(xs, ys - rs, xb, yb - rb), uBot = at(xs, ys + rs, xb, yb + rb); // limits of the umbra
  const pTop = at(xs, ys + rs, xb, yb - rb), pBot = at(xs, ys - rs, xb, yb + rb); // outer limits of the penumbra
  const dx = xb - xs;
  return { uTop, uBot, pTop, pBot, umbra: Math.max(0, (uBot - uTop) / 2), pen: (pBot - pTop) / 2, apex: rs > rb ? xb + (rb * dx) / (rs - rb) : Infinity };
}

export function drawCones(ctx, xs, ys, rs, xb, yb, rb, xEnd) {
  const c = (x) => cones(xs, ys, rs, xb, yb, rb, x);
  const xa = Math.min(xEnd, c(xEnd).apex);
  const e = c(xEnd), a = c(xa);
  // penumbra (between the inner tangents)
  ctx.fillStyle = 'rgba(70,70,85,0.22)';
  ctx.beginPath(); ctx.moveTo(xb, yb - rb); ctx.lineTo(xEnd, e.pTop); ctx.lineTo(xEnd, e.pBot); ctx.lineTo(xb, yb + rb); ctx.fill();
  // umbra (between the outer tangents, up to the apex of the cone)
  ctx.fillStyle = 'rgba(25,25,35,0.6)';
  ctx.beginPath(); ctx.moveTo(xb, yb - rb); ctx.lineTo(xa, a.uTop); ctx.lineTo(xa, a.uBot); ctx.lineTo(xb, yb + rb); ctx.fill();
  // tangent rays from the two edges of the source
  const line = (x1, y1, x2, y2) => { const sl = (y2 - y1) / (x2 - x1); drawRay(ctx, x1, y1, xEnd, y1 + sl * (xEnd - x1), { arrows: 1, width: 1.2, color: 'rgba(230,126,34,0.9)' }); };
  line(xs, ys - rs, xb, yb - rb); line(xs, ys + rs, xb, yb + rb);
  line(xs, ys + rs, xb, yb - rb); line(xs, ys - rs, xb, yb + rb);
}
export function sunDisc(ctx, x, y, r) {
  const g = ctx.createRadialGradient(x, y, r * 0.2, x, y, r * 1.3);
  g.addColorStop(0, '#fff3a0'); g.addColorStop(0.75, '#f5b301'); g.addColorStop(1, 'rgba(245,179,1,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r * 1.3, 0, Math.PI * 2); ctx.fill();
}

export function earthDisc(ctx, x, y, r) {
  const g = ctx.createRadialGradient(x - r * 0.4, y - r * 0.4, 2, x, y, r);
  g.addColorStop(0, '#7fc0ff'); g.addColorStop(1, '#1f5f9e');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(80,160,80,0.8)'; ctx.beginPath(); ctx.ellipse(x - r * 0.2, y - r * 0.1, r * 0.35, r * 0.22, 0.6, 0, Math.PI * 2); ctx.fill();
  // night side
  ctx.fillStyle = 'rgba(0,0,20,0.35)'; ctx.beginPath(); ctx.arc(x, y, r, -Math.PI / 2, Math.PI / 2); ctx.fill();
}
