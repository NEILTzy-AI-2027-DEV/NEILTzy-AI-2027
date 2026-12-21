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

// Enforce a byte limit even when Content-Length is absent or untrusted.
// Inspect a clone so the route handler can still read the original body.
export async function validateRequestSize(request, maxBytes = 1024 * 1024) {
  const contentLength = request.headers.get("Content-Length");

  if (contentLength !== null) {
    if (!/^\d+$/.test(contentLength.trim())) return false;
    const size = Number(contentLength);
    if (!Number.isSafeInteger(size) || size < 0 || size > maxBytes) return false;
  }

  if (!request.body) return true;

  let reader;
  try {
    const clone = request.clone();
    if (!clone.body) return true;
    reader = clone.body.getReader();
    let total = 0;

    while (true) {
      const { done, value } = await reader.read();
      if (done) return true;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel("Request body exceeds configured limit");
        return false;
      }
    }
  } catch (error) {
    console.error("Request size validation failed:", error);
    return false;
  } finally {
    if (reader) {
      try { reader.releaseLock(); } catch (_) {}
    }
  }
}
