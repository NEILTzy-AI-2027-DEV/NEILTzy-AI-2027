
const MAX_MESSAGES = 20;
const MAX_MESSAGE_LENGTH = 6000;
const MAX_CONTEXT_LENGTH = 20000;

export function normalizeMessage(message) {
  if (!message || typeof message !== "object") {
    return null;
  }

  const allowedRoles = ["user", "assistant"];

  if (!allowedRoles.includes(message.role)) {
    return null;
  }

  if (typeof message.content !== "string") {
    return null;
  }

  const content = message.content.trim();

  if (!content || content.length > MAX_MESSAGE_LENGTH) {
    return null;
  }

  return {
    role: message.role,
    content
  };
}

export function buildConversationContext(history = []) {
  if (!Array.isArray(history)) {
    return [];
  }

  const normalized = history
    .map(normalizeMessage)
    .filter(Boolean)
    .slice(-MAX_MESSAGES);

  const context = [];
  let totalLength = 0;

  for (let i = normalized.length - 1; i >= 0; i--) {
    const item = normalized[i];

    if (
      totalLength + item.content.length >
      MAX_CONTEXT_LENGTH
    ) {
      break;
    }

    context.unshift(item);
    totalLength += item.content.length;
  }

  return context;
}

export function addMessageToContext(history, message) {
  const context = buildConversationContext(history);
  const normalized = normalizeMessage(message);

  if (!normalized) {
    return context;
  }

  return [...context, normalized].slice(-MAX_MESSAGES);
}
