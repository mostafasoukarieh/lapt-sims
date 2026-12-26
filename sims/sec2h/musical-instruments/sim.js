// Sec 2 H — Chapter 12: musical instruments, vibrating strings and sound pipes (not required in 2026–2027).
import strings from './strings.js';
import { runSim, note, box, line, dot, vec, TAU, calcStatus, calcSig, calcTable } from '../../../shared/tab-kit.js';
import { t } from '../../../shared/i18n.js';
import { num, qty } from '../../../shared/format.js';
import { cssVar } from '../../../shared/draw.js';
import { createVoice, setMuted, stopAll } from '../../../shared/audio.js';

setMuted(true); // sounds are off by default
let voice = null;
function sound(on, f) {
  if (on && f >= 100 && f <= 15000) { setMuted(false); voice ||= createVoice({ freq: f }); voice?.setFreq(f); voice?.setGain(0.12); } else { stopAll(); voice = null; setMuted(true); }
}
const V = 331; // m/s, as in the book's questions
const fString = (s) => (s.K / (2 * s.L)) * Math.sqrt(s.F / (s.mu / 1000));
const fPipe = (s) => (s.type === 'open' ? (s.K * V) / (2 * s.L) : ((2 * s.K - 1) * V) / (4 * s.L));
const update = (s, f) => () => { if (s.on) sound(true, f(s)); };

const tabs = {
  string: {
    height: 260,
    state: () => ({ L: 0.5, F: 100, mu: 4, K: 1, ph: 0, on: false, rows: [], fb: null }),
    controls: (s, ui) => [
      ui.slider('ctl.L', 'L', 0.25, 1, 0.05, { unit: 'm', decimals: 2, onInput: update(s, fString) }),
      ui.slider('ctl.F', 'F', 25, 400, 25, { unit: 'N', onInput: update(s, fString) }),
      ui.slider('ctl.mu', 'mu', 1, 16, 1, { unit: 'g/m', onInput: update(s, fString) }),
      ui.seg('ctl.K', 'K', [[1, 'k1'], [2, 'k2'], [3, 'k3']], update(s, fString)),
      ui.row(
        ui.button('ctl.sound', () => { s.on = !s.on; sound(s.on, fString(s)); }),
        ui.button('ctl.record', () => { if (s.rows.length >= 4) s.rows.shift(); s.rows.push({ L: s.L, F: s.F, mu: s.mu, K: s.K }); s.fb = null; }, { primary: true }),
      ),
      ui.hint('hint.string'),
    ],
    step: (s, dt) => { s.ph += dt * 9; },
    draw(ctx, s) {
      const x0 = 50, len = 500 * s.L, x1 = x0 + len, y = 120, A = 40 / s.K;
      for (const sign of [1, -1, Math.cos(s.ph)]) { const p = []; for (let i = 0; i <= 120; i++) p.push([x0 + (len * i) / 120, y - sign * A * Math.sin((Math.PI * s.K * i) / 120)]); line(ctx, p, Math.abs(sign) === 1 ? cssVar('--muted') : cssVar('--accent'), Math.abs(sign) === 1 ? 1 : 2 + s.mu / 6); }
      for (const x of [x0, x1]) box(ctx, x - 5, y - 30, 10, 60, cssVar('--wood'), null, 3);
      for (let i = 0; i <= s.K; i++) note(ctx, 'N', x0 + (len * i) / s.K, y + 62);
      for (let i = 0; i < s.K; i++) note(ctx, 'A', x0 + (len * (i + 0.5)) / s.K, y - 62, { color: cssVar('--accent') });
      note(ctx, `L = ${num(s.L, 2)} m`, x0 + len / 2, 225);
    },
    measures: (s) => [['m.L', qty(s.L, 2, 'm')], ['m.F', qty(s.F, 0, 'N')], ['m.mu', qty(s.mu, 0, 'g/m')], ['m.K', `${s.K}`]],
    status: calcStatus,
    tableSig: (s) => calcSig(s.rows) + JSON.stringify(s.rows),
    table: (s, api) => calcTable(s, api, [
      ['L (m) ; F (N) ; μ (g/m) ; K', (r) => `${num(r.L, 2)} ; ${r.F} ; ${r.mu} ; ${r.K}`],
      ['N (Hz)', (r) => { const v = fString(r); return { key: 'N', expected: v, decimals: 1, tol: v * 0.01 }; }],
    ]),
  },

  pipe: {
    height: 270,
    state: () => ({ type: 'open', L: 1, K: 1, ph: 0, on: false, rows: [], fb: null }),
    controls: (s, ui) => [
      ui.seg('ctl.type', 'type', [['open', 'ty.open'], ['closed', 'ty.closed']], update(s, fPipe)),
      ui.slider('ctl.Lp', 'L', 0.2, 1, 0.05, { unit: 'm', decimals: 2, onInput: update(s, fPipe) }),
      ui.seg('ctl.K', 'K', [[1, 'k1'], [2, 'k2'], [3, 'k3']], update(s, fPipe)),
      ui.row(
        ui.button('ctl.sound', () => { s.on = !s.on; sound(s.on, fPipe(s)); }),
        ui.button('ctl.record', () => { if (s.rows.length >= 4) s.rows.shift(); s.rows.push({ type: s.type, L: s.L, K: s.K }); s.fb = null; }, { primary: true }),
      ),
      ui.hint('hint.pipe'),
    ],
    step: (s, dt) => { s.ph += dt * 9; },
    draw(ctx, s) {
      const x0 = 60, len = 480 * s.L, x1 = x0 + len, y = 120, open = s.type === 'open';
      line(ctx, [[x0, y - 45], [x1, y - 45]], cssVar('--text'), 4); line(ctx, [[x0, y + 45], [x1, y + 45]], cssVar('--text'), 4);
      if (!open) line(ctx, [[x1, y - 45], [x1, y + 45]], cssVar('--text'), 8);
      // envelope of the displacement: antinode at the mouth (x0) ; open end antinode, closed end node
      const k = open ? (Math.PI * s.K) : (Math.PI / 2) * (2 * s.K - 1);
      const amp = (u) => 34 * Math.cos(k * u);
      for (const sign of [1, -1]) { const p = []; for (let i = 0; i <= 120; i++) p.push([x0 + (len * i) / 120, y + sign * amp(i / 120)]); line(ctx, p, cssVar('--muted'), 1.5, [5, 4]); }
      for (let i = 1; i < 24; i++) { const u = i / 24, x = x0 + len * u + (len / 40) * Math.cos(k * u) * Math.sin(s.ph); dot(ctx, x, y + ((i % 3) - 1) * 14, 4, cssVar('--primary')); }
      const n = open ? s.K : s.K - 1;
      for (let i = 0; i <= n; i++) note(ctx, 'A', x0 + (len * i * Math.PI) / k, y - 64, { color: cssVar('--accent') });
      for (let i = 0; i < s.K; i++) note(ctx, 'N', x0 + (len * (i + 0.5) * Math.PI) / k, y + 64);
      note(ctx, `L = ${num(s.L, 2)} m`, x0 + len / 2, 230);
    },
    measures: (s) => [['m.L', qty(s.L, 2, 'm')], ['m.v', qty(V, 0, 'm/s')], ['m.harm', `${s.type === 'open' ? s.K : 2 * s.K - 1}`]],
    status: calcStatus,
    tableSig: (s) => calcSig(s.rows) + JSON.stringify(s.rows),
    table: (s, api) => calcTable(s, api, [
      [t('col.pipe'), (r) => `${t(`ty.${r.type}`)} ; ${num(r.L, 2)} m ; K = ${r.K}`],
      ['N (Hz)', (r) => { const v = fPipe(r); return { key: 'N', expected: v, decimals: 1, tol: v * 0.01 }; }],
    ]),
  },

  families: {
    height: 260,
    state: () => ({ fam: 'string' }),
    controls: (s, ui) => [ui.seg('ctl.fam', 'fam', [['string', 'fa.string'], ['wind', 'fa.wind'], ['perc', 'fa.perc']]), ui.hint('hint.fam')],
    draw(ctx, s) {
      const set = { string: [['🎸', 'guitar'], ['🎻', 'violin'], ['🎹', 'piano']], wind: [['🎺', 'trumpet'], ['🎷', 'saxophone'], ['🪈', 'flute']], perc: [['🥁', 'drum'], ['🪘', 'tabla'], ['🔔', 'bell']] }[s.fam];
      set.forEach(([ico, id], i) => { const x = 110 + i * 190; box(ctx, x - 75, 60, 150, 140, cssVar('--surface-2'), cssVar('--border'), 14); note(ctx, ico, x, 118, { size: 60, halo: false }); note(ctx, t(`in.${id}`), x, 178, { halo: false }); });
    },
    measures: (s) => [['m.fam', t(`fa.${s.fam}`)]],
    status: (s) => [t(`d.${s.fam}`), 'good'],
  },
};

runSim({ strings, tabs, notRequired: true });
