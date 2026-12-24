// Everything that needs Chrome: finding it, listing links, printing pages.
import { chromium } from 'playwright-core';

export class UserError extends Error {}

const COOKIE_BOXES = ['#onetrust-consent-sdk', '#CybotCookiebotDialog', '#cookie-notice', '#cookie-law-info-bar', '.cky-consent-container', '#usercentrics-root', '#didomi-host',
  '.qc-cmp2-container', '#cmpbox', '#cmpwrapper', '.cookie-banner', '#cookie-banner', '.cookie-consent', '#cookie-consent', '.cc-window', '#truste-consent-track'];

export async function openBrowser() {
  let last;
  for (const channel of ['chrome', 'msedge', undefined]) {
    try { return await chromium.launch({ channel, headless: true }); } catch (e) { last = e; }
  }
  throw new UserError(`No browser found. Install Google Chrome, or run:\n\n  npx playwright-core install chromium\n\n(${String(last?.message).split('\n')[0]})`);
}

/** Extra headers go to the site itself only, never to the other servers its pages call. */
export async function newContext(browser, { headers, origin, light, userAgent }) {
  const ctx = await browser.newContext({ userAgent, viewport: { width: 1280, height: 900 }, serviceWorkers: 'block', acceptDownloads: false });
  const own = new URL(origin).origin, extra = Object.keys(headers).length > 0;
  if (extra || light) {
    await ctx.route('**/*', route => {
      const req = route.request();
      if (light && ['image', 'media', 'font', 'stylesheet'].includes(req.resourceType())) return route.abort();
      return route.continue(extra && new URL(req.url()).origin === own ? { headers: { ...req.headers(), ...headers } } : {});
    });
  }
  return ctx;
}
export async function agentOf(browser) {
  const p = await browser.newPage();
  try { return (await p.evaluate(() => navigator.userAgent)).replace('HeadlessChrome', 'Chrome') + ' site-to-pdf'; } finally { await p.close(); }
}

async function open(ctx, url, { timeout, wait }) {
  const page = await ctx.newPage();
  page.on('dialog', d => d.dismiss().catch(() => {}));
  let status = 0; page.on('response', x => { if (x.request().isNavigationRequest() && x.frame() === page.mainFrame()) status = x.status(); });
  try {
    const res = await page.goto(url, { waitUntil: 'domcontentloaded', timeout });
    await page.waitForLoadState('load', { timeout: Math.min(timeout, 15000) }).catch(() => {});
    await page.waitForLoadState('networkidle', { timeout: 3000 }).catch(() => {}); // pages that never go quiet are printed as they are
    if (wait) await page.waitForTimeout(wait);
    return { page, status: res?.status() ?? 0, type: res?.headers()['content-type'] || '' };
  } catch (e) {
    if (status >= 400) return { page, status, type: '' }; // Chrome treats an error answer without a body as a failed load
    await page.close().catch(() => {}); throw e;
  }
}

export async function linksOf(ctx, url, opts) {
  const { page, status, type } = await open(ctx, url, opts);
  try { return { status, url: page.url(), links: status < 400 && /html/i.test(type) ? await page.$$eval('a[href]', a => a.map(x => x.href)) : [] }; }
  finally { await page.close().catch(() => {}); }
}

export async function printPage(ctx, url, opts) {
  const { page, status, type } = await open(ctx, url, opts);
  try {
    if (status >= 400) return { status, url: page.url() };
    if (type && !/html/i.test(type)) return { status, url: page.url(), skip: 'not a web page' };
    if (opts.screen) await page.emulateMedia({ media: 'screen' });
    await page.addStyleTag({ content: `${[...COOKIE_BOXES, ...opts.hide].join(',')}{display:none!important}` }).catch(() => {}); // refused by some sites' security policy
    // Scroll once, so images that load on sight are there.
    await page.evaluate(async () => {
      document.querySelectorAll('img[loading=lazy]').forEach(i => { i.loading = 'eager'; });
      for (let y = 0, n = 0; y < document.documentElement.scrollHeight && n < 60; y += innerHeight, n++) { scrollTo(0, y); await new Promise(r => setTimeout(r, 40)); }
      scrollTo(0, 0);
      await Promise.race([Promise.all([...document.images].filter(i => !i.complete).map(i => new Promise(r => { i.onload = i.onerror = r; }))), new Promise(r => setTimeout(r, 5000))]);
    }).catch(() => {});
    const title = (await page.title()).replace(/\s+/g, ' ').trim();
    return { status, url: page.url(), title, pdf: await page.pdf(opts.pdf) };
  } finally { await page.close().catch(() => {}); }
}

export async function printHtml(browser, html, pdf) {
  const page = await browser.newPage();
  try { await page.setContent(html); return await page.pdf(pdf); } finally { await page.close(); }
}
