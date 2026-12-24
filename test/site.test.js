// A small local site with the usual traps, captured for real in Chrome.
import test, { before, after } from 'node:test'; import assert from 'node:assert/strict'; import http from 'node:http'; import { execFile } from 'node:child_process';
import { PDFDocument, PDFName, PDFDict, PDFArray, PDFString } from 'pdf-lib';
import { siteToPdf, UserError } from '../src/index.js';
let server, other, B, B2; const seen = [];
const html = (t, b) => ['text/html', `<!doctype html><title>${t} | Acme</title><h1>${t}</h1>${b}`];
const links = '<a href="/two#deep">two</a> <a href="/one">one</a> <a href="/two/">again</a> <a href="#low">low</a> <a href="/secret">s</a> <a href="/file.zip">z</a> <a href="/broken">b</a> <a href="/moved">m</a> <a href="/away">w</a> <a href="/feed">f</a> <a href="/app">app</a><div style="height:3000px"></div><p id="low">low</p>';
const pages = {
  '/': () => html('Home', links), '/one': () => html('One', '<a href="/">home</a><a href="/three">three</a>'),
  '/two': () => html('Two', '<a href="#deep">x</a><div style="height:2500px"></div><h2 id="deep">Deep</h2><a href="https://example.com/">out</a>'),
  '/three': () => html('Three', 'end'), '/secret': () => html('Secret', ''), '/feed': () => ['application/json', '{}'],
  '/app': () => html('App', '<div id="r"></div><script>document.getElementById("r").innerHTML="<a href=/from-script>s</a>"</script>'), '/from-script': () => html('Script', `<img src="${B2}/pixel">`),
};
before(async () => {
  other = http.createServer((q, s) => { seen.push(['other', q.url, q.headers.authorization]); s.setHeader('Content-Type', 'text/html'); s.end('<title>Other</title>'); }).listen(0, '127.0.0.1'); await new Promise(r => other.once('listening', r)); B2 = `http://127.0.0.1:${other.address().port}`;
  server = http.createServer((q, s) => {
    const p = q.url.replace(/(.)\/$/, '$1'); seen.push(['site', q.url, q.headers.authorization]);
    if (p === '/robots.txt') { s.setHeader('Content-Type', 'text/plain'); return s.end('User-agent: *\nDisallow: /secret'); }
    if (p === '/moved') { s.writeHead(302, { Location: '/three' }); return s.end(); }
    if (p === '/away') { s.writeHead(302, { Location: B2 + '/' }); return s.end(); }
    if (p === '/login' && q.headers.authorization !== 'Bearer t') { s.writeHead(401); return s.end(); }
    if (p === '/login') { s.setHeader('Content-Type', 'text/html'); return s.end(`<title>In</title><img src="${B2}/pixel2">`); }
    if (!pages[p]) { s.writeHead(404, { 'Content-Type': 'text/html' }); return s.end('no'); }
    const [t, b] = pages[p](); s.setHeader('Content-Type', t); s.end(b);
  }).listen(0, '127.0.0.1'); await new Promise(r => server.once('listening', r)); B = `http://127.0.0.1:${server.address().port}`;
});
after(() => { server.close(); other.close(); server.closeAllConnections(); other.closeAllConnections(); });

async function look(bytes) {
  const d = await PDFDocument.load(bytes), N = s => PDFName.of(s), pages = d.getPages().map(p => p.ref.toString()), marks = [], jumps = [], out = [];
  for (let m = d.catalog.lookup(N('Outlines')).lookup(N('First')); m; m = m.lookup(N('Next'))) marks.push([m.lookup(N('Title')).decodeText(), pages.indexOf(String(m.lookup(N('Dest')).get(0)))]);
  d.getPages().forEach((p, i) => { const a = p.node.lookup(N('Annots')); if (a instanceof PDFArray) for (let j = 0; j < a.size(); j++) { const x = a.lookup(j), t = x.lookup(N('Dest')); if (t instanceof PDFArray) jumps.push([i, pages.indexOf(String(t.get(0))), String(t.get(1))]); else if (x.lookup(N('A')) instanceof PDFDict) out.push(x.lookup(N('A')).lookup(N('URI')) instanceof PDFString ? x.lookup(N('A')).lookup(N('URI')).decodeText() : '?'); } });
  return { n: pages.length, marks, jumps, out };
}
test('whole site by links', async () => {
  const r = await siteToPdf(B), x = await look(r.bytes);
  assert.deepEqual(x.marks.map(m => m[0]), ['Contents', 'Home', 'Two', 'One', 'Three', 'App', 'Script']);
  assert.deepEqual(r.failed.map(f => [new URL(f.url).pathname, f.why]).sort(), [['/away', 'leads to another site'], ['/broken', 'HTTP 404'], ['/feed', 'not a web page']]);
  assert.ok(!seen.some(s => s[1] === '/secret'), 'robots.txt is obeyed'); assert.ok(!seen.some(s => s[1] === '/file.zip'));
  assert.equal(x.n, r.pages); assert.ok(x.marks.every((m, i) => !i || m[1] > x.marks[i - 1][1]), 'bookmarks in order');
  const page = t => x.marks.find(m => m[0] === t)[1];
  assert.equal(x.jumps.filter(j => j[0] === 0).length, 6, 'the contents link to every page');
  assert.ok(x.jumps.some(j => j[0] === page('One') && j[1] === page('Three')), 'a link to a captured page jumps inside the file');
  assert.ok(x.jumps.some(j => j[0] === page('Home') && j[1] > page('Home') && j[1] < page('Two') && j[2] === '/XYZ'), 'a #section link reaches its section');
  assert.ok(x.jumps.some(j => j[0] === page('Home') && j[1] > page('Two') && j[1] < page('One') && j[2] === '/XYZ'), 'a link to a section of another page reaches it');
  assert.ok(x.jumps.some(j => j[0] === page('Home') && j[1] === page('Three')), 'a redirected address jumps to the page it opens');
  assert.ok(x.jumps.every(j => j[1] >= 0)); assert.ok(x.out.includes('https://example.com/'));
});
test('sitemap, limits and filters', async () => {
  pages['/sitemap.xml'] = () => ['application/xml', `<urlset>${['three', 'one', 'two', 'secret'].map(p => `<loc>${B}/${p}</loc>`).join('')}<loc>https://example.com/x</loc></urlset>`];
  const l = async o => (await siteToPdf(B, { list: true, ...o })).urls.map(u => new URL(u).pathname);
  assert.deepEqual(await l({}), ['/', '/two', '/one', '/three']); assert.deepEqual(await l({ max: 2 }), ['/', '/two']); assert.deepEqual(await l({ exclude: ['/one'] }), ['/', '/two', '/three']); assert.deepEqual(await l({ include: ['/one'] }), ['/', '/one']);
  assert.deepEqual(await l({ robots: false }), ['/', '/two', '/one', '/secret', '/three']); assert.ok((await l({ sitemap: false })).includes('/from-script'));
  delete pages['/sitemap.xml'];
});
test('a header reaches the site and nobody else', async () => {
  seen.length = 0; const r = await siteToPdf(B + '/login', { headers: { authorization: 'Bearer t' } }); assert.equal(r.captured, 1);
  assert.ok(seen.some(s => s[0] === 'other' && s[1] === '/pixel2'), 'the page did call the other server'); assert.ok(seen.filter(s => s[0] === 'other').every(s => !s[2])); await assert.rejects(siteToPdf(B + '/login'), /HTTP 401/);
});
test('clear errors', async () => {
  await assert.rejects(siteToPdf('not a site'), UserError); await assert.rejects(siteToPdf(B + '/away'), /sends visitors to/); await assert.rejects(siteToPdf(B + '/secret'), /robots\.txt/); await assert.rejects(siteToPdf('http://127.0.0.1:1/'), /could not be opened/);
  const cli = (...a) => new Promise(r => execFile(process.execPath, [new URL('../bin/site-to-pdf.js', import.meta.url).pathname, ...a], (e, o, s) => r([e?.code || 0, o, s])));
  assert.match((await cli('--max', 'x', B))[2], /whole number/); assert.match((await cli('--nope', B))[2], /--help/); assert.equal((await cli('--help'))[0], 0); assert.equal((await cli())[0], 1); assert.equal((await cli('-l', '-m', '1', B))[1], B + '/\n');
});
