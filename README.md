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

## Programmatic SDKs & MCP
- Official Node.js & Python SDKs: [`creasework/shotmint-sdk`](https://github.com/creasework/shotmint-sdk)
- n8n Community Node: [`creasework/n8n-nodes-shotmint`](https://github.com/creasework/n8n-nodes-shotmint)
- MCP Server (`51` tools for Claude, Cursor, Windsurf): https://shotmint.creasework.com/mcp-server

## License
MIT © [Creasework](https://creasework.com)
