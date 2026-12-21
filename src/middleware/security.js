export function securityHeaders(response, request) {
  const headers = new Headers(response.headers);

  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("X-Frame-Options", "DENY");
  headers.set("X-Permitted-Cross-Domain-Policies", "none");
  headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  headers.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains");

  // API responses may contain private account, session, or conversation data.
  // Never allow shared/browser caches to store them.
  if (request) {
    const pathname = new URL(request.url).pathname;
    if (pathname === "/api" || pathname.startsWith("/api/")) {
      headers.set("Cache-Control", "no-store, private, max-age=0");
      headers.set("Pragma", "no-cache");
      headers.set("Expires", "0");
    }
  }

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers
  });
}

// Read at most maxBytes from the incoming stream, then rebuild the Request
// with the bounded bytes. This avoids trusting Content-Length or tee-buffering
// an unconsumed clone while preserving the original headers and route metadata.
export async function limitRequestBody(request, maxBytes = 1024 * 1024) {
  const contentLength = request.headers.get("Content-Length");
  if (contentLength !== null) {
    if (!/^\d+$/.test(contentLength.trim())) return null;
    const declaredSize = Number(contentLength);
    if (!Number.isSafeInteger(declaredSize) || declaredSize < 0 || declaredSize > maxBytes) {
      return null;
    }
  }

  if (!request.body) return request;

  const reader = request.body.getReader();
  const chunks = [];
  let total = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel("Request body exceeds configured limit");
        return null;
      }
      chunks.push(value);
    }
  } catch (error) {
    console.error("Request body stream could not be validated:", error);
    return null;
  } finally {
    try { reader.releaseLock(); } catch (_) {}
  }

  const boundedBody = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    boundedBody.set(chunk, offset);
    offset += chunk.byteLength;
  }

  const headers = new Headers(request.headers);
  headers.delete("Content-Length");

  try {
    return new Request(request, { headers, body: boundedBody });
  } catch (error) {
    console.error("Bounded request reconstruction failed:", error);
    return null;
  }
}
