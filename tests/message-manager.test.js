import test from "node:test";
import assert from "node:assert/strict";
import { saveMessage } from "../src/core/message-manager.js";

function makeDb() {
  const calls = [];
  return {
    calls,
    prepare(sql) {
      return {
        bind(...values) {
          return {
            async first() {
              calls.push({ type: "first", sql, values });
              return { id: "conversation-1" };
            },
            async run() {
              calls.push({ type: "run", sql, values });
              return { meta: { changes: 1 } };
            }
          };
        }
      };
    }
  };
}

test("message manager stores assistant responses up to its separate 50k limit", async () => {
  const DB = makeDb();
  const response = "x".repeat(20000);
  const saved = await saveMessage({ DB }, "user-1", "conversation-1", "assistant", response);
  assert.equal(saved.success, true);
  assert.equal(DB.calls.filter(call => call.type === "run").length, 2);
});

test("message manager rejects user messages beyond 12k", async () => {
  const DB = makeDb();
  await assert.rejects(
    saveMessage({ DB }, "user-1", "conversation-1", "user", "x".repeat(12001)),
    /Isi pesan tidak valid/
  );
});

test("message manager rejects messages for a conversation not owned by the user", async () => {
  const DB = {
    prepare() {
      return { bind() { return { async first() { return null; } }; } };
    }
  };
  await assert.rejects(
    saveMessage({ DB }, "user-other", "conversation-1", "user", "hello"),
    /Percakapan tidak ditemukan/
  );
});

test("message history uses insertion order to break identical timestamps", async () => {
  let query = "";
  const env = {
    DB: {
      prepare(sql) {
        query = sql;
        return {
          bind() {
            return {
              async first() { return { id: "conversation-1" }; },
              async all() {
                return {
                  results: [
                    { id: "m2", role: "assistant", content: "reply", created_at: "2026-12-18T10:00:00.000Z" },
                    { id: "m1", role: "user", content: "question", created_at: "2026-12-18T10:00:00.000Z" }
                  ]
                };
              }
            };
          }
        };
      }
    }
  };
  const messages = await (await import("../src/core/message-manager.js"))
    .getMessages(env, "user-1", "conversation-1");
  assert.match(query, /ORDER BY created_at DESC, rowid DESC/);
  assert.deepEqual(messages.map(message => message.id), ["m1", "m2"]);
});
