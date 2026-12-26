+import test from "node:test";
+import assert from "node:assert/strict";
+import { ensureAccountCard } from "../src/api/account-card.js";
+
+function createDb() {
+  const rows = new Map();
+  return {
+    rows,
+    prepare(sql) {
+      let values = [];
+      return {
+        bind(...args) { values = args; return this; },
+        async first() {
+          if (!sql.includes("SELECT")) throw new Error("Unexpected first query");
+          return rows.get(values[0]) || null;
+        },
+        async run() {
+          if (!sql.includes("INSERT OR IGNORE")) throw new Error("Unexpected run query");
+          const [userId, serial, fingerprint, issuedAt, status] = values;
+          if (!rows.has(userId)) rows.set(userId, {
+            user_id: userId, card_serial: serial,
+            verification_fingerprint: fingerprint, issued_at: issuedAt, status
+          });
+          return { success: true };
+        }
+      };
+    }
+  };
+}
+
+test("issues one persistent ID card per account and returns the stored card on later sign-ins", async () => {
+  const DB = createDb();
+  const env = { DB };
+  const user = { id: "user-1", name: "Test User", email: "test@example.com" };
+  const first = await ensureAccountCard(env, user);
+  const second = await ensureAccountCard(env, user);
+
+  assert.equal(first.accountId, "user-1");
+  assert.match(first.serial, /^NTZ-[A-F0-9]{16}$/);
+  assert.match(first.fingerprint, /^[a-f0-9]{64}$/);
+  assert.equal(second.serial, first.serial);
+  assert.equal(second.fingerprint, first.fingerprint);
+  assert.equal(second.issuedAt, first.issuedAt);
+  assert.equal(DB.rows.size, 1);
+});
+
+test("issues separate cards for separate registered accounts", async () => {
+  const DB = createDb();
+  const env = { DB };
+  const a = await ensureAccountCard(env, { id: "a", name: "A", email: "a@example.com" });
+  const b = await ensureAccountCard(env, { id: "b", name: "B", email: "b@example.com" });
+  assert.notEqual(a.serial, b.serial);
+  assert.notEqual(a.fingerprint, b.fingerprint);
+  assert.equal(DB.rows.size, 2);
+});
+
+test("does not issue a card without a verified account identity", async () => {
+  await assert.rejects(() => ensureAccountCard({ DB: createDb() }, null));
+  await assert.rejects(() => ensureAccountCard({}, { id: "user-1" }));
+});