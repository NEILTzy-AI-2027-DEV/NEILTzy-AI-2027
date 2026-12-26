import test from "node:test";
import assert from "node:assert/strict";
import { UniversalIntelligenceCore } from "../src/core/universal-intelligence-core.js";

function makeCore(capturedOwners) {
  return new UniversalIntelligenceCore({
    knowledge: {
      async ingestDocument() { return { ok: true }; },
      retrieve(_query, { ownerId }) {
        capturedOwners.push(ownerId);
        return { matches: [], contextText: "" };
      }
    },
    webSearch: { async search() { throw new Error("web search must remain disabled"); } },
    apiConnector: { async invoke() { throw new Error("connector must not run without an explicit request"); } },
    verification: { verify() { return { status: "not_verified" }; } },
    explanation: { buildExplanation() { return "core explanation"; } }
  });
}

test("authenticated knowledge retrieval is scoped to the server-verified user", async () => {
  const owners = [];
  const core = makeCore(owners);

  await core.run({ query: "private notes", context: { auth: { userId: "user-A" } } });
  await core.run({ query: "private notes", context: { auth: { userId: "user-B" } } });

  assert.deepEqual(owners, ["user-A", "user-B"]);
  assert.notEqual(owners[0], owners[1]);
});

test("guest knowledge retrieval is scoped to the server-derived guest session", async () => {
  const owners = [];
  const core = makeCore(owners);

  await core.run({ query: "guest notes", context: { session: { guestId: "guest-hash-A" } } });
  await core.run({ query: "guest notes", context: { session: { guestId: "guest-hash-B" } } });

  assert.deepEqual(owners, ["guest:guest-hash-A", "guest:guest-hash-B"]);
  assert.notEqual(owners[0], owners[1]);
});

test("unidentified requests receive isolated one-request guest namespaces", async () => {
  const owners = [];
  const core = makeCore(owners);

  await core.run({ query: "anonymous notes" });
  await core.run({ query: "anonymous notes" });

  assert.equal(owners.length, 2);
  assert.notEqual(owners[0], owners[1]);
});
