// Sec 2 H — Chapter 1: electric current (DC, oscilloscope, current from a magnet, energy and power).
import strings from './strings.js';
import { runSim, note, box, line, dot, vec, clamp, TAU, calcStatus, calcSig } from '../../../shared/tab-kit.js';
import { t } from '../../../shared/i18n.js';
import { num, qty } from '../../../shared/format.js';
import { cssVar } from '../../../shared/draw.js';
import { drawScope, vbText, svText } from '../../../shared/oscilloscope.js';
import { drawLamp, drawSwitch, drawDryCell, drawMeterBox, drawCurrentArrows, labelI } from '../../../shared/circuit-draw.js';

const R_LAMP = 1800; // Ω (book, 1.2)
const SV = [1, 2, 5], VB = [0.01, 0.005, 0.002, 0.001, 0.0005];
const APPS = { heater: [220, 5], bulb: [220, 100 / 220], dishwasher: [220, 1200 / 220], lamp20: [20, 0.5], oven: [200, 6] };

const tabs = {
  dc: {
    height: 470,
    state: () => ({ v: 4.5, on: false, time: 0, rows: [], arrows: 0 }),
    controls: (s, ui) => [
      ui.seg('ctl.source', 'v', [[1.5, 'v15'], [4.5, 'v45'], [9, 'v9']], () => { s.rows = []; s.time = 0; }),
      ui.row(ui.button('ctl.switch', () => { s.on = !s.on; }, { primary: true }), ui.button('ctl.record', () => { if (s.rows.length < 8 && s.time <= 4) s.rows.push({ t: s.time, v: s.v, i: (s.v / R_LAMP) * 1000 }); }, { disabled: () => !s.on })),
      ui.hint('hint.dc'),
    ],
    step: (s, dt) => { if (s.on) { s.time = Math.min(4, s.time + dt / 5); s.arrows += dt * 30; } },
    draw(ctx, s) {
      const I = s.on ? (s.v / R_LAMP) * 1000 : 0, wire = cssVar('--wire');
      line(ctx, [[120, 210], [60, 210], [60, 80], [180, 80]], wire, 3);
      line(ctx, [[276, 80], [450, 80], [450, 150]], wire, 3);
      line(ctx, [[390, 150], [390, 210], [244, 210]], wire, 3);
      line(ctx, [[450, 150], [480, 150], [480, 80], [490, 80]], cssVar('--accent'), 2);
      line(ctx, [[586, 80], [595, 80], [595, 186], [390, 186], [390, 150]], wire, 2);
      drawDryCell(ctx, 182, 210, qty(s.v, 1, 'V'));
      drawMeterBox(ctx, { x: 228, y: 80, kind: 'A', name: 'A', text: num(I, 2), unit: 'mA' });
      drawLamp(ctx, { x: 420, y: 150, glow: s.on ? clamp(s.v / 7, 0.2, 1.2) : 0 });
      drawMeterBox(ctx, { x: 538, y: 80, kind: 'V', name: 'V', text: num(s.on ? s.v : 0, 1), unit: 'V' });
      drawSwitch(ctx, { x: 320, y: 210, open: !s.on });
      if (s.on) { drawCurrentArrows(ctx, [[120, 210], [60, 210], [60, 80], [180, 80]], s.arrows); labelI(ctx, 90, 60, 0); }
      note(ctx, `R = ${qty(R_LAMP, 0, 'Ω')}`, 420, 168);
      // two graphs: I(t) and V(t)
      const graph = (x0, yLab, max, key) => {
        const y0 = 430, w = 220, h = 150;
        vec(ctx, x0, y0, x0 + w + 15, y0, cssVar('--text'), 1.5, 7); vec(ctx, x0, y0, x0, y0 - h - 15, cssVar('--text'), 1.5, 7);
        note(ctx, yLab, x0 + 6, y0 - h - 20, { align: 'left' }); note(ctx, `t (${t('min')})`, x0 + w, y0 + 27, { align: 'right' });
        for (let k = 0; k <= 4; k++) note(ctx, String(k), x0 + (k / 4) * w, y0 + 12, { muted: true });
        for (let k = 1; k <= 4; k++) { const v = (max * k) / 4; line(ctx, [[x0, y0 - (h * k) / 4], [x0 + w, y0 - (h * k) / 4]], cssVar('--border'), 1); note(ctx, num(v, max < 6 ? 2 : 1), x0 - 5, y0 - (h * k) / 4, { align: 'right', muted: true }); }
        for (const r of s.rows) dot(ctx, x0 + (r.t / 4) * w, y0 - (r[key] / max) * h, 4.5, cssVar('--accent'));
      };
      graph(50, `${t('sym.I')} (mA)`, (s.v / R_LAMP) * 1600, 'i');
      graph(340, `${t('sym.U')} (V)`, s.v * 1.6, 'v');
    },
    measures: (s) => [['m.time', qty(s.time, 1, t('min'))], ['m.i', qty(s.on ? (s.v / R_LAMP) * 1000 : 0, 2, 'mA')], ['m.u', qty(s.on ? s.v : 0, 1, 'V')]],
    tableSig: (s) => `${s.rows.length}`,
    table: (s, api) => (s.rows.length ? tableOf(s.rows) : null),
  },

  scope: {
    height: 470,
    state: () => ({ kind: 'ac', f: 100, vmax: 4, sv: 2, vb: 0.002, ph: 0, rows: [], fb: null }),
    controls: (s, ui) => [
      ui.seg('ctl.kind', 'kind', [['dc', 'kind.dc'], ['ac', 'kind.ac'], ['rev', 'kind.rev']]),
      ui.slider('ctl.f', 'f', 50, 500, 50, { unit: 'Hz' }),
      ui.slider('ctl.vmax', 'vmax', 1, 8, 1, { unit: 'V' }),
      ui.seg('ctl.sv', 'sv', SV.map((v) => [v, `sv${v}`])),
      ui.seg('ctl.vb', 'vb', VB.map((v) => [v, `vb${v * 1e4}`])),
      ui.row(ui.button('ctl.recordScope', () => {
        if (s.kind !== 'ac') { s.fb = 'dc'; return; }
        const T = 1000 / s.f, divT = T / (s.vb * 1000), m = (2 * s.vmax) / s.sv;
        if (divT > 10 || m > 8) { s.fb = 'off'; return; }
        if (s.rows.length < 5) s.rows.push({ f: s.f, T, vmax: s.vmax, n: divT, m, sv: s.sv, vb: s.vb });
        s.fb = null;
      }, { primary: true })),
      ui.hint('hint.scope'),
    ],
    draw(ctx, s) {
      const perDiv = s.vb, curve = s.kind === 'ac' ? (x) => (s.vmax / s.sv) * Math.sin(TAU * s.f * x * perDiv) : (x) => (s.kind === 'dc' ? 1 : -1) * (s.vmax / s.sv);
      drawScope(ctx, { x: 88, y: 12, d: 38, curve, steady: true, svName: 'Sv', vbName: t('sym.sweep'), svLabel: svText(s.sv), vbLabel: vbText(s.vb) });
    },
    measures: (s) => [['m.sv', svText(s.sv)], ['m.vb', vbText(s.vb)]],
    status: (s) => (s.fb === 'dc' ? [t('fb.dc'), 'warn'] : s.fb === 'off' ? [t('fb.off'), 'warn'] : calcStatus(s)),
    tableSig: (s) => calcSig(s.rows) + s.rows.length,
    table: (s, api) => scopeTable(s, api),
  },

  magnet: {
    height: 380,
    state: () => ({ x: 470, target: null, i: 0, flux: null, pol: 1, turns: 300, offset: 0 }),
    controls: (s, ui) => [
      ui.seg('ctl.pole', 'pol', [[1, 'pole.N'], [-1, 'pole.S']], () => { s.flux = null; }),
      ui.slider('ctl.turns', 'turns', 100, 600, 100),
      ui.row(ui.button('ctl.in', () => { s.target = 250; }, { primary: true }), ui.button('ctl.out', () => { s.target = 500; })),
      ui.hint('hint.magnet'),
    ],
    step(s, dt) {
      if (s.target != null) { const d = s.target - s.x, v = 320 * dt; if (Math.abs(d) <= v) { s.x = s.target; s.target = null; } else s.x += Math.sign(d) * v; }
      const flux = s.pol * Math.exp(-(((s.x - 190) / 110) ** 2));
      if (s.flux == null) s.flux = flux;
      const raw = ((flux - s.flux) / dt) * s.turns * 0.1;
      s.flux = flux;
      s.i += (raw - s.i) * Math.min(1, dt / 0.06);
      if (Math.abs(s.i) < 0.3) s.i = 0;
    },
    down(p, s) { if (Math.abs(p.y - 270) < 60 && Math.abs(p.x - s.x) < 90) { s.offset = s.x - p.x; s.target = null; return true; } return false; },
    move(p, s) { s.x = clamp(p.x + s.offset, 200, 510); },
    draw(ctx, s) {
      const n = s.turns / 50;
      // galvanometer
      box(ctx, 200, 20, 200, 140, cssVar('--device'), null, 12);
      ctx.fillStyle = '#fbf8ef'; ctx.beginPath(); ctx.moveTo(300, 135); ctx.arc(300, 135, 90, -Math.PI / 2 - 1, -Math.PI / 2 + 1); ctx.fill();
      for (let k = -5; k <= 5; k++) { const a = -Math.PI / 2 + k * 0.19; line(ctx, [[300 + Math.cos(a) * 76, 135 + Math.sin(a) * 76], [300 + Math.cos(a) * 88, 135 + Math.sin(a) * 88]], '#2b2f36', 1.5); }
      const a = -Math.PI / 2 + clamp(s.i / 80, -1, 1);
      line(ctx, [[300, 135], [300 + Math.cos(a) * 82, 135 + Math.sin(a) * 82]], cssVar('--accent'), 3);
      dot(ctx, 300, 135, 5, '#2b2f36');
      note(ctx, 'G', 300, 150, { halo: false });
      // coil (back half), magnet, coil (front half)
      const coil = (front) => {
        for (let k = 0; k < n; k++) {
          const x = 130 + (k * 140) / Math.max(1, n - 1);
          ctx.strokeStyle = cssVar('--copper'); ctx.lineWidth = 3; ctx.globalAlpha = front ? 1 : 0.45; ctx.beginPath();
          ctx.ellipse(x, 270, 9, 45, 0, front ? -Math.PI / 2 : Math.PI / 2, front ? Math.PI / 2 : (3 * Math.PI) / 2); ctx.stroke(); ctx.globalAlpha = 1;
        }
      };
      coil(false);
      const L = 120, N = s.pol > 0;
      ctx.fillStyle = N ? '#d6342c' : '#2f74c8'; ctx.fillRect(s.x - L / 2, 256, L / 2, 28);
      ctx.fillStyle = N ? '#2f74c8' : '#d6342c'; ctx.fillRect(s.x, 256, L / 2, 28);
      note(ctx, N ? 'N' : 'S', s.x - 45, 270, { color: '#fff', halo: false, size: 16 });
      note(ctx, N ? 'S' : 'N', s.x + 45, 270, { color: '#fff', halo: false, size: 16 });
      coil(true);
      line(ctx, [[130, 315], [130, 345], [60, 345], [60, 90], [200, 90]], cssVar('--wire'), 2.5);
      line(ctx, [[270, 315], [270, 355], [580, 355], [580, 90], [400, 90]], cssVar('--wire'), 2.5);
      note(ctx, t('coil'), 200, 368, { muted: true });
    },
    measures: (s) => [['m.g', s.i > 0 ? t('dev.right') : s.i < 0 ? t('dev.left') : t('dev.none')], ['m.kind', t('m.alt')]],
  },

  energy: {
    height: 340,
    state: () => ({ app: 'heater', min: 10, rows: [], fb: null, spin: 0 }),
    controls: (s, ui) => [
      ui.seg('ctl.app', 'app', Object.keys(APPS).map((k) => [k, `app.${k}`])),
      ui.slider('ctl.min', 'min', 5, 300, 5, { unit: 'min' }),
      ui.row(ui.button('ctl.calc', () => {
        const [V, I] = APPS[s.app];
        if (s.rows.length < 5) s.rows.push({ app: s.app, V, I, s: s.min * 60 });
      }, { primary: true })),
      ui.hint('hint.energy'),
    ],
    step: (s, dt) => { s.spin += dt * APPS[s.app][0] * APPS[s.app][1] / 300; },
    draw(ctx, s) {
      const [V, I] = APPS[s.app], P = V * I;
      box(ctx, 40, 40, 220, 160, cssVar('--surface-2'), cssVar('--border'), 14);
      note(ctx, t(`app.${s.app}`), 150, 68, { size: 17 });
      note(ctx, qty(V, 0, 'V'), 150, 110, { size: 22 });
      note(ctx, qty(I, 2, 'A'), 150, 145, { size: 22 });
      note(ctx, qty(s.min, 0, 'min'), 150, 180, { muted: true, size: 15 });
      line(ctx, [[260, 120], [340, 120]], cssVar('--wire'), 4);
      drawCurrentArrows(ctx, [[340, 120], [260, 120]], s.spin * 40);
      box(ctx, 340, 40, 220, 160, cssVar('--device'), null, 14);
      note(ctx, t('meter'), 450, 62, { halo: false });
      ctx.fillStyle = cssVar('--pan-metal'); ctx.beginPath(); ctx.ellipse(450, 130, 80, 20, 0, 0, TAU); ctx.fill();
      const m = Math.cos(s.spin), k = Math.sin(s.spin);
      if (k > 0) dot(ctx, 450 + 72 * m, 130 + 17 * k, 6, cssVar('--accent'));
      note(ctx, t('meterNote'), 450, 180, { halo: false, size: 11 });
      // the energy chain
      note(ctx, 'Q = I × t', 110, 260, { size: 18 });
      note(ctx, `E = ${t('sym.U')} × I × t = ${t('sym.U')} × Q`, 300, 290, { size: 18 });
      note(ctx, `P = E / t = ${t('sym.U')} × I`, 450, 260, { size: 18 });
      note(ctx, '1 kWh = 3.6 × 10⁶ J'.replace('.', t('sym.dec')), 300, 320, { muted: true });
    },
    measures: (s) => [['m.u', qty(APPS[s.app][0], 0, 'V')], ['m.i', qty(APPS[s.app][1], 2, 'A')], ['m.dur', qty(s.min * 60, 0, 's')]],
    status: calcStatus,
    tableSig: (s) => calcSig(s.rows) + s.rows.length,
    table: (s, api) => energyTable(s, api),
  },
};

import { el, createButton } from '../../../shared/controls.js';
import { calcCell } from '../../../shared/calc-cell.js';

function tableOf(rows) {
  return el('table', { class: 'data' }, [
    el('thead', {}, el('tr', {}, [el('th', {}, `t (${t('min')})`), el('th', {}, 'I (mA)'), el('th', {}, `${t('sym.U')} (V)`)])),
    el('tbody', {}, rows.map((r) => el('tr', {}, [el('td', {}, num(r.t, 1)), el('td', {}, num(r.i, 2)), el('td', {}, num(r.v, 1))]))),
  ]);
}
// Calc table shared by the two tabs below: columns are [head, (row) => text | cell options]
function calcTable(s, api, cols) {
  if (!s.rows.length) return null;
  const head = el('tr', {}, cols.map(([h]) => el('th', {}, h)));
  const body = s.rows.map((r) => el('tr', {}, cols.map(([, f]) => {
    const c = f(r);
    return typeof c === 'string' ? el('td', {}, c) : calcCell(r, c.key, { ...c, onCheck: (res) => { s.fb = res; api.refresh(); } });
  })));
  const clear = createButton({ labelKey: 'kit.clear', onClick: () => { s.rows = []; s.fb = null; api.refresh(); } });
  return el('div', {}, [el('table', { class: 'data' }, [el('thead', {}, head), el('tbody', {}, body)]), clear]);
}
const scopeTable = (s, api) => calcTable(s, api, [
  [t('col.n'), (r) => num(r.n, 1)],
  ['T (ms)', (r) => ({ key: 'T', expected: r.T, decimals: 2, tol: r.T * 0.01 })],
  ['f (Hz)', (r) => ({ key: 'f', expected: r.f, decimals: 0, tol: r.f * 0.01 })],
  [t('col.vm'), (r) => ({ key: 'vm', expected: r.vmax, decimals: 1 })],
]);
const energyTable = (s, api) => calcTable(s, api, [
  [t('col.app'), (r) => t(`app.${r.app}`)],
  ['Q (C)', (r) => ({ key: 'Q', expected: r.I * r.s, decimals: 0, tol: r.I * r.s * 0.01 })],
  ['P (W)', (r) => ({ key: 'P', expected: r.V * r.I, decimals: 0, tol: r.V * r.I * 0.01 })],
  ['E (kWh)', (r) => ({ key: 'E', expected: (r.V * r.I * r.s) / 3.6e6, decimals: 3, tol: ((r.V * r.I * r.s) / 3.6e6) * 0.02 + 0.0005 })],
]);

runSim({ strings, tabs });
