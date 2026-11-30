# Security on andresblitz.com

This document describes the protections in the site repo, what already exists at the Cloudflare edge, and a ready list of Cloudflare settings that still need approval before anyone changes them. DNS, nameservers, and Cloudflare settings are owned by other agents; this file does not authorize those changes.

The public security contact is [blitz@mail.grokbot.com](mailto:blitz@mail.grokbot.com). See [/.well-known/security.txt](https://andresblitz.com/.well-known/security.txt).

## RSA-2048 rumors, and what actually matters here

From time to time there are rumors that RSA-2048 (the encryption used by many HTTPS certificates) has been broken. As of 29 November 2026 there is **no public, practical break** of RSA-2048. Agencies still treat it as acceptable for now, with a planned migration toward post-quantum algorithms over the coming years.

For this site, visitors are not relying on an RSA-2048 certificate in any case:

- The certificate Cloudflare presents to browsers is **ECDSA P-256** (256-bit elliptic curve), issued by Let’s Encrypt (`YE1`), valid 11 November 2026 to 9 February 2027, covering `andresblitz.com` and `*.andresblitz.com`. The signature algorithm is `ecdsa-with-SHA384`. The chain goes Let’s Encrypt YE1 → ISRG Root X2 → ISRG Root X1.
- A TLS 1.2 handshake that asked only for RSA-certificate ciphers was refused. That matches Cloudflare’s Universal SSL on the free plan, which issues **ECDSA** certificates (RSA Universal certificates are a paid-plan option).
- Modern clients already negotiate **TLS 1.3** with cipher `TLS_AES_256_GCM_SHA384` and the hybrid post-quantum key agreement **X25519MLKEM768** (X25519 plus ML-KEM-768). Cloudflare enables this hybrid key exchange for browsers by default; OpenSSL 3.5+ on this audit also selected it.
- TLS 1.0 and TLS 1.1 are refused (server handshake-failure alert). TLS 1.2 still works (`ECDHE-ECDSA-CHACHA20-POLY1305`) for older clients. HTTP/2 is served; HTTP/3 is advertised via `alt-svc`.
- GitHub Pages (the origin behind Cloudflare) has its own certificate on the Cloudflare-to-origin hop. Visitors never see that certificate. What they see is the Cloudflare edge certificate above.

What actually reduces risk, in order: keep TLS 1.2 as the minimum and TLS 1.3 on (already true); keep an ECDSA (or later PQC) edge certificate (already true); add security headers so the browser will not mix insecure content, guess MIME types, or leak referrers; then, with approval, turn on HSTS, CAA, and DNSSEC at Cloudflare.

## What was added in the repo

GitHub Pages cannot send custom HTTP security headers (`_headers` and `.htaccess` are ignored). The practical repo-side controls are HTML `<meta>` tags, `security.txt`, and link hygiene.

### Content-Security-Policy (meta)

Every HTML page now has a `Content-Security-Policy` meta tag immediately after the charset declaration. The same string lives in [`scripts/lib/security-meta.mjs`](scripts/lib/security-meta.mjs) so the Bitcoin extra-page baker and `scripts/build-ai.mjs` will not wipe it on the next scheduled bake.

The policy allows only:

| Directive | Allowed | Why |
|-----------|---------|-----|
| `default-src` / `base-uri` | `'self'` | Pages and the `<base>` URL must stay on this origin |
| `object-src` | `'none'` | No Flash / plugins |
| `script-src` | `'self' 'unsafe-inline'` plus the analytics worker, jsDelivr, and Cloudflare Insights | Tracker (`/t.js`) and chat (`/chat.js`) load from `blitz-analytics.andres-491.workers.dev`; Chart.js and the optional Three.js 3D view on `/bitcoin/` load from `cdn.jsdelivr.net`; Cloudflare injects `static.cloudflareinsights.com/beacon.min.js` at the edge when Web Analytics is on |
| `style-src` | `'self' 'unsafe-inline'` plus Google Fonts CSS | Almost every page has an inline `<style>`; the chat widget also injects one |
| `font-src` | `'self'`, `fonts.gstatic.com`, `data:` | Google Fonts files |
| `img-src` | `'self' data: blob:` plus `server.arcgisonline.com` | Esri / ArcGIS tiles on `/70/` and `/70/en/` |
| `connect-src` | `'self'` plus the APIs listed below | Live fetches used by the pages (not the bake scripts, which run on GitHub Actions) |
| `frame-src` | `https://realwealth-portfolio.vercel.app` | The live portfolio embed on `/projects/realwealth-portfolio/` |
| `form-action` | `'self'` and `https://formsubmit.co` | The employment form on `/70/` |
| `worker-src` | `'self' blob:` | Three.js may start a blob worker for the 3D chart |
| `upgrade-insecure-requests` | (flag) | Any leftover `http://` subresource would be upgraded to HTTPS |

`connect-src` hosts that pages actually call at runtime: the analytics worker, `api.coingecko.com`, `api.coinbase.com`, `dolarapi.com` and `*.dolarapi.com`, `gamma-api.polymarket.com`, `formsubmit.co`, `api.github.com`, `ipapi.co`, `www.datos.gov.co`, `www.googleapis.com` (PageSpeed on the private dashboard), `cdn.jsdelivr.net` (source maps / module loads), and `cloudflareinsights.com` (Cloudflare Web Analytics beacons; automatic injection also posts to this origin’s `/cdn-cgi/rum`, which is already covered by `'self'`).

**`'unsafe-inline'` is required** for `script-src` and `style-src`. Nearly every page has several inline scripts (JSON-LD, trackers, calculators) and many have inline style blocks. A strict nonce or hash policy would mean rewriting all of those, which this change does not do. The policy still blocks unexpected third-party scripts, plugins, and unexpected network destinations.

A meta CSP **cannot** set `frame-ancestors` (that only works as a real HTTP header). The Cloudflare list below adds `frame-ancestors 'self'` and `X-Frame-Options: SAMEORIGIN` once approved.

### Referrer-Policy (meta)

Pages that were missing it now send `<meta name="referrer" content="strict-origin-when-cross-origin">`. The homepage and project pages already had this. Same-origin navigations still send the full URL; cross-origin requests send only the origin (`https://andresblitz.com`), not the path.

### `/.well-known/security.txt`

Updated in place (it already existed):

- `Contact: mailto:blitz@mail.grokbot.com`
- `Preferred-Languages: en, es`
- `Expires: 2027-11-29T00:00:00.000Z`
- `Canonical: https://andresblitz.com/.well-known/security.txt`

### Other hygiene already in good shape

- Every `target="_blank"` link already had `rel="noopener"` (and usually `noreferrer` or `nofollow` where intended). No change needed.
- Chart.js on `/dashboard/` already had Subresource Integrity (`integrity` + `crossorigin="anonymous"`). Three.js is loaded through an import map, which has no widely supported SRI field; it is still limited to `cdn.jsdelivr.net` by CSP.
- There were no live `http://` subresource links to upgrade (only XML namespaces such as `http://www.w3.org/2000/svg`, which must stay `http`).
- `www.andresblitz.com` already 301-redirects to `https://andresblitz.com/`. Plain `http://` also 301-redirects to HTTPS (verified by connecting to the Cloudflare anycast address).

## Audit snapshot (29 November 2026, PT)

Response headers on `https://andresblitz.com/` (and `/70/`, `/tasa-bcv/`, `/bitcoin/`, `/projects/blitz-analytics/`, `/AGENTS.md`) **before** this change, and still the case for real HTTP headers until Cloudflare settings are approved:

Present: `content-type`, `cache-control: max-age=600`, `server: cloudflare`, `cf-ray`, GitHub Pages / Fastly cache headers, `access-control-allow-origin: *` (from GitHub Pages), `report-to` / `nel` (Cloudflare), `alt-svc: h3=":443"`.

**Missing:** `Strict-Transport-Security`, `Content-Security-Policy` (header), `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy` (header), `Permissions-Policy`, `Cross-Origin-Opener-Policy`.

DNS (via Cloudflare DNS over HTTPS):

- Nameservers: `megan.ns.cloudflare.com`, `uriah.ns.cloudflare.com`.
- Apex and `www` resolve to Cloudflare anycast IPv4/IPv6 (proxied).
- No CAA records.
- No `DS` or `DNSKEY` (DNSSEC is off). Enabling it at Cloudflare also requires a DS record at the registrar (Squarespace).
- No other common subdomains (`api`, `mail`, `analytics`, `dashboard`, …) currently have A or CNAME records, so `includeSubDomains` on HSTS is reasonable. Recheck before turning on HSTS preload.
- The domain is **not** on the HSTS preload list.

## Cloudflare change list (awaiting approval)

Do **not** apply these until Andrés (or the agents who own DNS / Cloudflare) approves them. Do not change nameservers or existing DNS record targets. The site is on the Cloudflare **free** plan. Transform Rules are available on free (10 active rules); one rule can set several response headers and counts as one rule.

### Already appears to be true (confirm in the dashboard, do not loosen)

1. **SSL/TLS → Overview:** Always Use HTTPS = On. (HTTP already 301s to HTTPS.)
2. **SSL/TLS → Edge Certificates:** Minimum TLS Version = **1.2**. TLS 1.3 = On. (1.0 and 1.1 are already refused.)
3. **SSL/TLS → Overview:** encryption mode should be **Full (strict)** so Cloudflare only talks to GitHub Pages over a valid certificate. Do not use Flexible SSL.

### Set these (approved change needed)

4. **SSL/TLS → Edge Certificates → HTTP Strict Transport Security (HSTS):** Enable.
   - Max Age: **12 months** (`31536000`)
   - Apply to subdomains (`includeSubDomains`): **On** (apex and `www` are HTTPS; no other HTTP subdomains were found)
   - Preload: **Off** for now (optional later, after HSTS has been live and checked)
   - No-Sniff Header: **On** (sends `X-Content-Type-Options: nosniff` — if you enable this here, do not also set `nosniff` in a Transform Rule)

   Use this official HSTS panel, not a Transform Rule, so the acknowledgement dialog is on the record.

5. **Rules → Transform Rules → Modify Response Header:** one rule, all traffic (`true`), that **sets** (overwrites) these headers:

   | Header | Value |
   |--------|--------|
   | `X-Content-Type-Options` | `nosniff` (skip this row if No-Sniff is already on in the HSTS panel) |
   | `X-Frame-Options` | `SAMEORIGIN` |
   | `Referrer-Policy` | `strict-origin-when-cross-origin` |
   | `Permissions-Policy` | `camera=(), microphone=(), geolocation=(), payment=(), usb=()` |
   | `Cross-Origin-Opener-Policy` | `same-origin` |
   | `Content-Security-Policy` | The same policy as in `scripts/lib/security-meta.mjs`, **plus** `frame-ancestors 'self'`. A header CSP can use `frame-ancestors`; the meta tag cannot. If both the meta and the header are present, keep the directives identical except for `frame-ancestors`, or the browser will enforce both and a mismatch can break pages. |

   Optional, same rule or a second one: **remove** `Access-Control-Allow-Origin` (GitHub Pages sends `*` on every response). Nothing on the public site needs that `*`. Skip this if a tool you rely on fetches pages cross-origin and would break.

6. **DNS → Records:** add CAA records so only Cloudflare’s partner CAs may issue certificates for this domain ([current list](https://developers.cloudflare.com/ssl/reference/certificate-authorities/)):

   ```
   andresblitz.com.  300  IN  CAA  0 issue "letsencrypt.org"
   andresblitz.com.  300  IN  CAA  0 issue "pki.goog; cansignhttpexchanges=yes"
   andresblitz.com.  300  IN  CAA  0 issue "ssl.com"
   andresblitz.com.  300  IN  CAA  0 issuewild "letsencrypt.org"
   andresblitz.com.  300  IN  CAA  0 issuewild "pki.goog; cansignhttpexchanges=yes"
   andresblitz.com.  300  IN  CAA  0 issuewild "ssl.com"
   ```

   If any CAA records are added, Cloudflare will also keep its own partner CA records in place for Universal SSL. Do not add CAA that omits Let’s Encrypt, Google Trust Services (`pki.goog`), or SSL.com, or certificate renewal can fail. Sectigo is only used for backup certificates; include `sectigo.com` issue and issuewild as well if Cloudflare’s dashboard or docs say it is in use for this zone at the time you edit.

7. **DNS → Settings → DNSSEC:** Enable at Cloudflare, then add the DS record Cloudflare shows at **Squarespace** (the registrar). Until the DS is at the registrar, DNSSEC is not actually on. Do not change nameservers.

8. **Bot Fight Mode:** treat as **optional and risky** for this site. The public `/AGENTS.md` layer, the AI API worker, and `/agent-note` are meant to be reachable by well-behaved agents. Bot Fight Mode can challenge or block those clients. Prefer a targeted WAF or rate-limit rule over a blanket Bot Fight Mode toggle unless you have tested agent access afterwards.

### Later, optional

- HSTS **preload**: only after HSTS with `includeSubDomains` has been live, `https://www.andresblitz.com` still redirects cleanly, and no new HTTP-only subdomain is planned. Then submit the domain at [hstspreload.org](https://hstspreload.org/).
- A stricter CSP (nonces or hashes instead of `'unsafe-inline'`) would need a pass over every inline script and style.
- When email alerts go live, add the Google Apps Script `/exec` origin to `connect-src` before turning the widget on (`assets/alerts.js` currently has an empty `API`).

## Limitations

- GitHub Pages cannot emit HSTS, `X-Content-Type-Options`, `X-Frame-Options`, `Permissions-Policy`, or `Cross-Origin-Opener-Policy`. Those need Cloudflare (list above).
- A meta CSP is weaker than a header CSP: it cannot set `frame-ancestors`, and it is easier for a first-paint injector to race. It still helps as soon as the HTML is parsed, and it ships today without a Cloudflare change.
- `'unsafe-inline'` on scripts and styles is a real gap against some XSS. The policy still stops unexpected third-party code and unexpected destinations.
- This change does not alter DNS, nameservers, Workers, or Cloudflare settings.

## How to add these tags on a new page

After `<meta charset=…>`, insert the two tags exported as `SECURITY_META_HTML` from `scripts/lib/security-meta.mjs`. If a new third-party script, font, image host, frame, or API is added, update that module, this document, and every page (or accept that CSP will block it).
