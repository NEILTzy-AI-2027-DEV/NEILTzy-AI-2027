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

import { validateRequestSize } from "../src/middleware/security.js";

test("request size validation rejects oversized declared bodies", async () => {
  const request = new Request("https://example.test/api/chat", {
    method: "POST",
    headers: { "Content-Length": "2048" },
    body: "x"
  });
  assert.equal(await validateRequestSize(request, 1024), false);
});

test("request size validation counts streamed bodies without consuming the original", async () => {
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

  assert.equal(await validateRequestSize(request, 10), false);
  assert.equal(await request.text(), payload);
});

test("request size validation accepts a streamed body within the limit", async () => {
  const request = new Request("https://example.test/api/chat", {
    method: "POST",
    body: "small payload"
  });
  assert.equal(await validateRequestSize(request, 100), true);
});
