// Sec 2 H — Chapter 6 (6.1 to 6.8): electromagnetic waves. 6.9 (ultraviolet) and 6.10 (X-rays) are not taught in 2026–2027.
import strings from './strings.js';
import { runSim, note, box, line, dot, vec, clamp, TAU, calcStatus, calcSig, calcTable } from '../../../shared/tab-kit.js';
import { t } from '../../../shared/i18n.js';
import { num, qty, sci } from '../../../shared/format.js';
import { cssVar } from '../../../shared/draw.js';

const C = 3e8, H = 6.6e-34; // book values
// Regions on a scale of log10(λ / m): [id, from, to]
const REGIONS = [['radio', 3, -0.52], ['micro', -0.52, -3], ['ir', -3, Math.log10(0.75e-6)], ['visible', Math.log10(0.75e-6), Math.log10(0.4e-6)], ['uv', Math.log10(0.4e-6), -8.3], ['x', -8.3, -11], ['gamma', -11, -13]];
const LOG0 = 3, LOG1 = -13;
const sx = (lg) => 30 + ((LOG0 - lg) / (LOG0 - LOG1)) * 540;
const region = (lg) => (REGIONS.find(([, a, b]) => lg <= a && lg > b) || REGIONS[6])[0];
const visColor = (nm) => (nm > 620 ? '#e5322d' : nm > 590 ? '#f28a1c' : nm > 565 ? '#f2d21c' : nm > 500 ? '#35b04a' : nm > 450 ? '#2f74e0' : '#7a3fd0');
const lamText = (l) => (l >= 1 ? qty(l, l < 10 ? 1 : 0, 'm') : l >= 1e-2 ? qty(l * 100, 1, 'cm') : l >= 1e-3 ? qty(l * 1000, 1, 'mm') : l >= 1e-6 ? qty(l * 1e6, 2, 'µm') : `${sci(l, 3)} m`);

const tabs = {
  wave: {
    height: 340,
    state: () => ({ amp: 2, lam: 4, f: 1, ph: 0, rows: [], fb: null }),
    controls: (s, ui) => [
      ui.slider('ctl.amp', 'amp', 1, 4, 1, { unit: 'cm' }),
      ui.slider('ctl.lam', 'lam', 2, 10, 1, { unit: 'cm' }),
      ui.slider('ctl.f', 'f', 0.5, 3, 0.5, { unit: 'Hz', decimals: 1 }),
      ui.row(ui.button('ctl.record', () => { if (s.rows.length < 5) s.rows.push({ lam: s.lam, f: s.f }); }, { primary: true })),
      ui.hint('hint.wave'),
    ],
    step: (s, dt) => { s.ph += dt * s.f; },
    draw(ctx, s) {
      const px = 26, y0 = 160, A = s.amp * px, L = s.lam * px;
      const y = (x) => y0 - A * Math.sin(TAU * ((x - 40) / L - s.ph));
      line(ctx, [[40, y0], [570, y0]], cssVar('--muted'), 1.5, [6, 6]);
      const pts = []; for (let x = 40; x <= 560; x += 4) pts.push([x, y(x)]);
      line(ctx, pts, cssVar('--water'), 4);
      const crest = 40 + L * ((((0.25 + s.ph) % 1) + 1) % 1);
      vec(ctx, crest, y0 - A - 16, crest + L, y0 - A - 16, cssVar('--accent'), 2);
      vec(ctx, crest + L, y0 - A - 16, crest, y0 - A - 16, cssVar('--accent'), 2);
      note(ctx, `${t('wavelength')} λ`, crest + L / 2, y0 - A - 30, { color: cssVar('--accent') });
      vec(ctx, crest, y0, crest, y0 - A, cssVar('--good'), 2); note(ctx, t('amplitude'), crest + 6, y0 - A / 2, { align: 'left', color: cssVar('--good') });
      note(ctx, t('crest'), crest, y0 - A - 2, { muted: true });
      note(ctx, t('trough'), crest + L / 2, y0 + A + 16, { muted: true });
      dot(ctx, 300, y(300), 8, cssVar('--accent'));
      note(ctx, t('particleNote'), 300, 310, { muted: true });
      vec(ctx, 430, 328, 560, 328, cssVar('--text'), 2); note(ctx, t('propagation'), 420, 328, { align: 'right' });
    },
    measures: (s) => [['m.amp', qty(s.amp, 0, 'cm')], ['m.lam', qty(s.lam, 0, 'cm')], ['m.f', qty(s.f, 1, 'Hz')]],
    status: calcStatus,
    tableSig: (s) => calcSig(s.rows) + s.rows.length,
    table: (s, api) => calcTable(s, api, [
      ['λ (cm)', (r) => num(r.lam, 0)], ['f (Hz)', (r) => num(r.f, 1)],
      ['T (s)', (r) => ({ key: 'T', expected: 1 / r.f, decimals: 2, tol: 0.011 / r.f })],
      ['v (cm/s)', (r) => ({ key: 'v', expected: r.lam * r.f, decimals: 1, tol: 0.05 })],
    ]),
  },

  spectrum: {
    height: 330,
    state: () => ({ lg: Math.log10(0.55e-6), rows: [], fb: null }),
    controls: (s, ui) => [
      ui.slider('ctl.lg', 'lg', LOG1, LOG0, 0.01, { format: (v) => lamText(10 ** -(-v)) }),
      ui.row(
        ui.button('q.radio', () => { s.lg = 2; }), ui.button('q.micro', () => { s.lg = -1; }), ui.button('q.ir', () => { s.lg = -6; }),
        ui.button('q.red', () => { s.lg = Math.log10(0.75e-6); }), ui.button('q.violet', () => { s.lg = Math.log10(0.4e-6); }), ui.button('q.uv', () => { s.lg = -8; }),
      ),
      ui.row(ui.button('ctl.photon', () => { if (s.rows.length < 4) s.rows.push({ l: Number((10 ** s.lg).toPrecision(2)) }); }, { primary: true })),
      ui.hint('hint.spectrum'),
    ],
    down(p, s) { if (p.y > 60 && p.y < 160) { s.lg = clamp(LOG0 - ((p.x - 30) / 540) * (LOG0 - LOG1), LOG1, LOG0); return true; } return false; },
    move(p, s) { s.lg = clamp(LOG0 - ((p.x - 30) / 540) * (LOG0 - LOG1), LOG1, LOG0); },
    draw(ctx, s) {
      const colors = ['#8c6bb1', '#4a90c2', '#c2543a', '#888', '#6a4fc4', '#3f8f7a', '#777'];
      REGIONS.forEach(([id, a, b], i) => {
        const x1 = sx(Math.min(a, LOG0)), x2 = sx(Math.max(b, LOG1));
        if (id === 'visible') { const w = (x2 - x1) / 6; ['#e5322d', '#f28a1c', '#f2d21c', '#35b04a', '#2f74e0', '#7a3fd0'].forEach((c, k) => { ctx.fillStyle = c; ctx.fillRect(x1 + k * w, 80, w + 0.5, 60); }); }
        else { ctx.fillStyle = colors[i]; ctx.fillRect(x1, 80, x2 - x1, 60); }
        note(ctx, t(`r.${id}`), (x1 + x2) / 2, i % 2 ? 66 : 154, { size: 11 });
      });
      const x = sx(s.lg);
      line(ctx, [[x, 72], [x, 148]], cssVar('--text'), 3);
      vec(ctx, 570, 30, 30, 30, cssVar('--muted'), 2); note(ctx, t('incLambda'), 300, 16, { muted: true });
      vec(ctx, 30, 180, 570, 180, cssVar('--muted'), 2); note(ctx, t('incF'), 300, 196, { muted: true });
      // the wave itself (drawn shape only, not to scale)
      const L = clamp(14 + (s.lg - LOG1) * 9, 10, 170), reg = region(s.lg);
      const col = reg === 'visible' ? visColor(10 ** s.lg * 1e9) : cssVar('--text');
      const pts = []; for (let xx = 30; xx <= 570; xx += 2) pts.push([xx, 255 - 34 * Math.sin((TAU * (xx - 30)) / L)]);
      line(ctx, pts, col, 3);
      note(ctx, `${t(`r.${reg}`)} · λ = ${lamText(10 ** s.lg)}`, 300, 316, { size: 15 });
    },
    measures: (s) => { const l = 10 ** s.lg, f = C / l; return [['m.region', t(`r.${region(s.lg)}`)], ['m.lam', lamText(l)], ['m.freq', `${sci(f, 2)} Hz`], ['m.energy', `${sci(H * f, 2)} J`]]; },
    status: (s) => calcStatus(s),
    tableSig: (s) => calcSig(s.rows) + s.rows.length,
    table: (s, api) => calcTable(s, api, [
      ['λ', (r) => lamText(r.l)],
      [t('col.f'), (r) => { const v = C / r.l, e = 10 ** Math.floor(Math.log10(v)); return { key: 'f', expected: v / e, decimals: 2, tol: (v / e) * 0.02 }; }],
      [t('col.E'), (r) => { const v = (H * C) / r.l, e = 10 ** Math.floor(Math.log10(v)); return { key: 'E', expected: v / e, decimals: 2, tol: (v / e) * 0.02 }; }],
      ['× 10ⁿ', (r) => { const sup = (n) => String(n).replace(/./g, (c) => ({ '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' })[c]); return `f: 10${sup(Math.floor(Math.log10(C / r.l)))} · E: 10${sup(Math.floor(Math.log10((H * C) / r.l)))}`; }],
    ]),
  },

  oven: {
    height: 380,
    state: () => ({ cont: 'glass', on: false, open: false, T: 20, time: 0, ph: 0 }),
    controls: (s, ui) => [
      ui.seg('ctl.cont', 'cont', [['glass', 'c.glass'], ['metal', 'c.metal'], ['dry', 'c.dry']], () => { s.T = 20; s.time = 0; s.on = false; }),
      ui.row(
        ui.button('ctl.start', () => { if (!s.open) s.on = !s.on; }, { primary: true, disabled: () => s.open }),
        ui.button('ctl.door', () => { s.open = !s.open; if (s.open) s.on = false; }),
      ),
      ui.hint('hint.oven'),
    ],
    step(s, dt) {
      if (!s.on) return;
      s.ph += dt; s.time += dt;
      if (s.cont === 'glass') s.T = Math.min(100, s.T + dt * 4);
      if (s.cont === 'dry') s.T = Math.min(24, s.T + dt * 0.2);
    },
    draw(ctx, s) {
      box(ctx, 40, 40, 520, 290, cssVar('--device'), cssVar('--border'), 16);
      box(ctx, 60, 60, 370, 250, s.on ? 'rgba(255,200,80,0.25)' : cssVar('--surface'), cssVar('--border'), 8, 2);
      box(ctx, 450, 70, 92, 46, '#10261a', null, 6); note(ctx, qty(s.time, 0, 's'), 496, 93, { color: '#7dffa8', halo: false, size: 18 });
      box(ctx, 460, 150, 72, 60, cssVar('--surface-2'), cssVar('--border'), 8); note(ctx, t('magnetron'), 496, 228, { halo: false, size: 11 });
      note(ctx, '≋', 496, 180, { size: 30, halo: false, color: s.on ? cssVar('--accent') : cssVar('--muted') });
      // stirrer
      for (let k = 0; k < 4; k++) { const a = s.ph * 6 + (k * TAU) / 4; line(ctx, [[245, 85], [245 + 42 * Math.cos(a), 85 + 10 * Math.sin(a)]], cssVar('--pan-metal'), 7); }
      note(ctx, t('stirrer'), 320, 85, { align: 'left', muted: true, size: 11 });
      if (s.on) for (let k = 0; k < 7; k++) { const pts = []; const x0 = 100 + k * 48; for (let y = 100; y <= (s.cont === 'metal' ? 215 : 270); y += 4) pts.push([x0 + 7 * Math.sin((y - s.ph * 150) / 9), y]); line(ctx, pts, 'rgba(230,80,60,0.6)', 2); if (s.cont === 'metal') vec(ctx, x0, 215, x0 + (k < 3 ? -28 : 28), 150, 'rgba(230,80,60,0.8)', 2); }
      line(ctx, [[120, 290], [370, 290]], cssVar('--pan-metal'), 8);
      const metal = s.cont === 'metal';
      box(ctx, 160, 220, 170, 68, metal ? cssVar('--pan-metal') : 'rgba(150,200,230,0.3)', cssVar('--glass-stroke'), 12, 3);
      if (!metal) {
        for (let k = 0; k < 12; k++) {
          const x = 180 + (k % 6) * 26, y = 240 + Math.floor(k / 6) * 26;
          if (s.cont === 'dry') { box(ctx, x - 7, y - 7, 14, 14, '#c9a86a', null, 3); continue; }
          const a = s.on ? Math.sin(s.ph * 14 + k) * 1.4 : (k * 1.7) % 6;
          dot(ctx, x, y, 7, '#e5534b'); dot(ctx, x + 9 * Math.cos(a - 0.9), y + 9 * Math.sin(a - 0.9), 4, '#e8eef5'); dot(ctx, x + 9 * Math.cos(a + 0.9), y + 9 * Math.sin(a + 0.9), 4, '#e8eef5');
        }
      }
      if (s.T > 90) note(ctx, '♨', 245, 200, { size: 30 });
      if (s.open) { box(ctx, 8, 55, 40, 260, 'rgba(150,200,230,0.35)', cssVar('--muted'), 6, 3); }
      note(ctx, t(`n.${s.cont}`), 300, 358, { size: 13 });
    },
    measures: (s) => [['m.temp', s.cont === 'metal' ? '—' : qty(s.T, 0, '°C')], ['m.state', t(s.on ? 'st.on' : s.open ? 'st.open' : 'st.off')]],
    status: (s) => (s.open ? [t('fb.door'), 'good'] : s.cont === 'metal' && s.on ? [t('fb.metal'), 'bad'] : s.cont === 'dry' && s.on ? [t('fb.dry'), 'warn'] : null),
  },

  infrared: {
    height: 340,
    state: () => ({ T: 37, cam: 'ir', ph: 0 }),
    controls: (s, ui) => [
      ui.seg('ctl.cam', 'cam', [['eye', 'cam.eye'], ['ir', 'cam.ir']]),
      ui.slider('ctl.T', 'T', 0, 1000, 1, { unit: '°C' }),
      ui.row(ui.button('o.ice', () => { s.T = 0; }), ui.button('o.body', () => { s.T = 37; }), ui.button('o.iron', () => { s.T = 200; }), ui.button('o.red', () => { s.T = 800; })),
      ui.hint('hint.infrared'),
    ],
    step: (s, dt) => { s.ph += dt; },
    draw(ctx, s) {
      const ir = s.cam === 'ir', h = clamp(s.T / 400, 0, 1);
      if (ir) box(ctx, 0, 0, 600, 340, '#0b1030', null, 14);
      const glow = s.T >= 600 ? `rgb(255, ${Math.round(clamp((s.T - 600) / 2, 0, 200))}, 20)` : null;
      const body = ir ? `hsl(${Math.round(250 - 250 * Math.sqrt(h))}, 90%, ${s.T > 500 ? 70 : 52}%)` : glow || cssVar('--pan-metal');
      ctx.fillStyle = body; ctx.beginPath(); ctx.arc(200, 170, 80, 0, TAU); ctx.fill();
      // emitted infrared
      const n = Math.round(4 + h * 14), col = 'rgba(255,110,70,0.85)';
      for (let k = 0; k < n; k++) {
        const a = (k * TAU) / n, r = 92 + ((s.ph * 30 + k * 13) % 50);
        const pts = []; for (let q = 0; q <= 26; q += 2) pts.push([200 + (r + q) * Math.cos(a) - 4 * Math.sin(q / 2) * Math.sin(a), 170 + (r + q) * Math.sin(a) + 4 * Math.sin(q / 2) * Math.cos(a)]);
        line(ctx, pts, col, 2);
      }
      box(ctx, 410, 90, 140, 160, cssVar('--surface-2'), cssVar('--border'), 14);
      note(ctx, ir ? '📷' : '👁', 480, 140, { size: 44, halo: false });
      note(ctx, t(ir ? 'cam.ir' : 'cam.eye'), 480, 190, { halo: false });
      note(ctx, ir || glow ? t('seen') : t('notSeen'), 480, 220, { halo: false, color: cssVar(ir || glow ? '--good' : '--bad') });
      note(ctx, qty(s.T, 0, '°C'), 200, 320, { size: 16, color: ir ? '#fff' : cssVar('--text'), halo: false });
    },
    measures: (s) => [['m.emit', t(s.T >= 600 ? 'em.both' : 'em.ir')], ['m.amount', t(s.T < 40 ? 'am.low' : s.T < 300 ? 'am.mid' : 'am.high')]],
  },

  greenhouse: {
    height: 360,
    state: () => ({ glass: true, sun: 3, T: 20, ph: 0 }),
    controls: (s, ui) => [
      ui.row(ui.button('ctl.glass', () => { s.glass = !s.glass; }, { primary: true })),
      ui.slider('ctl.sun', 'sun', 0, 5, 1),
      ui.hint('hint.green'),
    ],
    step(s, dt) { s.ph += dt; const target = 18 + s.sun * (s.glass ? 5 : 1.6); s.T += (target - s.T) * dt * 0.3; },
    draw(ctx, s) {
      dot(ctx, 60, 50, 30, s.sun ? '#ffc933' : cssVar('--muted'));
      box(ctx, 80, 300, 440, 40, '#6d4c32', null, 4);
      for (let k = 0; k < 6; k++) note(ctx, '🌱', 150 + k * 60, 285, { size: 30, halo: false });
      if (s.glass) { line(ctx, [[110, 300], [110, 160], [300, 80], [490, 160], [490, 300]], cssVar('--glass-stroke'), 5); ctx.fillStyle = 'rgba(150,200,230,0.18)'; ctx.beginPath(); ctx.moveTo(110, 300); ctx.lineTo(110, 160); ctx.lineTo(300, 80); ctx.lineTo(490, 160); ctx.lineTo(490, 300); ctx.fill(); }
      for (let k = 0; k < s.sun; k++) {
        const x = 130 + k * 45, u = (s.ph * 0.6 + k * 0.23) % 1;
        line(ctx, [[75, 60], [x + 110, 290]], '#f2b705', 2);
        dot(ctx, 75 + (x + 35) * u, 60 + 230 * u, 5, '#f2b705');
        const v = (s.ph * 0.4 + k * 0.31) % 1, x0 = x + 90;
        const top = s.glass ? 160 : 20;
        const yy = s.glass ? 285 - (285 - top) * (v < 0.5 ? v * 2 : 2 - v * 2) : 285 - (285 - top) * v;
        const pts = []; for (let q = 0; q < 36; q += 3) pts.push([x0 + 6 * Math.sin(q / 4), yy - q]);
        line(ctx, pts, '#e5534b', 3);
      }
      note(ctx, `${t('inside')}: ${qty(s.T, 0, '°C')}`, 300, 190, { size: 17 });
      note(ctx, t('legendSun'), 590, 30, { align: 'right', color: '#c99400' });
      note(ctx, t('legendIR'), 590, 52, { align: 'right', color: '#e5534b' });
    },
    measures: (s) => [['m.cover', t(s.glass ? 'cov.yes' : 'cov.no')], ['m.temp2', qty(s.T, 1, '°C')]],
    status: (s) => (s.sun ? [t(s.glass ? 'fb.trap' : 'fb.escape'), s.glass ? 'good' : 'warn'] : null),
  },
};

runSim({ strings, tabs });
