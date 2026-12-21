import test from "node:test";
import assert from "node:assert/strict";
import { inspectEmailDomain } from "../src/api/email-domain.js";

function dnsResponse(status, answers = []) {
  return new Response(JSON.stringify({ Status: status, Answer: answers }), {
    status: 200,
    headers: { "Content-Type": "application/dns-json" }
  });
}

test("accepts domains with an MX mail route", async () => {
  const result = await inspectEmailDomain("person@example.com", async () =>
    dnsResponse(0, [{ type: 15, data: "10 mail.example.com." }])
  );
  assert.deepEqual(result, { status: "mail_route_present", route: "mx" });
});

test("accepts implicit mail routing when MX is absent but A exists", async () => {
  let call = 0;
  const result = await inspectEmailDomain("person@example.com", async () => {
    call += 1;
    return call === 1 ? dnsResponse(0) : dnsResponse(0, [{ type: 1, data: "192.0.2.10" }]);
  });
  assert.equal(result.status, "mail_route_present");
  assert.equal(result.route, "implicit");
});

test("marks a confirmed nonexistent domain without relying on mailbox-age scores", async () => {
  const result = await inspectEmailDomain("person@invalid.example", async () => dnsResponse(3));
  assert.deepEqual(result, { status: "not_found" });
});

test("treats DNS outages as unknown instead of rejecting legitimate users", async () => {
  const result = await inspectEmailDomain("person@example.com", async () => {
    throw new Error("network unavailable");
  });
  assert.deepEqual(result, { status: "unknown" });
});

test("does not infer mailbox activity from a domain without MX or address records", async () => {
  const result = await inspectEmailDomain("person@example.com", async () => dnsResponse(0));
  assert.deepEqual(result, { status: "no_mail_route" });
});
