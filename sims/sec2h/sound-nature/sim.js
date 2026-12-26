// Sec 2 H — Chapter 9: vibratory nature of sound.
import strings from './strings.js';
import { runSim, note, box, line, dot, vec, clamp, TAU, calcStatus, calcSig, calcTable } from '../../../shared/tab-kit.js';
import { t } from '../../../shared/i18n.js';
import { num, qty } from '../../../shared/format.js';
import { cssVar } from '../../../shared/draw.js';
import { drawTuningFork, drawMicrophone } from '../../../shared/sound-draw.js';
import { createVoice, setMuted, isMuted, stopAll } from '../../../shared/audio.js';

setMuted(true); // sounds are off by default
let voice = null;
function sound(on, f) {
  if (on) { setMuted(false); voice ||= createVoice({ freq: f }); voice?.setFreq(f); voice?.setGain(0.15); } else { stopAll(); voice = null; setMuted(true); }
}

// Gases of the book's question 14 and of its speed table: [id, γ, density relative to air]
const GASES = { air: [1.4, 1], h2: [1.4, 0.07], he: [1.67, 0.14], c2h4: [4 / 3, 0.97], co2: [1.33, 1.52], o2: [1.4, 1.1] };
const laplace = (g, T) => 16.95 * Math.sqrt((GASES[g][0] * (T + 273)) / GASES[g][1]);
// Speeds from the book's tables (m/s)
const MEDIA = { steel: 5200, aluminium: 5000, copper: 3700, lead: 1200, glycerine: 1704, seawater: 1531, water: 1488, mercury: 1450, alcohol: 1207, air: 331 };

const tabs = {
  source: {
    height: 380,
    state: () => ({ f: 440, on: false, tb: 0.5, ph: 0, rows: [], fb: null }),
    controls: (s, ui) => [
      ui.seg('ctl.fork', 'f', [[250, 'f250'], [400, 'f400'], [500, 'f500'], [1000, 'f1000']], () => { if (s.on) sound(true, s.f); }),
      ui.seg('ctl.tb', 'tb', [[0.2, 'tb02'], [0.5, 'tb05'], [1, 'tb1']]),
      ui.row(
        ui.button('ctl.sound', () => { s.on = !s.on; sound(s.on, s.f); }),
        ui.button('ctl.record', () => { if (s.rows.length < 4 && !s.rows.some((r) => r.f === s.f)) s.rows.push({ f: s.f, tb: s.tb }); }, { primary: true }),
      ),
      ui.hint('hint.source'),
    ],
    step: (s, dt) => { s.ph += dt; },
    draw(ctx, s) {
      const d = 4 * Math.sin(s.ph * 40);
      drawTuningFork(ctx, { x: 120, yBox: 190, height: 140, d });
      drawMicrophone(ctx, { x: 250, y: 90, dir: -1 });
      for (let k = 0; k < 3; k++) { const r = ((s.ph * 40 + k * 25) % 75) + 20; ctx.strokeStyle = cssVar('--muted'); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(140, 70, r, -0.6, 0.6); ctx.stroke(); }
      box(ctx, 340, 30, 240, 170, cssVar('--surface-2'), cssVar('--border'), 8);
      note(ctx, t('toScope'), 460, 214, { muted: true });
      // screen: 10 horizontal divisions
      box(ctx, 40, 230, 520, 130, '#0d2416', null, 6);
      for (let i = 0; i <= 10; i++) line(ctx, [[40 + i * 52, 230], [40 + i * 52, 360]], 'rgba(150,255,190,0.2)', 1);
      line(ctx, [[40, 295], [560, 295]], 'rgba(150,255,190,0.35)', 1);
      const Tdiv = 1000 / s.f / s.tb; // period in divisions
      const pts = []; for (let x = 0; x <= 520; x += 2) pts.push([40 + x, 295 - 48 * Math.sin((TAU * x) / 52 / Tdiv)]);
      line(ctx, pts, '#7dffa8', 2.5);
      note(ctx, `${num(s.tb, 1)} ms/div`, 460, 110, { size: 18, halo: false }); note(ctx, t('timebase'), 460, 140, { muted: true, halo: false });
    },
    measures: (s) => [['m.tb', `${num(s.tb, 1)} ms/div`], ['m.wave', t('sinus')]],
    status: calcStatus,
    tableSig: (s) => calcSig(s.rows) + s.rows.length,
    table: (s, api) => calcTable(s, api, [
      [t('col.fork'), (r) => `${s.rows.indexOf(r) + 1}`],
      ['T (ms)', (r) => ({ key: 'T', expected: 1000 / r.f, decimals: 2, tol: 0.051 })],
      ['f (Hz)', (r) => ({ key: 'f', expected: r.f, decimals: 0, tol: r.f * 0.03 })],
    ]),
  },

  vacuum: {
    height: 330,
    state: () => ({ air: 100, pumping: 0, ph: 0 }),
    controls: (s, ui) => [
      ui.row(ui.button('ctl.pump', () => { s.pumping = -1; }, { primary: true }), ui.button('ctl.letin', () => { s.pumping = 1; })),
      ui.hint('hint.vacuum'),
    ],
    step(s, dt) { s.ph += dt; s.air = clamp(s.air + s.pumping * dt * 22, 0, 100); },
    draw(ctx, s) {
      ctx.strokeStyle = cssVar('--glass-stroke'); ctx.lineWidth = 5; ctx.fillStyle = 'rgba(150,200,230,0.12)';
      ctx.beginPath(); ctx.moveTo(150, 270); ctx.lineTo(150, 130); ctx.arc(270, 130, 120, Math.PI, 0); ctx.lineTo(390, 270); ctx.fill(); ctx.stroke();
      box(ctx, 120, 270, 300, 20, cssVar('--pan-metal'), null, 4);
      line(ctx, [[270, 290], [270, 315], [460, 315]], cssVar('--wire'), 6);
      note(ctx, t('pump'), 500, 315, { halo: false });
      for (let k = 0; k < Math.round(s.air * 0.6); k++) { const x = 162 + ((k * 73.7) % 215), y = 70 + ((k * 41.3) % 190); dot(ctx, x + 3 * Math.sin(s.ph * 5 + k), y + 3 * Math.cos(s.ph * 6 + k), 3, cssVar('--primary')); }
      const sh = 2 * Math.sin(s.ph * 50);
      box(ctx, 240 + sh, 180, 60, 60, cssVar('--accent'), null, 30);
      note(ctx, '🔔', 270 + sh, 210, { size: 30, halo: false });
      line(ctx, [[270, 240], [270, 268]], cssVar('--wire'), 3);
      for (let k = 0; k < 3; k++) { ctx.globalAlpha = s.air / 100; ctx.strokeStyle = cssVar('--text'); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(390, 190, 20 + ((s.ph * 40 + k * 22) % 66), -0.6, 0.6); ctx.stroke(); ctx.globalAlpha = 1; }
      note(ctx, '👂', 520, 190, { size: 46, halo: false });
    },
    measures: (s) => [['m.air', `${num(s.air, 0)} %`], ['m.heard', t(s.air > 60 ? 'h.loud' : s.air > 5 ? 'h.weak' : 'h.none')]],
    status: (s) => (s.air <= 5 ? [t('fb.vacuum'), 'good'] : null),
  },

  spring: {
    height: 300,
    state: () => ({ f: 2, v: 200, t: 0, rows: [], fb: null }),
    controls: (s, ui) => [
      ui.slider('ctl.f', 'f', 1, 4, 0.5, { unit: 'Hz', decimals: 1 }),
      ui.seg('ctl.spring', 'v', [[120, 'sp.soft'], [200, 'sp.stiff']]),
      ui.row(ui.button('ctl.record', () => { if (s.rows.length < 4) s.rows.push({ f: s.f, v: s.v / 100 }); }, { primary: true })),
      ui.hint('hint.spring'),
    ],
    step: (s, dt) => { s.t += dt * 0.6; },
    draw(ctx, s) {
      const lam = s.v / s.f, A = Math.min(14, lam / 7);
      const pos = (x0) => x0 + A * Math.sin(TAU * (s.t * s.f - (x0 - 50) / lam));
      for (let i = 0; i <= 80; i++) { const x = pos(50 + i * 6.25); line(ctx, [[x, 90], [x + 4, 170]], i === 40 ? cssVar('--accent') : cssVar('--text'), i === 40 ? 4 : 2); }
      box(ctx, 10 + A * Math.sin(TAU * s.t * s.f), 105, 30, 50, cssVar('--pan-metal'), null, 6);
      const x1 = 50 + lam * ((((s.t * s.f) % 1) + 1) % 1);
      vec(ctx, x1, 200, x1 + lam, 200, cssVar('--accent'), 2); vec(ctx, x1 + lam, 200, x1, 200, cssVar('--accent'), 2);
      note(ctx, `λ = ${num(lam / 100, 2)} m`, x1 + lam / 2, 218, { color: cssVar('--accent') });
      note(ctx, t('compression'), x1, 70); note(ctx, t('rarefaction'), x1 + lam / 2, 50, { muted: true });
      vec(ctx, 380, 260, 540, 260, cssVar('--text'), 2); note(ctx, t('propagation'), 370, 260, { align: 'right' });
    },
    measures: (s) => [['m.f', qty(s.f, 1, 'Hz')], ['m.v', qty(s.v / 100, 1, 'm/s')]],
    status: calcStatus,
    tableSig: (s) => calcSig(s.rows) + s.rows.length,
    table: (s, api) => calcTable(s, api, [
      ['f (Hz)', (r) => num(r.f, 1)], ['v (m/s)', (r) => num(r.v, 1)],
      ['T (s)', (r) => ({ key: 'T', expected: 1 / r.f, decimals: 2, tol: 0.011 })],
      ['λ (m)', (r) => ({ key: 'l', expected: r.v / r.f, decimals: 2, tol: 0.011 })],
    ]),
  },

  gas: {
    height: 280,
    state: () => ({ g: 'air', T: 15, rows: [], fb: null, x: 0 }),
    controls: (s, ui) => [
      ui.seg('ctl.gas', 'g', [['air', 'g.air'], ['h2', 'g.h2'], ['he', 'g.he'], ['c2h4', 'g.c2h4'], ['o2', 'g.o2'], ['co2', 'g.co2']]),
      ui.slider('ctl.T', 'T', 0, 100, 5, { unit: '°C' }),
      ui.row(ui.button('ctl.calc', () => { if (s.rows.length < 4 && !s.rows.some((r) => r.g === s.g && r.T === s.T)) s.rows.push({ g: s.g, T: s.T }); }, { primary: true })),
      ui.hint('hint.gas'),
    ],
    step: (s, dt) => { s.x += dt; },
    draw(ctx, s) {
      const v = laplace(s.g, s.T);
      const lane = (y, label, speed, color) => {
        note(ctx, label, 40, y - 26, { align: 'left' });
        line(ctx, [[40, y], [560, y]], cssVar('--border'), 6);
        const x = 40 + ((s.x * speed * 0.2) % 520);
        for (let k = 0; k < 3; k++) { ctx.strokeStyle = color; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(x - k * 14, y, 18, -1, 1); ctx.stroke(); }
      };
      lane(80, t(`g.${s.g}`), v, cssVar('--accent'));
      lane(180, `${t('g.air')} · 0 °C`, 331, cssVar('--primary'));
      note(ctx, `γ = ${num(GASES[s.g][0], 2)}    d = ${num(GASES[s.g][1], 2)}    T = ${s.T + 273} K`, 300, 250, { size: 15 });
    },
    measures: (s) => [['m.gamma', num(GASES[s.g][0], 2)], ['m.d', num(GASES[s.g][1], 2)], ['m.TK', qty(s.T + 273, 0, 'K')]],
    status: calcStatus,
    tableSig: (s) => calcSig(s.rows) + s.rows.length,
    table: (s, api) => calcTable(s, api, [
      [t('col.gas'), (r) => `${t(`g.${r.g}`)} · ${r.T} °C`],
      ['v (m/s)', (r) => { const v = laplace(r.g, r.T); return { key: 'v', expected: v, decimals: 0, tol: v * 0.01 }; }],
    ]),
  },

  media: {
    height: 330,
    state: () => ({ a: 'steel', b: 'water', d: 1000, t: 0, go: false }),
    controls: (s, ui) => [
      ui.seg('ctl.m1', 'a', [['steel', 'md.steel'], ['aluminium', 'md.aluminium'], ['copper', 'md.copper'], ['lead', 'md.lead']], () => { s.t = 0; s.go = false; }),
      ui.seg('ctl.m2', 'b', [['water', 'md.water'], ['seawater', 'md.seawater'], ['glycerine', 'md.glycerine'], ['mercury', 'md.mercury'], ['alcohol', 'md.alcohol']], () => { s.t = 0; s.go = false; }),
      ui.slider('ctl.d', 'd', 100, 5000, 100, { unit: 'm', onInput: () => { s.t = 0; s.go = false; } }),
      ui.row(ui.button('ctl.hit', () => { s.t = 0; s.go = true; }, { primary: true })),
      ui.hint('hint.media'),
    ],
    step(s, dt) { if (s.go) { s.t += dt * (s.d / 331 / 6); if (s.t * 331 >= s.d) s.go = false; } },
    draw(ctx, s) {
      [s.a, s.b, 'air'].forEach((m, i) => {
        const y = 70 + i * 100, u = Math.min(1, (s.t * MEDIA[m]) / s.d);
        note(ctx, `${t(`md.${m}`)} · ${MEDIA[m]} m/s`, 40, y - 26, { align: 'left' });
        line(ctx, [[40, y], [560, y]], cssVar('--border'), 12);
        dot(ctx, 40 + 520 * u, y, 11, cssVar('--accent'));
        if (u >= 1) note(ctx, `${num(s.d / MEDIA[m], 2)} s`, 560, y + 28, { align: 'right', color: cssVar('--good') });
      });
    },
    measures: (s) => [['m.dist', qty(s.d, 0, 'm')], ['m.time', qty(s.t, 2, 's')]],
  },
};

runSim({ strings, tabs });
