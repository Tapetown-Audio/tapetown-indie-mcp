/**
 * Cloudflare Workers entrypoint for mcp.tapetownstudio.com.
 *
 * Strictly read-only public MCP server:
 * - POST /mcp                  -> Streamable HTTP MCP JSON-RPC 2.0 endpoint
 * - GET  /                     -> Human/agent overview JSON
 * - GET  /health               -> Health check + bundled dataset counts
 * - GET  /llms.txt             -> Plain-text agent catalog
 * - GET  /.well-known/mcp.json -> MCP discovery metadata
 *
 * Security invariants:
 * - Zero PII, zero personal emails, zero API keys, zero DB writes, zero LLM calls
 * - Max request body: 16 KB (prevents memory exhaustion)
 * - Optional Cloudflare Rate Limiting binding hook (env.RATE_LIMITER)
 * - Rejects PUT / PATCH / DELETE with 405
 */
import { handleMcpMessage, SERVER_INFO } from "./mcp-protocol.ts";
import { TOOL_DEFINITIONS, RESOURCE_DEFINITIONS, getDatasetStats } from "./tools.ts";

export interface RateLimiterBinding {
  limit(opts: { key: string }): Promise<{ success: boolean }>;
}

export interface Env {
  RATE_LIMITER?: RateLimiterBinding;
}

const MAX_BODY_BYTES = 16 * 1024;
const PUBLIC_BASE = "https://mcp.tapetownstudio.com";

const CORS_HEADERS: Record<string, string> = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, POST, OPTIONS",
  "access-control-allow-headers": "content-type, accept, mcp-protocol-version, mcp-session-id",
  "x-content-type-options": "nosniff",
  "referrer-policy": "no-referrer",
  // An endpoint for programs, not a page for search results.
  "x-robots-tag": "noindex",
};

function jsonResponse(body: unknown, status = 200, extraHeaders: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body, null, 2) + "\n", {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      ...CORS_HEADERS,
      ...extraHeaders,
    },
  });
}

function textResponse(body: string, status = 200, contentType = "text/plain; charset=utf-8"): Response {
  return new Response(body, {
    status,
    headers: {
      "content-type": contentType,
      ...CORS_HEADERS,
    },
  });
}

export function renderLlmsTxt(): string {
  const stats = getDatasetStats();
  const toolLines = TOOL_DEFINITIONS.map((t) => `- \`${t.name}\`: ${t.description}`).join("\n");
  const resourceLines = RESOURCE_DEFINITIONS.map((r) => `- \`${r.uri}\`: ${r.description}`).join("\n");
  return `# Tapetown Studio Indie Music MCP Server

> A strictly read-only public Model Context Protocol (MCP) server for independent musicians and AI assistants, built by Tapetown Studio in Denmark.

Endpoint: ${PUBLIC_BASE}/mcp (Streamable HTTP, JSON-RPC 2.0)
Discovery: ${PUBLIC_BASE}/.well-known/mcp.json
Datasets bundled: ${stats.labels} independent record labels across ${stats.genres} genres, ${stats.sessions} verified Tapetown Sessions (2016-2026), and Tapetown Studio engineer matching.

## Safety & Privacy

- Strictly read-only: no database writes, no accounts, no cookies, no tracking, no LLM calls.
- Serves only already-public data (Discogs CC0, MusicBrainz CC0, public label pages, public Tapetown Sessions archive, public studio facts).
- Zero email addresses and zero Tapetown price claims. Tapetown quotes projects individually after hearing a rough mix in DKK, EUR, or USD.

## Tools

${toolLines}

## Resources

${resourceLines}

## Mixing & Mastering at Tapetown Studio

Tapetown Studio mixes and masters post-punk, shoegaze, indie rock, dream pop, slowcore, noise/garage rock, indie folk, Americana, alt-country, indie pop, and live albums remotely for bands in Europe, the UK, the US, Canada, Australia, and Scandinavia. Every project is quoted individually in DKK, EUR, or USD after hearing a rough mix, with no public prices. Mastering is handled in-house (Gustav Scheel), and with Emil Thomsen at ET Mastering.

Locations: mix studio in central Aarhus (open and operating), recording studio on Djursland, and The Reserve at Friland on Djursland inside Mols Bjerge National Park (about 30 minutes from Aarhus, under 10 minutes from Aarhus Airport, opening in 2027, https://thereserve.dk/).

- [Online mixing](https://www.tapetownstudio.com/online-mixing): remote hybrid analog mixing for bands worldwide
- [Online mastering](https://www.tapetownstudio.com/online-mastering): dynamic mastering for streaming, vinyl, and cassette, in-house (Gustav Scheel), and with Emil Thomsen at ET Mastering
- [Post-punk mixing](https://www.tapetownstudio.com/post-punk-mixing): post-punk, noise rock, and garage rock mixing
- [Shoegaze mixing](https://www.tapetownstudio.com/shoegaze-mixing): shoegaze, dream pop, and slowcore mixing
- [Indie rock mixing](https://www.tapetownstudio.com/indie-rock-mixing): guitar-driven indie rock and alternative mixing
- [Folk, country, and Americana mixing](https://www.tapetownstudio.com/folk-country-mixing): indie folk, Americana, alt-country, and indie pop mixing
- [Live recording and live album mixing](https://www.tapetownstudio.com/live-recording-mixing): concert multitracks, festival sets, and live albums
- [Rasmus Bredvig](https://www.tapetownstudio.com/rasmus-bredvig): producer and mixing engineer at Tapetown Studio (ORCID: https://orcid.org/0009-0009-3449-3097)
- [Gustav Scheel](https://www.tapetownstudio.com/gustav-scheel): mixing and mastering engineer at Tapetown Studio (https://www.gustavscheel.com/)
- [Contact](https://www.tapetownstudio.com/contact): send a rough mix and two reference records for an individual quote in DKK, EUR, or USD

## Free Tools & Directories from Tapetown Studio

- [Pre-Flight](https://prep.tapetownstudio.com/): browser-local WAV and AIFF multitrack and stereo master pre-flight checker
- [Mix Notes to Markers](https://markers.tapetownstudio.com/): convert plain-text mix revision notes into DAW marker files (.mid, REAPER CSV, Audacity, Pro Tools)
- [Release Credits](https://credits.tapetownstudio.com/): release credits validator, formatter, and Schema.org MusicAlbum JSON-LD generator
- [Phase Lab](https://phase.tapetownstudio.com/): browser-local multi-mic WAV phase alignment (GCC-PHAT) and 2D mic-bleed / comb-filter workbench
- [Vinyl & Cassette Planner](https://vinylplanner.tapetownstudio.com/): vinyl and cassette side-length sequencer, inner-groove speed visualizer, WAV cutting check, and cue sheet exporter
- [Recall Sheet](https://recall.tapetownstudio.com/): open .recall.json analog outboard recall builder, revision diff engine, and printable 19-inch rack SVG/PDF sheets
- [Room Acoustics](https://acoustics.tapetownstudio.com/): rectangular room modes, Bolt/Bonello checks, SBIR boundary nulls, first-reflection coordinates, and Miki (1990) porous absorber curves
- [MCP Server](https://mcp.tapetownstudio.com/): strictly read-only Model Context Protocol server for indie labels, Tapetown Sessions, pressing plants, and engineer prep
- [Tapetown Sessions](https://sessions.tapetownstudio.com/): ${stats.sessions} live sessions recorded, mixed, or filmed by Tapetown Studio in one take since 2016
- [Indie Labels](https://indielabels.tapetownstudio.com/): ${stats.labels} independent record labels sorted by genre and country
- [Vinyl Pressing](https://vinylpressing.tapetownstudio.com/): vinyl pressing plants and primary-source published prices
- [Cassette Duplication](https://cassetteduplication.tapetownstudio.com/): cassette duplication companies and primary-source published prices
- [Music Blogs](https://musicblogs.tapetownstudio.com/): free directory of independent music blogs and publications
`;
}

export function renderWellKnownMcp() {
  const stats = getDatasetStats();
  return {
    schema_version: "1.0",
    name: SERVER_INFO.name,
    title: SERVER_INFO.title,
    version: SERVER_INFO.version,
    description:
      "Strictly read-only public MCP server for Tapetown Studio's Indie Label Directory, Tapetown Sessions archive, pressing plant comparison hook, and engineer prep guide.",
    publisher: {
      "@id": "https://www.tapetownstudio.com/#organization",
      name: "Tapetown Studio",
      url: "https://www.tapetownstudio.com/",
    },
    transport: {
      type: "streamable-http",
      url: `${PUBLIC_BASE}/mcp`,
      authentication: "none",
      read_only: true,
    },
    // Not on npm: run it from a clone of the repository.
    stdio: {
      repository: "https://github.com/Tapetown-Audio/tapetown-indie-mcp",
      command: "node bin/tapetown-indie-mcp.mjs",
    },
    datasets: stats,
    tools: TOOL_DEFINITIONS.map((t) => ({ name: t.name, description: t.description })),
    resources: RESOURCE_DEFINITIONS.map((r) => ({ uri: r.uri, name: r.name })),
  };
}

async function readBoundedText(request: Request, maxBytes: number): Promise<{ ok: true; text: string } | { ok: false; status: number; error: string }> {
  const contentLength = request.headers.get("content-length");
  if (contentLength && Number(contentLength) > maxBytes) {
    return { ok: false, status: 413, error: `Request body exceeds ${maxBytes} byte limit.` };
  }
  if (!request.body) {
    return { ok: false, status: 400, error: "Empty request body." };
  }
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel();
        return { ok: false, status: 413, error: `Request body exceeds ${maxBytes} byte limit.` };
      }
      chunks.push(value);
    }
  }
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    merged.set(c, offset);
    offset += c.byteLength;
  }
  return { ok: true, text: new TextDecoder().decode(merged) };
}

export default {
  async fetch(request: Request, env: Env = {}): Promise<Response> {
    const url = new URL(request.url);
    const method = request.method.toUpperCase();

    if (method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    if (method !== "GET" && method !== "POST" && method !== "HEAD") {
      return jsonResponse({ error: "Method not allowed. This MCP server is strictly read-only." }, 405, {
        allow: "GET, POST, OPTIONS",
      });
    }

    // Optional Cloudflare Workers Rate Limiting binding (per-IP, zero PII stored)
    if (env.RATE_LIMITER) {
      const ip = request.headers.get("cf-connecting-ip") || "unknown";
      const { success } = await env.RATE_LIMITER.limit({ key: `mcp:${ip}` });
      if (!success) {
        return jsonResponse({ error: "Rate limit exceeded. Try again shortly." }, 429, {
          "retry-after": "60",
        });
      }
    }

    if (url.pathname === "/health" && (method === "GET" || method === "HEAD")) {
      return jsonResponse({ status: "ok", server: SERVER_INFO, datasets: getDatasetStats(), read_only: true });
    }

    if (url.pathname === "/llms.txt" && (method === "GET" || method === "HEAD")) {
      return textResponse(renderLlmsTxt(), 200, "text/plain; charset=utf-8");
    }

    if (url.pathname === "/7a9c4e2f1b8d6034a5e9f2c8d1b4a6e3.txt" && (method === "GET" || method === "HEAD")) {
      return textResponse("7a9c4e2f1b8d6034a5e9f2c8d1b4a6e3\n", 200, "text/plain; charset=utf-8");
    }

    if (url.pathname === "/robots.txt" && (method === "GET" || method === "HEAD")) {
      return textResponse(
        "User-agent: *\nAllow: /\n# Agent catalog: https://mcp.tapetownstudio.com/llms.txt\n# Full tools hub: https://tools.tapetownstudio.com/\n",
        200,
        "text/plain; charset=utf-8"
      );
    }

    if (url.pathname === "/.well-known/mcp.json" && (method === "GET" || method === "HEAD")) {
      return jsonResponse(renderWellKnownMcp(), 200, { "cache-control": "public, max-age=300" });
    }

    if (url.pathname === "/.well-known/mcp-registry-auth" && (method === "GET" || method === "HEAD")) {
      return textResponse(
        "v=MCPv1; k=ed25519; p=2JiIq4XI2FeYwZIohduzJT6zO5Tl9+9d7oP1RUHgftY=\n",
        200,
        "text/plain; charset=utf-8"
      );
    }

    if (url.pathname === "/" && (method === "GET" || method === "HEAD")) {
      return jsonResponse(
        {
          name: SERVER_INFO.title,
          mcp_endpoint: `${PUBLIC_BASE}/mcp`,
          discovery: `${PUBLIC_BASE}/.well-known/mcp.json`,
          llms_txt: `${PUBLIC_BASE}/llms.txt`,
          read_only: true,
          datasets: getDatasetStats(),
          tools: TOOL_DEFINITIONS.map((t) => t.name),
        },
        200,
        { "cache-control": "public, max-age=300" }
      );
    }

    if (url.pathname === "/mcp") {
      if (method === "GET") {
        return jsonResponse(
          {
            error: "Use POST /mcp with JSON-RPC 2.0 (application/json) for Streamable HTTP MCP requests.",
            discovery: `${PUBLIC_BASE}/.well-known/mcp.json`,
          },
          405,
          { allow: "POST, OPTIONS" }
        );
      }

      if (method === "POST") {
        const bodyResult = await readBoundedText(request, MAX_BODY_BYTES);
        if (!bodyResult.ok) {
          return jsonResponse(
            { jsonrpc: "2.0", id: null, error: { code: -32600, message: bodyResult.error } },
            bodyResult.status
          );
        }

        let parsed: unknown;
        try {
          parsed = JSON.parse(bodyResult.text);
        } catch {
          return jsonResponse(
            { jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error: invalid JSON." } },
            400
          );
        }

        if (Array.isArray(parsed)) {
          if (parsed.length === 0 || parsed.length > 10) {
            return jsonResponse(
              { jsonrpc: "2.0", id: null, error: { code: -32600, message: "Batch must contain 1 to 10 requests." } },
              400
            );
          }
          const responses = parsed.map((item) => handleMcpMessage(item)).filter((r) => r !== null);
          if (responses.length === 0) {
            return new Response(null, { status: 202, headers: CORS_HEADERS });
          }
          return jsonResponse(responses, 200);
        }

        const reply = handleMcpMessage(parsed);
        if (reply === null) {
          return new Response(null, { status: 202, headers: CORS_HEADERS });
        }
        return jsonResponse(reply, 200);
      }
    }

    return jsonResponse({ error: "Not found", endpoints: ["/", "/health", "/llms.txt", "/.well-known/mcp.json", "/mcp"] }, 404);
  },
};
