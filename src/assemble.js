// Puts the printed pages in one PDF: contents, bookmarks, page numbers, and links that jump inside the file.
import { PDFDocument, PDFName, PDFDict, PDFArray, PDFString, PDFHexString, PDFNumber, PDFNull, StandardFonts, rgb } from 'pdf-lib';
import { key } from './urls.js';

const N = s => PDFName.of(s);
const text = o => (o instanceof PDFString || o instanceof PDFHexString ? o.decodeText() : o instanceof PDFName ? o.decodeText() : null);

/** Chrome's named targets for "#section" links: name -> [page index, x, y]. They live in the source file only, so they are read before copying. */
function namedTargets(doc) {
  const out = new Map(), pages = doc.getPages().map(p => p.ref.toString());
  const add = (name, v) => {
    if (v instanceof PDFDict) v = v.lookup(N('D'));
    if (!(v instanceof PDFArray)) return;
    const i = pages.indexOf(String(v.get(0))), num = k => (v.lookup(k) instanceof PDFNumber ? v.lookup(k).asNumber() : null);
    if (i >= 0) out.set(name, [i, num(2), num(3)]);
  };
  const flat = doc.catalog.lookup(N('Dests'));
  if (flat instanceof PDFDict) for (const [k] of flat.entries()) add(k.decodeText(), flat.lookup(k));
  const walk = (node, depth) => {
    if (!(node instanceof PDFDict) || depth > 20) return;
    const names = node.lookup(N('Names')), kids = node.lookup(N('Kids'));
    if (names instanceof PDFArray) for (let i = 0; i + 1 < names.size(); i += 2) add(text(names.lookup(i)), names.lookup(i + 1));
    if (kids instanceof PDFArray) for (let i = 0; i < kids.size(); i++) walk(kids.lookup(i), depth + 1);
  };
  const names = doc.catalog.lookup(N('Names'));
  if (names instanceof PDFDict) walk(names.lookup(N('Dests')), 0);
  return out;
}

/** parts: [{ url, aliases, title, pdf }]. front: the contents as a PDF, or null. */
export async function assemble({ parts, front, title, numbers }) {
  const out = await PDFDocument.create(), at = new Map(), all = [];
  for (const part of [...(front ? [{ pdf: front, front: true }] : []), ...parts]) {
    const src = await PDFDocument.load(part.pdf, { updateMetadata: false }), targets = namedTargets(src);
    const pages = await out.copyPages(src, src.getPageIndices()), first = out.getPageCount();
    pages.forEach(p => out.addPage(p));
    const item = { ...part, pdf: null, first, pages, targets }; all.push(item);
    if (!part.front) for (const u of [part.url, ...(part.aliases || [])]) if (!at.has(key(u))) at.set(key(u), item);
  }
  const ctx = out.context;
  const target = (item, name) => { const t = name && item.targets.get(name); return ctx.obj(t ? [item.pages[t[0]].ref, N('XYZ'), t[1] ?? PDFNull, t[2] ?? PDFNull, PDFNull] : [item.pages[0].ref, N('Fit')]); };
  let inside = 0;
  for (const item of all) for (const page of item.pages) {
    const annots = page.node.lookup(N('Annots')); if (!(annots instanceof PDFArray)) continue;
    for (let i = 0; i < annots.size(); i++) {
      const a = annots.lookup(i); if (!(a instanceof PDFDict)) continue;
      const dest = a.lookup(N('Dest')), act = a.lookup(N('A'));
      if (text(dest) !== null) { a.set(N('Dest'), target(item, text(dest))); continue; }
      const uri = act instanceof PDFDict && String(act.lookup(N('S'))) === '/URI' ? text(act.lookup(N('URI'))) : null; if (!uri) continue;
      let k, hash; try { k = key(uri); hash = decodeURIComponent(new URL(uri).hash.slice(1)); } catch { continue; }
      const to = at.get(k); if (!to) continue;
      a.delete(N('A')); a.set(N('Dest'), target(to, hash)); inside++;
    }
  }
  // Bookmarks
  const marks = [...(front ? [{ title: 'Contents', item: all[0] }] : []), ...all.filter(x => !x.front).map(item => ({ title: item.title || item.url, item }))];
  const root = ctx.nextRef(), refs = marks.map(() => ctx.nextRef());
  marks.forEach((m, i) => ctx.assign(refs[i], ctx.obj({ Title: PDFHexString.fromText(m.title), Parent: root, Dest: [m.item.pages[0].ref, 'Fit'], ...(i ? { Prev: refs[i - 1] } : {}), ...(i < refs.length - 1 ? { Next: refs[i + 1] } : {}) })));
  ctx.assign(root, ctx.obj({ Type: 'Outlines', First: refs[0], Last: refs.at(-1), Count: refs.length }));
  out.catalog.set(N('Outlines'), root); out.catalog.set(N('PageMode'), N('UseOutlines'));
  if (numbers) {
    const font = await out.embedFont(StandardFonts.Helvetica);
    out.getPages().forEach((p, i) => { const s = String(i + 1); p.drawText(s, { x: (p.getWidth() - font.widthOfTextAtSize(s, 8)) / 2, y: 14, size: 8, font, color: rgb(0.4, 0.4, 0.4) }); });
  }
  out.setTitle(title); out.setProducer('site-to-pdf'); out.setCreator('site-to-pdf (https://github.com/creasework/site-to-pdf)');
  return { bytes: await out.save(), pages: out.getPageCount(), inside };
}
export const countPages = async pdf => (await PDFDocument.load(pdf, { updateMetadata: false })).getPageCount();
