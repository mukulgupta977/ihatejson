(() => {
const I = window.IHJ, $ = I.$;
I.samples.in = '{"name":"ihatejson","tagline":"We hate JSON too.","version":2,"private":true,"tracking":null,"tools":[{"id":"format","label":"Formatter","shortcuts":["beautify","minify","fix"]},{"id":"csv","label":"JSON to CSV"},{"id":"yaml","label":"JSON to YAML"}],"stats":{"uptime":99.99,"bigId":12345678901234567890,"servers":0}}';
I.samples.broken = `{
  // comments? JSON doesn't allow those
  name: 'ihatejson',
  "features": ["beautify", "validate", "fix",],
  "fast": True,
  "tracking": None,
  "price": 0
  "trailing": "commas everywhere",
}`;

const inp = $('#in'), out = $('#out'), tree = $('#tree'), q = $('#q'), st = $('#status'), errBox = $('#err');
let data, ok = false;
const indent = () => { const v = I.radio('indent'); return v === 'tab' ? '\t' : Number(v); };

function clearOut() { ok = false; out.value = ''; tree.textContent = ''; }

function run() {
  const text = inp.value;
  I.hideError(errBox);
  if (!text.trim()) { clearOut(); I.setStatus(st, '', 'Paste some JSON. We promise not to judge. (We will judge.)'); return; }
  try { data = I.parse(text); ok = true; }
  catch (e) {
    clearOut();
    const lc = typeof e.pos === 'number' ? I.lineCol(text, e.pos) : null;
    I.setStatus(st, 'err', 'Invalid JSON. Classic.' + (lc ? ` Line ${lc.line}, column ${lc.col}.` : ''), I.size(text.length));
    I.showError(errBox, text, e, { input: inp, onFix: fix, onJump: () => I.jumpTo(inp, e.pos) });
    return;
  }
  render();
}

function render() {
  if (!ok) return;
  let view = data, isQuery = false;
  const qs = q.value.trim();
  if (qs && qs !== '$') {
    try { view = I.query(data, qs); } catch (_) { view = undefined; }
    if (view === undefined) { out.value = ''; tree.textContent = ''; I.setStatus(st, 'warn', `Nothing matches ${qs}`); return; }
    isQuery = true;
  }
  const sort = $('#sort').checked;
  const text = I.radio('mode') === 'min' ? I.stringify(view, 0, sort) : I.stringify(view, indent(), sort);
  out.value = text;
  out.scrollTop = 0;
  const treeMode = I.radio('view') === 'tree';
  out.hidden = treeMode; tree.hidden = !treeMode;
  if (treeMode) I.renderTree(tree, view, { sort });
  I.setStatus(st, 'ok', isQuery ? 'Query matched' : 'Valid JSON. Miracles happen.', `${I.describe(view)} \u00B7 ${I.size(inp.value.length)} \u2192 ${I.size(text.length)}`);
}

function fix() { I.fixInto(inp, indent()); }

const debounced = I.debounce(run, 150), debouncedBig = I.debounce(run, 600);
inp.addEventListener('input', () => (inp.value.length > 1e6 ? debouncedBig : debounced)());
q.addEventListener('input', I.debounce(render, 150));
document.querySelector('.tool').addEventListener('change', e => { if (e.target.matches('input[name], #sort')) ok ? render() : run(); });
$('#fix').addEventListener('click', fix);
document.addEventListener('ihj:run', run);
run();
})();
