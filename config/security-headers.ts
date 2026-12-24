/** The only place where security headers are defined: used by the preview server and the hosted site. */
export const securityHeaders: Record<string, string> = {
  'Content-Security-Policy': [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self'",
    "img-src 'self' data:",
    "connect-src 'self'",
    "worker-src 'self'",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'none'",
    "frame-ancestors 'none'",
  ].join('; '),
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
};

/** Headers for single files, on top of the ones above. */
export const pathHeaders: Record<string, Record<string, string>> = {
  // The browser must see a new version of the service worker at once.
  '/sw.js': { 'Cache-Control': 'no-cache' },
};

/** Cloudflare reads response headers from a file named `_headers`. */
export function cloudflareHeadersFile(): string {
  const block = (path: string, headers: Record<string, string>) => [
    path,
    ...Object.entries(headers).map(([name, value]) => `  ${name}: ${value}`),
  ];
  const single = Object.entries(pathHeaders).flatMap(([path, headers]) => block(path, headers));
  return [...block('/*', securityHeaders), ...single, ''].join('\n');
}
