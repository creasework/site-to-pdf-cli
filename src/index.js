import { clean, key, scopeOf, inScope, parseRobots, readSitemaps, matcher, bareHost, dropCopies } from './urls.js';
import { openBrowser, newContext, agentOf, linksOf, printPage, printHtml, UserError } from './browser.js';
import { assemble, countPages } from './assemble.js';
export { UserError };

export const DEFAULTS = { max: 200, concurrency: 3, delay: 0, wait: 0, timeout: 45000, format: 'A4', landscape: false, screen: false, contents: true, numbers: true,
  sitemap: true, robots: true, copies: false, include: [], exclude: [], hide: [], headers: {}, list: false, log: () => {} };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function pool(items, n, work) { let i = 0; await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => { while (i < items.length) { const at = i++; await work(items[at], at); } })); }

/** "Install | Acme Docs": the ending most pages share is left out of the contents and bookmarks. */
export function shortTitles(titles) {
  const tail = t => (/\s[|–—·-]\s[^|–—·]+$/.exec(t) || [''])[0], n = new Map();
  for (const t of titles) if (tail(t)) n.set(tail(t), (n.get(tail(t)) || 0) + 1);
  const [end, count] = [...n].sort((a, b) => b[1] - a[1])[0] || ['', 0];
  return count > 2 && count > titles.length / 2 ? titles.map(t => (t.endsWith(end) && t.length > end.length ? t.slice(0, -end.length).trim() : t)) : titles;
}

async function discover(ctx, start, o, get) {
  const scope = scopeOf(start), inc = o.include.map(matcher), exc = o.exclude.map(matcher), root = new URL(start).origin;
  let robots = { sitemaps: [], allowed: () => true }, refused = 0;
  try { const r = await get(root + '/robots.txt'); if (r.status === 200 && !/^\s*</.test(r.body.toString('utf8', 0, 200))) robots = parseRobots(r.body); } catch { /* no robots.txt */ }
  const seen = new Set(), list = [];
  const add = (raw, base) => {
    const u = clean(raw, base); if (!u || !inScope(u, start, scope)) return false;
    const k = key(u); if (seen.has(k)) return false; seen.add(k);
    if (u !== start && ((inc.length && !inc.some(f => f(u))) || exc.some(f => f(u)))) return false;
    if (o.robots && !robots.allowed(u)) { refused++; return false; }
    list.push(u); return true;
  };
  const home = await linksOf(ctx, start, o);
  if (home.status >= 400) throw new UserError(`${start} answered HTTP ${home.status}.` + ({ 401: ' It needs a login: see --header.', 403: ' The site refuses automated visits.', 429: ' The site limits automated visits. Try later, or ask its owner.' }[home.status] || ''));
  if (bareHost(home.url) !== bareHost(start)) throw new UserError(`${start} sends visitors to ${home.url}. Run it again with that address.`);
  add(start);
  if (!list.length) throw new UserError(`The site's robots.txt asks tools not to read ${start}. If the site is yours, add --ignore-robots.`);
  let way = 'links';
  if (o.sitemap) {
    const urls = (await readSitemaps([...robots.sitemaps, root + '/sitemap.xml', root + '/sitemap_index.xml'], get)).map(u => clean(u)).filter(u => u && inScope(u, start, scope));
    if (urls.length > 1) {
      way = 'sitemap'; const listed = new Set(urls.map(key)); // menu order first: it is closer to a reading order than most sitemaps
      for (const l of home.links) { const u = clean(l, home.url); if (u && listed.has(key(u))) add(u); }
      urls.forEach(u => add(u));
    }
  }
  if (way === 'links') {
    let wave = home.links.filter(l => add(l, home.url)).map(l => clean(l, home.url)); const read = new Set([key(start)]);
    while (wave.length && list.length < o.max) {
      const next = [];
      const found = new Array(wave.length);
      await pool(wave, o.concurrency, async (u, i) => { if (read.has(key(u)) || list.length >= o.max) return; read.add(key(u)); if (o.delay) await sleep(o.delay); try { found[i] = await linksOf(ctx, u, { ...o, wait: 0 }); } catch { /* reported when it is printed */ } });
      for (const f of found) if (f && bareHost(f.url) === bareHost(start)) for (const l of f.links) if (add(l, f.url)) next.push(clean(l, f.url));
      wave = next; o.log({ type: 'finding', pages: Math.min(list.length, o.max) });
    }
  }
  const kept = o.copies ? list : [start, ...dropCopies(list).filter(u => u !== start)];
  return { list: kept.slice(0, o.max), total: kept.length, way, refused, copies: list.length - kept.length };
}

/** Returns { urls } with list: true, else { bytes, pages, captured, failed, inside, way, total }. */
export async function siteToPdf(input, options = {}) {
  const o = { ...DEFAULTS, ...options };
  let start; try { start = clean(/^https?:\/\//i.test(input) ? input : 'https://' + input); } catch { start = null; }
  if (!start) throw new UserError(`"${input}" is not a web page address.`);
  const browser = await openBrowser();
  try {
    const userAgent = await agentOf(browser), base = { headers: o.headers, origin: start, userAgent };
    const get = async url => {
      const own = new URL(url).origin === new URL(start).origin;
      const r = await fetch(url, { headers: { 'User-Agent': userAgent, ...(own ? o.headers : {}) }, redirect: own && Object.keys(o.headers).length ? 'manual' : 'follow', signal: AbortSignal.timeout(20000) });
      return { status: r.status, body: Buffer.from(await r.arrayBuffer()) };
    };
    const finder = await newContext(browser, { ...base, light: true });
    const found = await discover(finder, start, o, get).catch(e => { throw e instanceof UserError ? e : new UserError(`${start} could not be opened: ${String(e.message).split('\n')[0]}`); });
    await finder.close();
    o.log({ type: 'found', pages: found.list.length, total: found.total, way: found.way, refused: found.refused, copies: found.copies });
    if (o.list) return { urls: found.list, total: found.total, way: found.way };

    const margin = { top: '14mm', right: '12mm', bottom: '14mm', left: '12mm' }, pdf = { format: o.format, landscape: o.landscape, printBackground: true, margin };
    const ctx = await newContext(browser, base), slots = new Array(found.list.length), failed = []; let done = 0;
    await pool(found.list, o.concurrency, async (url, i) => {
      if (o.delay) await sleep(o.delay);
      let r, why = '';
      for (let t = 0; t < 2 && !r?.pdf; t++) {
        try { r = await printPage(ctx, url, { ...o, pdf }); why = r.pdf ? '' : r.skip || `HTTP ${r.status}`; if (r.status < 500) break; }
        catch (e) { why = String(e.message).split('\n')[0].replace(/^page\.\w+: /, ''); }
        if (!r?.pdf && t === 0) await sleep(1500);
      }
      if (r?.pdf && bareHost(r.url) !== bareHost(start)) { why = 'leads to another site'; r = null; }
      if (r?.pdf) slots[i] = { url, final: r.url, title: r.title || new URL(url).pathname, pdf: r.pdf }; else failed.push({ url, why });
      o.log({ type: 'page', done: ++done, of: found.list.length, url, why });
    });
    // Two addresses that open the same page are kept once.
    const parts = [], by = new Map();
    for (const s of slots) { if (!s) continue; const k = key(s.final), same = by.get(k); if (same) { same.aliases.push(s.url); continue; } const p = { ...s, aliases: [s.final] }; by.set(k, p); parts.push(p); }
    if (!parts.length) throw new UserError(`No page could be read. First problem: ${failed[0]?.why || 'unknown'}.`);
    shortTitles(parts.map(p => p.title)).forEach((t, i) => { parts[i].title = t; });
    const host = new URL(start).host, date = new Date().toISOString().slice(0, 10);
    let front = null;
    if (o.contents && parts.length > 1) {
      const counts = []; for (const p of parts) counts.push(await countPages(p.pdf));
      for (let own = 1, t = 0; t < 4; t++) { // its own length moves the page numbers
        let n = own + 1; const rows = parts.map((p, i) => { const r = `<li><a href="${esc(p.url)}"><span>${esc(p.title)}</span><i></i><b>${n}</b></a></li>`; n += counts[i]; return r; }).join('');
        front = await printHtml(browser, `<!doctype html><meta charset="utf-8"><style>body{font:11pt/1.4 system-ui,sans-serif;margin:0;color:#111}h1{font-size:20pt;margin:0}p{color:#555;margin:2pt 0 16pt}ul{list-style:none;padding:0;margin:0}li{break-inside:avoid}a{display:flex;gap:6pt;align-items:baseline;color:inherit;text-decoration:none;padding:2.5pt 0}span{max-width:85%;overflow-wrap:anywhere}i{flex:1;border-bottom:1px dotted #999}b{font-weight:400}</style><h1>${esc(host)}</h1><p>${date}, ${parts.length} pages of the site</p><ul>${rows}</ul>`, pdf);
        const real = await countPages(front); if (real === own) break; own = real;
      }
    }
    const res = await assemble({ parts, front, title: `${host}, ${date}`, numbers: o.numbers });
    return { ...res, captured: parts.length, failed, way: found.way, total: found.total };
  } finally { await browser.close().catch(() => {}); }
}
