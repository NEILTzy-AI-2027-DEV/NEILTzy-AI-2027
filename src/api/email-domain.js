const DNS_JSON_ENDPOINT = "https://cloudflare-dns.com/dns-query";

function isDnsAnswer(data) {
  return Array.isArray(data?.Answer) && data.Answer.length > 0;
}

async function queryDns(domain, type, fetchImpl) {
  const url = new URL(DNS_JSON_ENDPOINT);
  url.searchParams.set("name", domain);
  url.searchParams.set("type", type);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2500);
  try {
    const response = await fetchImpl(url.toString(), {
      headers: { Accept: "application/dns-json" },
      signal: controller.signal
    });
    if (!response.ok) return { status: "unknown" };
    const data = await response.json();
    if (data?.Status === 3) return { status: "not_found" };
    if (data?.Status !== 0) return { status: "unknown" };
    return { status: "ok", hasAnswer: isDnsAnswer(data) };
  } catch (_) {
    return { status: "unknown" };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Checks domain-level mail routing only. It deliberately does not estimate
 * account age, reputation, or mailbox activity; only OTP can prove inbox access.
 * A DNS outage is non-blocking so legitimate users are not locked out.
 */
export async function inspectEmailDomain(email, fetchImpl = fetch) {
  const normalized = String(email || "").trim().toLowerCase();
  const at = normalized.lastIndexOf("@");
  const domain = at >= 0 ? normalized.slice(at + 1) : "";
  if (!domain || domain.length > 253 || !/^[a-z0-9.-]+$/i.test(domain)) {
    return { status: "invalid" };
  }

  const mx = await queryDns(domain, "MX", fetchImpl);
  if (mx.status === "not_found") return { status: "not_found" };
  if (mx.status === "unknown") return { status: "unknown" };
  if (mx.hasAnswer) return { status: "mail_route_present", route: "mx" };

  // RFC-compatible implicit MX fallback: a domain without MX may still use A/AAAA.
  const [a, aaaa] = await Promise.all([
    queryDns(domain, "A", fetchImpl),
    queryDns(domain, "AAAA", fetchImpl)
  ]);
  if (a.status === "not_found" && aaaa.status === "not_found") {
    return { status: "not_found" };
  }
  if (a.hasAnswer || aaaa.hasAnswer) {
    return { status: "mail_route_present", route: "implicit" };
  }
  if (a.status === "unknown" || aaaa.status === "unknown") {
    return { status: "unknown" };
  }
  return { status: "no_mail_route" };
}
