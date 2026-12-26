+const CARD_STATUS_ACTIVE = "active";
+
+async function sha256Hex(value) {
+  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
+  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
+}
+
+/**
+ * Ensure every authenticated account has one persistent D1-issued identity card.
+ * The fingerprint is a public issuance reference, never an authentication secret.
+ */
+export async function ensureAccountCard(env, user) {
+  if (!env?.DB || !user?.id) throw new Error("Account database and authenticated user are required.");
+
+  let row = await env.DB.prepare(
+    "SELECT user_id, card_serial, verification_fingerprint, issued_at, status FROM account_identity_cards WHERE user_id = ? LIMIT 1"
+  ).bind(user.id).first();
+
+  if (!row) {
+    const issuedAt = new Date().toISOString();
+    const serial = "NTZ-" + crypto.randomUUID().replace(/-/g, "").slice(0, 16).toUpperCase();
+    const fingerprint = await sha256Hex(["NEILTzy AI", user.id, issuedAt, serial].join("|"));
+
+    await env.DB.prepare(
+      "INSERT OR IGNORE INTO account_identity_cards (user_id, card_serial, verification_fingerprint, issued_at, status) VALUES (?, ?, ?, ?, ?)"
+    ).bind(user.id, serial, fingerprint, issuedAt, CARD_STATUS_ACTIVE).run();
+
+    row = await env.DB.prepare(
+      "SELECT user_id, card_serial, verification_fingerprint, issued_at, status FROM account_identity_cards WHERE user_id = ? LIMIT 1"
+    ).bind(user.id).first();
+  }
+
+  if (!row) throw new Error("Account identity card could not be issued or retrieved.");
+
+  return {
+    accountId: String(row.user_id),
+    serial: String(row.card_serial),
+    fingerprint: String(row.verification_fingerprint),
+    issuedAt: String(row.issued_at),
+    status: row.status === CARD_STATUS_ACTIVE ? CARD_STATUS_ACTIVE : "inactive",
+    name: String(user.name || ""),
+    email: String(user.email || "")
+  };
+}