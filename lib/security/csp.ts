// Per-request Content-Security-Policy with a nonce (see the Next.js CSP guide in
// node_modules/next/dist/docs/01-app/02-guides/content-security-policy.md).
// Scripts run only when they come from this site and carry the request's nonce,
// so injected markup cannot execute JavaScript even if it reached the page.

import { CLIP_HOSTS } from "../clips.ts";

export function createNonce() {
  return Buffer.from(crypto.randomUUID()).toString("base64");
}

/** The browser talks to this site and, for sign-in and sync, to the Supabase project. */
function supabaseOrigins(supabaseUrl: string | undefined) {
  if (!supabaseUrl) return [];
  try {
    const url = new URL(supabaseUrl);
    return [url.origin, `${url.protocol === "https:" ? "wss:" : "ws:"}//${url.host}`];
  } catch {
    return [];
  }
}

export function buildContentSecurityPolicy(nonce: string, { isDev, supabaseUrl }: { isDev: boolean; supabaseUrl?: string }) {
  const directives = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDev ? " 'unsafe-eval'" : ""}`,
    // React style attributes (progress bars, animation delays) need inline styles; styles cannot run code.
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    `media-src 'self' ${CLIP_HOSTS.join(" ")}`,
    "font-src 'self'",
    `connect-src ${["'self'", ...supabaseOrigins(supabaseUrl), ...(isDev ? ["ws:"] : [])].join(" ")}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...(isDev ? [] : ["upgrade-insecure-requests"]),
  ];
  return directives.join("; ");
}

/** Request headers the page renders with: Next.js reads the nonce from the CSP header. */
export function withSecurityHeaders(headers: Headers, nonce: string, csp: string) {
  const next = new Headers(headers);
  next.set("x-nonce", nonce);
  next.set("Content-Security-Policy", csp);
  return next;
}
