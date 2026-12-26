// Sec 2 H — Chapter 8: lasers (not required in 2026–2027).
import strings from './strings.js';
import { runSim, note, box, line, dot, vec, clamp, TAU } from '../../../shared/tab-kit.js';
import { t } from '../../../shared/i18n.js';
import { num } from '../../../shared/format.js';
import { cssVar } from '../../../shared/draw.js';

const wave = (ctx, x0, x1, y, lam, ph, color, amp = 8, w = 2.5) => { const p = []; for (let x = x0; x <= x1; x += 3) p.push([x, y - amp * Math.sin((TAU * (x - x0)) / lam - ph)]); line(ctx, p, color, w); };
const atoms = (n) => Array.from({ length: n }, (_, i) => ({ x: 70 + i * (460 / (n - 1)), up: false }));
const excited = (s) => s.atoms.filter((a) => a.up).length;

const tabs = {
  coherent: {
    height: 320,
    state: () => ({ kind: 'lamp', t: 0 }),
    controls: (s, ui) => [ui.seg('ctl.src', 'kind', [['lamp', 'k.lamp'], ['sodium', 'k.sodium'], ['laser', 'k.laser']]), ui.hint('hint.coherent')],
    step: (s, dt) => { s.t += dt; },
    draw(ctx, s) {
      const lams = [40, 90, 55, 130, 70, 105], cols = ['#7a3fd0', '#e5322d', '#2f74e0', '#f28a1c', '#35b04a', '#f2b705'];
      for (let i = 0; i < 6; i++) {
        const lamp = s.kind === 'lamp', laser = s.kind === 'laser', y = 40 + i * (laser ? 14 : 48) + (laser ? 80 : 0);
        wave(ctx, 40, 560, y, lamp ? lams[i] : 70, s.t * 5 - (s.kind === 'sodium' ? i * 1.9 : 0), lamp ? cols[i] : s.kind === 'sodium' ? '#e3a400' : '#e5322d', laser ? 6 : 14);
      }
      note(ctx, t(`n.${s.kind}`), 300, 306);
    },
    measures: (s) => [['m.mono', t(s.kind === 'lamp' ? 'no' : 'yes')], ['m.step', t(s.kind === 'laser' ? 'yes' : 'no')]],
    status: (s) => (s.kind === 'laser' ? [t('fb.coherent'), 'good'] : [t('fb.incoherent'), 'warn']),
  },

  emission: {
    height: 320,
    state: () => ({ atoms: atoms(8), ph: [], out: 0, t: 0 }),
    controls: (s, ui) => [
      ui.row(
        ui.button('ctl.pumpIt', () => { s.atoms.forEach((a, i) => { if (i !== 3 || excited(s) >= 7) a.up = true; }); s.ph = []; s.out = 0; }, { primary: true }),
        ui.button('ctl.send', () => { s.ph.push({ x: 20 }); }),
        ui.button('ctl.reset2', () => { s.atoms = atoms(8); s.ph = []; s.out = 0; }),
      ),
      ui.hint('hint.emission'),
    ],
    step(s, dt) {
      s.t += dt;
      const born = [];
      for (const p of s.ph) {
        const before = p.x; p.x += dt * 130;
        for (const a of s.atoms) if (a.up && before < a.x && p.x >= a.x) { a.up = false; born.push({ x: a.x }); }
      }
      s.ph.push(...born);
      const gone = s.ph.filter((p) => p.x > 590).length;
      s.out = Math.max(s.out, gone || s.out);
      if (s.ph.length && s.ph.every((p) => p.x > 590)) s.ph = [];
    },
    draw(ctx, s) {
      const yg = 240, ye = 90;
      line(ctx, [[40, yg + 16], [560, yg + 16]], cssVar('--muted'), 2); note(ctx, t('ground'), 560, yg + 34, { align: 'right' });
      line(ctx, [[40, ye + 16], [560, ye + 16]], cssVar('--muted'), 2, [6, 5]); note(ctx, t('excitedLevel'), 560, ye - 14, { align: 'right' });
      for (const a of s.atoms) { dot(ctx, a.x, a.up ? ye : yg, 14, cssVar('--primary')); note(ctx, '−', a.x, a.up ? ye : yg, { color: '#fff', halo: false }); }
      s.ph.forEach((p, i) => wave(ctx, p.x - 40, p.x, 140 + (i % 6) * 14, 14, 0, '#e5322d', 5));
      note(ctx, `${t('photons')}: ${s.ph.length}`, 300, 300, { size: 17 });
    },
    measures: (s) => [['m.exc', `${excited(s)} / 8`], ['m.gnd', `${8 - excited(s)} / 8`], ['m.photons', `${s.ph.length}`]],
    status: (s) => (excited(s) > 4 ? [t('fb.inversion'), 'good'] : null),
  },

  ruby: {
    height: 300,
    state: () => ({ on: false, t: 0, level: 0 }),
    controls: (s, ui) => [ui.row(ui.button('ctl.flash', () => { s.on = !s.on; }, { primary: true })), ui.hint('hint.ruby')],
    step(s, dt) { if (s.on) s.t += dt; s.level = clamp(s.level + (s.on ? dt * 0.45 : -dt * 2), 0, 1); },
    draw(ctx, s) {
      box(ctx, 110, 115, 340, 70, `rgba(200,40,70,${0.35 + 0.4 * s.level})`, cssVar('--border'), 10);
      const pts = []; for (let x = 120; x <= 440; x += 4) pts.push([x, 150 + 58 * Math.sin((x - 120) / 9)]);
      line(ctx, pts, s.on && Math.sin(s.t * 14) > 0 ? '#ffd84d' : cssVar('--muted'), 5);
      box(ctx, 80, 100, 16, 100, cssVar('--pan-metal'), null, 3); box(ctx, 464, 100, 16, 100, 'rgba(160,170,185,0.55)', cssVar('--border'), 3);
      const n = Math.round(s.level * 5);
      for (let k = 0; k < n; k++) { const u = (s.t * 1.4 + k / 5) % 2, x = 105 + 340 * (u < 1 ? u : 2 - u); wave(ctx, x, x + 30, 128 + k * 11, 12, s.t * 8, '#ffefef', 3, 2); }
      if (s.level > 0.6) { line(ctx, [[482, 150], [595, 150]], '#e5322d', 3 + 8 * (s.level - 0.6)); note(ctx, t('beam'), 540, 126, { color: '#e5322d' }); }
      note(ctx, t('mirror'), 88, 225); note(ctx, t('partial'), 472, 225); note(ctx, t('rod'), 280, 100); note(ctx, t('tube'), 280, 236);
    },
    measures: (s) => [['m.flash', t(s.on ? 'on' : 'off')], ['m.beam', t(s.level > 0.6 ? 'yes' : 'no')]],
    status: (s) => (s.level > 0.6 ? [t('fb.warning'), 'bad'] : null),
  },
};

runSim({ strings, tabs, notRequired: true });
