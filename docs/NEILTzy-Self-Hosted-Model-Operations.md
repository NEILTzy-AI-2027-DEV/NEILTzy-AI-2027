# NEILTzy Self-Hosted Model Operations

**Status:** Integration foundation only — no model weights or inference server are included in this repository change.

## Purpose

Make a model operated by the NEILTzy project the first-choice generative model when configured. Gemini, OpenAI, and Workers AI remain optional fallback providers. NEILTzy Core continues to own task classification, routing, permissions, and result metadata.

## Runtime contract

The Worker adapter in `src/ai/neiltzy-model.js` calls an HTTPS endpoint implementing the OpenAI-compatible Chat Completions request/response shape.

Configure these Worker secrets/variables in the target Cloudflare environment:

- `NEILTZY_MODEL_ENDPOINT`: full HTTPS endpoint, for example `https://your-inference-host.example/v1/chat/completions`.
- `NEILTZY_MODEL_API_KEY`: bearer credential for that inference endpoint; store as a Worker secret, never in source control.
- `NEILTZY_MODEL_NAME`: model identifier accepted by the inference server.
- `NEILTZY_MODEL_TIMEOUT_MS`: optional timeout from 1,000 to 60,000 ms; default 20,000 ms.

Example setup commands (run in the intended Cloudflare environment):

```sh
npx wrangler secret put NEILTZY_MODEL_API_KEY
npx wrangler secret put NEILTZY_MODEL_ENDPOINT
npx wrangler secret put NEILTZY_MODEL_NAME
```

If the endpoint/name are managed as non-secret environment variables in the deployment pipeline, configure them there instead. Do not put actual credentials in `wrangler.jsonc`, commits, logs, or prompts.

## Routing behavior

1. If both endpoint and API key exist, NEILTzy Core selects `neiltzy` first for generative tasks.
2. If the self-hosted endpoint fails, configured Gemini/OpenAI/Workers AI adapters may be attempted as fallbacks.
3. If no provider is configured, chat fails explicitly; it does not claim to have an internal foundation model.
4. Responses identify `modelMode: self_hosted` or `external_fallback` for observability.

## What this does not do

- It does not train a foundation model, create model weights, or host inference inside the Cloudflare Worker.
- It does not make the endpoint independent if the endpoint itself is operated by a third party.
- It does not automatically fine-tune on user chats or promote unverified conversations into training data.
- It does not provide a browser-visible model management screen.

## Path to actual model ownership

1. Select an open-weight model after checking its license, commercial-use conditions, hardware needs, supported languages, context window, and serving format.
2. Build a lawful, consent-aware dataset with provenance, deduplication, privacy filtering, quality labels, and removal procedures.
3. Establish baseline benchmarks for Indonesian/English chat, coding, reasoning, math, tool use, safety, latency, and cost.
4. Adapt the model using supervised fine-tuning or parameter-efficient methods only where evaluation shows a measurable gap. Keep the original checkpoint and training/evaluation manifests versioned.
5. Deploy the selected checkpoint on infrastructure controlled by the NEILTzy project, behind authenticated HTTPS inference with request limits, monitoring, rollback, and isolated secrets.
6. Run shadow evaluations and a staged canary before making it the default. Keep external providers as optional fallbacks until internal quality and availability meet explicit thresholds.
7. Promote only verified reusable knowledge/skills; conversation storage alone is not model training.

## Infrastructure boundary

Cloudflare Workers remains the public API, authentication, D1, and orchestration layer. Model weights require a separate GPU/CPU inference host or managed compute environment. The host can be moved later without rewriting NEILTzy Core because the adapter uses a stable endpoint contract.

## Release gate

Do not enable this route in production until a real inference endpoint is provisioned, secrets are configured, adapter tests pass, latency/timeout/fallback behavior is tested, and model quality is measured against the current provider baseline.
