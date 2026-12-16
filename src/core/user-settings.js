
const DEFAULT_SETTINGS = {
  language: "id",
  theme: "dark",
  preferredProvider: "auto"
};

const ALLOWED_THEMES = [
  "dark",
  "light",
  "system"
];

const ALLOWED_PROVIDERS = [
  "auto",
  "gemini",
  "openai",
  "cloudflare"
];

export function getDefaultSettings() {
  return { ...DEFAULT_SETTINGS };
}

export function validateSettings(settings = {}) {
  if (!settings || typeof settings !== "object") {
    throw new Error("Pengaturan tidak valid.");
  }

  const language =
    settings.language === "en" ? "en" : "id";

  const theme = ALLOWED_THEMES.includes(settings.theme)
    ? settings.theme
    : DEFAULT_SETTINGS.theme;

  const preferredProvider =
    ALLOWED_PROVIDERS.includes(settings.preferredProvider)
      ? settings.preferredProvider
      : DEFAULT_SETTINGS.preferredProvider;

  return {
    language,
    theme,
    preferredProvider
  };
}

export function mergeSettings(current, updates) {
  return validateSettings({
    ...getDefaultSettings(),
    ...(current || {}),
    ...(updates || {})
  });
}
