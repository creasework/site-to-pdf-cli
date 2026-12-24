// Address helpers, robots.txt rules and sitemap reading. No browser here.
import { gunzipSync } from 'node:zlib';

const TRACKING = /^(utm_\w+|fbclid|gclid|msclkid|mc_[ce]id|_ga|_gl|igshid)$/i;
const FILES = /\.(jpe?g|png|gif|webp|avif|svg|ico|pdf|zip|gz|tgz|rar|7z|dmg|exe|msi|mp[34]|m4a|wav|ogg|webm|mov|avi|css|m?js|json|xml|rss|atom|txt|csv|xlsx?|docx?|pptx?|woff2?|ttf|eot)$/i;

export const bareHost = u => new URL(u).host.toLowerCase().replace(/^www\./, '');

/** The address without its fragment and tracking parameters, or null when it is not a web page. */
export function clean(raw, base) {
  let u; try { u = new URL(raw, base); } catch { return null; }
  if (!/^https?:$/.test(u.protocol) || FILES.test(u.pathname)) return null;
  u.hash = '';
  for (const k of [...u.searchParams.keys()]) if (TRACKING.test(k)) u.searchParams.delete(k);
  return u.toString();
}

/** Two addresses with the same key are the same page: http/https, www, index.html and a final slash do not matter. */
export const key = u => { const x = new URL(u); return bareHost(u) + x.pathname.replace(/\/index\.html?$/i, '/').replace(/\/+$/, '') + x.search; };

/** The folder a start address stands for: /docs/ and /docs/index.html give /docs/, /docs gives /docs. */
export function scopeOf(start) {
  const p = new URL(start).pathname.replace(/\/index\.html?$/i, '/');
  return /\.[a-z0-9]+$/i.test(p) ? p.replace(/[^/]*$/, '') : p;
}
export function inScope(url, start, scope) {
  if (bareHost(url) !== bareHost(start)) return false;
  const p = new URL(url).pathname;
  return scope.endsWith('/') ? p.startsWith(scope) || p + '/' === scope : p === scope || p.startsWith(scope + '/');
}

const toRule = path => new RegExp('^' + path.split('*').map(s => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*').replace(/\\\$$/, '$'));

/** Reads robots.txt. The most specific rule wins; on a tie, Allow wins. */
export function parseRobots(text, agent = 'site-to-pdf') {
  const groups = [], sitemaps = []; let names = null, rules = null, open = false;
  for (const line of String(text).split(/\r?\n/)) {
    const m = /^\s*([\w-]+)\s*:\s*(.*?)\s*(?:#.*)?$/.exec(line); if (!m) continue;
    const k = m[1].toLowerCase(), v = m[2];
    if (k === 'sitemap') sitemaps.push(v);
    else if (k === 'user-agent') { if (!open) { names = []; rules = []; groups.push({ names, rules }); open = true; } names.push(v.toLowerCase()); }
    else if ((k === 'allow' || k === 'disallow') && rules) { open = false; if (v) rules.push({ allow: k === 'allow', n: v.length, re: toRule(v) }); }
    else open = false;
  }
  const own = groups.filter(g => g.names.some(n => n !== '*' && agent.includes(n))), use = own.length ? own : groups.filter(g => g.names.includes('*'));
  const rules2 = use.flatMap(g => g.rules);
  return {
    sitemaps,
    allowed(url) {
      const u = new URL(url), p = u.pathname + u.search; let best = null;
      for (const r of rules2) if (r.re.test(p) && (!best || r.n > best.n || (r.n === best.n && r.allow))) best = r;
      return !best || best.allow;
    },
  };
}

const unxml = s => s.replace(/<!\[CDATA\[|\]\]>/g, '').trim().replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&(apos|#39);/g, "'").replace(/&amp;/g, '&');
export const readLocs = xml => [...xml.matchAll(/<loc>([^<]*(?:<!\[CDATA\[[^\]]*\]\]>)?[^<]*)<\/loc>/gi)].map(m => unxml(m[1])).filter(Boolean);

/** get(url) resolves to { status, body: Buffer }. */
export async function readSitemaps(starts, get, { maxFiles = 50 } = {}) {
  const queue = [...new Set(starts)], seen = new Set(), pages = [];
  while (queue.length && seen.size < maxFiles) {
    const url = queue.shift(); if (seen.has(url)) continue; seen.add(url);
    let r; try { r = await get(url); } catch { continue; }
    if (r.status !== 200) continue;
    let body = r.body; if (body[0] === 0x1f && body[1] === 0x8b) { try { body = gunzipSync(body, { maxOutputLength: 100 * 1024 * 1024 }); } catch { continue; } }
    const xml = body.toString('utf8');
    if (/<sitemapindex[\s>]/i.test(xml)) queue.push(...readLocs(xml)); else if (/<urlset[\s>]/i.test(xml)) pages.push(...readLocs(xml));
  }
  return pages;
}

const VERSION = /^(v\d+(\.(\d+|x))*|\d+(\.(\d+|x))+|next|canary|nightly)$/i, LANGUAGE = /^[a-z]{2}(-[a-z]{2,4})?$/i;
/**
 * Leaves out copies of the same pages: /docs/2.0/setup next to /docs/setup, /fr/setup next to /setup.
 * A folder counts as a copy when at least half of its pages exist without the version or language in the address.
 */
export function dropCopies(urls) {
  const known = new Set(urls.map(key)), folders = new Map(), of = new Map();
  for (const u of urls) {
    const x = new URL(u), seg = x.pathname.split('/'), i = seg.findIndex((s, n) => VERSION.test(s) || (n === 1 && LANGUAGE.test(s))); if (i < 0) continue;
    const folder = seg.slice(0, i + 1).join('/'), f = folders.get(folder) || { n: 0, same: 0 }; folders.set(folder, f); of.set(u, f);
    x.pathname = seg.toSpliced(i, 1).join('/') || '/'; f.n++; if (known.has(key(x.toString()))) f.same++;
  }
  return urls.filter(u => { const f = of.get(u); return !f || f.same * 2 < f.n; });
}

/** "*" matches anything; without a "*", the text only has to appear in the address. */
export const matcher = pattern => { if (!pattern.includes('*')) return u => u.includes(pattern); const re = toRule(pattern.replace(/^(?!https?:|\*)/, '*') + '$'); return u => re.test(u); };
