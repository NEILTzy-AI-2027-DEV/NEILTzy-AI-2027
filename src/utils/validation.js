
export function validateEmail(email) {
  if (typeof email !== "string") {
    return false;
  }

  const normalized = email.trim().toLowerCase();

  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized);
}

export function validatePassword(password) {
  if (typeof password !== "string") {
    return false;
  }

  return password.length >= 10 &&
    password.length <= 128;
}

export function validateMessage(message) {
  if (typeof message !== "string") {
    return false;
  }

  const normalized = message.trim();

  return normalized.length > 0 &&
    normalized.length <= 12000;
}

export function validateUserId(userId) {
  return typeof userId === "string" &&
    userId.length >= 1 &&
    userId.length <= 128;
}

export function validateMemory(content) {
  return typeof content === "string" &&
    content.trim().length > 0 &&
    content.length <= 10000;
}

export function sanitizeText(value, maxLength = 1000) {
  if (typeof value !== "string") {
    return "";
  }

  return value
    .trim()
    .slice(0, maxLength);
}
