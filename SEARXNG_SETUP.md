# SearXNG web search setup

NEILTzy uses a separately hosted SearXNG instance for live public-web discovery. This does not require a Brave API key or payment card, but the SearXNG host itself must be deployed and reachable over HTTPS.

## Protected deployment bundle

The `deploy/searxng/` directory contains a Docker Compose deployment:

- **SearXNG limiter:** enabled in `settings.yml`.
- **Valkey:** private, persistent service used by SearXNG's limiter. It is not exposed to the public internet.
- **Caddy reverse proxy:** the only published HTTP/HTTPS entry point; SearXNG itself is not published on a host port.
- **Trusted proxy configuration:** `limiter.toml` trusts only the dedicated private Docker subnet so SearXNG can read the client IP forwarded by Caddy.
- **Engine selection:** Google is disabled by default for this data-center-hosted setup. Brave, DuckDuckGo, and Mojeek remain available only if enabled in the SearXNG version's engine catalogue and not otherwise disabled upstream.

SearXNG's limiter identifies requesters primarily by IP address and request behaviour; it is not per-NEILTzy-login-account authentication. Correct `X-Forwarded-For` / `X-Real-IP` handling is essential. See the [official limiter documentation](https://docs.searxng.org/admin/searx.limiter.html).

## Deploy on a server

A VPS or other always-on host with Docker Compose and a domain name is required. This deployment is not hosted by the Cloudflare Worker.

1. Copy `deploy/searxng/.env.example` to `.env` on the server.
2. Set `SEARXNG_DOMAIN` to a domain you control.
3. Generate a long random secret on the server (for example, `openssl rand -hex 32`) and set it as `SEARXNG_SECRET`. Do not commit `.env` or share the secret in chat.
4. Point the domain's DNS A/AAAA records to the server. Allow inbound TCP 80 and 443 (and optionally UDP 443 for HTTP/3).
5. From `deploy/searxng/`, run `docker compose up -d`.
6. Check `docker compose ps` and `docker compose logs --tail=100 searxng caddy valkey`. Confirm the public HTTPS URL works and that `/search?format=json&q=test` returns JSON.

Do not expose Valkey port 6379 or SearXNG port 8080 publicly. Keep Docker and the images updated.

## Optional Cloudflare WAF / Anubis

You can put the domain behind Cloudflare proxy and enable the available WAF and rate-limiting rules. If you do, configure Caddy to trust only Cloudflare's published proxy IP ranges and make sure the real visitor IP is passed correctly before enabling IP-based SearXNG limiting. Do not blindly trust arbitrary `X-Forwarded-For` values. Keep the origin protected so visitors cannot bypass Cloudflare and connect directly.

Anubis can be added as an additional bot-challenge layer if needed, but it is not included or activated by this Compose bundle. Avoid stacking challenges that block legitimate NEILTzy search requests.

## Connect the Worker

1. In Cloudflare Dashboard, open Workers & Pages → neiltzy-ai-2027 → Settings → Variables and Secrets.
2. Add a plain-text variable named `SEARXNG_BASE_URL`, with the instance root URL, for example `https://search.example.org` (use your real instance URL).
3. Save and redeploy the Worker if the dashboard requests it.

The Worker calls `/search?q=...&format=json`, limits the number of results, uses a short timeout, rejects redirects, and validates returned result URLs before adding snippets to the AI context.

## Verify and limitations

After setting `SEARXNG_BASE_URL`, ask NEILTzy to search for a current topic. If the instance is unreachable or JSON is disabled, the chat continues with NEILTzy's allowlisted official-documentation retrieval; general web search is then unavailable for that request.

The repository changes prepare the deployment; they do not provision a VPS, register a domain, activate Cloudflare WAF, or make the search service publicly reachable. Public community SearXNG instances may be temporary, rate-limited, or have JSON output disabled. Do not assume a public instance is reliable for production.

Never put passwords, tokens, or private credentials in Worker variables that are not secrets, or commit them to Git.
