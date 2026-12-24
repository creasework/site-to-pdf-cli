import test from 'node:test'; import assert from 'node:assert/strict'; import { gzipSync } from 'node:zlib';
import { clean, key, scopeOf, inScope, parseRobots, readLocs, readSitemaps, matcher, dropCopies } from '../src/urls.js';
import { shortTitles } from '../src/index.js';
test('clean', () => {
  assert.equal(clean('/a?utm_source=x&b=1#c', 'https://e.com/'), 'https://e.com/a?b=1');
  for (const u of ['mailto:a@b.c', 'javascript:1', 'https://e.com/a.zip', 'https://e.com/i.PNG', 'http://']) assert.equal(clean(u), null, u);
});
test('key', () => { assert.equal(key('http://www.e.com/a/index.html'), key('https://e.com/a')); assert.notEqual(key('https://e.com/a?p=1'), key('https://e.com/a?p=2')); });
test('scope', () => {
  const s = u => scopeOf(u), i = (u, st) => inScope(u, st, s(st));
  assert.ok(i('https://e.com/docs/a', 'https://e.com/docs/')); assert.ok(i('https://www.e.com/docs', 'https://e.com/docs/')); assert.ok(!i('https://e.com/docs-old/a', 'https://e.com/docs')); assert.ok(!i('https://e.com/blog', 'https://e.com/docs/'));
  assert.ok(i('https://e.com/x/b.html', 'https://e.com/x/a.html')); assert.ok(!i('https://other.com/', 'https://e.com/')); assert.ok(!i('https://sub.e.com/', 'https://e.com/'));
});
test('robots', () => {
  const r = parseRobots('User-agent: a\nUser-agent: *\nDisallow: /private # note\nAllow: /private/ok\nDisallow: /*.php$\nDisallow:\n\nUser-agent: other\nDisallow: /\nSitemap: https://e.com/s.xml');
  assert.deepEqual(r.sitemaps, ['https://e.com/s.xml']);
  for (const [u, ok] of [['/', 1], ['/private/x', 0], ['/private/ok/1', 1], ['/a.php', 0], ['/a.php?x', 1]]) assert.equal(r.allowed('https://e.com' + u), !!ok, u);
  assert.equal(parseRobots('User-agent: *\nDisallow: /\nUser-agent: site-to-pdf\nAllow: /').allowed('https://e.com/a'), true);
});
test('sitemaps: index, gzip, CDATA, entities, loops, missing files', async () => {
  const f = { a: '<sitemapindex><loc>b</loc><loc>a</loc><loc>gone</loc></sitemapindex>', b: gzipSync('<urlset><url><loc><![CDATA[https://e.com/1]]></loc></url><url><loc> https://e.com/2?a=1&amp;b=2 </loc></url></urlset>') };
  assert.deepEqual(await readSitemaps(['a'], async u => (f[u] ? { status: 200, body: Buffer.from(f[u]) } : { status: 404, body: Buffer.alloc(0) })), ['https://e.com/1', 'https://e.com/2?a=1&b=2']);
  assert.deepEqual(readLocs('<loc></loc>'), []);
});
test('matcher', () => { assert.ok(matcher('/blog/')('https://e.com/blog/a')); assert.ok(matcher('*/v2/*')('https://e.com/v2/a')); assert.ok(!matcher('/v2')('https://e.com/v1')); assert.ok(matcher('/docs/*.html')('https://e.com/docs/a.html')); });
test('titles', () => { assert.deepEqual(shortTitles(['A | Doc', 'B | Doc', 'C - D | Doc', 'Doc']), ['A', 'B', 'C - D', 'Doc']); assert.deepEqual(shortTitles(['A | x', 'B | y']), ['A | x', 'B | y']); });
test('copies: old versions and languages go, a blog by year and release notes stay', () => {
  const w = p => p.map(x => 'https://e.com' + x), keep = w(['/', '/docs/a', '/docs/b', '/docs/c', '/2024/05/post', '/releases/1.2.0', '/releases/1.3.0', '/uk/shops']);
  assert.deepEqual(dropCopies([...keep, ...w(['/docs/2.0/a', '/docs/2.0/b', '/docs/2.0/gone', '/docs/next/a', '/fr/', '/fr/docs/a', '/pt-br/docs/a'])]), keep);
});
