import assert from "node:assert/strict";
import test from "node:test";
import { buildContentSecurityPolicy, createNonce, withSecurityHeaders } from "../lib/security/csp.ts";

test("production policy only runs scripts carrying the request nonce", () => {
  const csp = buildContentSecurityPolicy("abc123", { isDev: false, supabaseUrl: "https://project.supabase.co" });
  assert.match(csp, /script-src 'self' 'nonce-abc123' 'strict-dynamic'(;|$)/);
  assert.doesNotMatch(csp, /unsafe-eval/);
  assert.match(csp, /connect-src 'self' https:\/\/project\.supabase\.co wss:\/\/project\.supabase\.co/);
  assert.match(csp, /img-src 'self' data: blob:;/);
  assert.match(csp, /media-src 'self' https:\/\/d8j0ntlcm91z4\.cloudfront\.net https:\/\/d2ol7oe51mr4n9\.cloudfront\.net;/);
  for (const directive of ["object-src 'none'", "frame-ancestors 'none'", "base-uri 'self'", "form-action 'self'", "upgrade-insecure-requests"]) assert.ok(csp.includes(directive), directive);
});

test("development allows the tooling Next.js needs", () => {
  const csp = buildContentSecurityPolicy("n", { isDev: true });
  assert.match(csp, /'unsafe-eval'/);
  assert.doesNotMatch(csp, /upgrade-insecure-requests/);
  assert.equal(buildContentSecurityPolicy("n", { isDev: false, supabaseUrl: "not a url" }).includes("connect-src 'self';"), true);
});

test("each request gets a fresh nonce passed to rendering", () => {
  assert.notEqual(createNonce(), createNonce());
  const headers = withSecurityHeaders(new Headers({ cookie: "a=1" }), "n1", "policy");
  assert.equal(headers.get("x-nonce"), "n1");
  assert.equal(headers.get("content-security-policy"), "policy");
  assert.equal(headers.get("cookie"), "a=1");
});
