// Shared security <meta> tags. Insert immediately after <meta charset> on every HTML page.
// Keep the policy in sync with SECURITY.md. 'unsafe-inline' is required because almost
// every page has inline <script> and <style> (and the chat widget injects a style tag).
export const SECURITY_CSP = "default-src 'self'; base-uri 'self'; object-src 'none'; form-action 'self' https://formsubmit.co; script-src 'self' 'unsafe-inline' https://blitz-analytics.andres-491.workers.dev https://cdn.jsdelivr.net https://static.cloudflareinsights.com; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data: blob: https://server.arcgisonline.com; connect-src 'self' https://blitz-analytics.andres-491.workers.dev https://api.coingecko.com https://api.coinbase.com https://dolarapi.com https://*.dolarapi.com https://gamma-api.polymarket.com https://formsubmit.co https://api.github.com https://ipapi.co https://www.datos.gov.co https://www.googleapis.com https://cdn.jsdelivr.net https://cloudflareinsights.com; frame-src https://realwealth-portfolio.vercel.app; worker-src 'self' blob:; upgrade-insecure-requests";

export const SECURITY_META_HTML = `<meta http-equiv="Content-Security-Policy" content="${SECURITY_CSP}">
<meta name="referrer" content="strict-origin-when-cross-origin">`;
