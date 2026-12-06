/**
 * Strictly read-only MCP JSON-RPC 2.0 protocol handler.
 * Implements MCP Streamable HTTP / stdio methods (protocolVersion 2025-03-26).
 */
import {
  TOOL_DEFINITIONS,
  RESOURCE_DEFINITIONS,
  callTool,
  readResource,
} from "./tools.ts";

export const SERVER_INFO = {
  name: "tapetown-indie-mcp",
  version: "0.1.0",
  title: "Tapetown Studio Indie Music MCP Server",
  websiteUrl: "https://www.tapetownstudio.com/",
};

export const SUPPORTED_PROTOCOL_VERSIONS = ["2025-03-26", "2024-11-05"];

export interface JsonRpcRequest {
  jsonrpc?: string;
  id?: string | number | null;
  method?: string;
  params?: Record<string, unknown>;
}

export interface JsonRpcResponse {
  jsonrpc: "2.0";
  id: string | number | null;
  result?: unknown;
  error?: {
    code: number;
    message: string;
    data?: unknown;
  };
}

function ok(id: string | number | null, result: unknown): JsonRpcResponse {
  return { jsonrpc: "2.0", id, result };
}

function err(id: string | number | null, code: number, message: string): JsonRpcResponse {
  return { jsonrpc: "2.0", id, error: { code, message } };
}

/**
 * Handles a single MCP JSON-RPC 2.0 message.
 * Returns null for JSON-RPC notifications (messages with no id, e.g. notifications/initialized).
 */
export function handleMcpMessage(msg: unknown): JsonRpcResponse | null {
  if (!msg || typeof msg !== "object" || Array.isArray(msg)) {
    return err(null, -32600, "Invalid Request: expected JSON-RPC 2.0 object.");
  }

  const req = msg as JsonRpcRequest;
  const id = req.id !== undefined ? req.id : null;
  const isNotification = req.id === undefined;

  if (req.jsonrpc !== "2.0" || typeof req.method !== "string") {
    return err(id, -32600, "Invalid Request: jsonrpc must be '2.0' and method must be a string.");
  }

  switch (req.method) {
    case "initialize": {
      const requested = typeof req.params?.protocolVersion === "string" ? req.params.protocolVersion : "2025-03-26";
      const protocolVersion = SUPPORTED_PROTOCOL_VERSIONS.includes(requested) ? requested : "2025-03-26";
      return ok(id, {
        protocolVersion,
        capabilities: {
          tools: { listChanged: false },
          resources: { subscribe: false, listChanged: false },
        },
        serverInfo: SERVER_INFO,
        instructions:
          "Strictly read-only MCP server for Tapetown Studio's public indie music datasets: search verified independent labels, browse Tapetown Sessions credits, compare pressing plants when synced, and match artists with Tapetown engineers (Rasmus Bredvig or Gustav Scheel) plus session prep checklists.",
      });
    }

    case "notifications/initialized":
    case "notifications/cancelled":
      return isNotification ? null : ok(id, {});

    case "ping":
      return ok(id, {});

    case "tools/list":
      return ok(id, { tools: TOOL_DEFINITIONS });

    case "tools/call": {
      const toolName = typeof req.params?.name === "string" ? req.params.name : "";
      const rawArgs = req.params?.arguments;
      if (!toolName) {
        return err(id, -32602, "Invalid params: 'name' is required for tools/call.");
      }
      if (rawArgs !== undefined && (typeof rawArgs !== "object" || rawArgs === null || Array.isArray(rawArgs))) {
        return err(id, -32602, "Invalid params: 'arguments' must be an object.");
      }
      try {
        const data = callTool(toolName, (rawArgs as Record<string, unknown>) || {});
        return ok(id, {
          content: [
            {
              type: "text",
              text: JSON.stringify(data, null, 2),
            },
          ],
          structuredContent: data,
          isError: false,
        });
      } catch (e) {
        const message = e instanceof Error ? e.message : "Tool execution error";
        if (message.startsWith("Unknown tool:")) {
          return err(id, -32602, message);
        }
        return ok(id, {
          content: [{ type: "text", text: message }],
          isError: true,
        });
      }
    }

    case "resources/list":
      return ok(id, { resources: RESOURCE_DEFINITIONS });

    case "resources/read": {
      const uri = typeof req.params?.uri === "string" ? req.params.uri : "";
      if (!uri) {
        return err(id, -32602, "Invalid params: 'uri' is required for resources/read.");
      }
      try {
        const res = readResource(uri);
        return ok(id, { contents: [res] });
      } catch (e) {
        const message = e instanceof Error ? e.message : "Resource not found";
        return err(id, -32002, message);
      }
    }

    default:
      return err(id, -32601, `Method not found: ${req.method}`);
  }
}
