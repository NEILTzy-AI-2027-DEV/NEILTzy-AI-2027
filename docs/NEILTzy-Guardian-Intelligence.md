# NEILTzy Guardian Intelligence (NGI)

**Status:** Initial isolated foundation — not yet connected to the production request path.

## Purpose

NGI is a protection layer subordinate to NEILTzy Core. NEILTzy Core remains
the system authority. NGI supplies deterministic threat triage, developer-action
authorization checks, recovery recommendations, and a structured audit-event
envelope.

NGI is not a copy of GPT-6, does not contain OpenAI model weights, and does not
claim consciousness, independent will, or self-directed model training.

## Initial capabilities

- Threat triage for an explicit set of security indicators.
- Developer-only action checks requiring server-verified identity and MFA.
- Independent, time-limited approval for sensitive developer operations.
- Recovery recommendations that do not execute changes.
- Audit event envelopes that explicitly report persistence is not implemented.

## Authority model

1. NEILTzy Core is the final application control plane.
2. NGI cannot grant itself permissions or alter its own policy.
3. The principal must be created by trusted server-side authentication middleware.
   Never populate role, authentication, or MFA fields from request JSON,
   query parameters, or caller-controlled headers.
4. Approval must come from a separate trusted approval service. A browser-supplied
   boolean is not an approval.
5. Sensitive actions require a second authorized approver, a matching action,
   an unexpired approval, and an unused approval record.
6. Recovery execution, credential rotation, isolation, and policy changes remain
   outside this initial module and require separately permissioned services.
7. Unknown actions fail closed.

## Security boundaries

- Never commit passwords, API keys, signing keys, recovery codes, or developer
  secrets to this repository.
- The repository is currently public. This initial module contains no secret
  material. Before adding proprietary security procedures or internal
  operational documentation, change repository visibility to private through
  the owner's explicit GitHub settings action.
- Store runtime secrets in the platform secret manager, not source files.
- Do not create a hidden backdoor or permanent remote access path for ChatGPT,
  an AI provider, or any model.
- Keep least privilege, MFA, independent approval, revocation, and auditability.
- Threat triage is not a guarantee of safety and does not replace monitoring,
  infrastructure controls, signed releases, backups, or incident response.

## Current limitations

| Capability | Initial status |
|---|---|
| Deterministic threat triage | Implemented in isolated module |
| Developer action authorization primitive | Implemented; trusted auth integration still required |
| Recovery recommendations | Implemented; advisory only |
| Persistent audit storage | Not implemented |
| Runtime request-path integration | Not implemented |
| Automatic isolation / recovery | Not implemented |
| Integrity attestation against trusted release manifests | Not implemented |
| Model-based threat analysis | Not implemented |
| Online learning / model-weight training | Not implemented |
| Hardware and home-studio control | Not implemented |

## Integration sequence

1. Complete the existing read-only architecture and database audit.
2. Identify the trusted developer identity and MFA source already used by NEILTzy.
3. Design a one-time, independently approved action record with replay protection.
4. Add durable audit storage and retention rules.
5. Integrate NGI at the Core boundary without changing guest, login, Google OAuth,
   chat, memory, or dashboard behavior.
6. Add signed release/integrity verification and tested backup recovery.
7. Run security, regression, and failure-injection tests in a non-production
   environment before proposing any merge or deployment.

## Test

Run:

    node --test test/guardian-intelligence.test.js

The tests cover only deterministic primitives in this module. They do not prove
end-to-end protection or production readiness.
