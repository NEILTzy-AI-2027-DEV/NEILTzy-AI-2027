# SearXNG web search setup

NEILTzy can use a SearXNG metasearch instance for live public-web discovery. This replaces the Brave Search API integration and does not require a Brave API key, paid API subscription, or payment card.

## Configure the Worker

1. Obtain an HTTPS SearXNG instance that you control or are authorized to use.
2. Ensure its `search.formats` setting includes `json`. SearXNG disables JSON output on some instances by default.
3. In Cloudflare Dashboard, open Workers & Pages → neiltzy-ai-2027 → Settings → Variables and Secrets.
4. Add a plain-text variable named `SEARXNG_BASE_URL`, with the instance root URL, for example `https://search.example.org` (use your real instance URL, not this example).
5. Save and redeploy the Worker if the dashboard requests it.

The Worker calls `/search?q=...&format=json`, limits the number of results, uses a short timeout, rejects redirects, and validates returned result URLs before adding snippets to the AI context.

## Important deployment note

The SearXNG server is a separate service; the Cloudflare Worker integration does not create or host that server. A self-hosted SearXNG instance can avoid a metasearch API subscription, but it still needs a machine/server to run on. Public community instances may be temporary, rate-limited, or have JSON output disabled. Do not assume a public instance is reliable for production.

## Verify

After setting `SEARXNG_BASE_URL`, ask NEILTzy to search for a current topic. If the instance is unreachable or JSON is disabled, the chat continues with NEILTzy's allowlisted official-documentation retrieval; general web search is then unavailable for that request.

Never put passwords, tokens, or private credentials in this variable or commit them to Git.
