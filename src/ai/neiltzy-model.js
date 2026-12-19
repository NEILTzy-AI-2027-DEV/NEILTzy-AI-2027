const DEFAULT_TIMEOUT_MS = 20000;
const MAX_TIMEOUT_MS = 60000;

function getEndpoint(env) {
  const raw = typeof env.NEILTZY_MODEL_ENDPOINT === "string"
    ? env.NEILTZY_MODEL_ENDPOINT.trim()
    : "";

  if (!raw) throw new Error("NEILTzy self-hosted model endpoint is not configured.");

  let url;
  try {
    url = new URL(raw);
  } catch {
    throw new Error("NEILTZY_MODEL_ENDPOINT must be a valid HTTPS URL.");
  }

  if (url.protocol !== "https:" || url.username || url.password) {
    throw new Error("NEILTZY_MODEL_ENDPOINT must use HTTPS and must not contain embedded credentials.");
  }

  return url.toString();
}

function readResponseText(payload) {
  const content = payload?.choices?.[0]?.message?.content;
  if (typeof content === "string" && content.trim()) return content.trim();

  const outputText = payload?.output_text;
  if (typeof outputText === "string" && outputText.trim()) return outputText.trim();

  throw new Error("NEILTzy model returned no supported text output.");
}

/**
 * Calls a model endpoint operated by the NEILTzy project.
 * The endpoint must implement the OpenAI-compatible Chat Completions response shape.
 * Model weights and inference infrastructure are hosted separately from the Worker.
 */
export async function generateNeiltzyModel({
  message,
  env,
  systemPrompt = "",
  fetchImpl = fetch
}) {
  if (typeof message !== "string" || !message.trim()) {
    throw new Error("Pesan tidak valid.");
  }

  const endpoint = getEndpoint(env || {});
  const apiKey = typeof env.NEILTZY_MODEL_API_KEY === "string"
    ? env.NEILTZY_MODEL_API_KEY.trim()
    : "";
  if (!apiKey) throw new Error("NEILTZY_MODEL_API_KEY is not configured.");

  const model = typeof env.NEILTZY_MODEL_NAME === "string" && env.NEILTZY_MODEL_NAME.trim()
    ? env.NEILTZY_MODEL_NAME.trim()
    : "neiltzy-self-hosted";

  const configuredTimeout = Number(env.NEILTZY_MODEL_TIMEOUT_MS);
  const timeoutMs = Number.isFinite(configuredTimeout)
    ? Math.min(MAX_TIMEOUT_MS, Math.max(1000, configuredTimeout))
    : DEFAULT_TIMEOUT_MS;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort("NEILTzy model request timed out"), timeoutMs);

  try {
    const response = await fetchImpl(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + apiKey
      },
      body: JSON.stringify({
        model,
        messages: [
          ...(systemPrompt ? [{ role: "system", content: systemPrompt }] : []),
          { role: "user", content: message }
        ],
        temperature: 0.2
      }),
      signal: controller.signal
    });

    if (!response.ok) {
      throw new Error("NEILTzy model endpoint returned HTTP " + response.status + ".");
    }

    const payload = await response.json();
    return readResponseText(payload);
  } catch (error) {
    if (controller.signal.aborted) {
      throw new Error("NEILTzy self-hosted model request timed out.");
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }
}
