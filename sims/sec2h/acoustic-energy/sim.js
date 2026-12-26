// Sec 2 H — Chapter 11: acoustic energy and physiological qualities of sound (not required in 2026–2027).
import strings from './strings.js';
import { runSim, note, box, line, dot, vec, clamp, TAU, calcStatus, calcSig, calcTable } from '../../../shared/tab-kit.js';
import { t } from '../../../shared/i18n.js';
import { num, qty, sci } from '../../../shared/format.js';
import { cssVar } from '../../../shared/draw.js';
import { createVoice, setMuted, stopAll } from '../../../shared/audio.js';

setMuted(true); // sounds are off by default
let voice = null, voiceKey = '';
const TIMBRE = { fork: [1], violin: [1, 0.6, 0.45, 0.35, 0.25, 0.2, 0.12], flute: [1, 0.35, 0.1] };
function sound(on, f, amp = 0.12, kind = 'fork') {
  if (!on) { stopAll(); voice = null; setMuted(true); return; }
  setMuted(false);
  if (voiceKey !== kind || !voice) { stopAll(); voice = createVoice({ freq: f, harmonics: TIMBRE[kind] }); voiceKey = kind; }
  voice?.setFreq(f); voice?.setGain(amp);
}
const curve = (ctx, y0, amp, cycles, harm, color) => {
  const max = harm.reduce((a, b) => a + b, 0), p = [];
  for (let x = 40; x <= 560; x += 2) { const u = (TAU * cycles * (x - 40)) / 520; p.push([x, y0 - (amp * harm.reduce((s, h, i) => s + h * Math.sin((i + 1) * u), 0)) / Math.sqrt(max)]); }
  line(ctx, p, color, 3);
};

const tabs = {
  energy: {
    height: 260,
    state: () => ({ a: 1, f: 200, on: false }),
    controls: (s, ui) => [
      ui.slider('ctl.a', 'a', 1, 4, 1, { onInput: () => s.on && sound(true, s.f, 0.05 * s.a) }),
      ui.slider('ctl.f', 'f', 100, 800, 100, { unit: 'Hz', onInput: () => s.on && sound(true, s.f, 0.05 * s.a) }),
      ui.row(ui.button('ctl.sound', () => { s.on = !s.on; sound(s.on, s.f, 0.05 * s.a); })),
      ui.hint('hint.energy'),
    ],
    draw(ctx, s) {
      line(ctx, [[40, 90], [560, 90]], cssVar('--muted'), 1, [5, 5]);
      curve(ctx, 90, 17 * s.a, s.f / 100, [1], cssVar('--primary'));
      const E = s.a * s.a * (s.f / 100) ** 2;
      note(ctx, `${t('energyRel')}: ${s.a}² × ${s.f / 100}² = ${num(E, 0)}`, 300, 190, { size: 16 });
      box(ctx, 40, 215, 520, 22, cssVar('--surface-2'), cssVar('--border'), 6);
      box(ctx, 40, 215, Math.max(4, (520 * E) / 1024), 22, cssVar('--accent'), null, 0);
    },
    measures: (s) => [['m.a', `${s.a} a₀`], ['m.f', qty(s.f, 0, 'Hz')], ['m.E', `${num(s.a ** 2 * (s.f / 100) ** 2, 0)} E₀`]],
  },

  level: {
    height: 340,
    state: () => ({ L: 60, rows: [], fb: null }),
    controls: (s, ui) => [
      ui.slider('ctl.L', 'L', 0, 140, 10, { unit: 'dB' }),
      ui.row(ui.button('ctl.record', () => { if (s.rows.length < 4 && !s.rows.some((r) => r.L === s.L)) s.rows.push({ L: s.L }); }, { primary: true })),
      ui.hint('hint.level'),
    ],
    draw(ctx, s) {
      const x = (L) => 40 + (L / 140) * 520;
      [[0, 60, '#1f9d55'], [60, 90, '#e3a400'], [90, 120, '#e8701c'], [120, 140, '#d9352b']].forEach(([a, b, c]) => box(ctx, x(a), 130, x(b) - x(a), 44, c, null, 0));
      for (let L = 0; L <= 140; L += 20) note(ctx, `${L}`, x(L), 192);
      note(ctx, 'dB', 580, 192, { muted: true });
      vec(ctx, x(s.L), 80, x(s.L), 128, cssVar('--text'), 4, 12);
      const ico = s.L < 20 ? '🤫' : s.L < 50 ? '📖' : s.L < 70 ? '💬' : s.L < 90 ? '🚗' : s.L < 110 ? '🎸' : s.L < 130 ? '🔨' : '🧨';
      note(ctx, ico, x(clamp(s.L, 10, 130)), 50, { size: 42, halo: false });
      note(ctx, t(s.L === 0 ? 'thr.hear' : s.L <= 60 ? 'z.safe' : s.L <= 90 ? 'z.noise' : s.L < 130 ? 'z.harm' : 'z.pain'), 300, 245, { size: 18 });
      const I = 10 ** (s.L / 10 - 12);
      note(ctx, `I = ${sci(I, 1)} W/m²`, 300, 290, { size: 18 });
    },
    measures: (s) => [['m.L', qty(s.L, 0, 'dB')], ['m.I', `${sci(10 ** (s.L / 10 - 12), 1)} W/m²`]],
    status: (s) => calcStatus(s) || (s.L > 90 ? [t('fb.harm'), 'bad'] : null),
    tableSig: (s) => calcSig(s.rows) + s.rows.length,
    table: (s, api) => calcTable(s, api, [
      ['I (W/m²)', (r) => sci(10 ** (r.L / 10 - 12), 1)],
      ['L = 10 log (I / I₀) (dB)', (r) => ({ key: 'L', expected: r.L, decimals: 0, tol: 0.5 })],
    ]),
  },

  pitch: {
    height: 250,
    state: () => ({ f: 250, on: false }),
    controls: (s, ui) => [
      ui.slider('ctl.f', 'f', 100, 8000, 50, { unit: 'Hz', onInput: () => s.on && sound(true, s.f) }),
      ui.row(ui.button('ctl.sound', () => { s.on = !s.on; sound(s.on, s.f); })),
      ui.hint('hint.pitch'),
    ],
    draw(ctx, s) {
      curve(ctx, 100, 55, clamp(s.f / 100, 1, 60), [1], cssVar('--primary'));
      note(ctx, t(s.f < 300 ? 'pi.thick' : s.f <= 3000 ? 'pi.medium' : 'pi.sharp'), 300, 215, { size: 20 });
    },
    measures: (s) => [['m.f', qty(s.f, 0, 'Hz')], ['m.pitch', t(s.f < 300 ? 'pi.thick' : s.f <= 3000 ? 'pi.medium' : 'pi.sharp')]],
  },

  timbre: {
    height: 340,
    state: () => ({ kind: 'fork', on: false }),
    controls: (s, ui) => [
      ui.seg('ctl.inst', 'kind', [['fork', 'i.fork'], ['violin', 'i.violin'], ['flute', 'i.flute']], () => s.on && sound(true, 440, 0.1, s.kind)),
      ui.row(ui.button('ctl.sound', () => { s.on = !s.on; sound(s.on, 440, 0.1, s.kind); })),
      ui.hint('hint.timbre'),
    ],
    draw(ctx, s) {
      Object.keys(TIMBRE).forEach((k, i) => {
        const y = 60 + i * 105, sel = k === s.kind;
        ctx.globalAlpha = sel ? 1 : 0.3;
        note(ctx, t(`i.${k}`), 40, y - 42, { align: 'left' });
        curve(ctx, y, 30, 3, TIMBRE[k], cssVar(sel ? '--accent' : '--text'));
        ctx.globalAlpha = 1;
      });
      for (const x of [40 + 520 / 3, 40 + 1040 / 3]) line(ctx, [[x, 20], [x, 320]], cssVar('--muted'), 1.5, [5, 6]);
    },
    measures: (s) => [['m.f', '440 Hz'], ['m.inst', t(`i.${s.kind}`)]],
  },
};

runSim({ strings, tabs, notRequired: true });
