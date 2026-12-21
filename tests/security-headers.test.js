import test from "node:test";
import assert from "node:assert/strict";
import { securityHeaders } from "../src/middleware/security.js";

test("security headers are applied to API responses", async () => {
  const request = new Request("https://example.test/api/messages");
  const response = securityHeaders(new Response("private"), request);

  assert.equal(response.headers.get("X-Content-Type-Options"), "nosniff");
  assert.equal(response.headers.get("X-Frame-Options"), "DENY");
  assert.equal(response.headers.get("X-Permitted-Cross-Domain-Policies"), "none");
  assert.equal(response.headers.get("Cache-Control"), "no-store, private, max-age=0");
  assert.equal(response.headers.get("Pragma"), "no-cache");
  assert.equal(response.headers.get("Expires"), "0");
});

test("security headers do not force no-store on public static resources", async () => {
  const request = new Request("https://example.test/assets/app.js");
  const response = securityHeaders(new Response("public"), request);

  assert.equal(response.headers.get("Cache-Control"), null);
});
