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

import { limitRequestBody } from "../src/middleware/security.js";

test("request body limiter rejects oversized declared bodies", async () => {
  const request = new Request("https://example.test/api/chat", {
    method: "POST",
    headers: { "Content-Length": "2048" },
    body: "x"
  });
  assert.equal(await limitRequestBody(request, 1024), null);
});

test("request body limiter rejects oversized streamed bodies", async () => {
  const payload = "abcdefghijklmnop";
  const stream = new ReadableStream({
    start(controller) {
      controller.enqueue(new TextEncoder().encode(payload.slice(0, 8)));
      controller.enqueue(new TextEncoder().encode(payload.slice(8)));
      controller.close();
    }
  });
  const request = new Request("https://example.test/api/chat", {
    method: "POST",
    body: stream,
    duplex: "half"
  });

  assert.equal(await limitRequestBody(request, 10), null);
});

test("request body limiter preserves an in-limit body for the route handler", async () => {
  const request = new Request("https://example.test/api/chat", {
    method: "POST",
    body: "small payload"
  });
  const bounded = await limitRequestBody(request, 100);

  assert.ok(bounded instanceof Request);
  assert.equal(await bounded.text(), "small payload");
});
