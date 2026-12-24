import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

import worker, { renderLlmsTxt, renderWellKnownMcp } from "../src/worker.ts";
import { handleMcpMessage } from "../src/mcp-protocol.ts";
import {
  searchIndieLabels,
  searchTapetownSessions,
  comparePressingPlants,
  matchTapetownEngineerAndPrep,
  readResource,
  getDatasetStats,
} from "../src/tools.ts";
import { checkHouseRules, TAPETOWN_STUDIO_PROFILE } from "../src/house-rules.ts";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..");

async function postMcp(payload, env = {}) {
  const req = new Request("https://mcp.tapetownstudio.com/mcp", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload),
  });
  return worker.fetch(req, env);
}

test("dataset stats reflect bundled public Tapetown data", () => {
  const stats = getDatasetStats();
  assert.equal(stats.labels, 312);
  assert.equal(stats.genres, 17);
  assert.equal(stats.sessions, 78);
  assert.equal(stats.pressing_feed_status, "awaiting_sync");
  assert.equal(stats.pressing_plants, 0);
});

test("MCP initialize, ping, tools/list, and resources/list work", async () => {
  const initRes = await postMcp({
    jsonrpc: "2.0",
    id: 1,
    method: "initialize",
    params: { protocolVersion: "2025-03-26", clientInfo: { name: "test", version: "1.0" } },
  });
  assert.equal(initRes.status, 200);
  const initBody = await initRes.json();
  assert.equal(initBody.result.protocolVersion, "2025-03-26");
  assert.equal(initBody.result.serverInfo.name, "tapetown-indie-mcp");

  const notifRes = await postMcp({ jsonrpc: "2.0", method: "notifications/initialized" });
  assert.equal(notifRes.status, 202);

  const pingRes = await postMcp({ jsonrpc: "2.0", id: 2, method: "ping" });
  assert.equal(pingRes.status, 200);
  assert.deepEqual((await pingRes.json()).result, {});

  const listRes = await postMcp({ jsonrpc: "2.0", id: 3, method: "tools/list" });
  const listBody = await listRes.json();
  const names = listBody.result.tools.map((t) => t.name);
  assert.deepEqual(names, [
    "search_indie_labels",
    "search_tapetown_sessions",
    "compare_pressing_plants",
    "match_tapetown_engineer_and_prep",
  ]);
  for (const tool of listBody.result.tools) {
    assert.equal(tool.annotations.readOnlyHint, true);
    assert.equal(tool.annotations.destructiveHint, false);
  }

  const resList = await postMcp({ jsonrpc: "2.0", id: 4, method: "resources/list" });
  const resBody = await resList.json();
  assert.equal(resBody.result.resources.length, 3);
});

test("tool: search_indie_labels filters by genre, country, region, demos, and artist query", async () => {
  const shoegazeDemos = searchIndieLabels({ genre: "shoegaze", accepts_demos: true, limit: 10 });
  assert.ok(shoegazeDemos.total_matches >= 1);
  for (const l of shoegazeDemos.labels) {
    assert.ok(
      l.genres.includes("shoegaze") ||
        (l.other_styles || []).some((s) => s.toLowerCase().includes("shoegaze"))
    );
    assert.equal(l.demo_policy.status, "accepts");
    assert.ok(l.directory_page.startsWith("https://indielabels.tapetownstudio.com/labels/"));
  }

  const nordic = searchIndieLabels({ country: "Nordic", limit: 20 });
  assert.ok(nordic.total_matches >= 5);
  for (const l of nordic.labels) {
    assert.ok(["DK", "SE", "NO", "FI", "IS", "FO"].includes(l.country));
  }

  const usPostPunk = searchIndieLabels({ genre: "post-punk", country: "United States", limit: 10 });
  assert.ok(usPostPunk.total_matches >= 1);
  for (const l of usPostPunk.labels) {
    assert.equal(l.country, "US");
  }

  // Test through MCP JSON-RPC endpoint
  const rpcRes = await postMcp({
    jsonrpc: "2.0",
    id: 10,
    method: "tools/call",
    params: { name: "search_indie_labels", arguments: { genre: "dream pop", country: "Europe", limit: 5 } },
  });
  assert.equal(rpcRes.status, 200);
  const rpcBody = await rpcRes.json();
  assert.equal(rpcBody.result.isError, false);
  assert.ok(rpcBody.result.structuredContent.total_matches >= 1);
});

test("tool: search_tapetown_sessions returns verified Rasmus and Gustav credits", () => {
  const iceage = searchTapetownSessions({ artist: "Iceage" });
  assert.equal(iceage.total_matches, 1);
  assert.equal(iceage.sessions[0].year, 2021);
  assert.match(iceage.sessions[0].credits, /Rasmus Bredvig/);
  assert.match(iceage.sessions[0].youtube_url, /^https:\/\/www\.youtube\.com\/watch\?v=/);

  const gustav2026 = searchTapetownSessions({ genre: "Gustav", year: 2026 });
  assert.ok(gustav2026.total_matches >= 8);
  for (const s of gustav2026.sessions) {
    assert.equal(s.year, 2026);
    assert.match(s.credits, /Gustav Scheel/);
  }

  const kexp = searchTapetownSessions({ format: "kexp" });
  assert.equal(kexp.total_matches, 4);

  const shoegaze = searchTapetownSessions({ genre: "shoegaze" });
  assert.ok(shoegaze.total_matches >= 3);
});

test("tool: compare_pressing_plants handles awaiting_sync cleanly without inventing prices", () => {
  const vinyl = comparePressingPlants({ format: "vinyl", region: "Europe", quantity: 300 });
  assert.equal(vinyl.feed_status, "awaiting_sync");
  assert.deepEqual(vinyl.plants, []);
  assert.equal(vinyl.directories.vinyl, "https://vinylpressing.tapetownstudio.com/");
  assert.match(vinyl.message, /no prices are invented/i);
  assert.match(vinyl.mastering_note, /in-house \(Gustav Scheel\), and with Emil Thomsen at ET Mastering/);

  // Also test comparison logic against a synthetic verified fixture
  const fixtureFeed = {
    feed_status: "bundled",
    schema_version: 1,
    directories: {
      vinyl: "https://vinylpressing.tapetownstudio.com/",
      cassette: "https://cassetteduplication.tapetownstudio.com/",
    },
    plants: [
      {
        id: "plant-a",
        name: "Plant A Vinyl",
        format: "vinyl",
        country: "DE",
        region: "Europe",
        website: "https://planta.example",
        turnaround_weeks: "8-10",
        price_tiers: [
          { quantity: 300, spec: "12-inch 140g black vinyl", currency: "EUR", total_price: 1650 },
          { quantity: 500, spec: "12-inch 140g black vinyl", currency: "EUR", total_price: 2250 },
        ],
      },
      {
        id: "plant-b",
        name: "Plant B Vinyl",
        format: "vinyl",
        country: "CZ",
        region: "Europe",
        website: "https://plantb.example",
        turnaround_weeks: "6-8",
        price_tiers: [
          { quantity: 300, spec: "12-inch 140g black vinyl", currency: "EUR", total_price: 1490 },
        ],
      },
      {
        id: "plant-c",
        name: "Plant C Cassette",
        format: "cassette",
        country: "US",
        region: "North America",
        website: "https://plantc.example",
        turnaround_weeks: "3-4",
        price_tiers: [
          { quantity: 100, spec: "C40 ferro cassette", currency: "USD", total_price: 390 },
        ],
      },
    ],
  };

  const compared = comparePressingPlants({ format: "vinyl", region: "Europe", quantity: 300 }, fixtureFeed);
  assert.equal(compared.feed_status, "bundled");
  assert.equal(compared.total_matches, 2);
  assert.equal(compared.plants[0].id, "plant-b");
  assert.equal(compared.plants[0].closest_tier.total_price, 1490);

  const cassette = comparePressingPlants({ format: "cassette", region: "US", quantity: 100 }, fixtureFeed);
  assert.equal(cassette.total_matches, 1);
  assert.equal(cassette.plants[0].id, "plant-c");
});

test("tool: match_tapetown_engineer_and_prep matches engineers accurately and obeys all house rules", () => {
  const mixingShoegaze = matchTapetownEngineerAndPrep({
    genre: "shoegaze",
    recording_style: "live-in-room",
    service: "mixing",
    country_or_timezone: "US (EST)",
  });
  assert.equal(mixingShoegaze.recommendation.primary_engineer.name, "Rasmus Bredvig");
  assert.equal(mixingShoegaze.recommendation.primary_engineer.title, "producer and mixing engineer");
  assert.equal(mixingShoegaze.how_to_get_a_quote.quote_url, "https://www.tapetownstudio.com/contact");
  assert.deepEqual(mixingShoegaze.how_to_get_a_quote.currencies, ["DKK", "EUR", "USD"]);
  assert.ok(mixingShoegaze.prep_checklist.length >= 4);
  assert.ok(mixingShoegaze.relevant_verified_credits.length >= 3);

  const mastering = matchTapetownEngineerAndPrep({
    genre: "post-punk",
    recording_style: "overdubbed",
    service: "mastering",
    country_or_timezone: "Australia",
  });
  assert.equal(mastering.recommendation.primary_engineer.name, "Gustav Scheel");
  assert.equal(mastering.recommendation.primary_engineer.title, "mixing and mastering engineer");
  assert.match(mastering.studio.mastering_options, /in-house \(Gustav Scheel\), and with Emil Thomsen at ET Mastering/);

  const liveRec = matchTapetownEngineerAndPrep({
    genre: "indie folk",
    recording_style: "live-in-room",
    service: "live-recording",
    country_or_timezone: "Denmark",
  });
  assert.equal(liveRec.recommendation.primary_engineer.name, "Rasmus Bredvig");
  assert.equal(liveRec.recommendation.service_page, "https://www.tapetownstudio.com/live-recording-mixing");
});

test("HTTP security: read-only methods, discovery endpoints, 413 body limit, and rate limiter hook", async () => {
  const health = await worker.fetch(new Request("https://mcp.tapetownstudio.com/health"));
  assert.equal(health.status, 200);
  const healthJson = await health.json();
  assert.equal(healthJson.read_only, true);

  const wellKnown = await worker.fetch(new Request("https://mcp.tapetownstudio.com/.well-known/mcp.json"));
  assert.equal(wellKnown.status, 200);
  const wkJson = await wellKnown.json();
  assert.equal(wkJson.transport.read_only, true);
  assert.equal(wkJson.transport.url, "https://mcp.tapetownstudio.com/mcp");

  const llms = await worker.fetch(new Request("https://mcp.tapetownstudio.com/llms.txt"));
  assert.equal(llms.status, 200);
  assert.match(await llms.text(), /Tapetown Studio Indie Music MCP Server/);

  for (const forbiddenMethod of ["PUT", "PATCH", "DELETE"]) {
    const res = await worker.fetch(new Request("https://mcp.tapetownstudio.com/mcp", { method: forbiddenMethod }));
    assert.equal(res.status, 405, `Expected 405 for ${forbiddenMethod}`);
  }

  // Oversized body rejected with 413
  const bigBody = JSON.stringify({ jsonrpc: "2.0", id: 1, method: "ping", pad: "x".repeat(20000) });
  const bigRes = await worker.fetch(
    new Request("https://mcp.tapetownstudio.com/mcp", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: bigBody,
    })
  );
  assert.equal(bigRes.status, 413);

  // Rate limiter hook blocks with 429 when limit returns success: false
  const limited = await postMcp(
    { jsonrpc: "2.0", id: 1, method: "ping" },
    { RATE_LIMITER: { async limit() { return { success: false }; } } }
  );
  assert.equal(limited.status, 429);
});

test("every response tells search engines not to index the endpoint", async () => {
  for (const path of ["/", "/health", "/llms.txt", "/robots.txt", "/.well-known/mcp.json", "/nothing-here"]) {
    const res = await worker.fetch(new Request(`https://mcp.tapetownstudio.com${path}`));
    assert.equal(res.headers.get("x-robots-tag"), "noindex", path);
  }
  const wrongMethod = await worker.fetch(new Request("https://mcp.tapetownstudio.com/mcp", { method: "PUT" }));
  assert.equal(wrongMethod.headers.get("x-robots-tag"), "noindex");
});

test("Streamable HTTP Worker roundtrip: batch JSON-RPC, resources/read, and error codes", async () => {
  // Batch JSON-RPC 2.0 call with two tools and one resource read
  const batchRes = await postMcp([
    {
      jsonrpc: "2.0",
      id: 99,
      method: "tools/call",
      params: {
        name: "match_tapetown_engineer_and_prep",
        arguments: { genre: "post-punk", recording_style: "live-in-room", service: "mixing", country_or_timezone: "UK" },
      },
    },
    {
      jsonrpc: "2.0",
      id: 100,
      method: "resources/read",
      params: { uri: "tapetown://studio/profile" },
    },
    {
      jsonrpc: "2.0",
      id: 101,
      method: "tools/call",
      params: { name: "compare_pressing_plants", arguments: { format: "vinyl", region: "Europe", quantity: 300 } },
    },
  ]);
  assert.equal(batchRes.status, 200);
  const batchData = await batchRes.json();
  assert.equal(batchData.length, 3);
  assert.equal(batchData[0].id, 99);
  assert.equal(batchData[0].result.structuredContent.recommendation.primary_engineer.name, "Rasmus Bredvig");
  assert.equal(batchData[1].id, 100);
  assert.equal(JSON.parse(batchData[1].result.contents[0].text).name, "Tapetown Studio");
  assert.equal(batchData[2].id, 101);
  assert.equal(batchData[2].result.structuredContent.feed_status, "awaiting_sync");

  // Invalid JSON -> -32700 Parse error
  const badJsonRes = await worker.fetch(
    new Request("https://mcp.tapetownstudio.com/mcp", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "{not valid json",
    })
  );
  assert.equal(badJsonRes.status, 400);
  assert.equal((await badJsonRes.json()).error.code, -32700);

  // Unknown method -> -32601
  const unknownMethod = await postMcp({ jsonrpc: "2.0", id: 102, method: "tools/delete" });
  assert.equal((await unknownMethod.json()).error.code, -32601);

  // Unknown tool -> -32602
  const unknownTool = await postMcp({ jsonrpc: "2.0", id: 103, method: "tools/call", params: { name: "write_db" } });
  assert.equal((await unknownTool.json()).error.code, -32602);
});

test("stdio CLI wrapper speaks valid JSON-RPC 2.0 over stdin/stdout", async () => {
  const binPath = path.join(REPO_ROOT, "bin", "tapetown-indie-mcp.mjs");
  const child = spawn(process.execPath, [binPath], { stdio: ["pipe", "pipe", "pipe"] });

  const lines = [];
  let stderr = "";
  child.stderr.on("data", (d) => { stderr += d.toString(); });

  const done = new Promise((resolve, reject) => {
    let buf = "";
    child.stdout.on("data", (d) => {
      buf += d.toString();
      const parts = buf.split("\n");
      buf = parts.pop() || "";
      for (const p of parts) {
        if (p.trim()) lines.push(JSON.parse(p));
      }
      if (lines.length >= 2) {
        child.stdin.end();
      }
    });
    child.on("close", (code) => {
      if (code !== 0) reject(new Error(`stdio exited ${code}: ${stderr}`));
      else resolve();
    });
  });

  child.stdin.write(JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize", params: {} }) + "\n");
  child.stdin.write(
    JSON.stringify({
      jsonrpc: "2.0",
      id: 2,
      method: "tools/call",
      params: { name: "search_tapetown_sessions", arguments: { artist: "shinyhunt" } },
    }) + "\n"
  );

  await done;
  assert.equal(lines.length, 2);
  assert.equal(lines[0].result.serverInfo.name, "tapetown-indie-mcp");
  assert.equal(lines[1].result.structuredContent.sessions[0].artist, "shinyhunt");
});

test("HOUSE RULES AUDIT: zero violations across profile, discovery, resources, and all tool outputs", () => {
  const brandPayloads = [
    ["studio_profile", JSON.stringify(TAPETOWN_STUDIO_PROFILE)],
    ["llms_txt", renderLlmsTxt()],
    ["well_known_mcp", JSON.stringify(renderWellKnownMcp())],
    ["resource_profile", readResource("tapetown://studio/profile").text],
    ["resource_labels_summary", readResource("tapetown://labels/summary").text],
    ["resource_sessions_summary", readResource("tapetown://sessions/summary").text],
    ["match_mixing", JSON.stringify(matchTapetownEngineerAndPrep({ genre: "shoegaze", recording_style: "live-in-room", service: "mixing", country_or_timezone: "US" }))],
    ["match_mastering", JSON.stringify(matchTapetownEngineerAndPrep({ genre: "post-punk", recording_style: "overdubbed", service: "mastering", country_or_timezone: "CA" }))],
    ["match_both", JSON.stringify(matchTapetownEngineerAndPrep({ genre: "dream pop", recording_style: "hybrid", service: "mixing-and-mastering", country_or_timezone: "AU" }))],
    ["match_live", JSON.stringify(matchTapetownEngineerAndPrep({ genre: "indie folk", recording_style: "live-in-room", service: "live-recording", country_or_timezone: "DK" }))],
    ["pressing_vinyl", JSON.stringify(comparePressingPlants({ format: "vinyl", region: "Europe", quantity: 300 }))],
    ["pressing_cassette", JSON.stringify(comparePressingPlants({ format: "cassette", region: "UK", quantity: 100 }))],
  ];

  for (const [label, text] of brandPayloads) {
    const violations = checkHouseRules(text);
    assert.deepEqual(violations, [], `House rule violation in ${label}: ${violations.join("; ")}`);
    // Ensure zero Tapetown currency prices like "$400" or "€500" or "2500 DKK"
    assert.doesNotMatch(text, /(\$|€|£)\s*\d|\b\d{3,5}\s*(DKK|EUR|USD|GBP)\b/i, `Unexpected price figure in ${label}`);
  }

  // Verify every single bundled label and session has zero emails, zero Djursland towns, zero brand-firewall leaks
  const allLabels = searchIndieLabels({ limit: 50 });
  const allSessions = searchTapetownSessions({ limit: 50 });
  for (const [label, text] of [
    ["sample_labels", JSON.stringify(allLabels)],
    ["sample_sessions", JSON.stringify(allSessions)],
  ]) {
    assert.doesNotMatch(text, /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}|mailto:/i, `Email found in ${label}`);
    assert.doesNotMatch(text, /\b(ebeltoft|rønde|ronde|feldballe|stenvad|shitty plugins|meme plugins|audio pope|onchain audio|offsites)\b/i, `Forbidden term in ${label}`);
  }

  // Verify Iceage and Elias Ronnenfelt are never paired redundantly in any single engineer-match credit list
  for (const genre of ["post-punk", "indie rock", "punk", "alternative rock"]) {
    const res = matchTapetownEngineerAndPrep({ genre, recording_style: "live-in-room", service: "mixing" });
    const artists = res.relevant_verified_credits.map((c) => c.artist.toLowerCase());
    assert.ok(!(artists.includes("iceage") && artists.some((a) => a.includes("elias"))), "Must not pair Iceage and Elias Ronnenfelt redundantly");
  }
});
