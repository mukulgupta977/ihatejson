// Generates every HTML page from one template.  Run:  node scripts/build.mjs
// The output is plain static HTML, ready for GitHub Pages. No dependencies.
import { writeFileSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

// Cache-busting version: a hash of our own assets, appended as ?v= to CSS and JS links.
const V = (() => { const h = createHash('sha256'); const dir = join(ROOT, 'assets'); for (const f of readdirSync(dir).filter(f => /\.(css|js)$/.test(f)).sort()) h.update(f).update(readFileSync(join(dir, f))); return h.digest('hex').slice(0, 10); })();
const SITE = 'https://ihatejson.dev';
const YEAR = new Date().getFullYear();
// Support link (Buy Me a Coffee, Ko-fi or GitHub Sponsors). Empty hides every support link.
const SUPPORT = 'https://github.com/sponsors/mukulgupta977';
const CUP = '<svg class="cup" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path class="steam" d="M8 2.5c-.6.8.6 1.7 0 2.5M12 2.5c-.6.8.6 1.7 0 2.5"/><path d="M4 8h13v5a6 6 0 0 1-6 6h-1a6 6 0 0 1-6-6z"/><path d="M17 10h1.5a2.5 2.5 0 0 1 0 5H17"/><path d="M8 21h8"/></svg>';
const UPDATED = 'December 15, 2026';

// The browser enforces this: the page cannot send data anywhere (connect-src 'none').
const CSP = "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'";

const esc = s => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const TOOLS = [
  { slug: '', nav: 'Formatter', name: 'JSON Formatter', blurb: 'Beautify, validate, minify and auto-fix broken JSON.' },
  { slug: 'json-to-csv/', nav: 'JSON → CSV', name: 'JSON to CSV', blurb: 'Turn arrays of objects into spreadsheets.' },
  { slug: 'csv-to-json/', nav: 'CSV → JSON', name: 'CSV to JSON', blurb: 'Paste a spreadsheet, get clean, typed JSON.' },
  { slug: 'json-to-yaml/', nav: 'YAML', name: 'JSON to YAML', blurb: 'Correctly quoted YAML for configs and Kubernetes.' },
  { slug: 'json-to-typescript/', nav: 'TypeScript', name: 'JSON to TypeScript', blurb: 'Generate interfaces from real API responses.' },
  { slug: 'json-diff/', nav: 'Diff', name: 'JSON Diff', blurb: 'See exactly what changed between two JSONs.' },
];

const ICON = {
  lock: '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path fill="currentColor" d="M12 2a5 5 0 0 0-5 5v3H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8a2 2 0 0 0-2-2h-1V7a5 5 0 0 0-5-5zm-3 8V7a3 3 0 0 1 6 0v3H9z"/></svg>',
  theme: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm0 18V4a8 8 0 0 1 0 16z"/></svg>',
  bolt: '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path fill="currentColor" d="M13 2 4 14h7l-1 8 9-12h-7z"/></svg>',
  wand: '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path fill="currentColor" d="m14.5 3 1 2.5L18 6.5l-2.5 1-1 2.5-1-2.5L11 6.5l2.5-1zM6 7l.7 1.8L8.5 9.5l-1.8.7L6 12l-.7-1.8-1.8-.7 1.8-.7zm10.3 4.3 1.4 1.4L7.4 23 6 21.6z"/></svg>',
  shield: '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path fill="currentColor" d="M12 2 4 5v6c0 5 3.4 9.7 8 11 4.6-1.3 8-6 8-11V5zm-1.2 14.2-3.5-3.5 1.4-1.4 2.1 2.1 4.9-4.9 1.4 1.4z"/></svg>',
};

/* ---------- Shared UI pieces ---------- */
const inputPane = (id, title, placeholder, extra = '') => `
    <div class="pane">
      <div class="pane-h">
        <span class="pane-t">${title}</span>
        <div class="pane-a">${extra}
          <label class="link">Open file<input type="file" data-upload="${id}" hidden></label>
          <button class="link" type="button" data-act="clear" data-target="${id}">Clear</button>
        </div>
      </div>
      <textarea id="${id}" data-drop wrap="off" spellcheck="false" autocomplete="off" autocapitalize="off" placeholder="${esc(placeholder)}" aria-label="${title}"></textarea>
    </div>`;
const sampleBtn = (target, label = 'Sample', key = '') => `
          <button class="link" type="button" data-act="sample" data-target="${target}"${key ? ` data-sample="${key}"` : ''}>${label}</button>`;
const outputPane = (title, name, type, head = '', bom = false) => `
    <div class="pane">
      <div class="pane-h">
        ${head || `<span class="pane-t">${title}</span>`}
        <div class="pane-a">
          <button class="link" type="button" data-act="copy" data-target="out">Copy</button>
          <button class="link" type="button" data-act="download" data-target="out" data-name="${name}" data-type="${type}"${bom ? ' data-bom="1"' : ''}>Download</button>
        </div>
      </div>
      <textarea id="out" wrap="off" readonly spellcheck="false" aria-label="${title}"></textarea>__EXTRA__
    </div>`;
const seg = (name, label, opts, checked) => `
    <div class="seg" role="radiogroup" aria-label="${label}">${opts.map(([v, l]) => `<input type="radio" name="${name}" id="${name}-${v}" value="${v}"${v === checked ? ' checked' : ''}><label for="${name}-${v}">${l}</label>`).join('')}</div>`;
const sw = (id, label, on) => `
    <label class="switch-label"><input type="checkbox" class="switch" id="${id}"${on ? ' checked' : ''}> ${label}</label>`;
const status = `
  <div class="status" id="status" aria-live="polite"></div>
  <div class="errbox" id="err" hidden></div>`;

/* ---------- Pages ---------- */
const pages = [
  {
    slug: '', script: 'formatter.js',
    title: 'ihatejson: JSON Formatter, Validator & Fixer. Private and in-browser',
    desc: 'Beautify, validate, minify and auto-fix broken JSON instantly. Runs 100% in your browser, so nothing is uploaded or stored. Tree view, path queries, exact big numbers.',
    h1: 'We hate JSON <span class="grad">too.</span>',
    sub: 'So we made it painless. Beautify, validate, fix and explore JSON instantly, right in your browser.',
    tool: `
<section class="tool" aria-label="JSON formatter">
  <div class="toolbar">${seg('mode', 'Output style', [['pretty', 'Beautify'], ['min', 'Minify']], 'pretty')}${seg('indent', 'Indent', [['2', '2 spaces'], ['4', '4 spaces'], ['tab', 'Tab']], '2')}${sw('sort', 'Sort keys', false)}
    <button class="btn" type="button" id="fix">Fix my JSON</button>
  </div>
  <div class="panes">${inputPane('in', 'Input', 'Paste JSON here, or drop a file.\nBroken JSON is welcome. Hit “Fix my JSON”.', sampleBtn('in') + sampleBtn('in', 'Broken sample', 'broken'))}${outputPane('Output', 'formatted.json', 'application/json',
      `${seg('view', 'View', [['text', 'Text'], ['tree', 'Tree']], 'text').replace('class="seg"', 'class="seg seg-sm"')}
        <input type="search" id="q" class="query" placeholder="Query: $.users[*].name" aria-label="Query path" spellcheck="false" autocomplete="off">`).replace('__EXTRA__', '\n      <div id="tree" class="tree" hidden></div>')}
  </div>${status}
</section>`,
    extra: `
<section class="section">
  <h2>Why ihatejson?</h2>
  <p class="lead">Because every other JSON tool wants your data, your email, or your patience.</p>
  <div class="grid3">
    <div class="tile"><div class="ico ico-g">${ICON.shield}</div><h3>Private by design</h3><p>Your JSON never leaves your device. The page is technically blocked from making network requests, so it couldn’t upload your data even if it wanted to.</p></div>
    <div class="tile"><div class="ico ico-b">${ICON.bolt}</div><h3>Ridiculously fast</h3><p>No sign-ups, no pop-ups, no spinners. Handles multi-megabyte files and keeps huge numbers like IDs exact, where most tools quietly round them.</p></div>
    <div class="tile"><div class="ico ico-p">${ICON.wand}</div><h3>Actually forgiving</h3><p>Trailing commas, single quotes, comments, Python True/None, missing commas, unquoted keys. Hit “Fix my JSON” and move on with your life.</p></div>
  </div>
</section>`,
    faq: [
      ['Is my data safe?', 'Yes. Everything happens in your browser using JavaScript. Nothing you paste is uploaded, stored or logged. Every page has a Content-Security-Policy with connect-src \'none\', which tells the browser to block the page from sending network requests at all. You can check it yourself in your browser’s Network tab, or load the page and go offline. It keeps working.'],
      ['What does “Fix my JSON” repair?', 'Trailing commas, missing commas, single quotes, curly smart quotes, unquoted keys, // and /* */ comments, Python-style True, False and None, NaN and undefined, unclosed brackets, JSONP wrappers, and multiple JSON objects pasted one after another (NDJSON). Your original stays one undo away.'],
      ['Will big numbers get rounded?', 'No. Most online formatters silently change 12345678901234567890 into 12345678901234567000, because JavaScript numbers lose precision past 2^53. ihatejson keeps the exact digits you pasted.'],
      ['How do I query JSON?', 'Type a path in the Query box above the output. For example $.users[0].name, users[*].email for every item, items[-1] for the last item, or $["key with spaces"]. In Tree view, click any key to copy its path.'],
      ['Is it free?', 'Yes. No account, no limits, no watermark.'],
    ],
  },
  {
    slug: 'json-to-csv/', script: 'json-to-csv.js',
    title: 'JSON to CSV Converter: free, private, in-browser | ihatejson',
    desc: 'Convert JSON arrays to CSV instantly. Flattens nested objects, Excel-ready download, comma, semicolon or tab. Runs entirely in your browser, nothing is uploaded.',
    h1: 'JSON to CSV.', sub: 'Turn an array of objects into a spreadsheet. Nested fields are flattened, and the download opens cleanly in Excel.',
    tool: `
<section class="tool" aria-label="JSON to CSV converter">
  <div class="toolbar"><span class="opt-label">Delimiter</span>${seg('delim', 'Delimiter', [['comma', 'Comma'], ['semicolon', 'Semicolon'], ['tab', 'Tab'], ['pipe', 'Pipe']], 'comma')}${sw('flat', 'Flatten nested', true)}${sw('header', 'Header row', true)}
  </div>
  <div class="panes">${inputPane('in', 'JSON', 'Paste a JSON array, e.g. [{"name":"Ada"}, …]', sampleBtn('in'))}${outputPane('CSV', 'data.csv', 'text/csv', '', true).replace('__EXTRA__', '')}
  </div>${status}
  <div class="preview" id="preview" hidden></div>
</section>`,
    faq: [
      ['How are nested objects handled?', 'With “Flatten nested” on, {"address":{"city":"London"}} becomes a column named address.city. Arrays and anything still nested are written as compact JSON inside the cell.'],
      ['What if my JSON is an object, not an array?', 'If the object contains an array of objects (like {"data":[…]}), that array becomes the rows. Otherwise the object becomes a single row.'],
      ['Will it open correctly in Excel?', 'Yes. The download includes a UTF-8 byte-order mark, so Excel shows accents and emoji correctly. If you’re in a country that uses commas as decimal separators, pick Semicolon.'],
      ['Is my data uploaded?', 'No. The conversion runs entirely in your browser. Nothing is sent, stored or logged.'],
    ],
  },
  {
    slug: 'csv-to-json/', script: 'csv-to-json.js',
    title: 'CSV to JSON Converter: free, private, in-browser | ihatejson',
    desc: 'Convert CSV or Excel/Google Sheets data to JSON instantly. Auto-detects delimiters, handles quoted fields, converts numbers and booleans. 100% in your browser.',
    h1: 'CSV to JSON.', sub: 'Paste rows from a spreadsheet or a CSV file and get clean, typed JSON back.',
    tool: `
<section class="tool" aria-label="CSV to JSON converter">
  <div class="toolbar"><span class="opt-label">Delimiter</span>${seg('delim', 'Delimiter', [['auto', 'Auto'], ['comma', 'Comma'], ['semicolon', 'Semicolon'], ['tab', 'Tab'], ['pipe', 'Pipe']], 'auto')}${sw('header', 'First row is header', true)}${sw('types', 'Detect numbers & booleans', true)}
  </div>
  <div class="panes">${inputPane('in', 'CSV', 'Paste CSV here, or copy cells straight from Excel or Google Sheets', sampleBtn('in'))}${outputPane('JSON', 'data.json', 'application/json').replace('__EXTRA__', '')}
  </div>
  <div class="status" id="status" aria-live="polite"></div>
</section>`,
    faq: [
      ['Can I paste directly from Excel or Google Sheets?', 'Yes. Copied cells are tab-separated, and “Auto” detects that. Quoted fields, commas inside quotes, doubled quotes ("") and line breaks inside cells are all handled.'],
      ['What does “Detect numbers & booleans” do?', 'It turns 42 into a number and true/false into booleans. Values with leading zeros like ZIP codes (01234) and very long IDs stay as text so nothing gets mangled.'],
      ['What if I have no header row?', 'Turn off “First row is header” and you’ll get an array of arrays instead of an array of objects.'],
      ['Is my data uploaded?', 'No. Everything runs locally in your browser.'],
    ],
  },
  {
    slug: 'json-to-yaml/', script: 'json-to-yaml.js',
    title: 'JSON to YAML Converter: free, private, in-browser | ihatejson',
    desc: 'Convert JSON to clean, correctly quoted YAML for Kubernetes, Docker Compose, GitHub Actions and config files. Runs 100% in your browser.',
    h1: 'JSON to YAML.', sub: 'Clean, correctly quoted YAML for configs, Kubernetes manifests and CI pipelines.',
    tool: `
<section class="tool" aria-label="JSON to YAML converter">
  <div class="toolbar"><span class="opt-label">Indent</span>${seg('indent', 'Indent', [['2', '2 spaces'], ['4', '4 spaces']], '2')}
  </div>
  <div class="panes">${inputPane('in', 'JSON', 'Paste JSON here, or drop a file', sampleBtn('in'))}${outputPane('YAML', 'data.yaml', 'application/yaml').replace('__EXTRA__', '')}
  </div>${status}
</section>`,
    faq: [
      ['Why are some strings quoted?', 'YAML quietly turns values like yes, no, on, off, 1.0 and 2024-01-01 into booleans, numbers or dates (the famous “Norway problem”, where NO becomes false). We quote anything ambiguous so your data means exactly what it meant in JSON.'],
      ['How are multi-line strings written?', 'As YAML block literals (|), so they stay readable instead of turning into one long line full of \\n.'],
      ['Is it safe for Kubernetes and GitHub Actions?', 'Yes. The output is standard YAML 1.2 that kubectl, Docker Compose, Helm and GitHub Actions all read.'],
      ['Is my data uploaded?', 'No. The conversion runs entirely in your browser.'],
    ],
  },
  {
    slug: 'json-to-typescript/', script: 'json-to-typescript.js',
    title: 'JSON to TypeScript Interface Generator: free, in-browser | ihatejson',
    desc: 'Generate TypeScript interfaces or types from JSON. Merges array items, detects optional fields and nullable values. Private, runs 100% in your browser.',
    h1: 'JSON to TypeScript.', sub: 'Paste an API response and get interfaces you can drop straight into your code.',
    tool: `
<section class="tool" aria-label="JSON to TypeScript generator">
  <div class="toolbar">
    <label class="switch-label">Root name <input type="text" id="root" class="text-input" value="Root" spellcheck="false" autocomplete="off"></label>${sw('usetype', 'Use type aliases', false)}${sw('export', 'Export', true)}${sw('optional', 'Optional fields', true)}
  </div>
  <div class="panes">${inputPane('in', 'JSON', 'Paste a JSON object or API response', sampleBtn('in'))}${outputPane('TypeScript', 'types.ts', 'text/plain').replace('__EXTRA__', '')}
  </div>${status}
</section>`,
    faq: [
      ['How are arrays of objects handled?', 'Every item in the array is merged into one interface. A key that appears in only some items becomes optional (key?: type), and a value that is sometimes null becomes type | null.'],
      ['Does it create separate interfaces for nested objects?', 'Yes. Nested objects get their own named interfaces (posts → Post, categories → Category), and identical shapes are reused instead of duplicated.'],
      ['interface or type?', 'Both work the same for data shapes. Interfaces are the default. Switch on “Use type aliases” if your codebase prefers type.'],
      ['Is my data uploaded?', 'No. Your JSON, which may well be a real API response with real customer data, never leaves your browser.'],
    ],
  },
  {
    slug: 'json-diff/', script: 'json-diff.js',
    title: 'JSON Diff: compare two JSON files online, privately | ihatejson',
    desc: 'Compare two JSON documents and see every added, removed and changed value with its exact path. Ignores formatting and key order. Runs 100% in your browser.',
    h1: 'JSON Diff.', sub: 'Compare two JSON documents and see exactly what was added, removed or changed.',
    tool: `
<section class="tool" aria-label="JSON diff">
  <div class="toolbar">
    <button class="btn btn-secondary" type="button" data-act="sample" data-target="a,b">Load sample</button>
    <button class="btn btn-secondary" type="button" id="swap">Swap sides</button>
  </div>
  <div class="panes">${inputPane('a', 'Original', 'Paste the original JSON')}${inputPane('b', 'Modified', 'Paste the changed JSON')}
  </div>
  <div class="status" id="status" aria-live="polite"></div>
  <div class="errbox" id="err-a" hidden></div>
  <div class="errbox" id="err-b" hidden></div>
  <div class="diff" id="diff" hidden></div>
</section>`,
    faq: [
      ['Does formatting or key order matter?', 'No. The diff compares the data, not the text, so whitespace, indentation and key order are ignored. {"a":1,"b":2} and {"b":2,"a":1} are identical.'],
      ['How are arrays compared?', 'Item by item, by position. If you insert an item at the start of an array, every item after it shows as changed.'],
      ['What do the paths mean?', 'Each change shows where it happened, like $.users[2].email. You can paste that path into the Query box on the formatter to jump to it.'],
      ['Is my data uploaded?', 'No. Both documents stay in your browser.'],
    ],
  },
  {
    slug: 'privacy/', script: null, noTool: true,
    title: 'Privacy: we never see your data | ihatejson',
    desc: 'ihatejson runs entirely in your browser. We don’t upload, store or log anything you paste. No cookies, no analytics, no accounts. Here’s how to verify it.',
    h1: 'Your data is none of our business.', sub: 'Literally. Here’s how ihatejson works, and how you can check it yourself.',
    tool: `
<article class="prose">
  <h2>What happens to what you paste</h2>
  <p>Everything you paste, type or open is processed by JavaScript running <strong>inside your own browser tab</strong>. It is never sent to a server, never stored in a database, and never logged. There is no server to send it to: ihatejson is a set of static files. Close the tab and it’s gone.</p>
  <p>Files you “open” are read locally by your browser. They are not uploaded.</p>

  <h2>How this is enforced, not just promised</h2>
  <p>Every page ships with a <strong>Content-Security-Policy</strong> that includes <code>connect-src 'none'</code>. That tells your browser to block the page from making any network request: no fetch, no XHR, no beacons, no WebSockets. Even if someone wanted to send your data somewhere, the browser wouldn’t allow it.</p>

  <h2>Verify it yourself</h2>
  <ol>
    <li>Open your browser’s developer tools (<strong>F12</strong>, or <strong>⌘⌥I</strong> on a Mac) and go to the <strong>Network</strong> tab.</li>
    <li>Paste some JSON, format it, convert it, diff it.</li>
    <li>You’ll see no requests carrying your data.</li>
  </ol>
  <p>Or load any page, turn off your Wi-Fi, and keep working. It all still works offline.</p>

  <h2>What we do store</h2>
  <p>Only one thing: if you click the light/dark toggle, your choice is saved in your own browser’s local storage so the site remembers it. That’s it. <strong>No cookies, no analytics, no tracking pixels, no accounts.</strong></p>

  <h2>Hosting</h2>
  <p>The site is hosted as static files on GitHub Pages and delivered through Cloudflare’s network. Like any web host, GitHub and Cloudflare may keep standard technical logs (such as IP addresses) when your browser downloads the page itself. That never includes anything you paste into the tools, because that data never leaves your browser. See GitHub’s and Cloudflare’s privacy policies for details.</p>

  <h2>If this ever changes</h2>
  <p>If we ever add advertising or analytics, this page will be updated first and will say exactly what is used. The tools themselves will keep processing your data locally.</p>

  <h2>Disclaimer</h2>
  <p>ihatejson is provided “as is”, without warranty of any kind. We do our best to make conversions accurate, but please double-check anything important before relying on it.</p>
  <p class="updated">Last updated: ${UPDATED}</p>
  <h2>Contact</h2>
  <p>Questions, bug reports, ideas or sponsorship: email <!--email_off--><a href="mailto:hello@ihatejson.dev">hello@ihatejson.dev</a><!--/email_off-->. If you write to us, we receive your email address and your message, just like any email, and use them only to reply. Please don’t attach private files: describe the problem instead.</p>
</article>`,
    faq: [],
  },
];

/* ---------- Template ---------- */
function render(p) {
  const r = p.slug ? '../' : '';
  const href = slug => (r + slug) || './';
  const url = `${SITE}/${p.slug}`;
  const ld = [
    p.noTool ? null : { '@context': 'https://schema.org', '@type': 'WebApplication', name: p.title.split(/[|:]/)[0].trim(), url, description: p.desc, applicationCategory: 'DeveloperApplication', operatingSystem: 'Any', browserRequirements: 'Requires JavaScript', offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' } },
    p.faq.length ? { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: p.faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) } : null,
  ].filter(Boolean);
  const nav = TOOLS.map(t => `<a href="${href(t.slug)}"${t.slug === p.slug ? ' aria-current="page"' : ''}>${t.nav}</a>`).join('');
  const others = TOOLS.filter(t => t.slug !== p.slug);
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="${CSP}">
<meta name="referrer" content="no-referrer">
<title>${esc(p.title)}</title>
<meta name="description" content="${esc(p.desc)}">
<link rel="canonical" href="${url}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="ihatejson">
<meta property="og:title" content="${esc(p.title)}">
<meta property="og:description" content="${esc(p.desc)}">
<meta property="og:url" content="${url}">
<meta name="twitter:card" content="summary">
<meta name="theme-color" content="#fbfbfd" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#000000" media="(prefers-color-scheme: dark)">
<link rel="icon" href="${r}assets/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="${r}assets/style.css?v=${V}">
<script src="${r}assets/theme.js?v=${V}"></script>
${ld.map(x => `<script type="application/ld+json">${JSON.stringify(x).replace(/</g, '\\u003c')}</script>`).join('\n')}
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<nav class="nav" aria-label="Main">
  <div class="nav-in">
    <a class="logo" href="${href('')}">ihate<span>{json}</span></a>
    <div class="nav-links">${nav}</div>
    ${SUPPORT ? `<a class="support-btn" href="${SUPPORT}" target="_blank" rel="noopener" title="Support ihatejson on GitHub Sponsors">${CUP}<span>Support</span></a>` : ''}
    <button class="theme-btn" type="button" data-theme-toggle aria-label="Toggle dark mode" title="Toggle dark mode">${ICON.theme}</button>
  </div>
</nav>
<main id="main">
<header class="hero">
  <h1>${p.h1}</h1>
  <p class="sub">${p.sub}</p>
  <a class="privacy-pill" href="${href('privacy/')}">${ICON.lock} Runs 100% in your browser. Nothing is uploaded or stored.</a>
</header>
${p.tool}
${p.extra || ''}
${p.faq.length ? `
<section class="section">
  <h2>Questions, answered.</h2>
  <p class="lead">Short answers. No fluff. Unlike most JSON.</p>
  <div class="faq">
${p.faq.map(([q, a]) => `    <details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('\n')}
  </div>
</section>` : ''}
<section class="section">
  <h2>${p.noTool ? 'Ready when you are.' : 'More ways to hate JSON less.'}</h2>
  <p class="lead">Every tool is free, instant and private.</p>
  <div class="tools-grid">
${others.map(t => `    <a class="tool-card" href="${href(t.slug)}"><h3>${t.name}</h3><p>${t.blurb}</p><span>Open →</span></a>`).join('\n')}
  </div>
</section>
</main>
<footer class="footer">
  <div class="footer-in">
    <div class="footer-top">
      <div class="footer-brand">
        <a class="logo" href="${href('')}">ihate<span>{json}</span></a>
        <p><strong>Your data stays with you.</strong> ihatejson runs entirely in your browser. We never upload, store, log or see anything you paste. No accounts, no cookies, no tracking.</p>
        <a class="footer-link" href="${href('privacy/')}">How we guarantee this →</a>
      </div>
      <nav class="footer-col footer-tools" aria-label="Tools">
        <p class="footer-h">Tools</p>
        <ul>${TOOLS.map(t => `<li><a href="${href(t.slug)}">${t.name}</a></li>`).join('')}</ul>
      </nav>
      <div class="footer-col">
        <p class="footer-h">More</p>
        <ul>
          <li><a href="https://ihatepdf.dev">ihatepdf.dev</a><small>PDF tools, same privacy</small></li>
          <li><a href="${href('privacy/')}">Privacy</a></li>
          <li><!--email_off--><a href="mailto:hello@ihatejson.dev">hello@ihatejson.dev</a><!--/email_off--><small>Bugs, ideas, sponsorship</small></li>
${SUPPORT ? `          <li><a href="${SUPPORT}" target="_blank" rel="noopener">Support ihatejson</a></li>\n` : ''}        </ul>
      </div>
    </div>
    <div class="footer-row">
      <span>© ${YEAR} ihatejson. Made by people who also hate JSON.</span>
      <span>Provided as is, without warranty. Always double-check important data before relying on it.</span>
    </div>
  </div>
</footer>
<script src="${r}assets/core.js?v=${V}"></script>
${p.script ? `<script src="${r}assets/${p.script}?v=${V}"></script>\n` : ''}</body>
</html>
`;
}

for (const p of pages) {
  const file = join(ROOT, p.slug, 'index.html');
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, render(p));
  console.log('wrote', file.replace(ROOT + '/', ''));
}

writeFileSync(join(ROOT, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${pages.map(p => `  <url><loc>${SITE}/${p.slug}</loc><changefreq>monthly</changefreq><priority>${p.slug ? (p.noTool ? '0.3' : '0.8') : '1.0'}</priority></url>`).join('\n')}
</urlset>
`);
writeFileSync(join(ROOT, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`);
console.log('wrote sitemap.xml, robots.txt');
