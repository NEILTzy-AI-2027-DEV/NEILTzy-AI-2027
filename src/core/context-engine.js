export function buildRequestContext({ message, task, mode = "chat", userInstructions = "" }) {
  if (typeof message !== "string" || !message.trim()) {
    throw new Error("Pesan tidak valid untuk Context Engine.");
  }
  return Object.freeze({
    message: message.trim(),
    task: task || { category: "general" },
    mode,
    userInstructions: typeof userInstructions === "string" ? userInstructions : "",
    createdAt: new Date().toISOString()
  });
}
