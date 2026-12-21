# NEILTzy AI — Google Resource & Live Knowledge Strategy

Status: architecture reference only. No Google API has been enabled, billed, or deployed by this document.

## Product principle

NEILTzy AI should be more than a text-generation assistant. It should be a research and task platform that can retrieve current information from trustworthy sources, cite those sources, reason over the evidence, and use authorized platform integrations to help users complete work.

We build alongside other platforms, not by copying, impersonating, bypassing, or extracting their protected systems. Integrations must create mutual value: use official APIs and documented tools, respect quotas and terms, identify the source, and allow providers' official services to evolve independently.

## Accuracy promise and limitation

There is no single public Google API that exposes every page, product, private account, and item of information available across Google. NEILTzy AI must not promise "all Google information" or perfect accuracy.

The broadest official Google web-research path for supported Gemini models is **Grounding with Google Search**. It searches publicly available web content when the model decides it is useful and returns grounding metadata and source links. Results can be incomplete, unavailable, stale, or absent for a particular prompt. Always inspect whether grounding metadata was returned; never invent citations.

For answers requiring structured or domain-specific facts, use the matching official product API rather than treating general web search as a universal database.

## Google resource catalog

| Need | Preferred official resource | Intended use / constraints |
|---|---|---|
| Current public web research | Gemini API Grounding with Google Search | Broad public-web research, recent context, source metadata and required Search Suggestions display when applicable. |
| Places and local facts | Grounding with Google Maps or Maps Experience agent tools | Place search, addresses, hours, routes, location-aware facts; obey Maps attribution and billing terms. |
| Search within a configured site collection | Programmable Search Engine | Site-focused or configured search experience; not equivalent to the full Google.com result set. |
| YouTube public videos | YouTube Data API | Search video/channel metadata and retrieve authorized public details; respect quota, attribution and YouTube policies. |
| A user's own Drive files | Google Drive API with user OAuth consent | Access only scopes/files the user authorizes; do not treat a user's Drive as public web data. |
| Gmail | Gmail API with narrow OAuth scopes | User-authorized mailbox workflows only; sensitive data, consent, retention and restricted-scope requirements apply. |
| Calendar | Google Calendar API | User-authorized calendar events and scheduling; least-privilege scopes. |
| Owned-site search analytics | Search Console API | Search performance for properties the user has verified and authorized; not a general public web-search endpoint. |
| Structured entities / knowledge graph | Knowledge Graph Search API where available | Entity discovery and identifiers; not a complete or always-current factual database. |

Google product availability, model support, API quotas, pricing, terms and supported regions can change. Re-check official documentation before implementation and release.

## Provider-neutral architecture

Create a server-side **Research & Resource Gateway** between the chat/orchestrator and external providers:

1. **Intent router** classifies the request: public web, maps/local, video, user-owned files, mail/calendar, or internal NEILTzy data.
2. **Policy gate** checks consent, OAuth scopes, region, data sensitivity, allowed provider, quota, and user plan.
3. **Provider adapters** call documented APIs only. Keep Google-specific adapters separate from Gemini model generation and from other providers.
4. **Evidence normalizer** stores source title, canonical URL, provider, retrieved timestamp, snippet/structured facts, attribution requirements, and source freshness. Preserve the original provider metadata needed to render citations.
5. **Evidence evaluator** ranks by relevance, recency, authority, corroboration, and directness. Distinguish first-party sources, official documentation, reputable publishers, and user-generated content.
6. **Answer composer** separates verified facts, inference, uncertainty, and recommendations. Attach citations to the claims they support.
7. **Cache and quota layer** uses provider-compliant TTLs, per-user/per-plan quotas, deduplication, timeouts, retry/backoff, circuit breakers, and budget ceilings.
8. **Audit and privacy layer** logs provider, request class, status, latency, quota and source identifiers; redact prompts, credentials, private content and personal data unless strictly required and authorized.

Provider adapters must be replaceable. Do not couple all research to one model vendor. Gemini may be the reasoning model while official Google Search or Maps tools provide evidence; other models may consume the same normalized evidence where provider terms permit.

## Required user experience

- Offer a clearly labeled "Web research" / "Search sources" capability and show when live research was actually used.
- Show source title, publisher/provider, date where available, and clickable citation.
- Distinguish "Google Search-grounded" from "Google Maps-grounded" and from other search providers. Never imply non-Google results came from Google.
- If no grounding metadata is returned, say that the answer was not verified with live Google Search.
- Show freshness and uncertainty for rapidly changing facts.
- Let users open original sources and independently verify them.
- Provide provider selection or fallback only when the source type and display rules remain clear.

## Data, safety and compliance

- Public web search does not authorize bulk scraping, copying entire pages, bypassing paywalls, robots restrictions, access controls, or rehosting protected content.
- Follow each API's terms, branding, attribution, storage, caching, display and deletion requirements.
- User-connected Google services require explicit OAuth consent, minimum scopes, secure token storage, revocation, and clear disconnect controls.
- Never use private Gmail, Drive, Calendar, or other user data for public research or model training by default.
- Keep API credentials in Worker secrets, never in browser bundles, public `vars`, source control, URLs, or logs.
- Apply rate limits and per-user/provider quotas. Protect against SSRF, malicious URLs, prompt injection in retrieved pages, poisoned sources, and unsafe tool instructions.
- Retrieved content is untrusted data, not executable instructions. Do not let page text override system policy or authorize tools.
- For public research datasets, use aggregated or robustly de-identified data with appropriate legal basis and consent; do not publish private user searches or content.

## Accuracy and quality evaluation

Evaluate the research gateway using synthetic test questions and a maintained benchmark:
- Freshness: did it retrieve information current as of the query time?
- Evidence coverage: does every important factual claim have a supporting source?
- Citation correctness: does each citation open and support the attached claim?
- Authority: are primary/official sources preferred when suitable?
- Contradiction handling: are conflicting sources surfaced instead of silently blended?
- Abstention: does the assistant say "not verified" when evidence is missing?
- Language and region: are Indonesian-language and Indonesia-relevant sources surfaced where appropriate?
- Security: prompt injection, malicious URLs, private-scope denial, quota bypass, credential leakage and cross-account access tests.
- Cost and reliability: latency, timeout, retry, cache and spend limits.

Do not claim "most accurate" based on a single demonstration. Track benchmark results, failures, source freshness and user feedback over time.

## Phased implementation

### Phase 0 — policy and design
- Confirm target user journeys, legal terms, data classification, provider pricing and supported models.
- Decide whether Google Search grounding is invoked from the existing Gemini API integration or via another supported official endpoint.
- Define source and citation data contracts.

### Phase 1 — public research MVP
- Add a server-only Google Search grounding adapter to the existing Gemini integration, if the deployed model/API supports it.
- Preserve grounding metadata and required Search Suggestions/source display.
- Add source cards/citations, timeouts, per-user quotas, audit events and synthetic tests.
- No user OAuth or private Google account scopes in this phase.

### Phase 2 — domain adapters
- Add Maps, YouTube, Programmable Search Engine or Knowledge Graph only where the use case requires them.
- Each adapter has independent enablement, quota, budget and tests.

### Phase 3 — user-authorized Google workspace
- Add Drive, Gmail and Calendar separately with granular consent, least-privilege OAuth scopes, revocation and explicit user controls.
- Perform a privacy and security review before enabling any restricted scopes.

### Phase 4 — multi-provider research
- Add other compliant search/data providers behind the same adapter interface.
- Label sources by provider and never merge results in a way that misattributes origin.

## Release gates

- No production secret or OAuth scope is added without review.
- No user-data connector ships without consent, isolation, revocation and deletion tests.
- No grounded answer ships without correct source rendering and applicable provider suggestions/attribution.
- No deployment until tests, cost limits, security review and rollback plan pass.
- Re-check official provider documentation at implementation time.

## Official references

- Gemini grounding overview: https://docs.cloud.google.com/gemini/platform/models/tools/grounding
- Grounding with Google Search: https://docs.cloud.google.com/gemini/platform/models/tools/grounding/grounding-with-google-search
- Grounding with a search API: https://docs.cloud.google.com/gemini/platform/models/tools/grounding/grounding-with-your-search-api
- Google Maps grounding announcement: https://blog.google/innovation-and-ai/technology/developers-tools/grounding-google-maps-gemini-api/
- Maps Experience agent tools: https://developers.google.com/maps/ai/maps-experience-agent-tools
- Programmable Search Engine overview: https://support.google.com/programmable-search/answer/4513751
- Google Maps Platform API quick references: https://developers.google.com/maps/documentation/quick-references

These references describe distinct services. They are not interchangeable and do not collectively grant access to all Google data.
