#!/usr/bin/env node
import { parseArgs } from 'node:util';
import { writeFileSync, readFileSync } from 'node:fs';
import { siteToPdf, UserError, DEFAULTS } from '../src/index.js';

const HELP = `Turn a whole website into one PDF.

  site-to-pdf https://docs.example.com
  site-to-pdf https://example.com/guide/ -o guide.pdf     only the pages under /guide/

Options
  -o, --output FILE       file to write (default: the site's name)
  -l, --list              print the addresses that would be captured, and stop
  -m, --max N             most pages to capture (default ${DEFAULTS.max})
      --include TEXT      keep only addresses with this text; * matches anything (repeatable)
      --exclude TEXT      leave out addresses with this text (repeatable)
      --format NAME       A4, Letter, Legal, A3... (default A4)
      --landscape         wide pages
      --screen            the look of the screen instead of the site's print style
      --hide SELECTOR     hide an element, for example ".sidebar" (repeatable)
      --wait MS           extra time before each page is printed
      --header "K: V"     send a header to the site, for pages behind a login (repeatable)
      --concurrency N     pages opened at the same time (default ${DEFAULTS.concurrency})
      --delay MS          pause before each page, to go easy on a small server
      --no-contents       no table of contents
      --no-numbers        no page numbers
      --all-versions      keep other versions and languages of the same pages
      --no-sitemap        follow links even if the site has a sitemap
      --ignore-robots     also capture what robots.txt refuses. For your own sites
  -h, --help   -v, --version`;

const many = { type: 'string', multiple: true, default: [] }, flag = { type: 'boolean', default: false };
const say = s => process.stderr.write(s + '\n');
try {
  let a;
  try {
    a = parseArgs({ allowPositionals: true, options: { output: { type: 'string', short: 'o' }, list: { ...flag, short: 'l' }, max: { type: 'string', short: 'm' }, include: many, exclude: many, format: { type: 'string' },
      landscape: flag, screen: flag, hide: many, wait: { type: 'string' }, header: many, concurrency: { type: 'string' }, delay: { type: 'string' }, 'no-contents': flag, 'no-numbers': flag, 'no-sitemap': flag, 'all-versions': flag, 'ignore-robots': flag,
      help: { ...flag, short: 'h' }, version: { ...flag, short: 'v' } } });
  } catch (e) { throw new UserError(e.message.split('. ')[0] + '. See site-to-pdf --help.'); }
  const v = a.values;
  if (v.version) { console.log(JSON.parse(readFileSync(new URL('../package.json', import.meta.url))).version); process.exit(0); }
  if (v.help || !a.positionals.length) { console.log(HELP); process.exit(v.help ? 0 : 1); }
  if (a.positionals.length > 1) throw new UserError('Give one address at a time.');
  const num = (name, min, max) => { if (v[name] === undefined) return DEFAULTS[name]; const n = Number(v[name]); if (!Number.isInteger(n) || n < min || n > max) throw new UserError(`--${name} takes a whole number from ${min} to ${max}.`); return n; };
  const headers = {}; for (const h of v.header) { const m = /^([\w-]+)\s*:\s*(.+)$/.exec(h); if (!m) throw new UserError('--header takes "Name: value".'); headers[m[1].toLowerCase()] = m[2]; }
  const formats = ['Letter', 'Legal', 'Tabloid', 'Ledger', 'A0', 'A1', 'A2', 'A3', 'A4', 'A5', 'A6'], format = formats.find(f => f.toLowerCase() === (v.format || DEFAULTS.format).toLowerCase());
  if (!format) throw new UserError(`--format takes one of: ${formats.join(', ')}.`);
  const live = process.stderr.isTTY, line = s => (live ? process.stderr.write('\r\x1b[2K' + s.slice(0, (process.stderr.columns || 80) - 1)) : null);
  const t0 = Date.now(), r = await siteToPdf(a.positionals[0], {
    max: num('max', 1, 5000), concurrency: num('concurrency', 1, 10), delay: num('delay', 0, 60000), wait: num('wait', 0, 60000), format, landscape: v.landscape, screen: v.screen, include: v.include, exclude: v.exclude, hide: v.hide, headers,
    contents: !v['no-contents'], numbers: !v['no-numbers'], sitemap: !v['no-sitemap'], robots: !v['ignore-robots'], copies: v['all-versions'], list: v.list,
    log(e) {
      if (e.type === 'finding') line(`Finding pages: ${e.pages}`);
      if (e.type === 'found') { line(''); say(`${e.pages} page${e.pages === 1 ? '' : 's'} found (${e.way === 'sitemap' ? 'sitemap' : 'links'})` + (e.total > e.pages ? `, out of ${e.total} (--max takes more)` : '') + (e.refused ? `, ${e.refused} left out by robots.txt` : '') + (e.copies ? `\n${e.copies} pages are other versions or languages of the same pages, left out. Use --all-versions to keep them.` : '')); }
      if (e.type === 'page') { if (e.why) { line(''); say(`  not captured: ${e.url} (${e.why})`); } line(`${e.done}/${e.of} ${e.url}`); }
    },
  });
  line('');
  if (v.list) console.log(r.urls.join('\n'));
  else {
  const file = v.output || new URL(/^https?:/i.test(a.positionals[0]) ? a.positionals[0] : 'https://' + a.positionals[0]).host.replace(/[^\w.-]/g, '_') + '.pdf';
  writeFileSync(file, r.bytes);
  if (r.failed.length) say(`${r.failed.length} not captured, listed above.`);
  say(`${file}: ${r.captured} web page${r.captured === 1 ? '' : 's'}, ${r.pages} PDF page${r.pages === 1 ? '' : 's'}, ${(r.bytes.length / 1048576).toFixed(1)} MB, ${Math.round((Date.now() - t0) / 1000)} s`);
  }
} catch (e) {
  say(e instanceof UserError ? e.message : `Something went wrong: ${e.stack || e}`); process.exitCode = 1;
}
