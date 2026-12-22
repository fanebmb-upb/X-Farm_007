import assert from "node:assert/strict";
import test from "node:test";
import { isPublicRoute, parseEmailOtpType, safeNextPath } from "../lib/supabase/auth-redirect.ts";

test("safeNextPath keeps same-origin paths and rejects off-site redirects", () => {
  assert.equal(safeNextPath("/plants?id=1"), "/plants?id=1");
  assert.equal(safeNextPath(null), "/farm");
  assert.equal(safeNextPath("https://evil.example"), "/farm");
  assert.equal(safeNextPath("//evil.example"), "/farm");
  assert.equal(safeNextPath("/\\evil.example"), "/farm");
});

test("parseEmailOtpType accepts Supabase email link types only", () => {
  assert.equal(parseEmailOtpType("email"), "email");
  assert.equal(parseEmailOtpType("recovery"), "recovery");
  assert.equal(parseEmailOtpType("sms"), null);
  assert.equal(parseEmailOtpType(null), null);
});

test("isPublicRoute opens the demo dashboard but keeps sync and the assistant private", () => {
  for (const path of ["/", "/farm", "/hardware", "/login", "/auth/confirm", "/auth/callback", "/api/weather/forecast", "/api/crops"]) assert.equal(isPublicRoute(path), true, path);
  for (const path of ["/api/assistant", "/api/simulation/sync", "/settings", "/loginx"]) assert.equal(isPublicRoute(path), false, path);
});
