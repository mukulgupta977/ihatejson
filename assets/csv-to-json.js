(() => {
const I = window.IHJ, $ = I.$;
I.samples.in = `id,name,email,city,signup_date,active,score,zip
1,Ada Lovelace,ada@example.com,London,2024-01-15,true,98.5,01234
2,Alan Turing,alan@example.com,Wilmslow,2024-02-03,false,87,
3,"Hopper, Grace",grace@example.com,"New York",2024-03-21,true,100,10001
4,"Linus ""the penguin"" T.",linus@example.com,Helsinki,2024-04-02,TRUE,,00100`;

const inp = $('#in'), out = $('#out'), st = $('#status');
const DELIMS = { comma: ',', semicolon: ';', tab: '\t', pipe: '|' };
const NAMES = { ',': 'comma', ';': 'semicolon', '\t': 'tab', '|': 'pipe' };

function detect(text) {
  const sample = text.slice(0, 20000).split(/\r?\n/).slice(0, 10);
  let best = ',', bestScore = -1;
  for (const d of [',', ';', '\t', '|']) {
    const counts = sample.map(l => l.split(d).length - 1).filter(c => c > 0);
    if (!counts.length) continue;
    const consistent = counts.filter(c => c === counts[0]).length;
    const score = consistent * 1000 + counts[0];
    if (score > bestScore) { bestScore = score; best = d; }
  }
  return best;
}
function parseCSV(text, d) {
  if (text.charCodeAt(0) === 0xFEFF) text = text.slice(1);
  const rows = [];
  let row = [], field = '', i = 0, q = false, quoted = false;
  const n = text.length;
  const endField = () => { row.push(quoted ? field : field); field = ''; quoted = false; };
  while (i < n) {
    const c = text[i];
    if (q) {
      if (c === '"') { if (text[i + 1] === '"') { field += '"'; i += 2; continue; } q = false; i++; continue; }
      field += c; i++; continue;
    }
    if (c === '"' && field === '') { q = true; quoted = true; i++; continue; }
    if (c === d) { endField(); i++; continue; }
    if (c === '\r' || c === '\n') {
      endField(); rows.push(row); row = [];
      i += c === '\r' && text[i + 1] === '\n' ? 2 : 1; continue;
    }
    field += c; i++;
  }
  if (field !== '' || row.length || quoted) { endField(); rows.push(row); }
  return rows.filter(r => !(r.length === 1 && r[0] === ''));
}
function typed(s) {
  if (s === '') return '';
  if (/^-?(0|[1-9]\d*)(\.\d+)?([eE][+-]?\d+)?$/.test(s)) {
    const v = Number(s);
    if (/^-?\d+$/.test(s) && !Number.isSafeInteger(v)) return s;
    return v;
  }
  const l = s.toLowerCase();
  if (l === 'true') return true;
  if (l === 'false') return false;
  if (l === 'null') return null;
  return s;
}

function run() {
  const text = inp.value;
  if (!text.trim()) { out.value = ''; I.setStatus(st, '', 'Paste CSV, or copy cells straight from Excel or Google Sheets.'); return; }
  const choice = I.radio('delim');
  const d = choice === 'auto' ? detect(text) : DELIMS[choice];
  const header = $('#header').checked, types = $('#types').checked;
  const rows = parseCSV(text, d);
  const conv = types ? typed : s => s;
  let result, cols = 0;
  if (header && rows.length) {
    const seen = {};
    const heads = rows[0].map((h, idx) => {
      let k = h.trim() || `column_${idx + 1}`;
      if (seen[k]) { seen[k]++; k = `${k}_${seen[k]}`; } else seen[k] = 1;
      return k;
    });
    cols = heads.length;
    result = rows.slice(1).map(r => {
      const o = {};
      heads.forEach((h, idx) => { o[h] = conv(r[idx] === undefined ? '' : r[idx]); });
      for (let x = heads.length; x < r.length; x++) o[`column_${x + 1}`] = conv(r[x]);
      return o;
    });
  } else {
    result = rows.map(r => r.map(conv));
    cols = rows.reduce((m, r) => Math.max(m, r.length), 0);
  }
  out.value = I.stringify(result, 2);
  I.setStatus(st, 'ok', 'Converted', `${result.length.toLocaleString()} rows \u00D7 ${cols} columns \u00B7 delimiter: ${NAMES[d]}${choice === 'auto' ? ' (auto)' : ''}`);
}

inp.addEventListener('input', I.debounce(run, 200));
document.querySelector('.toolbar').addEventListener('change', run);
document.addEventListener('ihj:run', run);
run();
})();
