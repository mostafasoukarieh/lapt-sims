// Nuclides: element symbols, nuclide notation with superscript A and subscript Z, nucleons drawn as balls.
const TAU = 2 * Math.PI;
export const SYM = ['n', 'H', 'He', 'Li', 'Be', 'B', 'C', 'N', 'O', 'F', 'Ne', 'Na', 'Mg', 'Al', 'Si', 'P', 'S', 'Cl', 'Ar', 'K', 'Ca', 'Sc', 'Ti', 'V', 'Cr', 'Mn', 'Fe', 'Co', 'Ni', 'Cu', 'Zn', 'Ga', 'Ge', 'As', 'Se', 'Br', 'Kr', 'Rb', 'Sr', 'Y', 'Zr', 'Nb', 'Mo', 'Tc', 'Ru', 'Rh', 'Pd', 'Ag', 'Cd', 'In', 'Sn', 'Sb', 'Te', 'I', 'Xe', 'Cs', 'Ba', 'La', 'Ce', 'Pr', 'Nd', 'Pm', 'Sm', 'Eu', 'Gd', 'Tb', 'Dy', 'Ho', 'Er', 'Tm', 'Yb', 'Lu', 'Hf', 'Ta', 'W', 'Re', 'Os', 'Ir', 'Pt', 'Au', 'Hg', 'Tl', 'Pb', 'Bi', 'Po', 'At', 'Rn', 'Fr', 'Ra', 'Ac', 'Th', 'Pa', 'U', 'Np', 'Pu', 'Am', 'Cm', 'Bk', 'Cf', 'Es', 'Fm'];
export const sup = (n) => String(n).split('').map((d) => (d === '-' ? '⁻' : '⁰¹²³⁴⁵⁶⁷⁸⁹'[d])).join('');
export const sub = (n) => String(n).split('').map((d) => (d === '-' ? '₋' : '₀₁₂₃₄₅₆₇₈₉'[d])).join('');
export const nuclide = (Z, A) => `${sup(A)}${sub(Z)}${SYM[Z] ?? '?'}`;

export function ball(ctx, x, y, r, proton) {
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r);
  g.addColorStop(0, proton ? '#ff9a8f' : '#d7dde3'); g.addColorStop(1, proton ? '#c8352b' : '#7d8994');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
}
// nucleons packed on a sunflower spiral, protons and neutrons mixed regularly
export function drawNucleus(ctx, cx, cy, Z, N, r) {
  const A = Z + N, R = r * 1.05 * Math.sqrt(A);
  const pts = [];
  for (let i = 0; i < A; i++) { const rr = R * Math.sqrt((i + 0.5) / A), a = i * 2.39996; pts.push([cx + rr * Math.cos(a), cy + rr * Math.sin(a)]); }
  pts.sort((p, q) => p[1] - q[1]);
  let zLeft = Z;
  pts.forEach(([x, y], i) => { const p = zLeft > 0 && (Z * (i + 1)) / A >= Z - zLeft + 0.5; if (p) zLeft--; ball(ctx, x, y, r, p); });
}
