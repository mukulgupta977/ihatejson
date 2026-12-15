(() => {
const I = window.IHJ, $ = I.$;

/* ---- Type inference (exported for tests) ---- */
function infer(v) {
  if (v === null) return { k: 'p', t: 'null' };
  if (v instanceof I.LosslessNumber) return { k: 'p', t: 'number' };
  if (Array.isArray(v)) { let of = null; for (const x of v) of = of ? merge(of, infer(x)) : infer(x); return { k: 'a', of }; }
  if (typeof v === 'object') { const f = new Map(); for (const k of Object.keys(v)) f.set(k, { d: infer(v[k]), c: 1 }); return { k: 'o', f, n: 1 }; }
  return { k: 'p', t: typeof v };
}
const variants = d => (d.k === 'u' ? d.v : [d]);
function mergeObj(a, b) {
  const f = new Map(a.f);
  for (const [k, x] of b.f) { const y = f.get(k); f.set(k, y ? { d: merge(y.d, x.d), c: y.c + x.c } : x); }
  return { k: 'o', f, n: a.n + b.n };
}
function merge(a, b) {
  let o = null, arr = null;
  const prims = new Set();
  for (const d of [...variants(a), ...variants(b)]) {
    if (d.k === 'o') o = o ? mergeObj(o, d) : d;
    else if (d.k === 'a') arr = arr ? { k: 'a', of: arr.of && d.of ? merge(arr.of, d.of) : (arr.of || d.of) } : d;
    else prims.add(d.t);
  }
  const list = [...[...prims].map(t => ({ k: 'p', t })), ...(o ? [o] : []), ...(arr ? [arr] : [])];
  return list.length === 1 ? list[0] : { k: 'u', v: list };
}
const pascal = s => {
  const r = String(s).replace(/[^A-Za-z0-9]+(.)?/g, (_, c) => (c ? c.toUpperCase() : '')).replace(/^./, c => c.toUpperCase());
  return !r ? 'Item' : /^\d/.test(r) ? 'T' + r : r;
};
const singular = s => {
  s = String(s);
  if (/ies$/i.test(s)) return s.slice(0, -3) + 'y';
  if (/(ss|us|is)$/i.test(s)) return s + 'Item';
  if (/(sh|ch|x|z|ss)es$/i.test(s)) return s.slice(0, -2);
  if (/s$/i.test(s)) return s.slice(0, -1);
  return s + 'Item';
};
const propKey = k => (/^[A-Za-z_$][\w$]*$/.test(k) ? k : JSON.stringify(k));

function toTS(data, opt) {
  opt = Object.assign({ root: 'Root', useType: false, exported: true, optional: true }, opt);
  const root = pascal(opt.root || 'Root');
  const decls = [], byBody = new Map(), used = new Set();
  const exp = opt.exported ? 'export ' : '';
  function typeOf(d, hint) {
    if (!d) return 'unknown';
    if (d.k === 'p') return d.t;
    if (d.k === 'a') { const t = typeOf(d.of, singular(hint)); return d.of && d.of.k === 'u' ? `(${t})[]` : `${t}[]`; }
    if (d.k === 'u') { const parts = d.v.map(x => typeOf(x, hint)); parts.sort((a, b) => (a === 'null') - (b === 'null')); return parts.join(' | '); }
    if (!d.f.size) return 'Record<string, unknown>';
    const lines = [];
    for (const [k, { d: fd, c }] of d.f) lines.push(`  ${propKey(k)}${opt.optional && c < d.n ? '?' : ''}: ${typeOf(fd, k)};`);
    const body = lines.join('\n');
    if (byBody.has(body)) return byBody.get(body);
    const base = pascal(hint);
    let name = base, n = 2;
    while (used.has(name)) name = base + n++;
    used.add(name); byBody.set(body, name);
    decls.push({ name, body });
    return name;
  }
  const d = infer(data);
  let tail = '';
  if (d.k === 'o' && d.f.size) typeOf(d, root);
  else if (d.k === 'a') { used.add(root); const t = typeOf(d, root + 'Items'); tail = `${exp}type ${root} = ${t};`; }
  else tail = `${exp}type ${root} = ${typeOf(d, root)};`;
  const blocks = decls.reverse().map(x => opt.useType ? `${exp}type ${x.name} = {\n${x.body}\n};` : `${exp}interface ${x.name} {\n${x.body}\n}`);
  if (tail) blocks.unshift(tail);
  return blocks.join('\n\n') + '\n';
}
I.toTS = toTS;
if (typeof document === 'undefined' || !$('#in')) return;

I.samples.in = JSON.stringify({
  id: 42, username: 'jsonhater', email: 'me@example.com', verified: true, avatar: null,
  profile: { bio: 'I write YAML to cope.', website: 'https://example.com', joined: '2024-06-01' },
  roles: ['admin', 'editor'],
  posts: [
    { id: 1, title: 'Why JSON?', tags: ['rant'], likes: 120, draft: false },
    { id: 2, title: 'Trailing commas are a human right', tags: [], likes: 999, pinnedAt: '2024-07-04' }
  ]
}, null, 2);

const inp = $('#in'), out = $('#out'), st = $('#status'), errBox = $('#err'), rootName = $('#root');
function run() {
  const text = inp.value;
  I.hideError(errBox);
  if (!text.trim()) { out.value = ''; I.setStatus(st, '', 'Paste an API response. Get types. Stop guessing.'); return; }
  let data;
  try { data = I.parse(text); }
  catch (e) {
    out.value = '';
    I.setStatus(st, 'err', 'Invalid JSON');
    I.showError(errBox, text, e, { input: inp, onFix: () => I.fixInto(inp), onJump: () => I.jumpTo(inp, e.pos) });
    return;
  }
  out.value = toTS(data, { root: rootName.value.trim() || 'Root', useType: $('#usetype').checked, exported: $('#export').checked, optional: $('#optional').checked });
  const count = (out.value.match(/^(export )?(interface|type) /gm) || []).length;
  I.setStatus(st, 'ok', 'Types generated', `${count} declaration${count === 1 ? '' : 's'}`);
}
inp.addEventListener('input', I.debounce(run, 200));
rootName.addEventListener('input', I.debounce(run, 200));
document.querySelector('.toolbar').addEventListener('change', run);
document.addEventListener('ihj:run', run);
run();
})();
