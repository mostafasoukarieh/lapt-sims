// Refraction of light: second law, critical angle, reflected fraction, graduated disc (Sec 1 Ch.11).
import { cssVar, font } from './draw.js';

export const deg = (r) => (r * 180) / Math.PI;
export const rad = (d) => (d * Math.PI) / 180;

// Angle of refraction (rad) for incidence i (rad) from n1 to n2; null when total internal reflection.
export function refractAngle(n1, n2, i) {
  const s = (n1 / n2) * Math.sin(i);
  return Math.abs(s) > 1 ? null : Math.asin(s);
}
// Critical angle (rad) from n1 to n2 (only when n1 > n2), else null.
export const criticalAngle = (n1, n2) => (n1 > n2 ? Math.asin(n2 / n1) : null);

// Fraction of the light reflected (unpolarised, Fresnel); 1 for total internal reflection.
export function reflectedFraction(n1, n2, i) {
  const r = refractAngle(n1, n2, i);
  if (r === null) return 1;
  const ci = Math.cos(i), cr = Math.cos(r);
  const rs = ((n1 * ci - n2 * cr) / (n1 * ci + n2 * cr)) ** 2;
  const rp = ((n1 * cr - n2 * ci) / (n1 * cr + n2 * ci)) ** 2;
  return (rs + rp) / 2;
}

// Graduated disc centred on O: degrees measured from the normal (vertical), 0 at the top and the bottom,
// 90 on the horizontal; a tick every degree, a label every 10°.
export function drawGradDisc(ctx, cx, cy, R) {
  ctx.save();
  ctx.fillStyle = cssVar('--surface'); ctx.strokeStyle = cssVar('--border'); ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.arc(cx, cy, R + 22, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = cssVar('--text'); ctx.fillStyle = cssVar('--text');
  ctx.font = font(9, 700); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (let a = 0; a < 360; a++) {
    const th = rad(a) - Math.PI / 2; // angle from the top, clockwise
    const fromNormal = [a % 180, 180 - (a % 180)].reduce((m, v) => Math.min(m, v));
    const len = a % 10 === 0 ? 10 : a % 5 === 0 ? 7 : 4;
    const c = Math.cos(th), s = Math.sin(th);
    ctx.lineWidth = a % 10 === 0 ? 1.2 : 0.7;
    ctx.beginPath(); ctx.moveTo(cx + c * (R + 22), cy + s * (R + 22)); ctx.lineTo(cx + c * (R + 22 - len), cy + s * (R + 22 - len)); ctx.stroke();
    if (a % 10 === 0) ctx.fillText(String(fromNormal), cx + c * (R + 6), cy + s * (R + 6));
  }
  ctx.restore();
}
