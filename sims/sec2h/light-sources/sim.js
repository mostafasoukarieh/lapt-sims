// Sec 2 H — Chapter 5: sources and aspects of light.
import strings from './strings.js';
import { runSim, note, box, line, dot, vec, clamp, TAU } from '../../../shared/tab-kit.js';
import { t } from '../../../shared/i18n.js';
import { num, qty } from '../../../shared/format.js';
import { el, createButton } from '../../../shared/controls.js';
import { cssVar } from '../../../shared/draw.js';
import { drawRay, drawCandle, drawEye, LIGHT } from '../../../shared/optics-draw.js';

// [id, natural?, icon]
const SOURCES = [['sun', true, '☀️'], ['candle', false, '🕯️'], ['star', true, '⭐'], ['lamp', false, '💡'], ['fire', false, '🔥'], ['ladybird', true, '✨'], ['toaster', false, '🍞'], ['neon', false, '🟥']];
const LAMPS = ['filament', 'neon', 'sodium', 'mercury', 'fluo'];
const LAMP_COL = { filament: '#ffe3a1', neon: '#ff7a3d', sodium: '#ffd21f', mercury: '#8fd8e8', fluo: '#eef6ff' };

const tabs = {
  sources: {
    height: 380,
    state: () => ({ ans: {} }),
    controls: (s, ui) => [ui.hint('hint.sources')],
    down(p, s) {
      SOURCES.forEach(([id], i) => {
        const x = 20 + (i % 4) * 145, y = 20 + Math.floor(i / 4) * 180;
        if (p.x >= x && p.x <= x + 135 && p.y >= y && p.y <= y + 160) s.ans[id] = s.ans[id] === true ? false : true;
      });
      return false;
    },
    draw(ctx, s) {
      SOURCES.forEach(([id, nat, icon], i) => {
        const x = 20 + (i % 4) * 145, y = 20 + Math.floor(i / 4) * 180, a = s.ans[id];
        const col = a == null ? '--border' : a === nat ? '--good' : '--bad';
        box(ctx, x, y, 135, 160, cssVar('--surface-2'), cssVar(col), 12, a == null ? 1.5 : 4);
        note(ctx, icon, x + 68, y + 52, { size: 46, halo: false });
        note(ctx, t(`s.${id}`), x + 68, y + 104, { size: 14, halo: false });
        note(ctx, a == null ? '?' : `${t(a ? 'natural' : 'artificial')} ${a === nat ? '✓' : '✕'}`, x + 68, y + 138, { size: 13, halo: false, color: cssVar(a == null ? '--muted' : col) });
      });
    },
    measures: (s) => [['m.good', `${SOURCES.filter(([id, nat]) => s.ans[id] === nat).length} / ${SOURCES.length}`]],
  },

  lamps: {
    height: 360,
    state: () => ({ lamp: 'filament', on: true, ph: 0 }),
    controls: (s, ui) => [
      ui.seg('ctl.lamp', 'lamp', LAMPS.map((l) => [l, `l.${l}`])),
      ui.row(ui.button('ctl.onoff', () => { s.on = !s.on; }, { primary: true })),
      ui.hint('hint.lamps'),
    ],
    step: (s, dt) => { s.ph += dt; },
    draw(ctx, s) {
      const c = LAMP_COL[s.lamp];
      if (s.on) { const g = ctx.createRadialGradient(300, 150, 30, 300, 150, 230); g.addColorStop(0, c); g.addColorStop(1, 'rgba(255,255,255,0)'); ctx.globalAlpha = 0.75; ctx.fillStyle = g; ctx.fillRect(0, 0, 600, 360); ctx.globalAlpha = 1; }
      if (s.lamp === 'filament') {
        ctx.fillStyle = s.on ? '#fff6cf' : cssVar('--glass-fill'); ctx.strokeStyle = cssVar('--glass-stroke'); ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(300, 140, 80, 0.7 * Math.PI, 2.3 * Math.PI); ctx.lineTo(330, 250); ctx.lineTo(270, 250); ctx.closePath(); ctx.fill(); ctx.stroke();
        line(ctx, [[280, 250], [280, 160], [288, 140], [296, 160], [304, 140], [312, 160], [320, 140], [320, 250]], s.on ? '#ff9a1f' : cssVar('--muted'), 3);
        box(ctx, 268, 250, 64, 50, cssVar('--pan-metal'), null, 4);
      } else {
        box(ctx, 90, 110, 420, 80, s.on ? c : cssVar('--glass-fill'), cssVar('--glass-stroke'), 40, 3);
        box(ctx, 70, 125, 24, 50, cssVar('--pan-metal'), null, 4); box(ctx, 506, 125, 24, 50, cssVar('--pan-metal'), null, 4);
        // electrons crossing the gas and hitting the atoms
        for (let k = 0; k < 14; k++) {
          const ax = 120 + k * 27, ay = 130 + ((k * 37) % 41);
          dot(ctx, ax, ay, s.on && Math.sin(s.ph * 5 + k * 2.1) > 0.4 ? 8 : 5, s.on && Math.sin(s.ph * 5 + k * 2.1) > 0.4 ? '#fff' : cssVar('--muted'));
          if (s.on) dot(ctx, 100 + ((s.ph * 160 + k * 67) % 400), 118 + ((k * 53) % 64), 2.5, '#1d5fd0');
        }
        if (s.lamp === 'fluo') note(ctx, t('coating'), 300, 215, { muted: true });
      }
      note(ctx, t(`d.${s.lamp}`), 300, 335, { size: 14 });
    },
    measures: (s) => [['m.how', t(s.lamp === 'filament' ? 'how.solid' : 'how.gas')], ['m.colour', t(`col.${s.lamp}`)]],
  },

  nature: {
    height: 380,
    state: () => ({ theory: 'particle', slit: 'wide', ph: 0 }),
    controls: (s, ui) => [
      ui.seg('ctl.theory', 'theory', [['particle', 'th.particle'], ['wave', 'th.wave']]),
      ui.seg('ctl.slit', 'slit', [['wide', 'slit.wide'], ['narrow', 'slit.narrow']]),
      ui.hint('hint.nature'),
    ],
    step: (s, dt) => { s.ph += dt; },
    draw(ctx, s) {
      const a = s.slit === 'wide' ? 70 : 9, x = 260;
      dot(ctx, 50, 190, 16, LIGHT); note(ctx, t('source'), 50, 225);
      line(ctx, [[x, 20], [x, 190 - a]], cssVar('--muted'), 8); line(ctx, [[x, 190 + a], [x, 360]], cssVar('--muted'), 8);
      line(ctx, [[540, 20], [540, 360]], cssVar('--text'), 4); note(ctx, t('screen'), 540, 374, { muted: true });
      const spread = s.slit === 'narrow';
      if (s.theory === 'particle') {
        for (let k = 0; k < 34; k++) {
          const u = (s.ph * 0.35 + k / 34) % 1, tx = 50 + u * 490;
          const slope = (((k * 29) % 34) / 33 - 0.5) * 2 * (a / 210);
          dot(ctx, tx, 190 + slope * (tx - 50), 4, LIGHT);
        }
      } else {
        ctx.strokeStyle = LIGHT; ctx.lineWidth = 2;
        const gap = 26, o = (s.ph * 40) % gap;
        for (let r = o; r < x - 60; r += gap) { ctx.beginPath(); ctx.arc(50, 190, r + 8, -0.6, 0.6); ctx.stroke(); }
        for (let r = o; r < 280; r += gap) {
          ctx.globalAlpha = 1 - r / 320; ctx.beginPath();
          if (spread) ctx.arc(x, 190, r, -1.35, 1.35);
          else { ctx.moveTo(x + r, 190 - a - r * 0.16); ctx.quadraticCurveTo(x + r + 14, 190, x + r, 190 + a + r * 0.16); }
          ctx.stroke(); ctx.globalAlpha = 1;
        }
      }
      // light received on the screen
      for (let y = 30; y < 350; y += 4) {
        const d = Math.abs(y - 190);
        const I = s.theory === 'wave' && spread ? Math.max(0, 1 - d / 200) * 0.55 : d < a * 2.3 ? 0.95 : 0;
        if (I > 0) { ctx.globalAlpha = I; ctx.fillStyle = LIGHT; ctx.fillRect(546, y, 22, 4); ctx.globalAlpha = 1; }
      }
    },
    measures: (s) => [['m.obs', t(s.theory === 'wave' && s.slit === 'narrow' ? 'obs.spread' : 'obs.straight')], ['m.sci', t(s.theory === 'wave' ? 'sci.wave' : 'sci.particle')]],
    status: (s) => (s.slit === 'narrow' && s.theory === 'particle' ? [t('fb.particle'), 'warn'] : s.slit === 'narrow' ? [t('fb.wave'), 'good'] : null),
  },

  energy: {
    height: 360,
    state: () => ({ use: 'lens', power: 3, T: 20, ang: 0 }),
    controls: (s, ui) => [
      ui.seg('ctl.use', 'use', [['lens', 'u.lens'], ['cell', 'u.cell']], () => { s.T = 20; }),
      ui.slider('ctl.light', 'power', 0, 5, 1),
      ui.hint('hint.energy'),
    ],
    step(s, dt) {
      if (s.use === 'lens') { const target = 20 + s.power * 80; s.T += (target - s.T) * dt * 0.35; }
      else s.ang += dt * s.power * 3;
    },
    draw(ctx, s) {
      dot(ctx, 70, 70, 34, s.power ? '#ffc933' : cssVar('--muted')); note(ctx, t('s.sun'), 70, 122);
      const n = s.power;
      if (s.use === 'lens') {
        ctx.fillStyle = 'rgba(120,180,255,0.3)'; ctx.strokeStyle = cssVar('--primary'); ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(300, 150, 90, 14, 0, 0, TAU); ctx.fill(); ctx.stroke();
        line(ctx, [[390, 150], [460, 120]], cssVar('--wood'), 10);
        for (let k = 0; k < n * 2; k++) { const x = 220 + (k * 160) / Math.max(1, n * 2 - 1); drawRay(ctx, x, 20, x, 148); drawRay(ctx, x, 152, 300, 290, { arrows: 0 }); }
        box(ctx, 190, 292, 220, 26, s.T > 233 ? '#4a3a2a' : '#f1ead8', '#888', 3);
        if (s.T > 233) { const h = 1 + 0.15 * Math.sin(s.T); note(ctx, '🔥', 300, 270, { size: 34 * h, halo: false }); }
        note(ctx, t('paper'), 300, 340);
      } else {
        for (let k = 0; k < n * 2; k++) drawRay(ctx, 110 + k * 4, 80 + k * 14, 210 + k * 8, 225);
        box(ctx, 180, 225, 160, 60, '#1f3f73', '#9bb4d8', 4);
        for (let k = 1; k < 4; k++) line(ctx, [[180 + k * 40, 225], [180 + k * 40, 285]], '#9bb4d8', 1);
        line(ctx, [[220, 285], [220, 320], [470, 320], [470, 220]], cssVar('--wire'), 2.5); line(ctx, [[300, 285], [300, 305], [445, 305], [445, 220]], cssVar('--wire'), 2.5);
        dot(ctx, 458, 190, 34, cssVar('--device'));
        for (let k = 0; k < 3; k++) { const a = s.ang + (k * TAU) / 3; line(ctx, [[458, 190], [458 + 60 * Math.cos(a), 190 + 60 * Math.sin(a)]], cssVar('--accent'), 9); }
        dot(ctx, 458, 190, 8, cssVar('--text'));
        note(ctx, t('cell'), 260, 345);
      }
    },
    measures: (s) => (s.use === 'lens' ? [['m.T', qty(s.T, 0, '°C')], ['m.change', t('ch.heat')]] : [['m.change', t('ch.elec')], ['m.motor', s.power ? t('motor.turns') : t('motor.stop')]]),
    status: (s) => (s.use === 'lens' && s.T > 233 ? [t('fb.fire'), 'warn'] : null),
  },
};

runSim({ strings, tabs });
