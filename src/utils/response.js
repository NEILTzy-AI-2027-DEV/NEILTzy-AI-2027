
const PLATFORM = "NEILTzy AI 2027";

export function successResponse(data = {}, status = 200) {
  return Response.json(
    {
      success: true,
      platform: PLATFORM,
      timestamp: new Date().toISOString(),
      data
    },
    { status }
  );
}

export function errorResponse(
  message = "Terjadi kesalahan.",
  status = 500,
  code = "INTERNAL_ERROR"
) {
  return Response.json(
    {
      success: false,
      platform: PLATFORM,
      timestamp: new Date().toISOString(),
      error: {
        code,
        message
      }
    },
    { status }
  );
}

export function validationError(message) {
  return errorResponse(
    message,
    400,
    "VALIDATION_ERROR"
  );
}

export function unauthorizedError() {
  return errorResponse(
    "Autentikasi diperlukan.",
    401,
    "UNAUTHORIZED"
  );
}

export function notFoundError() {
  return errorResponse(
    "Endpoint atau data tidak ditemukan.",
    404,
    "NOT_FOUND"
  );
}
