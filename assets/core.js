/* ihatejson core. Everything runs locally in your browser: no network calls, ever. */
(function (global) {
'use strict';

/* Numbers too big for JavaScript are kept as their original text, so 12345678901234567890 stays exact. */
class LosslessNumber {
  constructor(raw) { this.raw = raw; }
  toString() { return this.raw; }
  valueOf() { return Number(this.raw); }
}
const isNode = v => v !== null && typeof v === 'object' && !(v instanceof LosslessNumber);
const hasOwn = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

/* ---------------- Strict parser with friendly, precise errors ---------------- */
function parseStrict(text) {
  let i = 0;
  const n = text.length;
  const NUM = /-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/y;
  const WORD = /[A-Za-z_$][\w$-]*/y;
  const ESC = { '"': '"', '\\': '\\', '/': '/', b: '\b', f: '\f', n: '\n', r: '\r', t: '\t' };
  const fail = (msg, at) => { const e = new SyntaxError(msg); e.pos = at === undefined ? i : at; throw e; };
  const ws = () => { for (; i < n; i++) { const c = text.charCodeAt(i); if (c !== 32 && c !== 10 && c !== 13 && c !== 9) break; } };
  const word = () => { WORD.lastIndex = i; const m = WORD.exec(text); return m ? m[0] : null; };

  function unexpected() {
    if (i >= n) fail('Unexpected end of input. Something is missing at the end');
    const c = text[i];
    if (c === "'" || c === '\u2018' || c === '\u2019') fail('Single quotes aren\u2019t allowed. JSON needs "double quotes"');
    if (c === '\u201C' || c === '\u201D') fail('Curly \u201Csmart quotes\u201D found. JSON needs straight "double quotes"');
    if (c === '/' && (text[i + 1] === '/' || text[i + 1] === '*')) fail('Comments aren\u2019t allowed in JSON');
    const w = word();
    if (w) {
      if (/^(True|False|TRUE|FALSE)$/.test(w)) fail(`"${w}" should be lowercase: ${w.toLowerCase()}`);
      if (/^(None|NULL|Null|nil|undefined)$/.test(w)) fail(`"${w}" isn\u2019t valid JSON. Use null`);
      if (/^(NaN|Infinity)$/.test(w)) fail(`${w} isn\u2019t allowed in JSON`);
      fail(`Unexpected word "${w.slice(0, 30)}". Text values need "double quotes"`);
    }
    if (c === ',') fail('Unexpected comma. A value is missing here');
    if (c === '}' || c === ']') fail(`Unexpected "${c}". A value is missing before it`);
    fail(`Unexpected character "${c}"`);
  }

  function value() {
    ws();
    if (i >= n) fail('Unexpected end of input. Something is missing at the end');
    const c = text[i];
    if (c === '{') return object();
    if (c === '[') return array();
    if (c === '"') return string();
    if (c === '-' || (c >= '0' && c <= '9')) return number();
    if (text.startsWith('true', i)) { i += 4; return true; }
    if (text.startsWith('false', i)) { i += 5; return false; }
    if (text.startsWith('null', i)) { i += 4; return null; }
    unexpected();
  }

  function object() {
    const start = i; i++;
    const obj = {};
    let lastComma = -1;
    ws();
    if (text[i] === '}') { i++; return obj; }
    for (;;) {
      ws();
      if (text[i] !== '"') {
        if (text[i] === '}' && lastComma >= 0) fail('Trailing comma. Remove the last comma before "}"', lastComma);
        if (i >= n) fail('Unexpected end of input. An object was never closed with "}"', start);
        const w = word();
        if (w && !/^(true|false|null)$/.test(w)) fail(`Keys need "double quotes". Try "${w.slice(0, 30)}"`);
        unexpected();
      }
      const key = string();
      ws();
      if (text[i] !== ':') {
        if (i >= n) fail('Unexpected end of input. An object was never closed with "}"', start);
        fail(`Expected ":" after the key "${key.slice(0, 40)}"`);
      }
      i++;
      const v = value();
      if (key === '__proto__') Object.defineProperty(obj, key, { value: v, enumerable: true, writable: true, configurable: true });
      else obj[key] = v;
      ws();
      if (text[i] === ',') { lastComma = i; i++; continue; }
      if (text[i] === '}') { i++; return obj; }
      if (i >= n) fail('Unexpected end of input. An object was never closed with "}"', start);
      fail('Missing comma. Expected "," or "}" before this');
    }
  }

  function array() {
    const start = i; i++;
    const arr = [];
    let lastComma = -1;
    ws();
    if (text[i] === ']') { i++; return arr; }
    for (;;) {
      ws();
      if (text[i] === ']' && lastComma >= 0) fail('Trailing comma. Remove the last comma before "]"', lastComma);
      arr.push(value());
      ws();
      if (text[i] === ',') { lastComma = i; i++; continue; }
      if (text[i] === ']') { i++; return arr; }
      if (i >= n) fail('Unexpected end of input. An array was never closed with "]"', start);
      fail('Missing comma. Expected "," or "]" before this');
    }
  }

  function string() {
    const start = i; i++;
    let out = '', chunk = i;
    for (;;) {
      if (i >= n) fail('Unterminated string. A closing " is missing', start);
      const c = text.charCodeAt(i);
      if (c === 34) { out += text.slice(chunk, i); i++; return out; }
      if (c === 92) {
        out += text.slice(chunk, i);
        const e = text[i + 1];
        if (e === 'u') {
          const h = text.substr(i + 2, 4);
          if (!/^[0-9a-fA-F]{4}$/.test(h)) fail('Invalid unicode escape. Expected \\u followed by 4 hex digits');
          out += String.fromCharCode(parseInt(h, 16)); i += 6;
        } else if (e !== undefined && hasOwn(ESC, e)) { out += ESC[e]; i += 2; }
        else fail(`Invalid escape "\\${e === undefined ? '' : e}" in a string`);
        chunk = i; continue;
      }
      if (c < 32) fail(c === 10 || c === 13 ? 'Line break inside a string. Close the string, or use \\n' : 'Invalid control character inside a string');
      i++;
    }
  }

  function number() {
    NUM.lastIndex = i;
    const m = NUM.exec(text);
    if (!m) fail('Invalid number');
    const raw = m[0], end = i + raw.length, nx = text[end];
    if (nx === '.' || (nx >= '0' && nx <= '9')) fail(/^-?0$/.test(raw) ? 'Numbers can\u2019t start with a leading zero' : 'Invalid number', end);
    i = end;
    const v = Number(raw);
    if (/^-?\d+$/.test(raw)) return Number.isSafeInteger(v) ? v : new LosslessNumber(raw);
    const sig = raw.replace(/^-/, '').split(/[eE]/)[0].replace('.', '').replace(/^0+/, '').length;
    if (sig > 15 && String(v) !== raw) return new LosslessNumber(raw);
    return v;
  }

  const v = value();
  ws();
  if (i < n) fail(/[,{["\d]/.test(text[i]) ? 'Extra content after the JSON. Multiple values must be wrapped in [ ]' : `Unexpected "${text[i]}" after the end of the JSON`);
  return v;
}

function parse(text) {
  if (text.charCodeAt(0) === 0xFEFF) text = text.slice(1);
  if (!/\d{16}/.test(text)) { try { return JSON.parse(text); } catch (_) { /* fall through for a precise error */ } }
  return parseStrict(text);
}

/* ---------------- Stringify (keeps big numbers exact) ---------------- */
function stringify(value, indent, sortKeys) {
  const pad = typeof indent === 'string' ? indent : ' '.repeat(indent || 0);
  const nl = pad ? '\n' : '';
  const colon = pad ? ': ' : ':';
  function w(v, cur) {
    if (v === null || v === undefined) return 'null';
    if (v instanceof LosslessNumber) return v.raw;
    switch (typeof v) {
      case 'string': return JSON.stringify(v);
      case 'number': return isFinite(v) ? String(v) : 'null';
      case 'boolean': return v ? 'true' : 'false';
    }
    const inner = cur + pad;
    if (Array.isArray(v)) {
      if (!v.length) return '[]';
      const parts = new Array(v.length);
      for (let k = 0; k < v.length; k++) parts[k] = inner + w(v[k], inner);
      return '[' + nl + parts.join(',' + nl) + nl + cur + ']';
    }
    let keys = Object.keys(v);
    if (!keys.length) return '{}';
    if (sortKeys) keys = keys.sort();
    const parts = new Array(keys.length);
    for (let k = 0; k < keys.length; k++) parts[k] = inner + JSON.stringify(keys[k]) + colon + w(v[keys[k]], inner);
    return '{' + nl + parts.join(',' + nl) + nl + cur + '}';
  }
  return w(value, '');
}

/* ---------------- Repair: turns "almost JSON" into JSON ----------------
   Handles comments, trailing/missing commas, single & smart quotes, unquoted keys,
   Python True/False/None, NaN/undefined, tuples, unclosed brackets, NDJSON, JSONP. */
function repair(src) {
  if (src.charCodeAt(0) === 0xFEFF) src = src.slice(1);
  const jsonp = /^\s*[A-Za-z_$][\w$.]*\s*\(([\s\S]*)\)\s*;?\s*$/.exec(src);
  if (jsonp) src = jsonp[1];
  const n = src.length;
  const stack = [];
  const WORD = /[\p{L}_$][\p{L}\p{N}_$-]*/uy;
  const NUM = /[-+]?(?:0[xX][0-9a-fA-F]+|(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?)/y;
  const VALID_NUM = /^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?$/;
  let out = '', i = 0, last = 'start', commaAt = -1, wrap = false;

  const top = () => stack[stack.length - 1];
  function beginValue() {
    const t = top();
    if (t && t.c === '}') {
      if (last === 'value') out += t.key ? ',' : ':';
    } else if (last === 'value') {
      out += ',';
      if (!t) wrap = true;
    }
  }
  function afterValue() {
    last = 'value';
    const t = top();
    if (t && t.c === '}') t.key = !t.key;
  }
  function closeTop() {
    const t = stack.pop();
    if (last === ',') out = out.slice(0, commaAt) + out.slice(commaAt + 1);
    else if (last === ':') out += 'null';
    else if (t.c === '}' && !t.key && last === 'value') out += ':null';
    out += t.c;
    afterValue();
  }

  while (i < n) {
    const c = src[i];
    if (c === ' ' || c === '\n' || c === '\r' || c === '\t') { out += c; i++; continue; }
    if (c === '\u00A0' || c === '\uFEFF' || c === '\u200B') { out += ' '; i++; continue; }
    if (c === '/' && src[i + 1] === '/') { while (i < n && src[i] !== '\n') i++; continue; }
    if (c === '/' && src[i + 1] === '*') { const e = src.indexOf('*/', i + 2); i = e < 0 ? n : e + 2; continue; }
    if (c === '#') { while (i < n && src[i] !== '\n') i++; continue; }
    if (c === '{' || c === '[' || c === '(') {
      beginValue();
      out += c === '{' ? '{' : '[';
      stack.push({ c: c === '{' ? '}' : ']', key: true });
      last = 'open'; i++; continue;
    }
    if (c === '}' || c === ']' || c === ')') {
      const want = c === '}' ? '}' : ']';
      if (stack.some(s => s.c === want)) { while (stack.length && top().c !== want) closeTop(); closeTop(); }
      i++; continue;
    }
    if (c === ',' || c === ';') {
      if (last === 'value') {
        out += ','; commaAt = out.length - 1; last = ',';
        const t = top();
        if (t && t.c === '}') t.key = true;
        if (!t) wrap = true;
      }
      i++; continue;
    }
    if (c === ':' || c === '=') {
      if (last === 'value') { out += ':'; last = ':'; }
      i++; if (c === '=' && src[i] === '>') i++;
      continue;
    }
    if (c === '"' || c === "'" || c === '`' || c === '\u201C' || c === '\u201D' || c === '\u2018' || c === '\u2019') {
      beginValue();
      const dbl = c === '\u201C' || c === '\u201D', sgl = c === '\u2018' || c === '\u2019';
      i++;
      let s = '';
      while (i < n) {
        const ch = src[i];
        const closes = dbl ? (ch === '\u201C' || ch === '\u201D' || ch === '"') : sgl ? (ch === '\u2018' || ch === '\u2019') : ch === c;
        if (closes) { i++; break; }
        if (ch === '\\') {
          const nx = src[i + 1];
          if (nx === undefined) { i++; break; }
          if (nx === "'" || nx === '`') { s += nx; i += 2; continue; }
          if (nx === '\n') { i += 2; continue; }
          if (nx === 'u' && !/^[0-9a-fA-F]{4}$/.test(src.substr(i + 2, 4))) { s += '\\\\u'; i += 2; continue; }
          if ('"\\/bfnrtu'.includes(nx)) { s += '\\' + nx; i += 2; continue; }
          s += '\\\\' + (nx === '"' ? '\\"' : nx); i += 2; continue;
        }
        const code = ch.charCodeAt(0);
        if (ch === '"') s += '\\"';
        else if (code < 32) s += ch === '\n' ? '\\n' : ch === '\r' ? '\\r' : ch === '\t' ? '\\t' : '\\u' + code.toString(16).padStart(4, '0');
        else s += ch;
        i++;
      }
      out += '"' + s + '"';
      afterValue(); continue;
    }
    NUM.lastIndex = i;
    const nm = (c === '-' || c === '+' || c === '.' || (c >= '0' && c <= '9')) ? NUM.exec(src) : null;
    if (nm) {
      let raw = nm[0];
      i += raw.length;
      if (!VALID_NUM.test(raw)) {
        const v = /^[-+]?0[xX]/.test(raw) ? parseInt(raw.replace('+', ''), 16) * (raw[0] === '-' ? -1 : 1) : Number(raw);
        raw = isFinite(v) ? String(v) : JSON.stringify(raw);
      }
      beginValue(); out += raw; afterValue(); continue;
    }
    WORD.lastIndex = i;
    const wm = WORD.exec(src);
    if (wm) {
      const w = wm[0];
      i += w.length;
      if (/^[ubrfUBRF]{1,2}$/.test(w) && /['"]/.test(src[i] || '')) continue; // Python u'', b'', r''
      let lit;
      if (/^(true|True|TRUE)$/.test(w)) lit = 'true';
      else if (/^(false|False|FALSE)$/.test(w)) lit = 'false';
      else if (/^(null|None|NULL|Null|nil|undefined|NaN|Infinity)$/.test(w)) lit = 'null';
      else lit = JSON.stringify(w);
      beginValue(); out += lit; afterValue(); continue;
    }
    i++; // drop anything else
  }
  while (stack.length) closeTop();
  if (last === ',') out = out.slice(0, commaAt) + out.slice(commaAt + 1);
  return wrap ? '[' + out + ']' : out;
}

/* ---------------- Helpers ---------------- */
function lineCol(text, pos) {
  let line = 1, lastNl = -1;
  for (let k = 0; k < pos && k < text.length; k++) if (text.charCodeAt(k) === 10) { line++; lastNl = k; }
  return { line, col: pos - lastNl };
}
const keyPath = k => /^[A-Za-z_$][\w$]*$/.test(k) ? '.' + k : '[' + JSON.stringify(k) + ']';

/* Query paths like  $.users[0].name   users[*].email   $["odd key"]   items[-1] */
function query(data, path) {
  path = path.trim().replace(/^\$/, '');
  const tokens = [];
  const re = /\[\s*(\*|-?\d+|"(?:[^"\\]|\\.)*"|'[^']*')\s*\]|\.?([^.[\]]+)/g;
  let m;
  while ((m = re.exec(path))) {
    if (m[1] !== undefined) {
      let t = m[1];
      if (t[0] === '"') t = JSON.parse(t);
      else if (t[0] === "'") t = t.slice(1, -1);
      else if (t !== '*') t = Number(t);
      tokens.push(t);
    } else tokens.push(m[2].trim());
  }
  let cur = [data], multi = false;
  for (const t of tokens) {
    const next = [];
    for (const c of cur) {
      if (!isNode(c)) continue;
      if (t === '*') { multi = true; const vals = Array.isArray(c) ? c : Object.values(c); for (const x of vals) next.push(x); }
      else if (Array.isArray(c) && (typeof t === 'number' || /^-?\d+$/.test(t))) {
        let idx = Number(t); if (idx < 0) idx += c.length;
        if (idx >= 0 && idx < c.length) next.push(c[idx]);
      } else if (!Array.isArray(c) && hasOwn(c, String(t))) next.push(c[String(t)]);
    }
    cur = next;
  }
  return multi ? cur : cur[0];
}

function describe(v) {
  if (Array.isArray(v)) return `Array \u00B7 ${v.length.toLocaleString()} item${v.length === 1 ? '' : 's'}`;
  if (v instanceof LosslessNumber) return 'Number';
  if (v === null) return 'null';
  if (typeof v === 'object') { const k = Object.keys(v).length; return `Object \u00B7 ${k.toLocaleString()} key${k === 1 ? '' : 's'}`; }
  return typeof v === 'string' ? 'String' : typeof v === 'number' ? 'Number' : 'Boolean';
}
function size(n) { return n < 1024 ? n + ' B' : n < 1048576 ? (n / 1024).toFixed(1) + ' KB' : (n / 1048576).toFixed(1) + ' MB'; }
function debounce(fn, ms) { let h; return (...a) => { clearTimeout(h); h = setTimeout(() => fn(...a), ms); }; }

const IHJ = { LosslessNumber, isNode, hasOwn, parse, parseStrict, stringify, repair, lineCol, keyPath, query, describe, size, debounce, samples: {} };

/* ---------------- Browser UI helpers ---------------- */
if (typeof document !== 'undefined') {
  const $ = (s, r) => (r || document).querySelector(s);
  const MOD = /Mac|iP(hone|ad|od)/.test(navigator.platform || navigator.userAgent) ? '\u2318' : 'Ctrl';
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };

  function toast(msg) {
    let t = $('#toast');
    if (!t) { t = el('div', 'toast'); t.id = 'toast'; t.setAttribute('role', 'status'); document.body.append(t); }
    t.textContent = msg; t.classList.add('show');
    clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('show'), 2200);
  }
  async function copy(text, msg) {
    try { await navigator.clipboard.writeText(text); }
    catch (_) { const ta = el('textarea'); ta.value = text; document.body.append(ta); ta.select(); document.execCommand('copy'); ta.remove(); }
    toast(msg || 'Copied to clipboard');
  }
  function download(text, name, type) {
    const url = URL.createObjectURL(new Blob([text], { type: (type || 'text/plain') + ';charset=utf-8' }));
    const a = el('a'); a.href = url; a.download = name || 'download.txt';
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }
  /* Replace a textarea's text while keeping Undo (Cmd/Ctrl+Z) working. */
  function setValue(ta, text) {
    if (ta.value.length + text.length < 2e6) {
      ta.focus(); ta.select();
      const ok = text ? document.execCommand('insertText', false, text) : document.execCommand('delete');
      if (ok && ta.value === text) { ta.setSelectionRange(0, 0); ta.scrollTop = 0; ta.scrollLeft = 0; return; }
    }
    ta.value = text; ta.scrollTop = 0;
    ta.dispatchEvent(new Event('input', { bubbles: true }));
  }
  function setStatus(box, kind, msg, meta) {
    box.className = 'status ' + (kind || '');
    box.textContent = '';
    box.append(el('span', 'dot'), el('span', 'st-msg', msg));
    if (meta) box.append(el('span', 'st-meta', meta));
  }
  const lineHeight = ta => parseFloat(getComputedStyle(ta).lineHeight) || 21;
  function scrollToLine(ta, line) { ta.scrollTop = Math.max(0, (line - 4) * lineHeight(ta)); }
  function jumpTo(ta, pos) {
    ta.focus();
    ta.setSelectionRange(pos, Math.min(pos + 1, ta.value.length));
    scrollToLine(ta, lineCol(ta.value, pos).line);
  }
  const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* Error marker: a red band + dot on the bad line, and a clickable tick on the right edge
     showing where the error sits in the whole document. */
  function placeMark(ta) {
    if (!ta._band || ta._errLine == null) return;
    const cs = getComputedStyle(ta), lh = lineHeight(ta), pt = parseFloat(cs.paddingTop) || 0;
    const top = ta.offsetTop + pt + (ta._errLine - 1) * lh - ta.scrollTop;
    const inView = top >= ta.offsetTop - lh / 2 && top <= ta.offsetTop + ta.clientHeight - lh / 2;
    ta._band.style.top = top + 'px';
    ta._band.style.height = lh + 'px';
    ta._band.classList.toggle('off', !inView);
    const frac = ta._lines > 1 ? (ta._errLine - 1) / (ta._lines - 1) : 0;
    ta._tick.style.top = (ta.offsetTop + 6 + frac * Math.max(0, ta.clientHeight - 22)) + 'px';
  }
  function markError(ta, text, pos) {
    if (!ta._band) {
      const pane = ta.parentElement;
      ta._band = el('div', 'err-band'); ta._band.append(el('span', 'err-dot'));
      ta._tick = el('button', 'err-tick'); ta._tick.type = 'button';
      ta._tick.title = 'Jump to the error'; ta._tick.setAttribute('aria-label', 'Jump to the error');
      ta._tick.addEventListener('click', () => jumpTo(ta, ta._errPos));
      pane.append(ta._band, ta._tick);
      ta.addEventListener('scroll', () => placeMark(ta), { passive: true });
      window.addEventListener('resize', () => placeMark(ta));
      if (window.ResizeObserver) new ResizeObserver(() => placeMark(ta)).observe(ta);
    }
    let lines = 1;
    for (let k = text.indexOf('\n'); k !== -1; k = text.indexOf('\n', k + 1)) lines++;
    ta._errLine = lineCol(text, pos).line; ta._errPos = pos; ta._lines = lines;
    ta._band.hidden = false; ta._tick.hidden = false;
    placeMark(ta);
  }
  function clearMark(ta) {
    if (!ta || !ta._band) return;
    ta._band.hidden = true; ta._tick.hidden = true; ta._errLine = null;
  }
  function hideError(box) {
    box.hidden = true;
    if (box._input) { clearMark(box._input); box._input._bulk = false; }
  }

  function showError(box, text, err, o) {
    o = o || {};
    box.textContent = ''; box.hidden = false;
    const hasPos = err && typeof err.pos === 'number';
    if (o.input) {
      box._input = o.input;
      if (hasPos) markError(o.input, text, Math.min(err.pos, text.length)); else clearMark(o.input);
    }
    const head = el('div', 'err-h');
    head.append(el('strong', null, (o.label ? o.label + ': ' : '') + (err && err.message ? err.message : 'Invalid JSON')));
    box.append(head);
    if (err && typeof err.pos === 'number') {
      const pos = Math.min(err.pos, text.length);
      const { line, col } = lineCol(text, pos);
      head.append(el('span', 'err-where', `Line ${line}, column ${col}`));
      const ls = text.lastIndexOf('\n', pos - 1) + 1;
      let le = text.indexOf('\n', pos); if (le < 0) le = text.length;
      let lineText = text.slice(ls, le).replace(/[\t\r]/g, ' ');
      let caret = pos - ls;
      if (lineText.length > 90) {
        const from = Math.max(0, caret - 45);
        const pre = from > 0 ? '\u2026' : '';
        const post = from + 90 < lineText.length ? '\u2026' : '';
        lineText = pre + lineText.slice(from, from + 90) + post;
        caret = caret - from + pre.length;
      }
      const ln = String(line);
      box.append(el('pre', null, `${ln} | ${lineText}\n${' '.repeat(ln.length)} | ${' '.repeat(caret)}^`));
    }
    const actions = el('div', 'err-actions');
    if (o.onFix) { const b = el('button', 'btn btn-sm', 'Fix it for me'); b.type = 'button'; b.onclick = o.onFix; actions.append(b); }
    if (o.onJump && err && typeof err.pos === 'number') { const b = el('button', 'btn btn-sm btn-secondary', 'Show me'); b.type = 'button'; b.onclick = o.onJump; actions.append(b); }
    if (actions.childElementCount) box.append(actions);
    /* After a paste, drop, file open, sample or Cmd+Enter (not while typing), take the user to the problem. */
    if (o.input && o.input._bulk) {
      o.input._bulk = false;
      if (hasPos) { scrollToLine(o.input, o.input._errLine); placeMark(o.input); }
      const r = box.getBoundingClientRect();
      if (r.bottom > window.innerHeight || r.top < 0) box.scrollIntoView({ behavior: reduceMotion() ? 'auto' : 'smooth', block: 'nearest' });
    }
  }
  function fixInto(ta, indent) {
    const text = ta.value;
    if (!text.trim()) { toast('Nothing to fix. Paste some JSON first.'); return false; }
    try { parse(text); toast('Already valid. Nothing to fix.'); return true; } catch (_) {}
    let data;
    try { data = parse(repair(text)); }
    catch (_) {
      toast('Couldn\u2019t fix this one automatically. Check the error below.');
      ta._bulk = true; ta.dispatchEvent(new Event('input', { bubbles: true }));
      return false;
    }
    setValue(ta, stringify(data, indent === undefined ? 2 : indent));
    toast(`Fixed. You\u2019re welcome. (${MOD}+Z to undo)`);
    return true;
  }
  const radio = name => { const r = document.querySelector(`input[name="${name}"]:checked`); return r ? r.value : null; };

  /* Tree view: lazy, renders children only when expanded. Click a key to copy its path. */
  const CHUNK = 200;
  function valEl(v) {
    if (v === null) return el('span', 't-b', 'null');
    if (v instanceof LosslessNumber) return el('span', 't-n', v.raw);
    switch (typeof v) {
      case 'string': return el('span', 't-s', JSON.stringify(v));
      case 'number': return el('span', 't-n', String(v));
      default: return el('span', 't-b', String(v));
    }
  }
  function keyEl(key, path, isIndex) {
    const k = el('span', isIndex ? 't-k t-i' : 't-k', isIndex ? String(key) : JSON.stringify(key));
    k.dataset.path = path; k.title = 'Click to copy path: ' + path;
    return k;
  }
  function treeNode(key, v, path, depth, opt, isIndex) {
    const lead = [];
    if (key !== null) lead.push(keyEl(key, path, isIndex), el('span', 't-p', ': '));
    if (!isNode(v)) { const row = el('div', 't-row'); row.append(...lead, valEl(v)); return row; }
    const isArr = Array.isArray(v);
    let keys = isArr ? null : Object.keys(v);
    if (keys && opt.sort) keys = keys.slice().sort();
    const len = isArr ? v.length : keys.length;
    if (!len) { const row = el('div', 't-row'); row.append(...lead, el('span', 't-p', isArr ? '[]' : '{}')); return row; }
    const d = el('details', 't-node'), s = el('summary');
    s.append(...lead, el('span', 't-p', isArr ? '[' : '{'), el('span', 't-meta', `${len.toLocaleString()} ${isArr ? (len === 1 ? 'item' : 'items') : (len === 1 ? 'key' : 'keys')}`), el('span', 't-p t-close', isArr ? ']' : '}'));
    const kids = el('div', 't-kids');
    d.append(s, kids);
    let shown = 0;
    const more = () => {
      const end = Math.min(len, shown + CHUNK), frag = document.createDocumentFragment();
      for (let j = shown; j < end; j++) {
        const k = isArr ? j : keys[j];
        frag.append(treeNode(k, v[k], isArr ? `${path}[${j}]` : path + keyPath(k), depth + 1, opt, isArr));
      }
      shown = end; kids.append(frag);
      if (shown < len) {
        const b = el('button', 't-more', `Show ${Math.min(CHUNK, len - shown)} more (${(len - shown).toLocaleString()} left)`);
        b.type = 'button'; b.onclick = () => { b.remove(); more(); };
        kids.append(b);
      }
    };
    d.addEventListener('toggle', () => { if (d.open && !shown) more(); });
    if (depth < 2) { d.open = true; more(); }
    return d;
  }
  function renderTree(box, data, opt) {
    box.textContent = '';
    box.append(treeNode(null, data, '$', 0, opt || {}));
  }

  Object.assign(IHJ, { $, el, MOD, toast, copy, download, setValue, setStatus, jumpTo, showError, hideError, fixInto, radio, renderTree });

  /* Remember whether a textarea's latest change was a bulk change (paste/drop/sample) or typing. */
  document.addEventListener('input', e => {
    const t = e.target;
    if (!t || t.tagName !== 'TEXTAREA') return;
    const it = e.inputType || '';
    if (!it || /FromPaste|FromDrop|Replacement/.test(it) || (e.data && e.data.length > 1)) t._bulk = true;
  }, true);

  /* ---- Global wiring via data attributes ---- */
  document.addEventListener('click', e => {
    const k = e.target.closest('.t-k');
    if (k) { e.preventDefault(); copy(k.dataset.path, 'Copied path ' + k.dataset.path); return; }
    if (e.target.closest('[data-theme-toggle]')) {
      const root = document.documentElement;
      const cur = root.getAttribute('data-theme') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
      const next = cur === 'dark' ? 'light' : 'dark';
      root.setAttribute('data-theme', next);
      try { localStorage.setItem('ihj-theme', next); } catch (_) {}
      return;
    }
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const targets = (b.dataset.target || '').split(',').filter(Boolean).map(id => document.getElementById(id));
    const act = b.dataset.act;
    if (act === 'sample') targets.forEach(t => setValue(t, IHJ.samples[b.dataset.sample || t.id] || ''));
    else if (act === 'clear') { targets.forEach(t => setValue(t, '')); if (targets[0]) targets[0].focus(); }
    else if (act === 'copy') { const v = targets[0].value; v ? copy(v) : toast('Nothing to copy yet'); }
    else if (act === 'download') {
      let v = targets[0].value;
      if (!v) return toast('Nothing to download yet');
      if (b.dataset.bom) v = '\uFEFF' + v;
      download(v, b.dataset.name, b.dataset.type);
    }
  });
  document.addEventListener('change', async e => {
    const inp = e.target.closest && e.target.closest('[data-upload]');
    if (!inp || !inp.files[0]) return;
    const f = inp.files[0];
    setValue(document.getElementById(inp.dataset.upload), await f.text());
    inp.value = '';
    toast('Opened ' + f.name + ' (locally, not uploaded)');
  });
  const hasFiles = e => e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files');
  document.addEventListener('dragover', e => {
    if (!hasFiles(e)) return;
    e.preventDefault();
    const z = e.target.closest && e.target.closest('[data-drop]');
    document.querySelectorAll('[data-drop].drag').forEach(x => x !== z && x.classList.remove('drag'));
    if (z) z.classList.add('drag');
  });
  document.addEventListener('dragleave', e => { const z = e.target.closest && e.target.closest('[data-drop]'); if (z) z.classList.remove('drag'); });
  document.addEventListener('drop', async e => {
    if (!hasFiles(e)) return;
    e.preventDefault();
    document.querySelectorAll('[data-drop].drag').forEach(x => x.classList.remove('drag'));
    const z = (e.target.closest && e.target.closest('[data-drop]')) || $('[data-drop]');
    const f = e.dataTransfer.files[0];
    if (z && f) { setValue(z, await f.text()); toast('Opened ' + f.name + ' (locally, not uploaded)'); }
  });
  document.addEventListener('keydown', e => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault();
      document.querySelectorAll('textarea[data-drop]').forEach(t => { t._bulk = true; });
      document.dispatchEvent(new CustomEvent('ihj:run'));
    }
  });
}

global.IHJ = IHJ;
if (typeof module !== 'undefined' && module.exports) module.exports = IHJ;
})(typeof window !== 'undefined' ? window : globalThis);
