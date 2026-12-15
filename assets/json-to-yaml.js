(() => {
const I = window.IHJ, $ = I.$;

/* ---- YAML emitter (exported for tests) ---- */
const RESERVED = /^(true|false|yes|no|on|off|y|n|null|~)$/i;
function needsQuote(s) {
  return s === '' || RESERVED.test(s) || /^[-+]?(\.?\d|\.inf|\.nan)/i.test(s) || /^[\s\-?:,[\]{}#&*!|>'"%@`]/.test(s) ||
    /\s$/.test(s) || /: |:$| #/.test(s) || /[\x00-\x1f\x7f\u0085\u2028\u2029\uFEFF]/.test(s) || s === '<<';
}
function yStr(s, pad, allowBlock) {
  if (allowBlock && s.includes('\n') && !/[\x00-\x08\x0b-\x1f\x7f\u2028\u2029]/.test(s) && !/^[ \n]/.test(s) && !/\n\n$/.test(s) && !/ \n/.test(s)) {
    const chomp = s.endsWith('\n') ? '' : '-';
    const body = chomp ? s : s.slice(0, -1);
    return '|' + chomp + '\n' + body.split('\n').map(l => (l ? pad + l : '')).join('\n');
  }
  return needsQuote(s) ? JSON.stringify(s) : s;
}
function toYAML(v, unit) {
  unit = unit || '  ';
  const isMap = x => I.isNode(x) && !Array.isArray(x);
  function scalar(x, pad) {
    if (x === null || x === undefined) return 'null';
    if (x instanceof I.LosslessNumber) return x.raw;
    if (typeof x === 'string') return yStr(x, pad, true);
    if (typeof x === 'number') return isFinite(x) ? String(x) : '.nan';
    if (typeof x === 'boolean') return String(x);
    if (Array.isArray(x)) return '[]';
    return '{}';
  }
  const nonEmpty = x => I.isNode(x) && (Array.isArray(x) ? x.length > 0 : Object.keys(x).length > 0);
  function dump(x, level) {
    const pad = unit.repeat(level);
    if (Array.isArray(x) && x.length) {
      return x.map(item => {
        if (nonEmpty(item)) {
          const inner = dump(item, level + 1);
          return pad + '-' + ' '.repeat(unit.length - 1) + inner.slice(pad.length + unit.length);
        }
        return pad + '- ' + scalar(item, pad + unit);
      }).join('\n');
    }
    if (isMap(x) && Object.keys(x).length) {
      return Object.keys(x).map(k => {
        const val = x[k], key = pad + yStr(k, '', false) + ':';
        if (nonEmpty(val)) return key + '\n' + dump(val, level + 1);
        return key + ' ' + scalar(val, pad + unit);
      }).join('\n');
    }
    return pad + scalar(x, pad + unit);
  }
  return dump(v, 0) + '\n';
}
I.toYAML = toYAML;
if (typeof document === 'undefined' || !$('#in')) return;

I.samples.in = JSON.stringify({
  apiVersion: 'apps/v1', kind: 'Deployment',
  metadata: { name: 'ihatejson-web', labels: { app: 'web', tier: 'frontend' } },
  spec: { replicas: 3, paused: false, selector: { matchLabels: { app: 'web' } },
    template: { spec: { containers: [{ name: 'web', image: 'nginx:1.27', ports: [{ containerPort: 80 }], env: [{ name: 'MODE', value: 'yes' }, { name: 'VERSION', value: '1.0' }] }] } } },
  notes: 'Strings like "yes" and "1.0" get quoted,\nso YAML doesn\u2019t turn them into booleans or numbers.'
}, null, 2);

const inp = $('#in'), out = $('#out'), st = $('#status'), errBox = $('#err');
function run() {
  const text = inp.value;
  I.hideError(errBox);
  if (!text.trim()) { out.value = ''; I.setStatus(st, '', 'Paste JSON to get YAML. Indentation drama included free.'); return; }
  let data;
  try { data = I.parse(text); }
  catch (e) {
    out.value = '';
    I.setStatus(st, 'err', 'Invalid JSON');
    I.showError(errBox, text, e, { input: inp, onFix: () => I.fixInto(inp), onJump: () => I.jumpTo(inp, e.pos) });
    return;
  }
  out.value = toYAML(data, ' '.repeat(Number(I.radio('indent')) || 2));
  I.setStatus(st, 'ok', 'Converted', `${I.describe(data)} \u00B7 ${out.value.split('\n').length - 1} lines`);
}
inp.addEventListener('input', I.debounce(run, 200));
document.querySelector('.toolbar').addEventListener('change', run);
document.addEventListener('ihj:run', run);
run();
})();
