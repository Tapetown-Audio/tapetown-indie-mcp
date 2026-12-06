#!/usr/bin/env node
/**
 * Build-time dataset bundler for tapetown-indie-mcp.
 *
 * Reads ONLY already-public data from sister repos at build time:
 *   1. ../tapetown-labels/out/labels/*.json (strictly publish === true && description non-empty)
 *   2. ../tapetown-labels/config/genres.json
 *   3. ../tapetown-sessions/public/sessions.json
 *   4. Optional pressing JSON feed (--pressing-file <path> or PRESSING_FEED_FILE env)
 *
 * Writes normalized, PII-free, email-free, house-rule-checked JSON into src/data/.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..");
const REPOS_PARENT = path.resolve(REPO_ROOT, "..");
const OUT_DIR = path.join(REPO_ROOT, "src", "data");

const EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}|mailto:/i;
const FORBIDDEN_RE = /\b(ebeltoft|rønde|ronde|feldballe|stenvad|shitty plugins|meme plugins|audio pope|onchain audio|offsites|brainrot audio|cursed dsp|dev hynes|little simz)\b/i;

function parseArgs(argv) {
  const args = {
    labelsDir: path.join(REPOS_PARENT, "tapetown-labels", "out", "labels"),
    genresFile: path.join(REPOS_PARENT, "tapetown-labels", "config", "genres.json"),
    sessionsFile: path.join(REPOS_PARENT, "tapetown-sessions", "public", "sessions.json"),
    pressingFile: process.env.PRESSING_FEED_FILE || "",
  };
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i];
    const v = argv[i + 1];
    if (k === "--labels-dir" && v) { args.labelsDir = path.resolve(v); i++; }
    else if (k === "--genres-file" && v) { args.genresFile = path.resolve(v); i++; }
    else if (k === "--sessions-file" && v) { args.sessionsFile = path.resolve(v); i++; }
    else if (k === "--pressing-file" && v) { args.pressingFile = path.resolve(v); i++; }
  }
  return args;
}

function cleanHttpUrl(value) {
  const u = Array.isArray(value) ? value[0] : value;
  if (typeof u !== "string") return null;
  if (!/^https?:\/\//i.test(u)) return null;
  if (EMAIL_RE.test(u)) return null;
  return u;
}

function assertCleanPayload(label, text) {
  const emailMatch = EMAIL_RE.exec(text);
  if (emailMatch) {
    throw new Error(`Build blocked: email address found in ${label}: ${emailMatch[0]}`);
  }
  const forbiddenMatch = FORBIDDEN_RE.exec(text);
  if (forbiddenMatch) {
    throw new Error(`Build blocked: forbidden term found in ${label}: ${forbiddenMatch[0]}`);
  }
}

function buildLabels(labelsDir, genresFile) {
  const genresDoc = JSON.parse(fs.readFileSync(genresFile, "utf8"));
  const genres = (genresDoc.genres || []).map((g) => ({
    slug: g.slug,
    name: g.name,
  }));
  const validGenres = new Set(genres.map((g) => g.slug));

  const files = fs.readdirSync(labelsDir).filter((f) => f.endsWith(".json")).sort();
  const labels = [];

  for (const file of files) {
    const rec = JSON.parse(fs.readFileSync(path.join(labelsDir, file), "utf8"));
    const desc = (rec.description || "").trim();
    // Match indielabels.tapetownstudio.com site.json mode: list="noted"
    if (rec.publish !== true || !desc) continue;

    const links = rec.links || {};
    const dp = rec.demo_policy || {};
    const artistsPool = [];
    for (const a of rec.example_artists || []) {
      const name = typeof a === "object" && a ? a.name : a;
      if (name && !artistsPool.includes(name)) artistsPool.push(String(name));
    }
    for (const a of rec.artists_recent || []) {
      const name = typeof a === "object" && a ? a.name : a;
      if (name && !artistsPool.includes(name)) artistsPool.push(String(name));
    }
    for (const a of rec.artists_all || []) {
      const name = typeof a === "object" && a ? a.name : a;
      if (name && !artistsPool.includes(name)) artistsPool.push(String(name));
    }

    const demoNote = (dp.note || "").trim();
    const record = {
      id: rec.id,
      name: rec.name,
      url: `https://indielabels.tapetownstudio.com/labels/${rec.id}/`,
      city: rec.city || null,
      country: rec.country ? String(rec.country).toUpperCase() : null,
      founded_year: rec.founded_year || null,
      genres: (rec.genres || []).filter((g) => validGenres.has(g)),
      other_styles: (rec.other_styles || []).slice(0, 6),
      formats: (rec.formats || []).filter((f) => ["vinyl", "cd", "cassette"].includes(String(f).toLowerCase())),
      description: desc,
      artists: artistsPool.slice(0, 10),
      demo_status: dp.status || "not_stated",
      demo_note: demoNote && !EMAIL_RE.test(demoNote) ? demoNote : null,
      demo_url: cleanHttpUrl(dp.source_url),
      website: cleanHttpUrl(links.site),
      bandcamp: cleanHttpUrl(links.bandcamp),
      quiet: Boolean(rec.active && rec.active.quiet),
    };
    labels.push(record);
  }

  labels.sort((a, b) => a.name.toLowerCase().localeCompare(b.name.toLowerCase()));
  return {
    source: "https://indielabels.tapetownstudio.com/",
    attribution: "Label data from Discogs (CC0 data dump), MusicBrainz (CC0), and the labels' own pages, curated by Tapetown Studio.",
    count: labels.length,
    genres,
    labels,
  };
}

function buildSessions(sessionsFile) {
  const raw = JSON.parse(fs.readFileSync(sessionsFile, "utf8"));
  const sessions = raw.map((s) => ({
    id: s.id,
    artist: s.artist,
    title: s.title,
    year: s.year,
    published: s.published || null,
    setting: s.setting,
    venue: s.venue || null,
    role: s.role,
    credits: s.credits,
    featured: Boolean(s.featured),
    channel_name: s.channelName || "Tapetown",
    youtube_url: s.videoId ? `https://www.youtube.com/watch?v=${s.videoId}` : null,
    session_url: `https://sessions.tapetownstudio.com/#${s.id}`,
  }));

  return {
    source: "https://sessions.tapetownstudio.com/",
    attribution: "Tapetown Sessions live studio, on-location, concert, and KEXP session archive recorded or mixed by Tapetown Studio since 2016.",
    count: sessions.length,
    sessions,
  };
}

function buildPressing(pressingFile) {
  if (pressingFile && fs.existsSync(pressingFile)) {
    const parsed = JSON.parse(fs.readFileSync(pressingFile, "utf8"));
    const plants = Array.isArray(parsed.plants) ? parsed.plants : [];
    return {
      feed_status: plants.length > 0 ? "bundled" : "awaiting_sync",
      synced_from: path.basename(pressingFile),
      directories: {
        vinyl: "https://vinylpressing.tapetownstudio.com/",
        cassette: "https://cassetteduplication.tapetownstudio.com/",
      },
      schema_version: 1,
      plants,
    };
  }
  return {
    feed_status: "awaiting_sync",
    synced_from: null,
    note: "No local tapetown-pressing JSON feed was bundled in this build. Pass --pressing-file <path-to-pressing-feed.json> or set PRESSING_FEED_FILE to bundle primary-source published pressing prices. Never invent plant prices.",
    directories: {
      vinyl: "https://vinylpressing.tapetownstudio.com/",
      cassette: "https://cassetteduplication.tapetownstudio.com/",
    },
    schema_version: 1,
    expected_plant_schema: {
      id: "string (slug)",
      name: "string",
      format: "vinyl | cassette",
      country: "ISO 3166-1 alpha-2",
      region: "Europe | UK | North America | Other",
      website: "https://...",
      directory_url: "https://vinylpressing.tapetownstudio.com/... or https://cassetteduplication.tapetownstudio.com/...",
      source_url: "Primary plant price-list URL",
      turnaround_weeks: "string | null",
      price_tiers: [
        {
          quantity: "number (e.g. 100, 250, 300, 500)",
          spec: "string (e.g. '12-inch 140g black vinyl, standard jacket')",
          currency: "EUR | USD | GBP | DKK",
          total_price: "number",
        },
      ],
    },
    plants: [],
  };
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  fs.mkdirSync(OUT_DIR, { recursive: true });

  const labelsPayload = buildLabels(args.labelsDir, args.genresFile);
  const labelsJson = JSON.stringify(labelsPayload, null, 2) + "\n";
  assertCleanPayload("labels.json", labelsJson);
  fs.writeFileSync(path.join(OUT_DIR, "labels.json"), labelsJson, "utf8");

  const sessionsPayload = buildSessions(args.sessionsFile);
  const sessionsJson = JSON.stringify(sessionsPayload, null, 2) + "\n";
  assertCleanPayload("sessions.json", sessionsJson);
  fs.writeFileSync(path.join(OUT_DIR, "sessions.json"), sessionsJson, "utf8");

  const pressingPayload = buildPressing(args.pressingFile);
  const pressingJson = JSON.stringify(pressingPayload, null, 2) + "\n";
  assertCleanPayload("pressing.json", pressingJson);
  fs.writeFileSync(path.join(OUT_DIR, "pressing.json"), pressingJson, "utf8");

  console.log(
    `Built datasets in src/data/: ${labelsPayload.count} labels (${labelsPayload.genres.length} genres), ` +
    `${sessionsPayload.count} sessions, pressing feed_status=${pressingPayload.feed_status} (${pressingPayload.plants.length} plants).`
  );
}

main();
