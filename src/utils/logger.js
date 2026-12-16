
const PLATFORM = "NEILTzy AI 2027";

function writeLog(level, event, details = {}) {
  const entry = {
    platform: PLATFORM,
    level,
    event,
    timestamp: new Date().toISOString(),
    details
  };

  const output = JSON.stringify(entry);

  if (level === "ERROR") {
    console.error(output);
  } else if (level === "WARN") {
    console.warn(output);
  } else {
    console.log(output);
  }
}

export function logInfo(event, details = {}) {
  writeLog("INFO", event, details);
}

export function logWarning(event, details = {}) {
  writeLog("WARN", event, details);
}

export function logError(event, error, details = {}) {
  writeLog("ERROR", event, {
    ...details,
    error: error instanceof Error
      ? error.message
      : String(error)
  });
}

export function logRequest(request, status, durationMs) {
  const url = new URL(request.url);

  writeLog("INFO", "HTTP_REQUEST", {
    method: request.method,
    path: url.pathname,
    status,
    durationMs
  });
}
