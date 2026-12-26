// Sec 2 H — Chapter 4: domestic electricity, buying an appliance, the car circuit, dangers of electricity.
import strings from './strings.js';
import { runSim, note, box, line, dot, clamp, TAU, calcStatus, calcSig, calcTable } from '../../../shared/tab-kit.js';
import { t } from '../../../shared/i18n.js';
import { num, qty } from '../../../shared/format.js';
import { el } from '../../../shared/controls.js';
import { cssVar, roundRect } from '../../../shared/draw.js';
import { drawCurrentArrows, drawLamp, drawSwitch, drawDryCell, drawMeterBox } from '../../../shared/circuit-draw.js';
import { person } from '../../../shared/figures.js';

const HOUSE = [['bulb60', 60], ['toaster', 1200], ['radio', 20], ['bulb120', 120], ['heater', 2000]];
const FUSES = [5, 10, 20];
const houseI = (s) => HOUSE.reduce((a, [k, p]) => a + (s.on[k] ? p / 220 : 0), 0);
// Labels of appliances (chosen values): name, voltages accepted, power (W)
const LABELS = { vacuum: [[220, 240], 1400], recorder: [[110, 240], 15], tv: [[110, 240], 90], iron: [[110, 120], 1000], toaster: [[220, 240], 800] };
const CAR = { side: 2, head: 9, wiper: 4, radio: 1 };
const THRESH = [['least', 1, 5], ['muscle', 8, 70], ['danger', 25, 80], ['fibril', 100, 100]]; // mA, book p.39

const carState = (s) => {
  const load = Object.entries(CAR).reduce((a, [k, i]) => a + (s.key && s[k] ? i : 0), 0) + (s.engine ? 3 : 0);
  const dyn = s.engine ? Math.min(30, load + 8) : 0;
  return { load, dyn, bat: dyn - load };
};
const bodyI = (s) => (s.u / (s.skin === 'wet' ? 1500 : 5000)) * 1000; // mA

const tabs = {
  house: {
    height: 470,
    state: () => ({ on: {}, fuse: 10, blown: false, short: false, flow: 0 }),
    controls: (s, ui) => [
      ui.row(...HOUSE.map(([k]) => ui.button(`app.${k}`, () => { s.on[k] = !s.on[k]; }))),
      ui.seg('ctl.fuse', 'fuse', FUSES.map((f) => [f, `f${f}`]), () => { s.blown = false; s.short = false; }),
      ui.row(
        ui.button('ctl.short', () => { s.short = true; }),
        ui.button('ctl.reset', () => { s.blown = false; s.short = false; s.on = {}; }, { primary: true, disabled: () => !s.blown }),
      ),
      ui.hint('hint.house'),
    ],
    step(s, dt) {
      if (!s.blown && (s.short || houseI(s) > s.fuse)) s.blown = true;
      s.flow += dt * clamp(houseI(s) * 8, 10, 90);
    },
    draw(ctx, s) {
      const I = s.blown ? 0 : houseI(s);
      box(ctx, 20, 20, 130, 62, cssVar('--device'), cssVar('--border'));
      note(ctx, t('meter'), 85, 36, { halo: false }); note(ctx, qty(220, 0, 'V'), 85, 62, { halo: false, size: 17 });
      // fuse / circuit breaker
      box(ctx, 200, 28, 120, 46, cssVar('--surface-2'), cssVar('--border'));
      if (s.blown) { line(ctx, [[214, 51], [240, 51]], cssVar('--bad'), 3); line(ctx, [[280, 51], [306, 51]], cssVar('--bad'), 3); note(ctx, '✕', 260, 51, { color: cssVar('--bad'), size: 22 }); } else line(ctx, [[214, 51], [306, 51]], cssVar('--copper'), 3);
      note(ctx, `${t('fuse')} ${qty(s.fuse, 0, 'A')}`, 260, 92);
      const live = s.blown ? cssVar('--muted') : cssVar('--accent');
      line(ctx, [[150, 40], [200, 40]], live, 3);
      line(ctx, [[320, 40], [352, 40], [352, 110], [60, 110], [60, 440]], live, 3);
      line(ctx, [[150, 70], [175, 70], [175, 122], [560, 122], [560, 440]], '#4a8fe0', 3);
      HOUSE.forEach(([k, p], i) => {
        const y = 150 + i * 64, on = !!s.on[k] && !s.blown;
        line(ctx, [[60, y], [110, y]], live, 2.5);
        drawSwitch(ctx, { x: 165, y, open: !s.on[k] });
        line(ctx, [[215, y], [330, y]], on ? live : cssVar('--wire'), 2.5);
        line(ctx, [[430, y], [560, y]], '#4a8fe0', 2.5);
        box(ctx, 330, y - 24, 100, 48, on ? 'rgba(255,200,60,0.55)' : cssVar('--surface-2'), cssVar('--border'));
        note(ctx, t(`app.${k}`), 380, y - 8, { halo: false });
        note(ctx, qty(p, 0, 'W'), 380, y + 12, { halo: false, muted: true });
        if (on) { drawCurrentArrows(ctx, [[215, y], [330, y]], s.flow); note(ctx, qty(p / 220, 2, 'A'), 495, y - 12); }
      });
      if (s.short) { note(ctx, '⚡', 60, 455, { size: 30, color: cssVar('--accent') }); line(ctx, [[60, 440], [560, 440]], cssVar('--accent'), 3, [8, 6]); note(ctx, t('short'), 310, 456); }
      note(ctx, `I = ${qty(I, 2, 'A')}`, 460, 50, { size: 18 });
    },
    measures: (s) => [['m.total', qty(HOUSE.reduce((a, [k, p]) => a + (s.on[k] && !s.blown ? p : 0), 0), 0, 'W')], ['m.I', qty(s.blown ? 0 : houseI(s), 2, 'A')], ['m.fuse', qty(s.fuse, 0, 'A')]],
    status: (s) => (s.blown ? [t(s.short ? 'fb.short' : 'fb.over'), 'bad'] : houseI(s) > 0.8 * s.fuse ? [t('fb.near'), 'warn'] : null),
  },

  appliance: {
    height: 340,
    state: () => ({ app: 'vacuum', mains: 220, hours: 2, rows: [], fb: null }),
    controls: (s, ui) => [
      ui.seg('ctl.app', 'app', Object.keys(LABELS).map((k) => [k, `lab.${k}`])),
      ui.seg('ctl.mains', 'mains', [[220, 'v220'], [110, 'v110']]),
      ui.slider('ctl.hours', 'hours', 1, 10, 1, { unit: 'h' }),
      ui.row(ui.button('ctl.study', () => { if (s.rows.length < 4) s.rows.push({ app: s.app, P: LABELS[s.app][1], h: s.hours, mains: s.mains }); }, { primary: true })),
      ui.hint('hint.appliance'),
    ],
    draw(ctx, s) {
      const [[lo, hi], P] = LABELS[s.app];
      const ok = s.mains >= lo - 1 && s.mains <= hi;
      box(ctx, 70, 30, 460, 180, '#d9d9d2', '#555', 10, 2);
      const ink = { color: '#15171a', halo: false };
      note(ctx, t(`lab.${s.app}`).toUpperCase(), 300, 62, { ...ink, size: 20 });
      note(ctx, lo === 110 && hi === 240 ? '110 – 240 V ∼ 50/60 Hz' : lo === 220 ? '220 – 240 V ∼ 50 Hz' : '110 – 120 V ∼ 60 Hz', 300, 105, { ...ink, size: 18 });
      note(ctx, qty(P, 0, 'W'), 300, 140, { ...ink, size: 22 });
      note(ctx, t('warnLabel'), 300, 185, { ...ink, size: 12 });
      box(ctx, 190, 240, 220, 70, cssVar('--surface-2'), ok ? cssVar('--good') : cssVar('--bad'), 10, 3);
      note(ctx, `${t('mains')}: ${qty(s.mains, 0, 'V')}`, 300, 262);
      note(ctx, ok ? `✓ ${t('compatible')}` : `✕ ${t('incompatible')}`, 300, 290, { color: cssVar(ok ? '--good' : '--bad'), size: 15 });
    },
    measures: (s) => { const [[lo, hi]] = LABELS[s.app]; const ok = s.mains >= lo - 1 && s.mains <= hi; return [['m.fit', ok ? t('yes') : t('needTr'), ok ? 'good-text' : 'bad-text']]; },
    status: calcStatus,
    tableSig: (s) => calcSig(s.rows) + s.rows.length,
    table: (s, api) => calcTable(s, api, [
      [t('col.app'), (r) => `${t(`lab.${r.app}`)} · ${r.h} h`],
      ['I (A)', (r) => ({ key: 'I', expected: r.P / 220, decimals: 2, tol: (r.P / 220) * 0.02 + 0.005 })],
      ['E (kWh)', (r) => ({ key: 'E', expected: (r.P * r.h) / 1000, decimals: 2, tol: 0.005 })],
    ]),
  },

  car: {
    height: 440,
    state: () => ({ key: false, engine: false, side: false, head: false, wiper: false, radio: false, ang: 0, flow: 0 }),
    controls: (s, ui) => [
      ui.row(
        ui.button('ctl.key', () => { s.key = !s.key; if (!s.key) s.engine = false; }, { primary: true }),
        ui.button('ctl.engine', () => { if (s.key) s.engine = !s.engine; }, { disabled: () => !s.key }),
      ),
      ui.row(...['side', 'head', 'wiper', 'radio'].map((k) => ui.button(`car.${k}`, () => { s[k] = !s[k]; }))),
      ui.hint('hint.car'),
    ],
    step(s, dt) { s.flow += dt * 40; if (s.key && s.wiper) s.ang += dt * 3; },
    draw(ctx, s) {
      const d = carState(s), wire = cssVar('--wire');
      const active = (k) => s.key && s[k];
      line(ctx, [[60, 250], [60, 90], [150, 90]], cssVar('--accent'), 3);
      line(ctx, [[246, 90], [560, 90]], s.key ? cssVar('--accent') : wire, 3);
      line(ctx, [[60, 306], [60, 410], [560, 410]], cssVar('--muted'), 4);
      note(ctx, t('frame'), 310, 428, { muted: true });
      box(ctx, 24, 250, 72, 56, '#2b2f36', '#777'); note(ctx, qty(12, 0, 'V'), 60, 282, { color: '#fff', halo: false, size: 15 }); note(ctx, '+', 42, 264, { color: '#ff6b6b', halo: false }); note(ctx, '−', 78, 264, { color: '#fff', halo: false });
      drawMeterBox(ctx, { x: 198, y: 90, kind: 'A', name: 'A', text: (d.bat > 0 ? '+' : '') + num(d.bat, 0), unit: 'A' });
      drawSwitch(ctx, { x: 310, y: 90, open: !s.key }); note(ctx, t('ignKey'), 310, 30);
      // dynamo
      line(ctx, [[130, 90], [130, 250]], wire, 2.5); line(ctx, [[130, 310], [130, 410]], wire, 2.5);
      ctx.fillStyle = cssVar('--pan-metal'); ctx.beginPath(); ctx.arc(130, 280, 30, 0, TAU); ctx.fill();
      note(ctx, 'G', 130, 280, { halo: false, size: 20 }); note(ctx, t('dynamo'), 130, 232);
      if (s.engine) drawCurrentArrows(ctx, [[130, 250], [130, 90]], s.flow);
      const load = (x, k, lab, on, draw) => {
        line(ctx, [[x, 90], [x, 200]], on ? cssVar('--accent') : wire, 2.5); line(ctx, [[x, 260], [x, 410]], wire, 2.5);
        draw(x, 230, on); note(ctx, t(lab), x, 340 + (k % 2) * 22);
        if (on) drawCurrentArrows(ctx, [[x, 100], [x, 195]], s.flow);
      };
      const bulb = (x, y, on) => { if (on) { ctx.fillStyle = 'rgba(255,215,80,0.45)'; ctx.beginPath(); ctx.arc(x, y, 34, 0, TAU); ctx.fill(); } ctx.fillStyle = on ? '#ffd23f' : cssVar('--surface-2'); ctx.strokeStyle = cssVar('--muted'); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, 20, 0, TAU); ctx.fill(); ctx.stroke(); line(ctx, [[x - 12, y - 12], [x + 12, y + 12]], cssVar('--muted'), 1.5); line(ctx, [[x + 12, y - 12], [x - 12, y + 12]], cssVar('--muted'), 1.5); };
      load(240, 0, 'car.side', active('side'), bulb);
      load(315, 1, 'car.head', active('head'), bulb);
      load(390, 0, 'car.radio', active('radio'), (x, y, on) => { box(ctx, x - 24, y - 18, 48, 36, on ? '#3b6ea5' : cssVar('--surface-2'), cssVar('--muted')); note(ctx, '♪', x, y, { size: 20, halo: false }); });
      load(465, 1, 'car.wiper', active('wiper'), (x, y) => { ctx.fillStyle = cssVar('--surface-2'); ctx.beginPath(); ctx.arc(x, y, 24, 0, TAU); ctx.fill(); note(ctx, 'M', x, y, { halo: false, size: 18 }); line(ctx, [[x, y], [x + 40 * Math.sin(Math.sin(s.ang)), y - 40 * Math.cos(Math.sin(s.ang))]], cssVar('--text'), 3); });
      // ignition
      load(540, 0, 'ignition', s.engine, (x, y, on) => { box(ctx, x - 16, y - 28, 32, 56, cssVar('--device'), cssVar('--muted')); if (on && Math.sin(s.flow) > 0) note(ctx, '⚡', x, y, { size: 24, color: cssVar('--accent') }); });
    },
    measures: (s) => { const d = carState(s); return [['m.load', qty(d.load, 0, 'A')], ['m.dyn', qty(d.dyn, 0, 'A')], ['m.bat', d.bat > 0 ? `${t('charging')} ${qty(d.bat, 0, 'A')}` : d.bat < 0 ? `${t('discharging')} ${qty(-d.bat, 0, 'A')}` : qty(0, 0, 'A'), d.bat < 0 ? 'bad-text' : 'good-text']]; },
    status: (s) => (s.key && !s.engine && carState(s).load > 8 ? [t('fb.drain'), 'warn'] : null),
  },

  safety: {
    height: 400,
    state: () => ({ u: 24, kind: 'ac', skin: 'dry' }),
    controls: (s, ui) => [
      ui.seg('ctl.kind', 'kind', [['ac', 'src.ac'], ['dc', 'src.dc']]),
      ui.slider('ctl.u', 'u', 0, 240, 4, { unit: 'V' }),
      ui.seg('ctl.skin', 'skin', [['dry', 'skin.dry'], ['wet', 'skin.wet']]),
      ui.hint('hint.safety'),
    ],
    draw(ctx, s) {
      const I = bodyI(s), col = s.kind === 'ac' ? 1 : 2;
      person(ctx, 100, 250, { color: cssVar('--primary'), h: 170 });
      line(ctx, [[20, 160], [128, 160]], cssVar('--accent'), 3);
      note(ctx, qty(s.u, 0, 'V'), 50, 142, { size: 16 });
      line(ctx, [[40, 252], [170, 252]], cssVar('--muted'), 4);
      if (s.skin === 'wet') note(ctx, '💧', 150, 200, { size: 22 });
      if (I >= THRESH[0][col]) note(ctx, '⚡', 100, 180, { size: 26, color: cssVar('--accent') });
      note(ctx, `I ≈ ${qty(I, 1, 'mA')}`, 100, 285, { size: 17 });
      THRESH.forEach((row, i) => {
        const y = 40 + i * 58, hit = I >= row[col];
        box(ctx, 210, y, 370, 50, hit ? (i > 1 ? 'rgba(230,0,0,0.25)' : 'rgba(255,170,0,0.25)') : cssVar('--surface-2'), cssVar(hit ? (i > 1 ? '--bad' : '--warn') : '--border'), 8, hit ? 2.5 : 1);
        note(ctx, t(`th.${row[0]}`), 222, y + 25, { align: 'left', halo: false });
        note(ctx, qty(row[col], 0, 'mA'), 570, y + 25, { align: 'right', halo: false });
      });
      // wire colours of a flexible cable
      note(ctx, t('wires'), 300, 318, { size: 14 });
      [['#8a4b20', 'live', 80], ['#2f74c8', 'neutral', 270], ['#3da35d', 'earth', 460]].forEach(([c, k, x]) => {
        line(ctx, [[x - 40, 350], [x + 40, 350]], c, 12);
        if (k === 'earth') line(ctx, [[x - 34, 350], [x + 34, 350]], '#ffd23f', 12, [10, 10]);
        note(ctx, t(`w.${k}`), x + 0, 376);
      });
    },
    measures: (s) => [['m.R', qty(s.skin === 'wet' ? 1500 : 5000, 0, 'Ω')], ['m.body', qty(bodyI(s), 1, 'mA')]],
    status: (s) => { const I = bodyI(s), col = s.kind === 'ac' ? 1 : 2; const k = [...THRESH].reverse().find((r) => I >= r[col]); return k ? [t(`th.${k[0]}`), k[0] === 'least' || k[0] === 'muscle' ? 'warn' : 'bad'] : [t('th.none'), 'good']; },
  },
};

runSim({ strings, tabs });
