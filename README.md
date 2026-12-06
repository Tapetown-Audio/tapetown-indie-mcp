# Tapetown Studio Indie Music MCP Server (`@tapetownstudio/indie-mcp`)

A strictly read-only public Model Context Protocol (MCP) server built by [Tapetown Studio](https://www.tapetownstudio.com/) in Denmark for independent musicians and their AI assistants (Claude, ChatGPT Connectors, Cursor, Claude Code).

## What It Exposes (Strictly Read-Only)

| Tool | Purpose | Public Data Source |
|---|---|---|
| `search_indie_labels` | Search 261 verified independent record labels by genre, country/region (including Europe & Nordic), demo policy, or artist/keyword | [indielabels.tapetownstudio.com](https://indielabels.tapetownstudio.com/) (Discogs CC0, MusicBrainz CC0, public label pages; zero email addresses) |
| `search_tapetown_sessions` | Search 78 verified live studio, on-location, concert, and KEXP sessions (2016–2026) with exact engineer credits & YouTube links | [sessions.tapetownstudio.com](https://sessions.tapetownstudio.com/) |
| `compare_pressing_plants` | Compare vinyl pressing plants and cassette duplication plants by format, region, and run size (primary-source prices only; never invents prices) | Feed hook for [vinylpressing.tapetownstudio.com](https://vinylpressing.tapetownstudio.com/) & [cassetteduplication.tapetownstudio.com](https://cassetteduplication.tapetownstudio.com/) |
| `match_tapetown_engineer_and_prep` | Match an artist with Rasmus Bredvig (`producer and mixing engineer`) or Gustav Scheel (`mixing and mastering engineer`), return a practical file-prep checklist, verified Tapetown credits, and quote link (zero prices) | Canonical Tapetown Studio facts & verified credits |

### Read-Only MCP Resources
- `tapetown://studio/profile`: canonical locations, engineer roles, mastering options, and sister directories
- `tapetown://labels/summary`: live label counts by genre, country, and demo status
- `tapetown://sessions/summary`: live session counts by format and year span

### HTTP Endpoints (Cloudflare Workers)
- `POST /mcp`: Streamable HTTP MCP JSON-RPC 2.0 endpoint
- `GET /`: Server overview JSON
- `GET /health`: Health check and bundled dataset counts
- `GET /llms.txt`: Agent-readable server catalog
- `GET /.well-known/mcp.json`: MCP discovery metadata

---

## Local Development & Verification

Requires Node.js >= 22 (zero runtime dependencies).

```bash
# 1. Re-bundle public datasets from ../tapetown-labels and ../tapetown-sessions
npm run build:data

# Optional: bundle primary-source pressing data when tapetown-pressing JSON is available
node scripts/build-datasets.mjs --pressing-file ../tapetown-pressing/out/pressing-feed.json

# 2. Run the full automated test suite (protocol, tools, live HTTP, stdio CLI, and all 12 House Rules)
npm test

# 3. Run locally on Cloudflare Workers runtime (requires wrangler installed)
npm run dev
```

---

## Connecting from AI Clients (Once Live on `mcp.tapetownstudio.com`)

### Remote Streamable HTTP (Claude Connectors, ChatGPT Connectors, Cursor)
- Server URL: `https://mcp.tapetownstudio.com/mcp`
- Authentication: None (public, strictly read-only)

### Local Stdio (`npx` / Claude Desktop / Cursor / Claude Code)
```json
{
  "mcpServers": {
    "tapetown-indie-mcp": {
      "command": "npx",
      "args": ["-y", "@tapetownstudio/indie-mcp"]
    }
  }
}
```

---

## Registry & Distribution Submission Checklist (Wait for Rasmus's Explicit OK)

Do **not** run any of these until Rasmus signs off:

1. **Cloudflare Deploy (`mcp.tapetownstudio.com`)**
   - Add Cloudflare for SaaS custom hostname `mcp.tapetownstudio.com` on `tapetownrecords.com` + CNAME in Wix DNS (`tapetownstudio.com`), matching `indielabels.tapetownstudio.com` and `sessions.tapetownstudio.com`.
   - Attach a Cloudflare WAF Rate Limiting rule on `mcp.tapetownstudio.com/mcp` (e.g., 60 requests/min/IP).
   - Run `npx wrangler deploy`.
   - Smoke-test `GET https://mcp.tapetownstudio.com/health`, `GET /.well-known/mcp.json`, `GET /llms.txt`, and `POST /mcp` (`initialize` + `tools/list`).
2. **GitHub Public Repo**
   - Publish `tapetownstudio/tapetown-indie-mcp` (MIT license, zero secrets, zero PII).
3. **npm Package (`@tapetownstudio/indie-mcp`)**
   - Verify `npm pack --dry-run` contains only `bin/`, `src/`, `README.md`, `SECURITY.md`.
   - Run `npm publish --access public`.
4. **MCP Directories & Registries**
   - **Official MCP Registry** (`registry.modelcontextprotocol.io`): submit server manifest pointing to `https://mcp.tapetownstudio.com/mcp` and `@tapetownstudio/indie-mcp`.
   - **Smithery** (`smithery.ai`): submit remote Streamable HTTP URL + GitHub repo.
   - **Glama** (`glama.ai/mcp`): submit GitHub repo + MIT license + read-only verification.
   - **PulseMCP** (`pulsemcp.com`): submit server listing under Music / Audio / Creative Tools.
5. **Sync Pressing Plant Feed (Follow-up)**
   - Export primary-source JSON from `tapetownstudio/tapetown-pressing` matching `expected_plant_schema` in `src/data/pressing.json`, run `node scripts/build-datasets.mjs --pressing-file <path>`, re-run `npm test`, and redeploy.
