
const ALLOWED_METHODS = "GET, POST, DELETE, OPTIONS";

const ALLOWED_HEADERS =
  "Content-Type, Authorization";

export function handleCors(request) {
  const origin = request.headers.get("Origin");

  const allowedOrigin = origin &&
    origin === "https://neiltzy-ai-2027.pages.dev"
      ? origin
      : null;

  if (request.method === "OPTIONS") {
    if (!allowedOrigin) {
      return new Response(null, { status: 403 });
    }

    return new Response(null, {
      status: 204,
      headers: {
        "Access-Control-Allow-Origin": allowedOrigin,
        "Access-Control-Allow-Methods": ALLOWED_METHODS,
        "Access-Control-Allow-Headers": ALLOWED_HEADERS,
        "Access-Control-Max-Age": "86400",
        "Vary": "Origin"
      }
    });
  }

  return null;
}
