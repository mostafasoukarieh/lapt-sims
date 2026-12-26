// Sec 2 H — Chapter 3: transformer, power transmission, electric meter and bill.
import strings from './strings.js';
import { runSim, note, box, line, dot, clamp, TAU, calcStatus, calcSig, calcTable } from '../../../shared/tab-kit.js';
import { t } from '../../../shared/i18n.js';
import { num, qty } from '../../../shared/format.js';
import { cssVar, roundRect } from '../../../shared/draw.js';
import { drawMeterBox, drawCurrentArrows, drawLamp } from '../../../shared/circuit-draw.js';

const TIERS = [[200, 80], [600, 90], [Infinity, 100]]; // book, question 18 (L.L. per kWh)
function bill(kWh) {
  let prev = 0, total = 0;
  for (const [top, price] of TIERS) { total += Math.max(0, Math.min(kWh, top) - prev) * price; prev = top; }
  return total;
}
const coil = (ctx, x, y1, y2, n, color) => {
  const k = clamp(Math.round(n / 50), 2, 20);
  ctx.strokeStyle = color; ctx.lineWidth = 3;
  for (let i = 0; i < k; i++) { const y = y1 + ((i + 0.5) * (y2 - y1)) / k; ctx.beginPath(); ctx.ellipse(x, y, 30, 6, 0, 0, TAU); ctx.stroke(); }
};
const trans = (s) => {
  const on = s.source === 'ac';
  const V2 = on ? (s.v1 * s.n2) / s.n1 : 0;
  const I2 = on ? V2 / s.r : 0;
  const I1 = on ? (I2 * s.n2) / s.n1 : 0;
  return { V2, I2, I1, P: V2 * I2 };
};
const net = (s) => {
  const P = s.p * 1000, U = s.u * 1000, I = P / U, loss = s.r * I * I;
  return { I, loss, pct: (loss / P) * 100, out: P - loss, ok: loss < P };
};

const tabs = {
  transformer: {
    height: 400,
    state: () => ({ source: 'ac', v1: 220, n1: 400, n2: 100, r: 50, rows: [], fb: null, ph: 0 }),
    controls: (s, ui) => [
      ui.seg('ctl.source', 'source', [['ac', 'src.ac'], ['dc', 'src.dc']]),
      ui.slider('ctl.v1', 'v1', 20, 240, 10, { unit: 'V' }),
      ui.slider('ctl.n1', 'n1', 100, 1000, 100),
      ui.slider('ctl.n2', 'n2', 100, 1000, 100),
      ui.slider('ctl.load', 'r', 10, 200, 10, { unit: 'Ω' }),
      ui.row(ui.button('ctl.record', () => { if (s.source === 'ac' && s.rows.length < 5) { s.rows.push({ v1: s.v1, n1: s.n1, n2: s.n2, ...trans(s) }); s.fb = null; } }, { primary: true, disabled: () => s.source !== 'ac' })),
      ui.hint('hint.transformer'),
    ],
    step: (s, dt) => { s.ph += dt; },
    draw(ctx, s) {
      const d = trans(s), wire = cssVar('--wire');
      // iron core
      ctx.strokeStyle = cssVar('--pan-metal'); ctx.lineWidth = 36; ctx.lineJoin = 'round'; ctx.strokeRect(200, 90, 200, 220);
      coil(ctx, 200, 120, 280, s.n1, cssVar('--copper'));
      coil(ctx, 400, 120, 280, s.n2, cssVar('--accent'));
      line(ctx, [[175, 122], [80, 122], [80, 175]], wire); line(ctx, [[175, 278], [80, 278], [80, 225]], wire);
      line(ctx, [[425, 122], [520, 122], [520, 165]], wire); line(ctx, [[425, 278], [520, 278], [520, 225]], wire);
      ctx.strokeStyle = wire; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(80, 200, 25, 0, TAU); ctx.stroke();
      note(ctx, s.source === 'ac' ? '∼' : '=', 80, 200, { size: 28 });
      drawLamp(ctx, { x: 520, y: 225, glow: clamp(d.P / 60, d.P > 0 ? 0.15 : 0, 1.5) });
      drawMeterBox(ctx, { x: 80, y: 50, kind: 'V', name: 'V1', text: num(s.v1, 0), unit: 'V' });
      drawMeterBox(ctx, { x: 520, y: 50, kind: 'V', name: 'V2', text: num(d.V2, 0), unit: 'V' });
      drawMeterBox(ctx, { x: 80, y: 340, kind: 'A', name: 'I1', text: num(d.I1, 2), unit: 'A' });
      drawMeterBox(ctx, { x: 520, y: 340, kind: 'A', name: 'I2', text: num(d.I2, 2), unit: 'A' });
      // magnetic field in the core (alternating)
      if (s.source === 'ac') { const a = Math.sin(s.ph * 3); ctx.globalAlpha = Math.abs(a) * 0.8; drawCurrentArrows(ctx, a > 0 ? [[200, 90], [400, 90], [400, 310], [200, 310], [200, 90]] : [[200, 90], [200, 310], [400, 310], [400, 90], [200, 90]], s.ph * 40); ctx.globalAlpha = 1; }
      note(ctx, `n1 = ${s.n1}`, 200, 355); note(ctx, `n2 = ${s.n2}`, 400, 355);
      note(ctx, t('primary'), 200, 45, { muted: true }); note(ctx, t('secondary'), 400, 45, { muted: true });
      note(ctx, t('core'), 300, 384, { muted: true });
    },
    measures: (s) => [['m.type', s.source !== 'ac' ? '—' : s.n2 > s.n1 ? t('up') : s.n2 < s.n1 ? t('down') : t('same')], ['m.v1', qty(s.v1, 0, 'V')], ['m.i1', qty(trans(s).I1, 2, 'A')]],
    status: (s) => (s.source === 'dc' ? [t('fb.dc'), 'warn'] : calcStatus(s)),
    tableSig: (s) => calcSig(s.rows) + s.rows.length,
    table: (s, api) => calcTable(s, api, [
      ['n1 ; n2', (r) => `${r.n1} ; ${r.n2}`],
      ['V1 (V)', (r) => num(r.v1, 0)],
      [`${t('sym.U')}2 (V)`, (r) => ({ key: 'V2', expected: r.V2, decimals: 1, tol: r.V2 * 0.01 })],
      ['I2 / I1', (r) => ({ key: 'k', expected: r.n1 / r.n2, decimals: 2, tol: (r.n1 / r.n2) * 0.01 })],
    ]),
  },

  transport: {
    height: 360,
    state: () => ({ p: 20, u: 0.22, r: 2, use: 'no', flow: 0 }),
    controls: (s, ui) => [
      ui.seg('ctl.use', 'use', [['no', 'use.no'], ['yes', 'use.yes']], (v) => { s.u = v === 'yes' ? 15 : 0.22; ui.rebuild(); }),
      ui.slider('ctl.p', 'p', 5, 500, 5, { unit: 'kW' }),
      s.use === 'yes' ? ui.slider('ctl.u', 'u', 1, 100, 1, { unit: 'kV' }) : null,
      ui.slider('ctl.r', 'r', 0.1, 5, 0.1, { unit: 'Ω', decimals: 1 }),
      ui.hint('hint.transport'),
    ],
    step: (s, dt) => { s.flow += dt * clamp(net(s).I / 4, 8, 120); },
    draw(ctx, s) {
      const d = net(s), up = s.use === 'yes';
      const heat = clamp(d.pct / 30, 0, 1);
      box(ctx, 16, 110, 90, 110, cssVar('--surface-2'), cssVar('--border'));
      note(ctx, t('station'), 61, 130); line(ctx, [[30, 200], [30, 160], [50, 175], [50, 160], [70, 175], [92, 175], [92, 200]], cssVar('--muted'), 2);
      const tr = (x, lab) => { box(ctx, x - 26, 140, 52, 50, cssVar('--device'), cssVar('--border')); ctx.strokeStyle = cssVar('--copper'); ctx.lineWidth = 2.5; for (const dx of [-8, 8]) { ctx.beginPath(); ctx.arc(x + dx, 165, 11, 0, TAU); ctx.stroke(); } note(ctx, lab, x, 208, { size: 11 }); };
      const x1 = up ? 188 : 106, x2 = up ? 412 : 494;
      if (up) { line(ctx, [[106, 165], [162, 165]], cssVar('--wire'), 3); tr(188, t('stepUp')); line(ctx, [[438, 165], [494, 165]], cssVar('--wire'), 3); tr(412, t('stepDown')); }
      const a = up ? 214 : x1, b = up ? 386 : x2;
      for (const px of [a + (b - a) * 0.25, a + (b - a) * 0.75]) { line(ctx, [[px - 18, 250], [px, 120], [px + 18, 250]], cssVar('--muted'), 2); line(ctx, [[px - 22, 140], [px + 22, 140]], cssVar('--muted'), 2); }
      const col = `rgb(${Math.round(120 + 135 * heat)}, ${Math.round(130 - 90 * heat)}, ${Math.round(150 - 120 * heat)})`;
      line(ctx, [[a, 165], [(a + b) / 2, 150], [b, 165]], col, 4 + 4 * heat);
      drawCurrentArrows(ctx, [[a, 165], [(a + b) / 2, 150], [b, 165]], s.flow);
      if (heat > 0.05) { ctx.globalAlpha = heat; for (let k = 1; k < 6; k++) note(ctx, '♨', a + ((b - a) * k) / 6, 100, { size: 20, color: cssVar('--accent') }); ctx.globalAlpha = 1; }
      box(ctx, 494, 120, 90, 100, cssVar('--surface-2'), cssVar('--border'));
      line(ctx, [[510, 210], [510, 165], [539, 140], [568, 165], [568, 210]], cssVar('--muted'), 2);
      dot(ctx, 539, 180, 9, d.ok && d.pct < 50 ? '#ffd23f' : cssVar('--muted'));
      note(ctx, t('town'), 539, 232);
      // share of the power
      const w = 460, x = 70, lossW = clamp(d.pct / 100, 0, 1) * w;
      box(ctx, x, 290, w, 30, cssVar('--good'), null, 6);
      if (lossW > 0) box(ctx, x + w - lossW, 290, lossW, 30, cssVar('--accent'), null, 6);
      note(ctx, `${t('lost')}: ${num(clamp(d.pct, 0, 100), d.pct < 1 ? 3 : 1)} %`, 300, 340);
      note(ctx, up ? qty(s.u, 0, 'kV') : qty(220, 0, 'V'), 300, 75, { size: 18 });
    },
    measures: (s) => { const d = net(s); return [['m.U', s.use === 'yes' ? qty(s.u, 0, 'kV') : qty(220, 0, 'V')], ['m.I', qty(d.I, 1, 'A')], ['m.loss', d.ok ? qty(d.loss / 1000, d.loss < 1000 ? 3 : 1, 'kW') : '—'], ['m.out', d.ok ? qty(d.out / 1000, 1, 'kW') : '—']]; },
    status: (s) => { const d = net(s); return !d.ok ? [t('fb.impossible'), 'bad'] : d.pct > 10 ? [t('fb.high'), 'warn'] : [t('fb.low'), 'good']; },
  },

  meter: {
    height: 330,
    state: () => ({ last: 4532, now: 5411, rows: [], fb: null }),
    controls: (s, ui) => [
      ui.row(
        ui.button('ctl.next', () => { s.last = s.now; s.now += 80 + Math.floor(Math.random() * 900); }),
        ui.button('ctl.bill', () => { if (!s.rows.some((r) => r.now === s.now) && s.rows.length < 4) s.rows.push({ last: s.last, now: s.now }); }, { primary: true }),
      ),
      ui.hint('hint.meter'),
    ],
    draw(ctx, s) {
      const meter = (y, value, lab) => {
        note(ctx, lab, 150, y + 30, { size: 14 });
        box(ctx, 260, y, 230, 62, cssVar('--device'), cssVar('--border'), 10);
        const str = String(value).padStart(5, '0');
        [...str].forEach((c, i) => { ctx.fillStyle = '#111'; roundRect(ctx, 270 + i * 36, y + 10, 32, 42, 4); ctx.fill(); note(ctx, c, 286 + i * 36, y + 32, { size: 24, color: '#fff', halo: false }); });
        note(ctx, 'kWh', 470, y + 32, { halo: false });
      };
      meter(20, s.last, t('lastReading'));
      meter(100, s.now, t('newReading'));
      note(ctx, t('tariff'), 300, 205, { size: 15 });
      TIERS.forEach(([, price], i) => {
        box(ctx, 90, 220 + i * 34, 420, 30, cssVar('--surface-2'), cssVar('--border'), 6);
        note(ctx, t(`tier${i + 1}`), 110, 235 + i * 34, { align: 'left' });
        note(ctx, `${price} ${t('ll')} / kWh`, 490, 235 + i * 34, { align: 'right' });
      });
    },
    measures: (s) => [['m.last', qty(s.last, 0, 'kWh')], ['m.now', qty(s.now, 0, 'kWh')]],
    status: calcStatus,
    tableSig: (s) => calcSig(s.rows) + s.rows.length,
    table: (s, api) => calcTable(s, api, [
      [t('col.reading'), (r) => `${r.last} → ${r.now}`],
      ['E (kWh)', (r) => ({ key: 'E', expected: r.now - r.last, decimals: 0, tol: 0.1 })],
      [t('col.cost'), (r) => ({ key: 'C', expected: bill(r.now - r.last), decimals: 0, tol: 0.5 })],
    ]),
  },
};

runSim({ strings, tabs });
