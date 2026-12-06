#!/usr/bin/env node
/**
 * Local stdio MCP wrapper for @tapetownstudio/indie-mcp.
 * Speaks newline-delimited JSON-RPC 2.0 over stdin/stdout so desktop clients
 * (Claude Desktop, Cursor, Claude Code) can run the exact same read-only tools locally.
 */
import readline from "node:readline";
import { handleMcpMessage } from "../src/mcp-protocol.ts";

const rl = readline.createInterface({
  input: process.stdin,
  crlfDelay: Infinity,
});

rl.on("line", (line) => {
  const trimmed = line.trim();
  if (!trimmed) return;
  let parsed;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    process.stdout.write(
      JSON.stringify({
        jsonrpc: "2.0",
        id: null,
        error: { code: -32700, message: "Parse error: invalid JSON." },
      }) + "\n"
    );
    return;
  }
  const reply = handleMcpMessage(parsed);
  if (reply !== null) {
    process.stdout.write(JSON.stringify(reply) + "\n");
  }
});
