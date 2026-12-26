// Sec 2 H — Chapter 10: the human ear and sound perception; ultrasound.
import strings from './strings.js';
import { runSim, note, box, line, dot, vec, clamp, TAU, calcStatus, calcSig, calcTable } from '../../../shared/tab-kit.js';
import { t } from '../../../shared/i18n.js';
import { num, qty } from '../../../shared/format.js';
import { cssVar } from '../../../shared/draw.js';
import { createVoice, setMuted, stopAll } from '../../../shared/audio.js';

setMuted(true); // sounds are off by default
let voice = null;
const playable = (f) => f >= 100 && f <= 15000;
function sound(on, f) {
  if (on && playable(f)) { setMuted(false); voice ||= createVoice({ freq: f }); voice?.setFreq(f); voice?.setGain(0.12); } else { stopAll(); voice = null; setMuted(true); }
}
const freq = (s) => Number((10 ** s.lf).toPrecision(2));
const fText = (f) => (f >= 1e6 ? qty(f / 1e6, 1, 'MHz') : f >= 1000 ? qty(f / 1000, 1, 'kHz') : qty(f, 0, 'Hz'));
const band = (f) => (f < 16 ? 'infra' : f <= 20000 ? 'audible' : 'ultra');
const V_SEA = 1531; // m/s, book table (ch. 9)
const PARTS = [['pavilion', 90, 120], ['meatus', 200, 195], ['eardrum', 282, 195], ['bones', 335, 172], ['oval', 385, 185], ['cochlea', 450, 225], ['nerve', 540, 180]];

const tabs = {
  ear: {
    height: 340,
    state: () => ({ part: 'eardrum', f: 2, ph: 0, run: true }),
    controls: (s, ui) => [
      ui.slider('ctl.vib', 'f', 1, 5, 1),
      ui.row(ui.button('ctl.pause', () => { s.run = !s.run; })),
      ui.hint('hint.ear'),
    ],
    step: (s, dt) => { if (s.run) s.ph += dt * s.f; },
    down(p, s) { const hit = PARTS.map(([id, x, y]) => [id, Math.hypot(p.x - x, p.y - y)]).sort((a, b) => a[1] - b[1])[0]; if (hit[1] < 70) s.part = hit[0]; return false; },
    draw(ctx, s) {
      const skin = '#eab9a0', d = 6 * Math.sin(TAU * s.ph);
      const hi = (id) => (s.part === id ? cssVar('--accent') : null);
      // incoming waves
      for (let k = 0; k < 3; k++) { const x = 10 + ((s.ph * 30 + k * 18) % 54); ctx.strokeStyle = cssVar('--primary'); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x - 30, 195, 45, -0.6, 0.6); ctx.stroke(); }
      // pavilion
      ctx.fillStyle = hi('pavilion') || skin; ctx.beginPath(); ctx.ellipse(95, 170, 48, 110, -0.12, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(120,60,40,0.3)'; ctx.beginPath(); ctx.ellipse(108, 188, 24, 48, 0, 0, TAU); ctx.fill();
      // auditory meatus
      box(ctx, 110, 178, 175, 34, hi('meatus') || '#d8907c', null, 14);
      // eardrum
      line(ctx, [[282, 168], [282 + d, 195], [282, 222]], hi('eardrum') || '#8a3f30', 6);
      // middle ear (air) and bones
      box(ctx, 290, 135, 92, 100, 'rgba(150,200,230,0.2)', cssVar('--border'), 14);
      const bc = hi('bones') || cssVar('--text');
      line(ctx, [[286 + d, 195], [312 + d * 0.6, 160]], bc, 9); // hammer
      line(ctx, [[312 + d * 0.6, 160], [346 + d * 0.5, 168]], bc, 9); // anvil
      line(ctx, [[346 + d * 0.5, 168], [372 + d * 0.4, 190]], bc, 5); // stirrup
      dot(ctx, 312 + d * 0.6, 160, 8, bc);
      // oval window
      line(ctx, [[383 + d * 0.4, 174], [383 + d * 0.4, 208]], hi('oval') || '#c2543a', 7);
      // semicircular canals
      ctx.strokeStyle = '#c9a86a'; ctx.lineWidth = 8;
      for (const [x, y, r] of [[418, 140, 24], [445, 130, 22], [440, 158, 20]]) { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke(); }
      // cochlea
      ctx.strokeStyle = hi('cochlea') || '#d8a84a'; ctx.lineWidth = 9; ctx.beginPath();
      for (let a = 0; a <= 4.6 * Math.PI; a += 0.15) { const r = 46 - a * 2.8, x = 438 + r * Math.cos(a + 2.6), y = 226 + r * Math.sin(a + 2.6); if (a) ctx.lineTo(x, y); else ctx.moveTo(x, y); }
      ctx.stroke();
      // auditory nerve + impulses
      line(ctx, [[462, 210], [500, 185], [590, 178]], hi('nerve') || '#f2c53d', 9);
      const u = (s.ph * 0.5) % 1; dot(ctx, 500 + 90 * u, 185 - 7 * u, 6, cssVar('--accent'));
      for (const [a, b, lab] of [[40, 282, 'outer'], [290, 382, 'middle'], [390, 560, 'inner']]) { line(ctx, [[a, 295], [a, 305], [b, 305], [b, 295]], cssVar('--muted'), 2); note(ctx, t(`z.${lab}`), (a + b) / 2, 322); }
      note(ctx, t(`p.${s.part}`), 300, 45, { size: 18, color: cssVar('--accent') });
      for (const [id, x, y] of PARTS) if (id !== s.part) dot(ctx, x, y, 3, '#fff');
    },
    measures: (s) => [['m.part', t(`p.${s.part}`)], ['m.zone', t(`z.${['pavilion', 'meatus'].includes(s.part) ? 'outer' : ['eardrum', 'bones'].includes(s.part) ? 'middle' : 'inner'}`)]],
    status: (s) => [t(`d.${s.part}`), 'good'],
  },

  range: {
    height: 280,
    state: () => ({ lf: 3, on: false, ph: 0 }),
    controls: (s, ui) => [
      ui.slider('ctl.lf', 'lf', 0, 6, 0.02, { format: (v) => fText(Number((10 ** v).toPrecision(2))), onInput: () => { if (s.on) sound(true, freq(s)); } }),
      ui.row(ui.button('q.i', () => { s.lf = Math.log10(10); if (s.on) sound(true, 10); }), ui.button('q.l', () => { s.lf = Math.log10(200); if (s.on) sound(true, 200); }), ui.button('q.h', () => { s.lf = Math.log10(5000); if (s.on) sound(true, 5000); }), ui.button('q.u', () => { s.lf = Math.log10(50000); if (s.on) sound(true, 50000); })),
      ui.row(ui.button('ctl.sound', () => { s.on = !s.on; sound(s.on, freq(s)); })),
      ui.hint('hint.range'),
    ],
    step: (s, dt) => { s.ph += dt; },
    draw(ctx, s) {
      const x = (lf) => 30 + (lf / 6) * 540, f = freq(s);
      box(ctx, 30, 90, x(Math.log10(16)) - 30, 50, cssVar('--pan-metal'), null, 0);
      box(ctx, x(Math.log10(16)), 90, x(Math.log10(20000)) - x(Math.log10(16)), 50, cssVar('--good'), null, 0);
      box(ctx, x(Math.log10(20000)), 90, 570 - x(Math.log10(20000)), 50, '#6a4fc4', null, 0);
      note(ctx, t('b.infra'), 70, 68); note(ctx, t('b.audible'), 270, 68); note(ctx, t('b.ultra'), 510, 68);
      note(ctx, '16 Hz', x(Math.log10(16)), 158); note(ctx, '20 000 Hz', x(Math.log10(20000)), 158);
      vec(ctx, x(s.lf), 40, x(s.lf), 88, cssVar('--text'), 4, 12);
      const L = clamp(240 / (1 + s.lf * s.lf), 6, 200), pts = []; for (let xx = 30; xx <= 570; xx += 2) pts.push([xx, 215 - 28 * Math.sin((TAU * (xx - 30)) / L - s.ph * 4)]);
      line(ctx, pts, cssVar('--primary'), 3);
      note(ctx, `${fText(f)} · ${t(`b.${band(f)}`)}`, 300, 268, { size: 17 });
    },
    measures: (s) => [['m.f', fText(freq(s))], ['m.heard', t(band(freq(s)) === 'audible' ? 'yes' : 'no')]],
    status: (s) => (s.on && !playable(freq(s)) ? [t('fb.noplay'), 'warn'] : null),
  },

  sonar: {
    height: 360,
    state: () => ({ depth: 300, fish: false, t: 0, go: false, done: false, rows: [], fb: null }),
    controls: (s, ui) => [
      ui.slider('ctl.depth', 'depth', 50, 750, 25, { unit: 'm', onInput: () => { s.go = false; s.done = false; s.t = 0; } }),
      ui.row(
        ui.button('ctl.emit', () => { s.go = true; s.done = false; s.t = 0; }, { primary: true }),
        ui.button('ctl.fish', () => { s.fish = !s.fish; s.go = false; s.done = false; s.t = 0; }),
      ),
      ui.hint('hint.sonar'),
    ],
    step(s, dt) {
      if (!s.go) return;
      const d = s.fish ? s.depth * 0.5 : s.depth, T = (2 * d) / V_SEA;
      s.t = Math.min(T, s.t + dt * 0.3);
      if (s.t >= T) { s.go = false; s.done = true; if (s.rows.length >= 4) s.rows.shift(); if (!s.rows.some((r) => r.t === T)) s.rows.push({ t: T }); s.fb = null; }
    },
    draw(ctx, s) {
      const sea = 80, k = 250 / 750, bottom = sea + s.depth * k;
      box(ctx, 0, sea, 600, 280, 'rgba(80,150,220,0.28)', null, 0);
      ctx.fillStyle = '#8a7450'; ctx.fillRect(0, bottom, 600, 360 - bottom);
      box(ctx, 220, 52, 160, 30, cssVar('--accent'), null, 8); box(ctx, 270, 26, 60, 28, cssVar('--surface-2'), cssVar('--border'), 4);
      box(ctx, 282, 82, 36, 9, cssVar('--text'), null, 2);
      const d = s.fish ? s.depth * 0.5 : s.depth, yT = sea + d * k;
      if (s.fish) for (let i = 0; i < 7; i++) note(ctx, '🐟', 250 + i * 18, yT + 8 + (i % 2) * 9, { size: 17, halo: false });
      if (s.go) {
        const u = (s.t * V_SEA) / d, down = u <= 1, y = sea + (down ? u : 2 - u) * d * k;
        ctx.strokeStyle = down ? '#e5322d' : '#1f9d55'; ctx.lineWidth = 4;
        for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(300, y + (down ? -i * 9 : i * 9), 16, down ? 0.6 : Math.PI + 0.6, down ? Math.PI - 0.6 : TAU - 0.6); ctx.stroke(); }
      }
      box(ctx, 420, 20, 165, 46, '#10261a', null, 8); note(ctx, `t = ${num(s.t, 3)} s`, 502, 43, { color: '#7dffa8', halo: false, size: 17 });
      note(ctx, t('emitter'), 210, 96, { align: 'right' });
    },
    measures: (s) => [['m.v', qty(V_SEA, 0, 'm/s')], ['m.t', s.done ? qty(s.t, 3, 's') : '—']],
    status: calcStatus,
    tableSig: (s) => calcSig(s.rows) + s.rows.map((r) => r.t).join(),
    table: (s, api) => calcTable(s, api, [
      ['t (s)', (r) => num(r.t, 3)],
      ['d = v t / 2 (m)', (r) => { const v = (V_SEA * r.t) / 2; return { key: 'd', expected: v, decimals: 0, tol: v * 0.01 }; }],
    ]),
  },

  echo: {
    height: 340,
    state: () => ({ x: 200, water: true, ph: 0 }),
    controls: (s, ui) => [
      ui.slider('ctl.probe', 'x', 120, 480, 5, { format: () => '' }),
      ui.row(ui.button('ctl.bladder', () => { s.water = !s.water; })),
      ui.hint('hint.echo'),
    ],
    step: (s, dt) => { s.ph += dt; },
    down(p, s) { s.x = clamp(p.x, 120, 480); return true; },
    move(p, s) { s.x = clamp(p.x, 120, 480); },
    draw(ctx, s) {
      const organ = [320, 235];
      ctx.fillStyle = '#eab9a0'; ctx.beginPath(); ctx.ellipse(300, 260, 250, 160, 0, Math.PI, TAU); ctx.fill();
      ctx.fillStyle = s.water ? 'rgba(90,170,240,0.55)' : 'rgba(255,255,255,0.45)'; ctx.beginPath(); ctx.ellipse(300, 170, 80, 28, 0, 0, TAU); ctx.fill();
      note(ctx, t(s.water ? 'bl.full' : 'bl.empty'), 300, 170, { size: 12 });
      ctx.fillStyle = '#b0524a'; ctx.beginPath(); ctx.ellipse(organ[0], organ[1], 70, 30, 0, 0, TAU); ctx.fill();
      note(ctx, t('organ'), organ[0], organ[1], { color: '#fff', halo: false });
      const py = 260 - 160 * Math.sqrt(1 - ((s.x - 300) / 250) ** 2);
      box(ctx, s.x - 20, py - 32, 40, 30, cssVar('--text'), null, 6);
      const over = Math.abs(s.x - organ[0]) <= 70, yo = organ[1] - 26, end = over ? yo : 258, u = (s.ph * 0.8) % 1;
      line(ctx, [[s.x, py], [s.x, end]], 'rgba(120,120,120,0.5)', 1, [5, 5]);
      const down = u < 0.5, y = py + (down ? u * 2 : 2 - u * 2) * (end - py);
      if (down || over) dot(ctx, s.x, y, 7, down ? '#e5322d' : '#1f9d55');
      // screen
      box(ctx, 440, 14, 146, 100, '#0a0a0a', cssVar('--border'), 8, 3);
      const clear = s.water ? 1 : 0.3;
      if (over) { ctx.save(); ctx.filter = s.water ? 'none' : 'blur(5px)'; ctx.strokeStyle = `rgba(220,220,220,${clear})`; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(513, 66, 48, 22, 0, 0, TAU); ctx.stroke(); ctx.restore(); }
      note(ctx, t('screenEcho'), 513, 130, { muted: true, size: 12 });
      note(ctx, t('probe'), s.x, py - 46);
    },
    measures: (s) => [['m.band', '2 – 15 MHz'], ['m.echo', t(Math.abs(s.x - 320) <= 70 ? 'e.yes' : 'e.no')]],
    status: (s) => (s.water ? [t('fb.water'), 'good'] : [t('fb.nowater'), 'warn']),
  },
};

runSim({ strings, tabs });
