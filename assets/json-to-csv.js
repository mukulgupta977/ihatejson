(() => {
const I = window.IHJ, $ = I.$;
I.samples.in = JSON.stringify([
  { id: 1, name: 'Ada Lovelace', email: 'ada@example.com', address: { city: 'London', country: 'UK' }, tags: ['math', 'computing'], active: true },
  { id: 2, name: 'Alan Turing', email: 'alan@example.com', address: { city: 'Wilmslow', country: 'UK' }, tags: ['ai'], active: false },
  { id: 3, name: 'Grace Hopper', email: 'grace@example.com', address: { city: 'New York', country: 'USA' }, tags: [], active: true, note: 'Has "quotes", and commas' }
], null, 2);

const inp = $('#in'), out = $('#out'), st = $('#status'), errBox = $('#err'), prev = $('#preview');
const DELIMS = { comma: ',', semicolon: ';', tab: '\t', pipe: '|' };
const isPlain = v => I.isNode(v) && !Array.isArray(v);

function pickRows(data) {
  if (Array.isArray(data)) return { rows: data, note: '' };
  if (isPlain(data)) {
    for (const [k, v] of Object.entries(data)) {
      if (Array.isArray(v) && v.length && v.every(isPlain)) return { rows: v, note: `Using the "${k}" array` };
    }
    return { rows: [data], note: 'Single object, so one row' };
  }
  return { rows: [data], note: '' };
}
function flatten(obj, prefix, outObj) {
  for (const k of Object.keys(obj)) {
    const v = obj[k], key = prefix ? prefix + '.' + k : k;
    if (isPlain(v) && Object.keys(v).length) flatten(v, key, outObj); else outObj[key] = v;
  }
  return outObj;
}
function cell(v, d) {
  if (v === null || v === undefined) return '';
  let s = I.isNode(v) ? I.stringify(v, 0) : String(v);
  if (s.includes('"') || s.includes(d) || /[\r\n]/.test(s) || /^\s|\s$/.test(s)) s = '"' + s.replace(/"/g, '""') + '"';
  return s;
}
function preview(cols, matrix) {
  prev.textContent = '';
  if (!matrix.length) { prev.hidden = true; return; }
  const maxR = 100, maxC = 40;
  const table = I.el('table');
  const width = cols ? cols.length : matrix.reduce((m, r) => Math.max(m, r.length), 0);
  const thead = I.el('thead'), hr = I.el('tr');
  for (let c = 0; c < Math.min(width, maxC); c++) hr.append(I.el('th', null, cols ? cols[c] : `Column ${c + 1}`));
  thead.append(hr); table.append(thead);
  const tb = I.el('tbody');
  for (const r of matrix.slice(0, maxR)) {
    const tr = I.el('tr');
    for (let c = 0; c < Math.min(width, maxC); c++) {
      const v = r[c];
      const s = v === null || v === undefined ? '' : I.isNode(v) ? I.stringify(v, 0) : String(v);
      const td = I.el('td', null, s.length > 140 ? s.slice(0, 140) + '\u2026' : s); td.title = s.slice(0, 1000);
      tr.append(td);
    }
    tb.append(tr);
  }
  table.append(tb);
  if (matrix.length > maxR || width > maxC) table.append(I.el('caption', null, `Preview shows the first ${Math.min(maxR, matrix.length)} rows and ${Math.min(width, maxC)} columns. The download has everything.`));
  prev.append(table); prev.hidden = false;
}

function run() {
  const text = inp.value;
  I.hideError(errBox);
  if (!text.trim()) { out.value = ''; prev.hidden = true; I.setStatus(st, '', 'Paste a JSON array, or an object that contains one.'); return; }
  let data;
  try { data = I.parse(text); }
  catch (e) {
    out.value = ''; prev.hidden = true;
    I.setStatus(st, 'err', 'Invalid JSON. Fix it first, then we\u2019ll talk spreadsheets.');
    I.showError(errBox, text, e, { input: inp, onFix: () => I.fixInto(inp), onJump: () => I.jumpTo(inp, e.pos) });
    return;
  }
  const d = DELIMS[I.radio('delim')] || ',';
  const flat = $('#flat').checked, header = $('#header').checked;
  const { rows, note } = pickRows(data);
  let cols = null, matrix;
  if (rows.length && rows.every(Array.isArray)) matrix = rows;
  else {
    const objs = rows.map(r => isPlain(r) ? (flat ? flatten(r, '', {}) : r) : { value: r });
    const set = new Set();
    for (const o of objs) for (const k of Object.keys(o)) set.add(k);
    cols = [...set];
    matrix = objs.map(o => cols.map(c => o[c]));
  }
  const lines = [];
  if (cols && header) lines.push(cols.map(c => cell(c, d)).join(d));
  for (const r of matrix) lines.push(r.map(x => cell(x, d)).join(d));
  out.value = lines.join('\n');
  preview(cols, matrix);
  const width = cols ? cols.length : matrix.reduce((m, r) => Math.max(m, r.length), 0);
  I.setStatus(st, 'ok', note || 'Converted', `${matrix.length.toLocaleString()} rows \u00D7 ${width} columns \u00B7 ${I.size(out.value.length)}`);
}

inp.addEventListener('input', I.debounce(run, 200));
document.querySelector('.toolbar').addEventListener('change', run);
document.addEventListener('ihj:run', run);
run();
})();
