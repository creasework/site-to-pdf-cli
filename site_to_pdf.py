#!/usr/bin/env python3
"""Minimal zero-dependency Python CLI to capture any URL or HTML as a clean PDF or screenshot via Shotmint."""
import argparse
import json
import os
import sys
import urllib.error
import urllib.request

BASE = "https://shotmint.creasework.com"


def get_free_key():
    req = urllib.request.Request(f"{BASE}/v1/keys/free", method="POST", data=b"{}", headers={"Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=20) as r:
        return json.load(r)["api_key"]


def render(api_key, endpoint, payload, out_path):
    req = urllib.request.Request(
        f"{BASE}{endpoint}",
        method="POST",
        data=json.dumps(payload).encode("utf-8"),
        headers={"Content-Type": "application/json", "X-API-Key": api_key},
    )
    try:
        with urllib.request.urlopen(req, timeout=90) as r:
            data = r.read()
    except urllib.error.HTTPError as e:
        sys.exit(f"API error {e.code}: {e.read().decode('utf-8', errors='replace')[:300]}")
    with open(out_path, "wb") as f:
        f.write(data)
    print(f"Saved {out_path} ({len(data):,} bytes)")


def main():
    ap = argparse.ArgumentParser(description="Convert any web page to clean PDF or PNG via Shotmint (zero dependencies).")
    ap.add_argument("url", help="Public URL to capture (e.g. https://docs.example.com)")
    ap.add_argument("-o", "--out", default="output.pdf", help="Output file path (.pdf or .png)")
    ap.add_argument("--key", default=os.environ.get("SHOTMINT_API_KEY", ""), help="Shotmint API key (auto-creates a free key if omitted)")
    ap.add_argument("--format", choices=["pdf", "png"], default=None, help="Output format (inferred from --out extension)")
    ap.add_argument("--full-page", action="store_true", help="Capture full scrollable page (PNG mode)")
    args = ap.parse_args()

    fmt = args.format or ("png" if args.out.lower().endswith(".png") else "pdf")
    key = args.key or get_free_key()
    if not args.key:
        print(f"Created temporary free key (15 credits/month): {key}")
    if fmt == "pdf":
        render(key, "/v1/pdf", {"url": args.url, "format": "A4", "print_background": True}, args.out)
    else:
        render(key, "/v1/screenshot", {"url": args.url, "full_page": args.full_page, "format": "png"}, args.out)


if __name__ == "__main__":
    main()
