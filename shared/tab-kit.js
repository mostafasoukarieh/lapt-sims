// Tab kit (first used by Sec 2 H): each tab declares its state, controls, scene, measurements and pointer
// actions; the kit does the page wiring (tabs, rebuild on language change, animation loop, redraw).
// Strings are written once as pairs: key: [english, french] → bi(pairs) gives { en, fr }.
import { initSim, DEBUG } from './sim-shell.js';
import { t, onLangChange } from './i18n.js';
import { createButton, createSegmented, createSlider, el } from './controls.js';
import { setupCanvas, cssVar, onThemeChange, roundRect, arrow } from './draw.js';
import { createLoop } from './loop.js';
import { label } from './figures.js';
import { calcCell, calcSig } from './calc-cell.js';

export function bi(pairs) {
  const en = {}, fr = {};
  for (const [k, v] of Object.entries(pairs)) [en[k], fr[k]] = v;
  return { en, fr };
}

export const TAU = Math.PI * 2;
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

/* ---------- drawing shortcuts ---------- */
export function note(ctx, text, x, y, o = {}) {
  label(ctx, text, x, y, { size: 12, weight: 700, color: cssVar(o.muted ? '--muted' : '--text'), ...o });
}
export function box(ctx, x, y, w, h, fill, stroke, r = 8, lw = 1.5) {
  roundRect(ctx, x, y, w, h, r);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
}
export function line(ctx, pts, color, width = 2, dash = null) {
  ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  if (dash) ctx.setLineDash(dash);
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.stroke();
  if (dash) ctx.setLineDash([]);
}
export function dot(ctx, x, y, r, color) { ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); }
export function vec(ctx, x1, y1, x2, y2, color, width = 2.5, head = 9) {
  ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = width;
  arrow(ctx, x1, y1, x2, y2, head);
}

/* ---------- kit ---------- */
// tabs: { id: { height, state(), controls(st, ui), draw(ctx, st), step?(st, dt), measures?(st) → [[labelKey, text, cls?]],
//   status?(st) → [text, cls] | null, table?(st, api) → element | null, tableSig?(st),
//   down?(p, st) → true to start a drag, move?(p, st), up?(st) } }
export function runSim({ strings, tabs, notRequired }) {
  const ids = Object.keys(tabs);
  const states = Object.fromEntries(ids.map((id) => [id, tabs[id].state()]));
  const canvas = document.getElementById('stage');
  const controlsBody = document.getElementById('controls-body');
  const measuresBody = document.getElementById('measures-body');
  let shell = null, dragging = false, updaters = [], sigM = '', sigT = '', sigS = '';
  let dl, statusBox, tableBox;

  const view = setupCanvas(canvas, { width: 600, height: 400, maxHeightVh: () => (window.innerWidth < 880 ? 50 : 74), onResize: () => draw() });
  const cur = () => tabs[shell.tab];
  const st = () => states[shell.tab];

  function draw() {
    if (!shell) return;
    const tab = cur();
    if (view.height !== tab.height) { view.setLogicalSize(600, tab.height); return; }
    const ctx = view.begin();
    box(ctx, 0, 0, 600, tab.height, cssVar('--scene-bg'), null, 14);
    ctx.textAlign = 'center';
    tab.draw(ctx, st());
  }

  function panels() {
    updaters.forEach((f) => f());
    const tab = cur(), s = st();
    const rows = tab.measures?.(s) ?? [];
    const m = JSON.stringify(rows) + t('ui.reset');
    if (m !== sigM) {
      sigM = m;
      dl.replaceChildren();
      for (const [k, v, cls] of rows) dl.append(el('dt', {}, t(k)), el('dd', { class: cls || '' }, v));
    }
    const msg = tab.status?.(s) ?? null;
    const ms = JSON.stringify(msg);
    if (ms !== sigS) {
      sigS = ms;
      statusBox.hidden = !msg;
      if (msg) { statusBox.textContent = msg[0]; statusBox.className = `status ${msg[1] || ''}`; }
    }
    if (tab.table) {
      const ts = tab.tableSig(s) + t('calc.check');
      if (ts !== sigT) {
        sigT = ts;
        const node = tab.table(s, api);
        tableBox.replaceChildren(...(node ? [node] : []));
      }
    }
  }

  // ui helpers given to controls(st, ui)
  const api = {
    refresh() { if (shell) { panels(); draw(); } },
    rebuild() { build(); },
  };
  const ui = {
    ...api,
    slider(labelKey, key, min, max, step, o = {}) {
      const s = st();
      return createSlider({ labelKey, min, max, step, value: s[key], unit: o.unit, decimals: o.decimals, format: o.format, onInput: (v) => { s[key] = v; o.onInput?.(v); api.refresh(); } }).root;
    },
    seg(labelKey, key, options, onChange) {
      const s = st();
      return createSegmented({ labelKey, options: options.map(([value, lk]) => ({ value, labelKey: lk })), value: s[key], onChange: (v) => { s[key] = v; onChange?.(v); api.refresh(); } }).root;
    },
    // button(labelKey, onClick, { primary, disabled: () => bool, text: () => labelKey })
    button(labelKey, onClick, o = {}) {
      const b = createButton({ labelKey, variant: o.primary ? 'primary' : 'secondary', onClick: () => { onClick(); api.refresh(); } });
      if (o.disabled || o.text) updaters.push(() => {
        if (o.disabled) b.disabled = o.disabled();
        if (o.text) { const k = o.text(); if (b.dataset.i18n !== k) { b.dataset.i18n = k; b.textContent = t(k); } }
      });
      return b;
    },
    row(...items) { return el('div', { class: 'ctl btn-row' }, items); },
    hint(key) { return el('p', { class: 'muted' }, t(key)); },
    // a table of results: rows of st[list]; cols: [headKey, (row) => text | { calc key, expected, decimals, tol }]
    calcTable(list, cols, api2) {
      const s = st();
      const rows = s[list];
      if (!rows.length) return null;
      const head = el('tr', {}, cols.map(([h]) => el('th', {}, t(h))));
      const body = rows.map((r) => el('tr', {}, cols.map(([, f]) => {
        const c = f(r);
        if (typeof c === 'string') return el('td', {}, c);
        return calcCell(r, c.key, { ...c, onCheck: (res) => { s.fb = res; api2.refresh(); } });
      })));
      const clear = createButton({ labelKey: 'kit.clear', onClick: () => { s[list] = []; s.fb = null; api2.refresh(); } });
      return el('div', {}, [el('table', { class: 'data' }, [el('thead', {}, head), el('tbody', {}, body)]), el('div', { class: 'btn-row' }, clear)]);
    },
  };

  function build() {
    const id = shell.tab, tab = tabs[id];
    updaters = []; sigM = sigT = sigS = '';
    controlsBody.replaceChildren();
    measuresBody.replaceChildren();
    for (const n of tab.controls(st(), ui)) if (n) controlsBody.append(n);
    controlsBody.append(ui.row(createButton({ labelKey: 'ui.reset', variant: 'ghost', onClick: () => { states[id] = tab.state(); build(); } })));
    dl = el('dl', { class: 'meas' });
    statusBox = el('p', { class: 'status', hidden: '' });
    tableBox = el('div', { class: 'table-scroll' });
    measuresBody.append(dl, statusBox, tableBox);
    api.refresh();
  }

  const kitStrings = bi({
    'kit.clear': ['Clear the table', 'Effacer le tableau'],
    'kit.ok': ['Correct.', 'Correct.'],
    'kit.wrong': ['Not correct: check your calculation and the units.', 'Incorrect : vérifie ton calcul et les unités.'],
  });
  onLangChange(() => { if (shell) build(); });
  shell = initSim({
    strings: { en: { ...kitStrings.en, ...strings.en }, fr: { ...kitStrings.fr, ...strings.fr } },
    tabs: ids.map((id) => ({ id, labelKey: `tab.${id}` })),
    onTab: () => { dragging = false; build(); draw(); },
    notRequired,
  });

  canvas.addEventListener('pointerdown', (e) => {
    const tab = cur();
    if (!tab.down) return;
    if (tab.down(view.toLogical(e), st())) { dragging = true; canvas.setPointerCapture(e.pointerId); }
    api.refresh();
  });
  canvas.addEventListener('pointermove', (e) => { if (dragging) { cur().move?.(view.toLogical(e), st()); api.refresh(); } });
  const end = () => { if (dragging) { dragging = false; cur().up?.(st()); api.refresh(); } };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);
  onThemeChange(() => draw());

  shell.start();
  createLoop({
    step(dt) { if (cur().step) cur().step(st(), dt); return true; },
    render() { panels(); draw(); },
  }).start();
  if (DEBUG) window.__sim = { states, shell };
}
// Standard result message of a calc table: st.fb = 'ok' | 'wrong' | 'invalid'
export const calcStatus = (s) => (s.fb === 'ok' ? [t('kit.ok'), 'good'] : s.fb === 'wrong' ? [t('kit.wrong'), 'bad'] : s.fb === 'invalid' ? [t('calc.invalid'), 'warn'] : null);
export { calcSig };
