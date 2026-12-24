# site-to-pdf

Turn a whole website into one PDF. It runs on your computer, it is free, and nothing is sent anywhere.

```bash
npx @creasework/site-to-pdf https://docs.example.com
```

![The table of contents and a captured page](https://raw.githubusercontent.com/creasework/site-to-pdf/main/example.png)

You get a single file with:

- every page of the site, found through its sitemap or by following its links;
- a clickable table of contents, bookmarks and page numbers;
- links that work inside the file: a link to another captured page jumps to it, down to the right section;
- one copy of each page: older versions and translations of the same pages are left out unless you ask for them.

You need [Node.js](https://nodejs.org) 20 or later, and Google Chrome or Microsoft Edge. Without either, run `npx playwright-core install chromium` once.

## Examples

```bash
# Only one part of a site
npx @creasework/site-to-pdf https://example.com/guide/ -o guide.pdf

# See which pages would be captured, without capturing them
npx @creasework/site-to-pdf https://example.com --list

# Leave out the blog, take up to 500 pages, print on Letter paper
npx @creasework/site-to-pdf https://example.com --exclude /blog/ --max 500 --format Letter

# A site behind a login: send your own header or cookie, to that site only
npx @creasework/site-to-pdf https://wiki.example.com --header "Cookie: session=..."

# Remove a sidebar, and give slow pages two more seconds
npx @creasework/site-to-pdf https://example.com --hide ".sidebar" --wait 2000
```

## Options

| Option | What it does |
| --- | --- |
| `-o, --output FILE` | File to write. Default: the site's name |
| `-l, --list` | Print the addresses that would be captured, and stop |
| `-m, --max N` | Most pages to capture. Default: 200 |
| `--include TEXT`, `--exclude TEXT` | Keep or leave out addresses with this text. `*` matches anything. Repeatable |
| `--format NAME`, `--landscape` | Paper size and direction. Default: A4, upright |
| `--screen` | The look of the screen instead of the site's print style |
| `--hide SELECTOR` | Hide an element. Repeatable |
| `--wait MS` | Extra time before each page is printed |
| `--header "K: V"` | Send a header to the site. Repeatable |
| `--concurrency N`, `--delay MS` | Pages opened at the same time (default 3), and a pause before each one |
| `--no-contents`, `--no-numbers` | No table of contents, no page numbers |
| `--all-versions` | Keep other versions and languages of the same pages |
| `--no-sitemap` | Follow links even if the site has a sitemap |
| `--ignore-robots` | Also capture what `robots.txt` refuses. For your own sites |

## From JavaScript

```js
import { writeFile } from 'node:fs/promises';
import { siteToPdf } from '@creasework/site-to-pdf';

const { bytes, captured, failed } = await siteToPdf('https://docs.example.com', { max: 50 });
await writeFile('docs.pdf', bytes);
```

The other options have the names used in [`src/index.js`](src/index.js).

## Limits

- Some sites refuse automated visits. Read the Docs is one. The tool says so and stops; it does not try to get around it.
- The whole file is put together in memory. A few hundred pages are fine; for thousands, capture one section at a time.
- Capture sites you own or are allowed to copy. The content stays the property of its authors.

## Without a terminal

[Shotmint](https://shotmint.creasework.com/entire-website-to-pdf?ref=github) does the same job in the browser. You can try a few pages for free, then it is a single payment: €3 up to 50 pages, €7 up to 300. We make both.

## License

MIT © [Creasework](https://creasework.com)
