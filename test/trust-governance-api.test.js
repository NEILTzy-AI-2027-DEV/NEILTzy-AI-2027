import test from "node:test";
import assert from "node:assert/strict";
import { handleTrustGovernance } from "../src/api/trust-governance.js";

function fakeDb() {
  const calls = [];
  const db = {
    calls,
    prepare(sql) {
      return {
        bind(...args) {
          return {
            async run() { calls.push({ sql, args }); return { meta: { changes: 1 } }; },
            async all() { calls.push({ sql, args }); return { results: [] }; },
            async first() { calls.push({ sql, args }); return null; }
          };
        }
      };
    },
    async batch(statements) {
      const results = [];
      for (const statement of statements) results.push(await statement.run());
      return results;
    }
  };
  return db;
}

test("authenticated owner can create a pending grant, never an active grant", async () => {
  const DB = fakeDb();
  const request = new Request("https://app.example/api/trust/grants", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      serviceId: "calendar-provider", serviceName: "Calendar Provider",
      accessMethod: "oauth", termsUrl: "https://provider.example/terms",
      authorizationServer: "https://provider.example/oauth",
      scopes: ["events.read"], actions: ["events.list"],
      sourceType: "oauth_consent", grantor: "Calendar Provider",
      evidenceRef: "consent-evidence:ref-1", purposes: ["personal_productivity"],
      dataClass: "internal", startsAt: "2026-12-25T00:00:00.000Z",
      expiresAt: "2027-12-25T00:00:00.000Z", status: "active", verified: true
    })
  });
  const response = await handleTrustGovernance(request, { DB }, "user-123");
  const body = await response.json();
  assert.equal(response.status, 201);
  assert.equal(body.grant.status, "pending_review");
  assert.equal(body.grant.verified, false);
  assert.match(DB.calls[0].sql, /'pending_review',0/);
  assert.equal(DB.calls[0].args[1], "user-123");
  assert.equal(DB.calls[0].args[2], "user-123");
});

test("grant creation rejects wildcard scopes and missing expiry", async () => {
  const DB = fakeDb();
  const base = {
    serviceId: "calendar-provider", serviceName: "Calendar Provider",
    accessMethod: "oauth", termsUrl: "https://provider.example/terms",
    authorizationServer: "https://provider.example/oauth",
    scopes: ["events.read"], actions: ["events.list"],
    sourceType: "oauth_consent", grantor: "Calendar Provider",
    evidenceRef: "consent-evidence:ref-1", purposes: ["personal_productivity"]
  };
  const wildcard = await handleTrustGovernance(new Request("https://app.example/api/trust/grants", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...base, scopes: ["*"], expiresAt: "2027-12-25T00:00:00Z" })
  }), { DB }, "user-123");
  assert.equal(wildcard.status, 400);
  const noExpiry = await handleTrustGovernance(new Request("https://app.example/api/trust/grants", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify(base)
  }), { DB }, "user-123");
  assert.equal(noExpiry.status, 400);
});

test("asset registration records pending review and never self-clears commercial rights", async () => {
  const DB = fakeDb();
  const response = await handleTrustGovernance(new Request("https://app.example/api/trust/assets", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      assetType: "source_code", title: "NEILTzy module", rightsHolder: "Project owner",
      rightsBasis: "owned", provenanceRef: "git:commit:abc123",
      permittedUses: ["internal_development"], commercialUse: false
    })
  }), { DB }, "user-456");
  const body = await response.json();
  assert.equal(response.status, 201);
  assert.equal(body.asset.reviewStatus, "pending_review");
  assert.equal(body.asset.commercialUseCleared, false);
  assert.match(DB.calls[0].sql, /'pending_review'/);
});

test("GET returns only the caller's own governance records", async () => {
  const DB = fakeDb();
  const response = await handleTrustGovernance(new Request("https://app.example/api/trust"), { DB }, "user-private");
  assert.equal(response.status, 200);
  assert.equal(DB.calls[0].args[0], "user-private");
  assert.equal(DB.calls[1].args[0], "user-private");
});
