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

export function validateRequestSize(request, maxBytes = 1024 * 1024) {
  const contentLength = request.headers.get("Content-Length");

  if (contentLength === null) {
    return true;
  }

  const size = Number(contentLength);

  if (!Number.isSafeInteger(size) || size < 0) {
    return false;
  }

  return size <= maxBytes;
}
