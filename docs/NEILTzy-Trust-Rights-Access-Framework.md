# NEILTzy Trust, Rights & Access Framework (NTRAF)

**Version:** 1.0.0  
**Status:** Foundation specification and fail-closed policy primitives. Not legal certification, external accreditation, or yet connected to the production request path.

## Mission

NTRAF is the governance layer for every NEILTzy integration, website connection, technology dependency, partnership, dataset, model, software package, digital asset, and physical-device capability.

> No access without verifiable authority. No use beyond the granted purpose. No asset without provenance. No claim of certification without independent evidence.

NEILTzy records and enforces permissions; it cannot issue permission on behalf of another website, vendor, rights holder, regulator, or standards body.

## Seven governance registers

1. **Service & website register** — legal operator, canonical domain, official terms, privacy notice, API documentation, permitted integration method, operation allowlist, rate limits, data residency, support contact, and last review date.
2. **Authorization & consent register** — grantor, grantee, tenant, resource, exact operations, scopes, purpose, data classes, jurisdiction, start/expiry, revocation state, evidence reference, verifier, and audit history.
3. **Technology & license register** — provider, product/version, license identifier, allowed seats/uses, redistribution and modification terms, commercial-use status, attribution obligations, export controls, and renewal date.
4. **Partnership register** — named organizations and authorized contacts, signed agreement or official program evidence, scope of collaboration, support commitments, service levels, data-sharing terms, intellectual-property allocation, termination and dispute provisions.
5. **Security & assurance register** — threat model, data classification, security controls, vulnerability handling, incident contacts, subprocessors, independent audit reports, and expiry/reassessment dates.
6. **IP & asset register** — code, models, datasets, prompts, designs, documentation, trademarks, domains, credential metadata, hardware, backups, and derived outputs. Store ownership/creator, provenance, license, permitted uses, restrictions, evidence, and custody history.
7. **Compliance & evidence register** — applicable jurisdiction, legal basis, responsible owner, mapped obligations, policy version, evidence, assessment result, exceptions, remediation, and next review.

## Access decision lifecycle

1. Discover the service only through documented public information or a user/partner-provided source.
2. Identify the actual service operator and official developer/partnership channel.
3. Determine the legal and contractual basis: official API terms, OAuth consent, signed contract, open-data/open-source license, or user-owned export.
4. Request only the minimum scopes and operations needed. No wildcard scopes.
5. Verify the grant independently; bind it to a real server-side user and tenant.
6. Record purpose, data classification, retention, region, rate limits, expiry, and revocation instructions.
7. Evaluate each operation against the current grant at runtime. Deny by default when evidence is missing, ambiguous, expired, revoked, or mismatched.
8. Log decisions with secret and personal-data redaction; periodically revalidate terms and grants.
9. On revocation, incident, contract expiry, or policy change, disable the connector and revoke tokens.

The initial module at src/platform/trust-rights-access.js validates access grants, service access profiles, and asset-rights records. It does not replace provider-specific OAuth, contract review, or trusted identity infrastructure.

## Official access methods

Allowed integration paths, subject to provider terms and applicable law:
- Official REST/GraphQL APIs and documented SDKs.
- OAuth/OIDC authorization flows with exact scopes, state, PKCE where supported, issuer/audience/redirect validation, and server-side token vault.
- Enterprise service identities and workload identity with least privilege.
- Official partner programs, written agreements, and documented support channels.
- Open datasets and open-source/open-content licenses, with attribution and use restrictions preserved.
- Standards-based protocols where the operator explicitly permits the use.
- User-provided exports or user-owned resources with provenance and privacy checks.

A public webpage is not blanket permission to scrape, republish, train on, or commercially exploit its content. Robots directives, API documentation, terms, copyright notices, and rate limits are signals to review—not substitutes for complete legal authorization. If no lawful authorized path is available, mark the integration unavailable.

Prohibited: credential harvesting, password/session-cookie collection, login/MFA/CAPTCHA/paywall bypass, evasion of rate limits or access controls, unauthorized private-network access, impersonation, and scraping in violation of applicable restrictions.

## Rights, ownership and intellectual property

For every asset, preserve:
- creator and claimed rights holder;
- creation/acquisition date and provenance;
- repository commit, artifact digest, source URL or contract reference;
- license and version, attribution, notices, and redistribution conditions;
- permitted purpose, territory, duration, commercial-use permission, and derivative-work rules;
- third-party components, model/data terms, and exclusions;
- evidence of assignment or license where applicable.

Do not assume that paying for an API grants ownership of its output, that open-source means unrestricted commercial use, or that model availability means its weights/data can be redistributed. Unclear or disputed rights put the asset in quarantine until reviewed.

NEILTzy project code and original assets should have their own ownership and contributor records. Contributions made with AI assistance should be recorded transparently; authorship, copyrightability, and assignment depend on applicable law and actual human contributions. Do not claim ownership of third-party models, provider APIs, or generated material beyond the rights actually granted.

## Security and protection baseline

- Identity: server-side authentication, MFA for privileged roles, tenant isolation, short-lived sessions, secure recovery, and least privilege.
- Authorization: exact resource/action/scope checks, independent approval for critical actions, revocation, and separation of duties.
- Secrets: managed server-side secret storage, encryption, rotation, scoped credentials, and no secrets in Git, logs, browser storage, or chat.
- Network: outbound destination allowlists, DNS/IP validation, redirect controls, SSRF defenses, TLS verification, egress policy, and rate limits.
- Data: classification, minimization, purpose limitation, retention/deletion schedules, encryption in transit/at rest, backup controls, and privacy impact review.
- Software supply chain: pinned dependencies, SBOM, provenance, signed releases where practical, vulnerability scanning, reproducible build evidence, and rollback.
- Operations: incident response, breach notification assessment, business continuity, disaster recovery, and tested revocation.
- AI/model safety: model/provider provenance, license review, evaluation, prompt/data isolation, output validation, abuse monitoring, and human approval for consequential actions.
- Physical technology: device enrollment, mutual authentication, signed commands, replay protection, emergency stop, hardware interlocks, simulation and hardware-in-the-loop tests. Software authorization is not a certified safety controller.

## Compliance and assurance mapping

Maintain a versioned jurisdiction matrix rather than hard-coding one country's law into a universal rule. For each deployment, qualified reviewers must determine applicable privacy/data-protection, cybersecurity, electronic-transactions, consumer, copyright/patent/trademark, employment, export-control, AI, and sector-specific requirements.

Useful control frameworks to map (not certifications by themselves):
- ISO/IEC 27001 — information security management.
- ISO/IEC 27017 — cloud security controls.
- ISO/IEC 27701 — privacy information management.
- NIST Cybersecurity Framework — cybersecurity risk outcomes.
- NIST Privacy Framework — privacy risk management.
- OWASP ASVS and API Security Top 10 — application/API security verification.
- SOC 2 Trust Services Criteria — independent attestation framework when pursued with an eligible auditor.

An internal NEILTzy score such as A/S may be used only as a clearly labeled engineering maturity score with published criteria, evidence, scope, date, and independent review. It must never be presented as an ISO certificate, SOC 2 report, government approval, legal accreditation, or provider endorsement. External certification/attestation must come from the relevant independent body or qualified auditor.

## Partnership and provider support

Every partnership record must distinguish:
- publicly documented support channel;
- developer-program membership;
- approved API access;
- signed commercial/technical partnership;
- co-development or endorsement.

These are not interchangeable. Do not display a partner logo, endorsement, preferred status, or support commitment without written permission and current evidence. Keep contact names and personal data access-controlled.

## Minimum evidence fields

Each grant and asset should have a durable evidence reference, owner, verifier, issue date, expiry/review date, status, and revocation path. Store evidence itself in an access-controlled evidence vault; the application record should contain a stable reference and cryptographic digest where appropriate, not public copies of confidential contracts or tokens.

## Release gates

NTRAF is not production-enforceable until:
1. trusted principal and tenant are constructed exclusively by existing server-side auth middleware;
2. grant/evidence records are persisted in reviewed storage with access control and migration tests;
3. revocation and expiry are enforced at the connector gateway;
4. decisions and changes are written to a durable, independently protected audit sink;
5. privacy/security threat models and legal review are completed for each integration;
6. tests cover forgery, cross-tenant access, expired/revoked grants, overbroad scopes, replay, and missing evidence;
7. independent security review and applicable external assessment are complete.

## Current implementation limits

This PR adds policy primitives and tests only. It does not:
- connect any website or external network;
- create or store credentials;
- prove a grantor owns the rights they claim to grant;
- automatically interpret legal terms or issue legal advice;
- certify NEILTzy or award an A/S accreditation;
- implement OAuth token exchange, evidence vault, durable grant storage, or runtime enforcement;
- authorize bypass of any site's restrictions.

Keep this PR isolated and draft until CI, code review, legal review, and the wider runtime audit are complete.
