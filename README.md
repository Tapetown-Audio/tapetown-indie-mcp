# Tapetown Studio Indie Music MCP Server (`@tapetown-audio/indie-mcp`)

A strictly read-only public Model Context Protocol (MCP) server built by [Tapetown Studio](https://www.tapetownstudio.com/) in Denmark for independent musicians and their AI assistants (Claude, ChatGPT Connectors, Cursor, Claude Code).

**Live Remote Endpoint:** `https://mcp.tapetownstudio.com/mcp` (Streamable HTTP, public, zero auth required)

## What It Exposes (Strictly Read-Only)

| Tool | Purpose | Public Data Source |
|---|---|---|
| `search_indie_labels` | Search 312 verified independent record labels by genre, country/region (including Europe & Nordic), demo policy, or artist/keyword | [indielabels.tapetownstudio.com](https://indielabels.tapetownstudio.com/) (Discogs CC0, MusicBrainz CC0, public label pages; zero email addresses) |
| `search_tapetown_sessions` | Search 78 verified live studio, on-location, concert, and KEXP sessions (2016-2026) with exact engineer credits & YouTube links | [sessions.tapetownstudio.com](https://sessions.tapetownstudio.com/) |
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

## Connecting from AI Clients

### Remote Streamable HTTP (Claude Connectors, ChatGPT Connectors, Cursor)
- Server URL: `https://mcp.tapetownstudio.com/mcp`
- Authentication: None (public, strictly read-only)

### Cursor / Claude Code (`.mcp.json`)
```json
{
  "mcpServers": {
    "tapetown-indie": {
      "type": "http",
      "url": "https://mcp.tapetownstudio.com/mcp"
    }
  }
}
```

### Local Stdio (From Source)
```bash
node bin/tapetown-indie-mcp.mjs
```

---

## Local Development & Verification

Requires Node.js >= 22 (zero runtime dependencies).

```bash
# 1. Re-bundle public datasets from ../tapetown-labels and ../tapetown-sessions
npm run build:data

# Optional: bundle primary-source pressing data when tapetown-pressing JSON is available
node scripts/build-datasets.mjs --pressing-file ../tapetown-pressing/out/pressing-feed.json

# 2. Run the full automated test suite (protocol, tools, live HTTP, stdio CLI, and house rules)
npm test

# 3. Run locally on Cloudflare Workers runtime
npm run dev
```

## Registry Manifests
- `server.json`: Official MCP Registry manifest (`io.github.tapetown-audio/tapetown-indie-mcp`, Streamable HTTP remote)
- `glama.json`: Glama directory maintainer manifest
