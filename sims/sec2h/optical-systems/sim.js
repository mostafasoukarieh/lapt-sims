// Sec 2 H — Chapter 7: optical systems (pinhole camera, camera and eye, microscope, endoscope).
import strings from './strings.js';
import { runSim, note, box, line, dot, vec, clamp, TAU, calcStatus, calcSig, calcTable } from '../../../shared/tab-kit.js';
import { t } from '../../../shared/i18n.js';
import { num, qty } from '../../../shared/format.js';
import { cssVar } from '../../../shared/draw.js';
import { drawRay, drawCandle, LIGHT } from '../../../shared/optics-draw.js';

const F_CAM = 5; // cm, focal length of the camera lens (chosen)
const camDist = (p) => (p * F_CAM) / (p - F_CAM); // lens–film distance p' = pf/(p − f)
const arrowObj = (ctx, x, y0, h, color, label) => { vec(ctx, x, y0, x, y0 - h, color, 3, 10); if (label) note(ctx, label, x, h > 0 ? y0 - h - 12 : y0 - h + 14, { color }); };
const lens = (ctx, x, y, h, w = 10) => { ctx.fillStyle = 'rgba(100,170,255,0.3)'; ctx.strokeStyle = cssVar('--primary'); ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(x, y, w, h, 0, 0, TAU); ctx.fill(); ctx.stroke(); };
const inFocus = (s) => Math.abs(s.x - camDist(s.p)) <= 0.06;

const tabs = {
  pinhole: {
    height: 360,
    state: () => ({ ab: 3, do: 20, di: 10, hole: 'small', rows: [], fb: null }),
    controls: (s, ui) => [
      ui.slider('ctl.ab', 'ab', 1, 5, 0.5, { unit: 'cm', decimals: 1 }),
      ui.slider('ctl.do', 'do', 10, 40, 5, { unit: 'cm' }),
      ui.slider('ctl.di', 'di', 5, 20, 1, { unit: 'cm' }),
      ui.seg('ctl.hole', 'hole', [['small', 'hole.small'], ['big', 'hole.big']]),
      ui.row(ui.button('ctl.record', () => { if (s.rows.length < 5) s.rows.push({ ab: s.ab, do: s.do, di: s.di }); }, { primary: true })),
      ui.hint('hint.pinhole'),
    ],
    draw(ctx, s) {
      const k = 8, ox = 340, y = 180, xo = ox - s.do * k, xi = ox + s.di * k, h = s.ab * k * 2, hi = (h * s.di) / s.do;
      drawCandle(ctx, xo, y + h / 2, { h: h - 12, lit: true });
      note(ctx, 'A', xo - 16, y + h / 2); note(ctx, 'B', xo - 16, y - h / 2);
      // the box
      line(ctx, [[ox, y - 8], [ox, y - 100], [xi, y - 100], [xi, y + 100], [ox, y + 100], [ox, y + 8]], cssVar('--text'), 3);
      line(ctx, [[xi, y - 100], [xi, y + 100]], 'rgba(220,220,200,0.9)', 7);
      note(ctx, 'O', ox - 4, y + 22); note(ctx, t('screen'), xi, y + 118, { muted: true });
      const spread = s.hole === 'big' ? 7 : 0;
      for (const [yy, dy] of [[y - h / 2, -spread], [y - h / 2, spread], [y + h / 2, -spread], [y + h / 2, spread]]) {
        const yo = y + dy, ye = yo + ((yo - yy) * (xi - ox)) / (ox - xo);
        drawRay(ctx, xo, yy, ox, yo); drawRay(ctx, ox, yo, xi, ye, { arrows: 0 });
      }
      ctx.globalAlpha = s.hole === 'big' ? 0.45 : 1;
      arrowObj(ctx, xi + 14, y - hi / 2, -hi, cssVar('--accent'));
      ctx.globalAlpha = 1;
      note(ctx, 'B’', xi + 30, y + hi / 2); note(ctx, 'A’', xi + 30, y - hi / 2);
      for (const [a, b, lab, yy] of [[xo, ox, 'dₒ', 320], [ox, xi, 'dᵢ', 320]]) { vec(ctx, a, yy, b, yy, cssVar('--muted'), 1.5, 7); vec(ctx, b, yy, a, yy, cssVar('--muted'), 1.5, 7); note(ctx, lab, (a + b) / 2, yy + 16); }
    },
    measures: (s) => [['m.ab', qty(s.ab, 1, 'cm')], ['m.do', qty(s.do, 0, 'cm')], ['m.di', qty(s.di, 0, 'cm')], ['m.image', t(s.hole === 'big' ? 'img.blur' : 'img.sharp')]],
    status: calcStatus,
    tableSig: (s) => calcSig(s.rows) + s.rows.length,
    table: (s, api) => calcTable(s, api, [
      ['AB ; dₒ ; dᵢ (cm)', (r) => `${num(r.ab, 1)} ; ${r.do} ; ${r.di}`],
      ['A’B’ (cm)', (r) => ({ key: 'h', expected: (r.ab * r.di) / r.do, decimals: 2, tol: 0.011 })],
    ]),
  },

  camera: {
    height: 330,
    state: () => ({ p: 50, x: 5 }),
    controls: (s, ui) => [
      ui.slider('ctl.p', 'p', 10, 200, 5, { unit: 'cm' }),
      ui.slider('ctl.x', 'x', 5, 10, 0.05, { unit: 'cm', decimals: 2 }),
      ui.hint('hint.camera'),
    ],
    draw(ctx, s) {
      const k = 26, ox = 250, y = 165, xf = ox + s.x * k, pi = camDist(s.p), xObj = 40 + (1 - Math.log(s.p / 10) / Math.log(20)) * 110;
      arrowObj(ctx, xObj, y + 40, 80, cssVar('--good'), qty(s.p, 0, 'cm'));
      line(ctx, [[ox - 20, y - 80], [xf, y - 80], [xf, y + 80], [ox - 20, y + 80]], cssVar('--text'), 3);
      line(ctx, [[xf, y - 80], [xf, y + 80]], cssVar('--wood'), 8);
      lens(ctx, ox, y, 60, 14);
      // rays from the top of the object: they meet at distance p'
      const top = y - 40, xm = ox + pi * k, imgY = y + (40 * (xm - ox)) / (ox - xObj);
      for (const yl of [y - 40, y, y + 40]) {
        drawRay(ctx, xObj, top, ox, yl);
        const yEnd = yl + ((imgY - yl) * (xf - ox)) / (xm - ox);
        drawRay(ctx, ox, yl, xf, yEnd, { arrows: 0 });
      }
      const blur = Math.abs(s.x - pi) * 26;
      // what the film records
      box(ctx, 470, 40, 110, 90, '#111', cssVar('--border'), 8, 3);
      ctx.filter = `blur(${Math.min(12, blur)}px)`; note(ctx, '🌳', 525, 85, { size: 54, halo: false }); ctx.filter = 'none';
      note(ctx, t('photo'), 525, 146, { muted: true });
      note(ctx, t('film'), xf, y + 100); note(ctx, t('lensName'), ox, y + 100);
      note(ctx, `p' = ${qty(s.x, 2, 'cm')}`, (ox + xf) / 2, y - 96);
    },
    measures: (s) => [['m.p', qty(s.p, 0, 'cm')], ['m.f', qty(F_CAM, 0, 'cm')], ['m.pp', qty(s.x, 2, 'cm')]],
    status: (s) => (inFocus(s) ? [t('fb.sharp'), 'good'] : [t(s.x < camDist(s.p) ? 'fb.out' : 'fb.in'), 'warn']),
  },

  eye: {
    height: 340,
    state: () => ({ p: 300, acc: 'no' }),
    controls: (s, ui) => [
      ui.slider('ctl.peye', 'p', 25, 500, 25, { unit: 'cm' }),
      ui.seg('ctl.acc', 'acc', [['no', 'acc.no'], ['yes', 'acc.yes']]),
      ui.hint('hint.eye'),
    ],
    draw(ctx, s) {
      const cx = 380, y = 170, R = 120, near = s.p <= 100;
      const sharp = near === (s.acc === 'yes');
      ctx.fillStyle = cssVar('--eye'); ctx.strokeStyle = cssVar('--muted'); ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(cx, y, R, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#d9635a'; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(cx, y, R - 6, -1.1, 1.1); ctx.stroke();
      ctx.strokeStyle = cssVar('--primary'); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(cx - R + 14, y, 46, 2.2, 4.08); ctx.stroke();
      lens(ctx, cx - R + 40, y, 36, s.acc === 'yes' ? 22 : 11);
      line(ctx, [[cx - R + 24, y - 64], [cx - R + 24, y - 36]], '#3b6ea5', 8); line(ctx, [[cx - R + 24, y + 36], [cx - R + 24, y + 64]], '#3b6ea5', 8);
      const xo = near ? 130 : 40, xl = cx - R + 40, xr = cx + R - 8, xm = sharp ? xr : near ? xr + 55 : xr - 70;
      arrowObj(ctx, xo, y + 30, 60, cssVar('--good'), qty(s.p, 0, 'cm'));
      for (const yl of [y - 24, y + 24]) {
        const top = y - 30, iy = y + 24;
        drawRay(ctx, xo, top, xl, yl);
        const end = yl + ((iy - yl) * (xr - xl)) / (xm - xl);
        drawRay(ctx, xl, yl, xr, end, { arrows: 0 });
      }
      note(ctx, t('retina'), cx + R + 6, y + 70, { align: 'left' }); note(ctx, t('lensName'), xl, y + 100); note(ctx, t('iris'), cx - R + 24, y - 80);
    },
    measures: (s) => [['m.p', qty(s.p, 0, 'cm')], ['m.shape', t(s.acc === 'yes' ? 'shape.thick' : 'shape.thin')], ['m.focus', t('focus.var')]],
    status: (s) => ((s.p <= 100) === (s.acc === 'yes') ? [t('fb.eyeSharp'), 'good'] : [t(s.p <= 100 ? 'fb.accommodate' : 'fb.relax'), 'warn']),
  },

  microscope: {
    height: 400,
    state: () => ({ m1: 10, m2: 10, focus: 3, rows: [], fb: null }),
    controls: (s, ui) => [
      ui.seg('ctl.m1', 'm1', [[4, 'x4'], [10, 'x10'], [40, 'x40']]),
      ui.seg('ctl.m2', 'm2', [[5, 'x5'], [10, 'x10'], [15, 'x15']]),
      ui.slider('ctl.knob', 'focus', 0, 10, 0.5, { decimals: 1 }),
      ui.row(ui.button('ctl.record', () => { if (s.rows.length < 4 && !s.rows.some((r) => r.m1 === s.m1 && r.m2 === s.m2)) s.rows.push({ m1: s.m1, m2: s.m2 }); }, { primary: true })),
      ui.hint('hint.micro'),
    ],
    draw(ctx, s) {
      // ray diagram: objective then eyepiece
      const y = 120, x1 = 150, x2 = 440, f1 = 50, f2 = 70;
      line(ctx, [[20, y], [580, y]], cssVar('--muted'), 1, [5, 5]);
      lens(ctx, x1, y, 60); lens(ctx, x2, y, 80);
      for (const x of [x1 - f1, x1 + f1]) dot(ctx, x, y, 3, cssVar('--text'));
      for (const x of [x2 - f2, x2 + f2]) dot(ctx, x, y, 3, cssVar('--text'));
      note(ctx, 'F₁', x1 - f1, y + 14); note(ctx, 'F₂', x2 - f2, y + 14);
      const a = x1 - 70, h = 16, p = 70, pp = (p * f1) / (p - f1), a1 = x1 + pp, h1 = (h * pp) / p;
      const q = x2 - a1, qq = (q * f2) / (q - f2), a2 = x2 + qq, h2 = (-h1 * f2) / (f2 - q);
      arrowObj(ctx, a, y, h, cssVar('--good'), 'AB');
      arrowObj(ctx, a1, y, -h1, cssVar('--accent'), 'A₁B₁');
      ctx.setLineDash([6, 4]); arrowObj(ctx, a2 < 30 ? 30 : a2, y, -clamp(Math.abs(h2), 0, 110), '#9b59b6', 'A₂B₂'); ctx.setLineDash([]);
      drawRay(ctx, a, y - h, x1, y - h); drawRay(ctx, x1, y - h, a1, y + h1);
      drawRay(ctx, a, y - h, x1, y); drawRay(ctx, x1, y, a1, y + h1, { arrows: 0 });
      drawRay(ctx, a1, y + h1, x2, y + h1, { arrows: 0 }); drawRay(ctx, x2, y + h1, x2 + 130, y + h1 - (h1 * 130) / f2);
      note(ctx, t('objective'), x1, 20); note(ctx, t('eyepiece'), x2, 20);
      // view through the eyepiece
      const M = s.m1 * s.m2, cy = 305, r = 80;
      ctx.save(); ctx.beginPath(); ctx.arc(300, cy, r, 0, TAU); ctx.fillStyle = '#f4f1e4'; ctx.fill(); ctx.clip();
      ctx.filter = `blur(${Math.abs(s.focus - 6) * 1.5}px)`;
      const w = clamp(M / 40, 1.5, 34);
      line(ctx, [[180, cy + 30], [260, cy - 8], [330, cy + 10], [430, cy - 40]], '#5a3a22', w);
      ctx.filter = 'none'; ctx.restore();
      ctx.strokeStyle = cssVar('--text'); ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(300, cy, r, 0, TAU); ctx.stroke();
      note(ctx, t('hair'), 400, cy + 60, { align: 'left', muted: true });
      note(ctx, `× ${M}`, 200, cy, { align: 'right', size: 22 });
    },
    measures: (s) => [['m.m1', `× ${s.m1}`], ['m.m2', `× ${s.m2}`], ['m.view', t(Math.abs(s.focus - 6) < 0.3 ? 'img.sharp' : 'img.blur')]],
    status: calcStatus,
    tableSig: (s) => calcSig(s.rows) + s.rows.length,
    table: (s, api) => calcTable(s, api, [
      [t('objective'), (r) => `× ${r.m1}`], [t('eyepiece'), (r) => `× ${r.m2}`],
      [t('col.total'), (r) => ({ key: 'M', expected: r.m1 * r.m2, decimals: 0, tol: 0.1 })],
    ]),
  },

  endoscope: {
    height: 340,
    state: () => ({ ang: 75, bend: 40, ph: 0 }),
    controls: (s, ui) => [
      ui.slider('ctl.ang', 'ang', 20, 85, 1, { unit: '°' }),
      ui.slider('ctl.bend', 'bend', 0, 100, 5, { unit: '%' }),
      ui.hint('hint.endo'),
    ],
    step: (s, dt) => { s.ph += dt; },
    draw(ctx, s) {
      const ic = 42, ok = s.ang >= ic, W = 30, amp = s.bend * 0.6;
      const yc = (x) => 170 + amp * Math.sin((x - 40) / 85);
      const top = [], bot = []; for (let x = 40; x <= 540; x += 5) { top.push([x, yc(x) - W]); bot.push([x, yc(x) + W]); }
      ctx.fillStyle = 'rgba(120,190,255,0.22)'; ctx.beginPath(); top.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); [...bot].reverse().forEach(([x, y]) => ctx.lineTo(x, y)); ctx.fill();
      line(ctx, top, cssVar('--primary'), 3); line(ctx, bot, cssVar('--primary'), 3);
      // zigzag path: incidence angle measured from the normal to the wall
      const step = clamp(W * Math.tan((s.ang * Math.PI) / 180), 8, 240);
      const pts = [[40, yc(40)]];
      let x = 40 + step, side = -1;
      while (x < 540) { pts.push([x, yc(x) + side * W]); if (!ok) break; side = -side; x += 2 * step; }
      if (ok) pts.push([540, yc(540)]);
      line(ctx, pts, LIGHT, 3.5);
      if (!ok && pts.length > 1) { const [ex, ey] = pts[1]; drawRay(ctx, ex, ey, ex + 80, ey - 70); }
      // moving light pulse
      const i = Math.floor((s.ph * 2.5) % Math.max(1, pts.length - 1)), u = (s.ph * 2.5) % 1;
      if (pts[i + 1]) dot(ctx, pts[i][0] + u * (pts[i + 1][0] - pts[i][0]), pts[i][1] + u * (pts[i + 1][1] - pts[i][1]), 7, '#fff3b0');
      note(ctx, t('lightIn'), 40, yc(40) + 56, { align: 'left' });
      note(ctx, ok ? t('lightOut') : t('escapes'), 560, yc(540) - 52, { align: 'right', color: cssVar(ok ? '--good' : '--bad') });
      note(ctx, t('fibre'), 300, 320, { muted: true });
    },
    measures: (s) => [['m.ang', `${s.ang}°`], ['m.crit', '≈ 42°']],
    status: (s) => (s.ang >= 42 ? [t('fb.tir'), 'good'] : [t('fb.leak'), 'bad']),
  },
};

runSim({ strings, tabs });
