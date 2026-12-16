
export function securityHeaders(response) {
  const headers = new Headers(response.headers);

  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("X-Frame-Options", "DENY");
  headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");

  headers.set(
    "Content-Security-Policy",
    "default-src 'self'; " +
    "script-src 'self'; " +
    "style-src 'self'; " +
    "img-src 'self' data:; " +
    "connect-src 'self' https:; " +
    "object-src 'none'; " +
    "base-uri 'self'; " +
    "frame-ancestors 'none'"
  );

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers
  });
}

export function validateRequestSize(request, maxBytes = 20000) {
  const contentLength = Number(
    request.headers.get("Content-Length") || 0
  );

  if (contentLength > maxBytes) {
    return Response.json(
      {
        success: false,
        error: "Ukuran permintaan terlalu besar."
      },
      { status: 413 }
    );
  }

  return null;
}
