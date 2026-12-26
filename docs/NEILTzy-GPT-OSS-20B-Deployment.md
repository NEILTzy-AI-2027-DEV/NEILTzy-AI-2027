# NEILTzy Internal Model — gpt-oss-20b

**Status:** Deployment foundation only. No model host, model weights, GPU, endpoint, or production secret is provisioned by this repository change.

## Objective

Run OpenAI's open-weight `gpt-oss-20b` on inference infrastructure controlled by the NEILTzy project. Cloudflare Workers remains the public application/API, authentication, D1, and NEILTzy Core orchestration layer. The model weights run on a separate GPU host.

This is not GPT-5 or GPT-6, and it is not a transfer of OpenAI's proprietary ChatGPT models. It is OpenAI's separate open-weight model under Apache 2.0. Review the model card and usage policy before operating it.

## Existing application integration

The current `src/ai/neiltzy-model.js` adapter already calls an HTTPS OpenAI-compatible Chat Completions endpoint. It requires:

- `NEILTZY_MODEL_ENDPOINT`: full HTTPS URL ending in `/v1/chat/completions`.
- `NEILTZY_MODEL_API_KEY`: bearer credential shared with the inference server.
- `NEILTZY_MODEL_NAME`: model identifier accepted by the inference server, normally `openai/gpt-oss-20b`.
- `NEILTZY_MODEL_TIMEOUT_MS`: optional timeout, bounded by the Worker adapter to 1–60 seconds.

The adapter is only a connector. It does not contain weights or execute inference inside the Cloudflare Worker.

## Hardware and host requirements

OpenAI documents approximately 16 GB memory for the MXFP4-quantized gpt-oss-20b model. Treat this as a model-memory floor, not a complete production capacity guarantee. Runtime overhead, KV cache, context length, concurrency, and throughput require additional headroom.

Before provisioning, confirm:
- NVIDIA GPU and driver/runtime compatibility with the selected vLLM release.
- Available VRAM, system RAM, disk space, bandwidth, and expected concurrent users.
- Monthly host/GPU cost and an owner-approved spending limit.
- Region, data retention, access controls, monitoring, and backup/rollback procedures.

Do not attempt to run this model in the Cloudflare Worker runtime or a normal Codespace.

## Start the inference container

1. Provision a dedicated Linux host with a compatible NVIDIA GPU, NVIDIA Container Toolkit, Docker Engine, and Docker Compose plugin.
2. From the repository root, prepare the local secret file:

   ```bash
   cp inference/.env.example inference/.env
   ```

3. Replace the placeholder in `inference/.env` with a long random secret. Keep this file private; it is ignored from Git only if the host's local ignore policy excludes it. Never commit it.
4. Start the model from the inference directory:

   ```bash
   cd inference
   docker compose up -d
   docker compose logs -f neiltzy-model
   ```

5. Confirm the server is healthy locally before configuring the Worker. The container binds to `127.0.0.1:8000` intentionally. Do not expose this port directly to the public internet.

The included Compose file pins vLLM `v0.10.1` as a reproducible starting point. Re-check the current vLLM gpt-oss compatibility matrix and upgrade deliberately after testing.

## Secure public connectivity

The Cloudflare Worker needs an HTTPS-reachable endpoint. Put a TLS reverse proxy or private authenticated tunnel in front of the loopback-bound inference server. Require TLS, preserve bearer authentication, restrict ingress to the intended Worker/network path where practical, apply request/body limits, and do not log prompts or authorization headers.

Do not set `NEILTZY_MODEL_ENDPOINT` to a public unauthenticated inference URL.

## Configure the Worker (only after the host is ready)

From the project root, set the secrets using Wrangler. The values are not stored in source control:

```bash
npx wrangler secret put NEILTZY_MODEL_ENDPOINT
npx wrangler secret put NEILTZY_MODEL_API_KEY
npx wrangler secret put NEILTZY_MODEL_NAME
```

Use the HTTPS reverse-proxy URL ending in `/v1/chat/completions`, the same random bearer secret as the inference server, and `openai/gpt-oss-20b` as the model identifier. Set `NEILTZY_MODEL_TIMEOUT_MS` only if the expected latency has been measured and is compatible with the adapter's 60-second ceiling.

Do not run these commands against Production until the host has passed private smoke tests and the user explicitly approves production configuration.

## Acceptance tests before any production routing change

- Model host starts and reports the expected model identifier.
- Authenticated local inference returns a non-empty assistant message.
- Missing/incorrect API key is rejected.
- Worker-to-host HTTPS request succeeds without exposing credentials.
- Timeout, host-down, overload, malformed response, and rate-limit behavior are tested.
- Response metadata identifies the actual model/provider; never label a provider response as internal.
- Indonesian quality, instruction following, coding, math, long-context, and refusal/safety benchmarks are run and recorded.
- Cost, latency, throughput, concurrency, and memory use are measured.
- Existing login, Google/GitHub OAuth, sessions, logout, dashboard, chat history, guest quota, and current provider routing pass regression tests.

Keep the existing provider path available during shadow/canary evaluation. Do not make the self-hosted model the production default until quality and reliability thresholds are agreed and met.

## Rollback

Disable the NEILTzy model endpoint configuration or route traffic back to the previously validated provider path. Keep model host credentials out of logs. Do not remove existing provider secrets or change authentication/database code as part of model rollout.
