# Security, Safety & Cost Specification

`tapetown-indie-mcp` is engineered so that hosting it publicly on `mcp.tapetownstudio.com` has **near-zero attack surface** and **effectively $0 marginal hosting cost**.

## Hard Security Guarantees

1. **Strictly Read-Only Architecture**
   - Only `GET`, `HEAD`, `OPTIONS`, and `POST /mcp` (read-only JSON-RPC methods) are accepted.
   - `PUT`, `PATCH`, and `DELETE` return `405 Method Not Allowed`.
   - Every MCP tool declares `annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false }`.
2. **Zero Secrets, Zero Database, Zero External Calls**
   - All data (`src/data/*.json`) is bundled statically at build time from already-public sources (Discogs CC0, MusicBrainz CC0, public label sites, public Tapetown Sessions archive, canonical Tapetown Studio facts).
   - No API keys, no database bindings, no KV/D1 writes, no outbound `fetch()` calls, and no LLM calls happen inside the Worker.
3. **Zero PII & Zero Email Addresses**
   - Both `scripts/build-datasets.mjs` and `test/mcp.test.mjs` fail the build if any email address or `mailto:` string appears anywhere in bundled datasets or tool responses.
   - No user accounts, no cookies, no analytics beacons, and no IP logging.
4. **Abuse & Cost Controls**
   - Hard `16 KB` streaming request body cap (`413 Payload Too Large` on oversized bodies, without buffering unbounded data into Worker memory).
   - Hard JSON-RPC batch cap (max 10 requests per batch).
   - Optional Cloudflare Workers Rate Limiting binding hook (`env.RATE_LIMITER`) plus recommended Cloudflare WAF per-IP rate limiting rule (`60 req/min/IP` on `mcp.tapetownstudio.com/mcp`).
   - Because requests do pure in-memory array filtering on ~340 KB of static JSON, CPU time per request is well under 2 ms (comfortably inside Cloudflare Workers Free/Paid tiers at effectively $0 cost).
5. **Tapetown House Rules & Brand Firewall**
   - Automated tests (`test/mcp.test.mjs`) enforce all 12 Tapetown House Rules: accurate Rasmus Bredvig (`producer and mixing engineer`) and Gustav Scheel (`mixing and mastering engineer`) roles, exact mastering wording, zero Tapetown public prices/VAT/payment methods, zero Djursland town names, zero unconfirmed credits, and strict firewall from unrelated projects.
