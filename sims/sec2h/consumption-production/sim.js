// Sec 2 H — Chapter 2: consumption and production of electric energy (not required in 2026–2027).
import strings from './strings.js';
import { runSim, note, box, line, dot, vec, clamp, TAU, calcStatus, calcSig, calcTable } from '../../../shared/tab-kit.js';
import { t } from '../../../shared/i18n.js';
import { num, qty } from '../../../shared/format.js';
import { cssVar } from '../../../shared/draw.js';

const motorI = (s) => (s.blocked ? s.V / s.r : Math.max(0, (s.V - s.e) / s.r));
const emf = (s) => (s.blocked ? 0 : s.e);

const tabs = {
  motor: {
    height: 320,
    state: () => ({ V: 6, e: 4, r: 1, blocked: false, a: 0, rows: [], fb: null }),
    controls: (s, ui) => [
      ui.slider('ctl.V', 'V', 3, 12, 1, { unit: 'V' }),
      ui.slider('ctl.e', 'e', 1, 6, 1, { unit: 'V' }),
      ui.slider('ctl.r', 'r', 0.5, 4, 0.5, { unit: 'Ω', decimals: 1 }),
      ui.row(
        ui.button('ctl.block', () => { s.blocked = !s.blocked; }),
        ui.button('ctl.record', () => { if (s.rows.length < 3 && s.V >= s.e && !s.blocked) s.rows.push({ V: s.V, e: s.e, r: s.r }); }, { primary: true }),
      ),
      ui.hint('hint.motor'),
    ],
    step: (s, dt) => { if (!s.blocked && s.V > s.e) s.a += dt * s.e * 2; },
    draw(ctx, s) {
      const I = motorI(s), pc = s.V * I, pu = emf(s) * I, ph = s.r * I * I;
      box(ctx, 40, 90, 90, 130, cssVar('--surface-2'), cssVar('--border'), 10);
      note(ctx, `${s.V} V`, 85, 155, { size: 20, halo: false }); note(ctx, t('source'), 85, 240);
      line(ctx, [[130, 110], [230, 110]], cssVar('--wire'), 4); line(ctx, [[130, 200], [230, 200]], cssVar('--wire'), 4);
      dot(ctx, 290, 155, 68, cssVar('--pan-metal'));
      for (let k = 0; k < 6; k++) { const a = s.a + (k * TAU) / 6; line(ctx, [[290, 155], [290 + 56 * Math.cos(a), 155 + 56 * Math.sin(a)]], k ? cssVar('--copper') : cssVar('--accent'), 9); }
      dot(ctx, 290, 155, 12, cssVar('--text'));
      note(ctx, t(s.blocked ? 'blocked' : 'motorName'), 290, 245);
      if (ph > 4) note(ctx, '♨', 290, 70, { size: 36, color: cssVar('--bad') });
      const bar = (y, p, c, lab) => { note(ctx, lab, 400, y - 12, { align: 'left' }); box(ctx, 400, y, clamp(p * 2.5, 1, 180), 18, c, null, 4); note(ctx, qty(p, 1, 'W'), 590, y - 12, { align: 'right' }); };
      bar(80, pc, cssVar('--primary'), t('pc')); bar(150, pu, cssVar('--good'), t('pu')); bar(220, ph, cssVar('--bad'), t('ph'));
    },
    measures: (s) => [['m.V', qty(s.V, 0, 'V')], ['m.I', qty(motorI(s), 2, 'A')], ['m.e', qty(emf(s), 0, 'V')], ['m.r', qty(s.r, 1, 'Ω')]],
    status: (s) => (s.blocked ? [t('fb.block'), 'bad'] : s.V <= s.e ? [t('fb.low'), 'warn'] : calcStatus(s)),
    tableSig: (s) => calcSig(s.rows) + s.rows.length,
    table: (s, api) => calcTable(s, api, [
      ['V ; e ; r', (x) => `${x.V} ; ${x.e} ; ${num(x.r, 1)}`],
      ['I (A)', (x) => `${num((x.V - x.e) / x.r, 2)}`],
      ['V I (W)', (x) => ({ key: 'c', expected: (x.V * (x.V - x.e)) / x.r, decimals: 1, tol: 0.11 })],
      ['e I (W)', (x) => ({ key: 'u', expected: (x.e * (x.V - x.e)) / x.r, decimals: 1, tol: 0.11 })],
      ['r I² (W)', (x) => ({ key: 'h', expected: (x.V - x.e) ** 2 / x.r, decimals: 1, tol: 0.11 })],
    ]),
  },

  electrolysis: {
    height: 340,
    state: () => ({ closed: false, ph: 0 }),
    controls: (s, ui) => [ui.row(ui.button('ctl.switch', () => { s.closed = !s.closed; }, { primary: true })), ui.hint('hint.elec')],
    step: (s, dt) => { if (s.closed) s.ph += dt; },
    draw(ctx, s) {
      box(ctx, 120, 130, 360, 180, 'rgba(90,170,240,0.22)', cssVar('--glass-stroke'), 16, 4);
      box(ctx, 170, 90, 22, 190, cssVar('--pan-metal'), null, 3); box(ctx, 408, 90, 22, 190, cssVar('--pan-metal'), null, 3);
      line(ctx, [[181, 90], [181, 40], [270, 40]], cssVar('--wire'), 4); line(ctx, [[419, 90], [419, 40], [330, 40]], cssVar('--wire'), 4);
      line(ctx, [[270, 20], [270, 60]], cssVar('--text'), 4); line(ctx, [[290, 30], [290, 50]], cssVar('--text'), 9);
      line(ctx, [[290, 40], [306, 40]], cssVar('--wire'), 4); line(ctx, [[330, 40], s.closed ? [306, 40] : [308, 20]], cssVar('--text'), 4);
      note(ctx, '+', 255, 20, { size: 20 }); note(ctx, t('anode'), 181, 325); note(ctx, t('cathode'), 419, 325);
      // ions: negative to the anode (+), positive to the cathode
      for (let i = 0; i < 6; i++) {
        const u = (s.ph * 0.25 + i / 6) % 1, x = s.closed ? u : 0.15 + 0.13 * i;
        const xp = 210 + 185 * x, xn = 390 - 185 * x;
        dot(ctx, xp, 170 + (i % 3) * 40, 12, cssVar('--accent')); note(ctx, '+', xp, 170 + (i % 3) * 40, { color: '#fff', halo: false });
        dot(ctx, xn, 190 + (i % 3) * 40, 12, cssVar('--primary')); note(ctx, '−', xn, 190 + (i % 3) * 40, { color: '#fff', halo: false });
      }
      if (s.closed) for (let i = 0; i < 6; i++) { const v = (s.ph * 0.7 + i / 6) % 1; dot(ctx, 198 + (i % 2) * 6, 270 - 130 * v, 4, '#fff'); dot(ctx, 402 - (i % 2) * 6, 270 - 130 * ((v + 0.4) % 1), 4, '#fff'); }
    },
    measures: (s) => [['m.circuit', t(s.closed ? 'closed' : 'open')], ['m.energy', t(s.closed ? 'en.chem' : 'en.none')]],
    status: (s) => (s.closed ? [t('fb.elec'), 'good'] : null),
  },

  cells: {
    height: 300,
    state: () => ({ n: 2, type: 'dry' }),
    controls: (s, ui) => [
      ui.seg('ctl.type', 'type', [['dry', 'ty.dry'], ['alk', 'ty.alk'], ['lead', 'ty.lead']]),
      ui.slider('ctl.n', 'n', 1, 6, 1),
      ui.hint('hint.cells'),
    ],
    draw(ctx, s) {
      const lead = s.type === 'lead', e = lead ? 2 : 1.5, w = 70, x0 = 300 - (s.n * w) / 2;
      for (let i = 0; i < s.n; i++) {
        const x = x0 + i * w;
        box(ctx, x + 6, 100, 56, 120, lead ? cssVar('--pan-metal') : s.type === 'alk' ? '#b5722f' : '#3f6fb0', cssVar('--border'), 8);
        box(ctx, x + 22, 90, 24, 12, cssVar('--text'), null, 3);
        note(ctx, `${num(e, lead ? 0 : 1)} V`, x + 34, 160, { color: lead ? cssVar('--text') : '#fff', halo: false });
        if (i) line(ctx, [[x - 14, 222], [x + 14, 90]], cssVar('--copper'), 3);
      }
      note(ctx, '−', x0 + 34, 240, { size: 26 }); note(ctx, '+', x0 + (s.n - 1) * w + 34, 64, { size: 24 });
      note(ctx, `${t('vsym')} = ${s.n} × ${num(e, 1)} = ${num(s.n * e, 1)} V`, 300, 275, { size: 18 });
    },
    measures: (s) => [['m.one', qty(s.type === 'lead' ? 2 : 1.5, 1, 'V')], ['m.total', qty(s.n * (s.type === 'lead' ? 2 : 1.5), 1, 'V')]],
    status: (s) => [t(`d.${s.type}`), 'good'],
  },

  plants: {
    height: 320,
    state: () => ({ kind: 'hydro', a: 0 }),
    controls: (s, ui) => [ui.seg('ctl.plant', 'kind', [['fossil', 'pl.fossil'], ['nuclear', 'pl.nuclear'], ['hydro', 'pl.hydro']]), ui.hint('hint.plants')],
    step: (s, dt) => { s.a += dt; },
    draw(ctx, s) {
      const hydro = s.kind === 'hydro';
      if (hydro) { box(ctx, 30, 60, 150, 180, 'rgba(70,140,220,0.6)', null, 4); box(ctx, 180, 50, 30, 190, cssVar('--pan-metal'), null, 3); line(ctx, [[180, 210], [270, 250]], 'rgba(70,140,220,0.8)', 16); }
      else {
        box(ctx, 40, 100, 130, 140, cssVar('--surface-2'), cssVar('--border'), 10);
        note(ctx, s.kind === 'fossil' ? '🔥' : '⚛', 105, 180, { size: 56, halo: false });
        line(ctx, [[170, 130], [270, 130], [270, 220]], cssVar('--glass-stroke'), 14); note(ctx, t('steam'), 222, 108);
        if (s.kind === 'fossil') for (let k = 0; k < 4; k++) { const v = (s.a * 0.4 + k / 4) % 1; dot(ctx, 60 + 14 * Math.sin(v * 6), 95 - 80 * v, 8 + 10 * v, 'rgba(110,110,110,0.45)'); }
      }
      for (let k = 0; k < 8; k++) { const a = s.a * 5 + (k * TAU) / 8; line(ctx, [[300, 240], [300 + 45 * Math.cos(a), 240 + 45 * Math.sin(a)]], cssVar('--copper'), 7); }
      line(ctx, [[345, 240], [400, 240]], cssVar('--text'), 8);
      box(ctx, 400, 200, 80, 80, cssVar('--primary'), null, 10); note(ctx, 'G', 440, 240, { size: 30, color: '#fff', halo: false });
      line(ctx, [[480, 220], [580, 100]], cssVar('--wire'), 3); note(ctx, '💡', 560, 80, { size: 34, halo: false });
      note(ctx, t('turbine'), 300, 305); note(ctx, t('generator'), 440, 305);
    },
    measures: (s) => [['m.source', t(`src.${s.kind}`)], ['m.chain', t(`ch.${s.kind}`)]],
    status: (s) => [t(`env.${s.kind}`), s.kind === 'hydro' ? 'good' : 'warn'],
  },
};

runSim({ strings, tabs, notRequired: true });
