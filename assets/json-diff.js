(() => {
const I = window.IHJ, $ = I.$;

function same(a, b) {
  if (a instanceof I.LosslessNumber || b instanceof I.LosslessNumber) return typeof a === typeof b && String(a) === String(b);
  return a === b;
}
function diff(a, b, path, out, limit) {
  if (out.length >= limit) return;
  if (I.isNode(a) && I.isNode(b) && Array.isArray(a) === Array.isArray(b)) {
    if (Array.isArray(a)) {
      const n = Math.max(a.length, b.length);
      for (let i = 0; i < n && out.length < limit; i++) {
        const p = `${path}[${i}]`;
        if (i >= a.length) out.push({ t: 'add', p, b: b[i] });
        else if (i >= b.length) out.push({ t: 'del', p, a: a[i] });
        else diff(a[i], b[i], p, out, limit);
      }
    } else {
      for (const k of Object.keys(a)) {
        if (out.length >= limit) return;
        const p = path + I.keyPath(k);
        if (!I.hasOwn(b, k)) out.push({ t: 'del', p, a: a[k] });
        else diff(a[k], b[k], p, out, limit);
      }
      for (const k of Object.keys(b)) if (!I.hasOwn(a, k) && out.length < limit) out.push({ t: 'add', p: path + I.keyPath(k), b: b[k] });
    }
    return;
  }
  if (!same(a, b)) out.push({ t: 'chg', p: path, a, b });
}
I.diff = (a, b, limit) => { const out = []; diff(a, b, '$', out, limit || 5000); return out; };
if (typeof document === 'undefined' || !$('#a')) return;

I.samples.a = JSON.stringify({ name: 'ihatejson', version: '1.0.0', private: true, features: ['format', 'validate'], limits: { maxSizeMB: 10, timeoutMs: 3000 }, owner: 'you' }, null, 2);
I.samples.b = JSON.stringify({ name: 'ihatejson', version: '2.0.0', private: true, features: ['format', 'validate', 'fix'], limits: { maxSizeMB: 50, timeoutMs: 3000 }, darkMode: true }, null, 2);

const A = $('#a'), B = $('#b'), st = $('#status'), errA = $('#err-a'), errB = $('#err-b'), box = $('#diff');
const LIMIT = 2000;
const preview = v => { const s = v === undefined ? '' : I.stringify(v, 0); return s.length > 160 ? s.slice(0, 160) + '\u2026' : s; };

function run() {
  I.hideError(errA); I.hideError(errB);
  if (!A.value.trim() || !B.value.trim()) { box.hidden = true; I.setStatus(st, '', 'Paste the original on the left and the changed version on the right.'); return; }
  let a, b, bad = false;
  try { a = I.parse(A.value); } catch (e) { bad = true; I.showError(errA, A.value, e, { input: A, label: 'Original', onFix: () => I.fixInto(A), onJump: () => I.jumpTo(A, e.pos) }); }
  try { b = I.parse(B.value); } catch (e) { bad = true; I.showError(errB, B.value, e, { input: B, label: 'Modified', onFix: () => I.fixInto(B), onJump: () => I.jumpTo(B, e.pos) }); }
  if (bad) { box.hidden = true; I.setStatus(st, 'err', 'Invalid JSON. Fix it first, then we compare.'); return; }

  const changes = I.diff(a, b, LIMIT);
  box.textContent = ''; box.hidden = false;
  if (!changes.length) {
    box.append(I.el('div', 'd-empty', 'Identical. Nothing to see here.'));
    I.setStatus(st, 'ok', 'No differences'); return;
  }
  const count = { add: 0, del: 0, chg: 0 };
  const frag = document.createDocumentFragment();
  for (const c of changes) {
    count[c.t]++;
    const row = I.el('div', 'd-row d-' + c.t);
    row.append(I.el('span', 'd-badge', c.t === 'add' ? 'Added' : c.t === 'del' ? 'Removed' : 'Changed'));
    const body = I.el('div');
    body.append(I.el('div', 'd-path', c.p));
    const vals = I.el('div', 'd-vals');
    if (c.t === 'chg') vals.append(I.el('span', 'd-old', preview(c.a)), document.createTextNode('  \u2192  '), I.el('span', 'd-new', preview(c.b)));
    else vals.append(I.el('span', c.t === 'add' ? 'd-new' : 'd-old', preview(c.t === 'add' ? c.b : c.a)));
    body.append(vals); row.append(body); frag.append(row);
  }
  box.append(frag);
  const total = changes.length;
  I.setStatus(st, 'warn', `${total >= LIMIT ? LIMIT + '+' : total} difference${total === 1 ? '' : 's'}`, `${count.add} added \u00B7 ${count.del} removed \u00B7 ${count.chg} changed`);
}

const deb = I.debounce(run, 250);
A.addEventListener('input', deb); B.addEventListener('input', deb);
$('#swap').addEventListener('click', () => { const t = A.value; A.value = B.value; B.value = t; run(); });
document.addEventListener('ihj:run', run);
run();
})();
