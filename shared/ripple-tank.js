// Ripple tank drawing helpers: water, wave fronts (crest / trough lines), half-plane clipping,
// and a cm ruler the student can move and rotate.
import { roundRect, font } from './draw.js';

export const CREST = 'rgba(255,255,255,0.8)';
export const TROUGH = 'rgba(20,60,90,0.42)';
export const CREST_REFL = 'rgba(255,190,80,0.95)';

export function drawWater(ctx, { x, y, w, h }, color = '#9fc6dd') {
  ctx.fillStyle = color; roundRect(ctx, x, y, w, h, 10); ctx.fill();
}
export function clipTank(ctx, { x, y, w, h }) { ctx.beginPath(); roundRect(ctx, x, y, w, h, 10); ctx.clip(); }

// Clip to the half-plane { P : (P − B)·n ≤ 0 } (sign = −1) or ≥ 0 (sign = +1).
export function clipHalfPlane(ctx, B, n, sign = -1) {
  const t = [-n[1], n[0]], L = 3000, s = sign;
  ctx.beginPath();
  ctx.moveTo(B[0] + t[0] * L, B[1] + t[1] * L);
  ctx.lineTo(B[0] - t[0] * L, B[1] - t[1] * L);
  ctx.lineTo(B[0] - t[0] * L + s * n[0] * L, B[1] - t[1] * L + s * n[1] * L);
  ctx.lineTo(B[0] + t[0] * L + s * n[0] * L, B[1] + t[1] * L + s * n[1] * L);
  ctx.closePath(); ctx.clip();
}

// Mirror image of point P across the line through B with unit normal n.
export function mirror(P, B, n) {
  const d = (P[0] - B[0]) * n[0] + (P[1] - B[1]) * n[1];
  return [P[0] - 2 * d * n[0], P[1] - 2 * d * n[1]];
}

// Stroke a wave front: a circle (center, r) or a straight line (point, direction).
export function frontCircle(ctx, c, r, color, width) {
  if (r <= 0) return;
  ctx.strokeStyle = color; ctx.lineWidth = width; ctx.beginPath(); ctx.arc(c[0], c[1], r, 0, Math.PI * 2); ctx.stroke();
}
export function frontLine(ctx, P, dir, color, width) {
  const L = 2000;
  ctx.strokeStyle = color; ctx.lineWidth = width; ctx.beginPath();
  ctx.moveTo(P[0] - dir[0] * L, P[1] - dir[1] * L); ctx.lineTo(P[0] + dir[0] * L, P[1] + dir[1] * L); ctx.stroke();
}

// Crests and troughs: calls each(tau, isCrest) for every front that left the source at
// time tau ≥ 0 (tau = arrival time at the source line), the newest first.
export function eachFront(time, f, each, maxCount = 400) {
  for (let k = 0; k < maxCount; k++) {
    const tc = time - (k + 0.25) / f, tt = time - (k + 0.75) / f;
    if (tc < 0) break;
    each(tc, true);
    if (tt >= 0) each(tt, false);
  }
}

// Ruler graduated in cm, origin (x, y), rotated by ang (rad); body on the side +90°.
export function drawRuler(ctx, r, pxPerCm) {
  const L = r.lenCm * pxPerCm;
  ctx.save();
  ctx.translate(r.x, r.y); ctx.rotate(r.ang);
  ctx.fillStyle = 'rgba(255, 236, 160, 0.9)'; ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 1;
  roundRect(ctx, -10, 0, L + 20, 34, 4); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = '#222'; ctx.fillStyle = '#222'; ctx.font = font(10, 700); ctx.textAlign = 'center'; ctx.textBaseline = 'top';
  for (let mm = 0; mm <= r.lenCm * 2; mm++) {
    const px = (mm * pxPerCm) / 2, h = mm % 2 === 0 ? 12 : 6;
    ctx.beginPath(); ctx.moveTo(px, 0); ctx.lineTo(px, h); ctx.stroke();
    if (mm % 4 === 0) ctx.fillText(String(mm / 2), px, 14);
  }
  ctx.textAlign = 'right'; ctx.fillText('cm', L + 8, 24);
  // rotation handle
  ctx.fillStyle = 'rgba(60,60,60,0.75)'; ctx.beginPath(); ctx.arc(L + 26, 17, 9, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(L + 26, 17, 5, -2.2, 1.6); ctx.stroke();
  ctx.restore();
}
// 'rotate' | 'move' | null for a pointer at p.
export function rulerHit(r, p, pxPerCm) {
  const L = r.lenCm * pxPerCm;
  const dx = p.x - r.x, dy = p.y - r.y, c = Math.cos(r.ang), s = Math.sin(r.ang);
  const u = dx * c + dy * s, w = -dx * s + dy * c;
  if (Math.hypot(u - (L + 26), w - 17) < 18) return 'rotate';
  if (u > -10 && u < L + 12 && w > 0 && w < 34) return 'move';
  return null;
}
// Pointer handling for a ruler: returns { down(p) → bool, move(p) → bool, up() }.
export function rulerDrag(getRuler, pxPerCm, bounds) {
  let mode = null, dx = 0, dy = 0;
  return {
    down(p) {
      const r = getRuler(); if (!r) return false;
      mode = rulerHit(r, p, pxPerCm);
      dx = p.x - r.x; dy = p.y - r.y;
      return !!mode;
    },
    move(p) {
      const r = getRuler(); if (!mode || !r) return false;
      if (mode === 'move') {
        r.x = Math.max(bounds.x0, Math.min(bounds.x1, p.x - dx));
        r.y = Math.max(bounds.y0, Math.min(bounds.y1, p.y - dy));
      } else {
        const L = r.lenCm * pxPerCm;
        const a = Math.atan2(p.y - r.y, p.x - r.x) - Math.atan2(17, L + 26);
        const deg = Math.round((a * 180) / Math.PI);   // 1° steps
        r.ang = (deg * Math.PI) / 180;
      }
      return true;
    },
    up() { mode = null; },
  };
}
