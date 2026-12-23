# site-to-pdf-cli

Zero-dependency Python CLI to convert web pages, documentation sites, and articles into clean, print-ready A4 PDFs or full-page screenshots — powered by real headless Chromium via [Shotmint](https://shotmint.creasework.com).

## Quick Start (Single Page)

```bash
# Automatically requests a free API key (15 free renders/month) if SHOTMINT_API_KEY is not set
python3 site_to_pdf.py https://example.com -o example.pdf

# Full-page screenshot
python3 site_to_pdf.py https://example.com -o example.png --full-page
```

## Archiving an Entire Multi-Page Website to One Merged PDF (No Code)
If you want to crawl an entire documentation site, blog, or static site and merge all chapters/posts into one clean PDF with a Table of Contents (one-time payment, no subscription — free 5-page preview first):

- **Any Entire Website to PDF:** https://shotmint.creasework.com/entire-website-to-pdf *(FR: [Site web entier en PDF](https://shotmint.creasework.com/site-web-entier-en-pdf))*
- **Read the Docs / Sphinx / mdBook to PDF:** https://shotmint.creasework.com/read-the-docs-to-pdf
- **Documentation Site to PDF (No-Code):** https://shotmint.creasework.com/documentation-to-pdf-no-code
- **Blog to PDF Book (Substack, WordPress, Blogger):** https://shotmint.creasework.com/blog-to-pdf-book · [Substack to PDF](https://shotmint.creasework.com/substack-to-pdf) · [Blogger to PDF](https://shotmint.creasework.com/blogger-to-pdf)
- **Google Sites to PDF:** https://shotmint.creasework.com/google-sites-to-pdf

## Automate Recurring Site & Docs Archives

Need fresh PDFs, visual diffs, or tamper-evident legal captures every hour, day, week, or month without running the CLI in cron?

- **[Snapshot Watch](https://shotmint.creasework.com/snapshot-watch)** — managed recurring URL-to-PDF, full-page screenshots, and pixel visual-diff webhook alerts via [`/schedules`](https://shotmint.creasework.com/schedules) or `POST /v1/schedules`.
- **[ProofVault Compliance Archive](https://shotmint.creasework.com/compliance-archive)** — PNG + A4 PDF + served HTML + rendered DOM + HTTP/TLS headers + SHA-256 `manifest.json` + OpenSSL-verified **RFC 3161 timestamp** (`freetsa.org`) + public `/verify/:id` proof page *(technical capture, not a notary or eIDAS-qualified timestamp)*.

### Plans (EUR — 2 Months Free on Annual)

| Plan | Monthly *(FOUNDING20 × 3 mo)* | Annual | What you get |
| :--- | ---: | ---: | :--- |
| One-off Site Job | €3 / €7 | — | Single export (`≤50` pages `€3` · `51–300` pages `€7`, no account needed) |
| Starter | **€12/mo** *(reg. €15)* | €150/yr | 3,000 credits/mo · 3 scheduled snapshots · 51 MCP tools · 10 monitors |
| Pro *(Most Popular)* | **€31.20/mo** *(reg. €39)* | €390/yr | 15,000 credits/mo · 30 scheduled snapshots · **ProofVault RFC 3161 (12-mo retention)** · 50 monitors |
| Agency | **€103.20/mo** *(reg. €129)* | €1,290/yr | 75,000 credits/mo · 200 scheduled snapshots · **ProofVault RFC 3161 (36-mo retention)** · 200 monitors |

*One-time prepaid credit packs also available: €9 / 1,500 · €29 / 6,000 · €79 / 20,000 (never expire).*
**Plans (`FOUNDING20` -20% × 3 mo auto-applied):** [Starter €12/mo](https://shotmint.creasework.com/pricing?ref=github) · [**Pro €31.20/mo**](https://shotmint.creasework.com/pricing?ref=github) · [Agency €103.20/mo](https://shotmint.creasework.com/pricing?ref=github) · [All plans](https://shotmint.creasework.com/pricing?ref=github) · [51-tool OAuth 2.1 MCP server](https://shotmint.creasework.com/mcp-server).

## Programmatic SDKs & MCP
- Official Node.js & Python SDKs: [`creasework/shotmint-sdk`](https://github.com/creasework/shotmint-sdk)
- n8n Community Node: [`creasework/n8n-nodes-shotmint`](https://github.com/creasework/n8n-nodes-shotmint)
- MCP Server (`51` tools for Claude, Cursor, Windsurf): https://shotmint.creasework.com/mcp-server

## License
MIT © [Creasework](https://creasework.com)
