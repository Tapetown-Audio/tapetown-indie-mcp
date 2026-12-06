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

## Links

- [Tapetown Studio](https://www.tapetownstudio.com/): mixing studio in central Aarhus, recording studio on Djursland, and building The Reserve at Friland on Djursland (opening 2027)
- [Indie Label Directory](https://indielabels.tapetownstudio.com/): ${stats.labels} independent labels sorted by sound
- [Tapetown Sessions](https://sessions.tapetownstudio.com/): ${stats.sessions} live sessions since 2016
- [Vinyl Pressing Plant Directory](https://vinylpressing.tapetownstudio.com/): vinyl pressing plants and primary-source published prices
- [Cassette Duplication Directory](https://cassetteduplication.tapetownstudio.com/): cassette duplication companies and primary-source published prices
- [Get a Quote](https://www.tapetownstudio.com/contact): send a rough mix and two reference records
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
    stdio_package: {
      npm: "@tapetownstudio/indie-mcp",
      command: "npx -y @tapetownstudio/indie-mcp",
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

    if (url.pathname === "/.well-known/mcp.json" && (method === "GET" || method === "HEAD")) {
      return jsonResponse(renderWellKnownMcp(), 200, { "cache-control": "public, max-age=300" });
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
