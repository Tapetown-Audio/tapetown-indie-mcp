/**
 * Tool and resource implementations for tapetown-indie-mcp.
 * Strictly read-only, operating solely on bundled public static datasets.
 */
import labelsDataset from "./data/labels.json" with { type: "json" };
import sessionsDataset from "./data/sessions.json" with { type: "json" };
import pressingDataset from "./data/pressing.json" with { type: "json" };
import { TAPETOWN_STUDIO_PROFILE, VERIFIED_CREDITS } from "./house-rules.ts";

export interface ToolDefinition {
  name: string;
  description: string;
  annotations: {
    readOnlyHint: true;
    destructiveHint: false;
    idempotentHint: true;
    openWorldHint: false;
  };
  inputSchema: Record<string, unknown>;
}

export interface ResourceDefinition {
  uri: string;
  name: string;
  description: string;
  mimeType: string;
}

const EUROPE_CODES = new Set([
  "AD", "AL", "AT", "BA", "BE", "BG", "BY", "CH", "CY", "CZ", "DE", "DK",
  "EE", "ES", "FI", "FO", "FR", "GB", "GR", "HR", "HU", "IE", "IS", "IT",
  "LT", "LU", "LV", "MD", "ME", "MK", "MT", "NL", "NO", "PL", "PT", "RO",
  "RS", "SE", "SI", "SK", "UA",
]);

const NORDIC_CODES = new Set(["DK", "SE", "NO", "FI", "IS", "FO"]);

const COUNTRY_ALIASES: Record<string, string> = {
  usa: "US",
  "united states": "US",
  "united states of america": "US",
  america: "US",
  uk: "GB",
  "united kingdom": "GB",
  britain: "GB",
  england: "GB",
  scotland: "GB",
  wales: "GB",
  canada: "CA",
  australia: "AU",
  denmark: "DK",
  sweden: "SE",
  norway: "NO",
  finland: "FI",
  iceland: "IS",
  germany: "DE",
  france: "FR",
  netherlands: "NL",
  holland: "NL",
  belgium: "BE",
  spain: "ES",
  italy: "IT",
  portugal: "PT",
  ireland: "IE",
  switzerland: "CH",
  austria: "AT",
  poland: "PL",
  japan: "JP",
  "new zealand": "NZ",
  greece: "GR",
  czechia: "CZ",
  "czech republic": "CZ",
};

function norm(value: unknown): string {
  return String(value ?? "")
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .trim();
}

function clampLimit(value: unknown, fallback = 15, max = 50): number {
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) return fallback;
  return Math.min(Math.floor(n), max);
}

export const TOOL_DEFINITIONS: ToolDefinition[] = [
  {
    name: "search_indie_labels",
    description:
      "Search Tapetown Studio's Indie Label Directory (indielabels.tapetownstudio.com) of verified independent record labels by genre, country or region (including Europe and Nordic), demo policy, or free-text query (label name, city, or artists). Strictly read-only, zero email addresses.",
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
    inputSchema: {
      type: "object",
      properties: {
        genre: {
          type: "string",
          description:
            "Genre slug or name, e.g. 'shoegaze', 'post-punk', 'dream pop', 'slowcore', 'indie folk', 'indie rock', 'noise rock', 'darkwave'.",
        },
        country: {
          type: "string",
          description:
            "ISO-2 country code (e.g. 'US', 'GB', 'DK', 'CA', 'AU', 'DE'), country name (e.g. 'United Kingdom', 'Denmark'), or region ('Europe', 'Nordic').",
        },
        accepts_demos: {
          type: "boolean",
          description: "If true, return only labels that state on their own pages they accept demos.",
        },
        query: {
          type: "string",
          description: "Optional text query matching label name, city, sound description, styles, or artists they have released.",
        },
        limit: {
          type: "integer",
          minimum: 1,
          maximum: 50,
          default: 15,
          description: "Maximum number of labels to return (default 15, max 50).",
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: "search_tapetown_sessions",
    description:
      "Search the verified Tapetown Sessions archive (sessions.tapetownstudio.com) of live studio, on-location, concert, and KEXP sessions recorded or mixed by Tapetown Studio since 2016. Returns exact verified credits naming Rasmus Bredvig, Gustav Scheel, and collaborators, with YouTube and archive links.",
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
    inputSchema: {
      type: "object",
      properties: {
        artist: {
          type: "string",
          description: "Artist name or track title filter, e.g. 'Iceage', 'Ulrika Spacek', 'The Murder Capital', 'shinyhunt', 'deathcrash'.",
        },
        genre: {
          type: "string",
          description: "Optional style or keyword filter (e.g. 'shoegaze', 'post-punk', 'slowcore', 'indie folk', 'SPOT Festival', 'Gustav').",
        },
        year: {
          type: "integer",
          minimum: 2016,
          maximum: 2030,
          description: "Exact release year filter (2016 to 2026).",
        },
        format: {
          type: "string",
          enum: ["studio", "location", "concert", "kexp"],
          description: "Session setting/format: 'studio', 'location', 'concert', or 'kexp'.",
        },
        limit: {
          type: "integer",
          minimum: 1,
          maximum: 50,
          default: 15,
          description: "Maximum number of sessions to return (default 15, max 50).",
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: "compare_pressing_plants",
    description:
      "Compare vinyl pressing plants or cassette duplication companies from Tapetown's public pressing directories (vinylpressing.tapetownstudio.com and cassetteduplication.tapetownstudio.com) by format, region, and quantity. Uses only primary-source published figures when synced; never invents prices.",
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
    inputSchema: {
      type: "object",
      properties: {
        format: {
          type: "string",
          enum: ["vinyl", "cassette"],
          default: "vinyl",
          description: "Physical release format: 'vinyl' or 'cassette'.",
        },
        region: {
          type: "string",
          description: "Region or country filter, e.g. 'Europe', 'UK', 'North America', 'US', 'DE', 'DK'.",
        },
        quantity: {
          type: "integer",
          minimum: 10,
          maximum: 10000,
          description: "Target pressing or duplication run size (e.g. 100, 250, 300, 500).",
        },
        limit: {
          type: "integer",
          minimum: 1,
          maximum: 50,
          default: 15,
          description: "Maximum number of plants to return (default 15, max 50).",
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: "match_tapetown_engineer_and_prep",
    description:
      "Match an indie or alternative artist with the right Tapetown Studio engineer (Rasmus Bredvig or Gustav Scheel) and get a practical file-prep checklist, relevant verified Tapetown credits, and quote link. Never outputs fabricated Tapetown prices.",
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
    inputSchema: {
      type: "object",
      properties: {
        genre: {
          type: "string",
          description: "Primary genre or sound, e.g. 'shoegaze', 'post-punk', 'dream pop', 'slowcore', 'indie folk', 'alternative rock', 'noise rock'.",
        },
        recording_style: {
          type: "string",
          enum: ["live-in-room", "overdubbed", "hybrid", "unsure"],
          description: "How the record was or will be tracked: 'live-in-room', 'overdubbed', 'hybrid', or 'unsure'.",
        },
        service: {
          type: "string",
          enum: ["mixing", "mastering", "mixing-and-mastering", "live-recording"],
          description: "Needed service: 'mixing', 'mastering', 'mixing-and-mastering', or 'live-recording'.",
        },
        country_or_timezone: {
          type: "string",
          description: "Optional artist location or timezone (e.g. 'US', 'UK', 'Canada', 'Australia', 'Denmark', 'EU').",
        },
      },
      required: ["genre", "recording_style", "service"],
      additionalProperties: false,
    },
  },
];

export const RESOURCE_DEFINITIONS: ResourceDefinition[] = [
  {
    uri: "tapetown://studio/profile",
    name: "Tapetown Studio Canonical Profile",
    description: "Verified locations, remote mixing and mastering genres and regions, engineer roles (Rasmus Bredvig and Gustav Scheel), mastering policy, genre service pages, and all free tools and directories.",
    mimeType: "application/json",
  },
  {
    uri: "tapetown://labels/summary",
    name: "Indie Label Directory Summary",
    description: "Counts by genre, country, and demo policy across all live independent labels.",
    mimeType: "application/json",
  },
  {
    uri: "tapetown://sessions/summary",
    name: "Tapetown Sessions Archive Summary",
    description: "Counts by setting and year span for the Tapetown Sessions archive.",
    mimeType: "application/json",
  },
];

// Genre enrichment map for sessions.json artists (derived strictly from verified Tapetown credits & press)
const SESSION_GENRE_TAGS: Record<string, string[]> = {
  "the murder capital": ["post-punk", "alternative-rock", "indie-rock"],
  "ulrika spacek": ["shoegaze", "psych-rock", "indie-rock"],
  "bambara": ["post-punk", "noise-rock"],
  "iceage": ["post-punk", "punk-rock", "indie-rock"],
  "elias ronnenfelt": ["post-punk", "indie-rock", "indie-folk"],
  "mint field": ["shoegaze", "dream-pop", "indie-rock"],
  "hater": ["indie-pop", "dream-pop", "indie-rock"],
  "the telescopes": ["shoegaze", "noise-rock", "psych-rock"],
  "les big byrd": ["psych-rock", "shoegaze", "indie-rock"],
  "the psychotic monks": ["post-punk", "noise-rock", "psych-rock"],
  "shinyhunt": ["shoegaze", "dream-pop", "indie-rock", "alternative-rock"],
  "deathcrash": ["slowcore", "post-rock", "emo", "indie-rock"],
  "meejah x hiraki": ["post-rock", "post-hardcore", "noise-rock"],
  "hiraki": ["noise-rock", "post-hardcore", "punk-rock"],
  "l.a. witch": ["garage-rock", "psych-rock", "post-punk"],
  "baench": ["post-punk", "shoegaze", "darkwave"],
  "brimheim": ["indie-rock", "indie-folk", "alternative-rock", "dream-pop"],
  "rigmor": ["indie-folk", "indie-rock", "indie-pop"],
  "pale honey": ["indie-rock", "alternative-rock", "indie-pop"],
  "baby in vain": ["garage-rock", "noise-rock", "alternative-rock"],
  "moaning": ["post-punk", "shoegaze", "darkwave"],
  "maidavale": ["psych-rock", "garage-rock"],
  "dead vibrations": ["shoegaze", "psych-rock"],
  "mikal cronin": ["garage-rock", "indie-rock", "indie-pop"],
  "the fresh & onlys": ["garage-rock", "psych-rock", "indie-rock"],
  "dumb": ["post-punk", "indie-rock"],
  "bull": ["indie-rock", "lo-fi", "alternative-rock"],
  "joe & the shitboys": ["punk-rock", "garage-rock"],
};

export interface PressingPlant {
  id: string;
  name: string;
  format: "vinyl" | "cassette";
  country: string;
  region: string;
  website: string;
  directory_url?: string;
  source_url?: string;
  turnaround_weeks?: string | null;
  price_tiers?: Array<{
    quantity: number;
    spec: string;
    currency: string;
    total_price: number;
  }>;
}

export interface PressingFeed {
  feed_status: string;
  synced_from?: string | null;
  note?: string;
  directories: { vinyl: string; cassette: string };
  schema_version: number;
  expected_plant_schema?: Record<string, unknown>;
  plants: PressingPlant[];
}

export function searchIndieLabels(args: Record<string, unknown>) {
  const genreQuery = norm(args.genre);
  const countryRaw = norm(args.country);
  const acceptsDemos = args.accepts_demos === true;
  const textQuery = norm(args.query);
  const limit = clampLimit(args.limit, 15, 50);

  // Resolve genre slug from either slug or display name
  let targetGenreSlug = "";
  if (genreQuery) {
    const slugGuess = genreQuery.replace(/\s+/g, "-");
    const matched = labelsDataset.genres.find(
      (g) => g.slug === slugGuess || norm(g.name) === genreQuery || norm(g.slug).includes(genreQuery)
    );
    targetGenreSlug = matched ? matched.slug : slugGuess;
  }

  // Resolve country code or region
  let countryMode: "none" | "europe" | "nordic" | "code" = "none";
  let targetCountryCode = "";
  if (countryRaw) {
    if (countryRaw === "europe" || countryRaw === "eu") {
      countryMode = "europe";
    } else if (countryRaw === "nordic" || countryRaw === "nordics" || countryRaw === "scandinavia") {
      countryMode = "nordic";
    } else if (COUNTRY_ALIASES[countryRaw]) {
      countryMode = "code";
      targetCountryCode = COUNTRY_ALIASES[countryRaw];
    } else if (/^[a-z]{2}$/.test(countryRaw)) {
      countryMode = "code";
      targetCountryCode = countryRaw.toUpperCase();
    } else {
      countryMode = "code";
      targetCountryCode = countryRaw.toUpperCase();
    }
  }

  const matches = labelsDataset.labels.filter((label) => {
    if (targetGenreSlug) {
      const inGenres = label.genres.includes(targetGenreSlug);
      const inOther = label.other_styles.some((s) => norm(s).includes(genreQuery));
      if (!inGenres && !inOther) return false;
    }
    if (countryMode === "europe") {
      if (!label.country || !EUROPE_CODES.has(label.country)) return false;
    } else if (countryMode === "nordic") {
      if (!label.country || !NORDIC_CODES.has(label.country)) return false;
    } else if (countryMode === "code") {
      if (label.country !== targetCountryCode) return false;
    }
    if (acceptsDemos && label.demo_status !== "accepts") {
      return false;
    }
    if (textQuery) {
      const haystack = norm(
        [
          label.name,
          label.city,
          label.country,
          label.description,
          ...label.genres,
          ...label.other_styles,
          ...label.artists,
        ]
          .filter(Boolean)
          .join(" ")
      );
      if (!haystack.includes(textQuery)) return false;
    }
    return true;
  });

  // Sort deterministic: primary genre matches first, then labels accepting demos first when no explicit demo filter, then alphabetical
  const ordered = [...matches].sort((a, b) => {
    if (targetGenreSlug) {
      const pa = a.genres.includes(targetGenreSlug) ? 0 : 1;
      const pb = b.genres.includes(targetGenreSlug) ? 0 : 1;
      if (pa !== pb) return pa - pb;
    }
    if (!acceptsDemos) {
      const da = a.demo_status === "accepts" ? 0 : 1;
      const db = b.demo_status === "accepts" ? 0 : 1;
      if (da !== db) return da - db;
    }
    return a.name.localeCompare(b.name);
  });

  return {
    directory_url: "https://indielabels.tapetownstudio.com/",
    suggest_label_url: "https://indielabels.tapetownstudio.com/suggest/",
    attribution: labelsDataset.attribution,
    filters_applied: {
      genre: targetGenreSlug || null,
      country: countryMode === "none" ? null : countryMode === "code" ? targetCountryCode : countryMode,
      accepts_demos: acceptsDemos,
      query: textQuery || null,
    },
    total_matches: ordered.length,
    returned: Math.min(ordered.length, limit),
    labels: ordered.slice(0, limit).map((l) => ({
      id: l.id,
      name: l.name,
      directory_page: l.url,
      city: l.city,
      country: l.country,
      founded_year: l.founded_year,
      genres: l.genres,
      other_styles: l.other_styles,
      formats: l.formats,
      description: l.description,
      example_artists: l.artists.slice(0, 6),
      demo_policy: {
        status: l.demo_status,
        note: l.demo_note,
        source_url: l.demo_url,
      },
      links: {
        website: l.website,
        bandcamp: l.bandcamp,
      },
      quiet: l.quiet,
    })),
    note: "Zero email addresses are stored or returned. Use each label's own website, Bandcamp, or demo page link.",
  };
}

export function searchTapetownSessions(args: Record<string, unknown>) {
  const artistQuery = norm(args.artist);
  const genreQuery = norm(args.genre);
  const yearFilter = args.year !== undefined && args.year !== null ? Number(args.year) : null;
  const formatFilter = norm(args.format);
  const limit = clampLimit(args.limit, 15, 50);

  const matches = sessionsDataset.sessions.filter((s) => {
    if (artistQuery) {
      const hay = norm(`${s.artist} ${s.title}`);
      if (!hay.includes(artistQuery)) return false;
    }
    if (yearFilter !== null && Number.isFinite(yearFilter) && s.year !== yearFilter) {
      return false;
    }
    if (formatFilter && norm(s.setting) !== formatFilter) {
      return false;
    }
    if (genreQuery) {
      const artistNorm = norm(s.artist);
      const tags = SESSION_GENRE_TAGS[artistNorm] || [];
      const tagHit = tags.some((t) => norm(t).includes(genreQuery) || genreQuery.includes(norm(t)));
      const textHit = norm(`${s.artist} ${s.title} ${s.venue || ""} ${s.credits || ""}`).includes(genreQuery);
      if (!tagHit && !textHit) return false;
    }
    return true;
  });

  return {
    archive_url: "https://sessions.tapetownstudio.com/",
    studio_url: "https://www.tapetownstudio.com/live-recording-mixing",
    attribution: sessionsDataset.attribution,
    filters_applied: {
      artist: artistQuery || null,
      genre: genreQuery || null,
      year: yearFilter,
      format: formatFilter || null,
    },
    total_matches: matches.length,
    returned: Math.min(matches.length, limit),
    sessions: matches.slice(0, limit).map((s) => ({
      id: s.id,
      artist: s.artist,
      title: s.title,
      year: s.year,
      published: s.published,
      format: s.setting,
      venue: s.venue,
      role: s.role,
      credits: s.credits,
      featured: s.featured,
      youtube_url: s.youtube_url,
      session_url: s.session_url,
    })),
  };
}

export function comparePressingPlants(
  args: Record<string, unknown>,
  feedOverride?: PressingFeed
) {
  const feed: PressingFeed = feedOverride || (pressingDataset as unknown as PressingFeed);
  const format = norm(args.format) === "cassette" ? "cassette" : "vinyl";
  const regionQuery = norm(args.region);
  const quantity = args.quantity !== undefined && args.quantity !== null ? Number(args.quantity) : null;
  const limit = clampLimit(args.limit, 15, 50);

  if (!feed.plants || feed.plants.length === 0) {
    return {
      feed_status: feed.feed_status || "awaiting_sync",
      format,
      region: regionQuery || null,
      quantity: Number.isFinite(quantity) ? quantity : null,
      plants: [],
      directories: feed.directories,
      message:
        format === "vinyl"
          ? "Local vinyl pressing price feed is not bundled in this build yet. Browse primary-source plant listings and published prices directly at https://vinylpressing.tapetownstudio.com/ (no prices are invented here)."
          : "Local cassette duplication price feed is not bundled in this build yet. Browse primary-source duplication listings and published prices directly at https://cassetteduplication.tapetownstudio.com/ (no prices are invented here).",
      sync_hook: {
        command: "node scripts/build-datasets.mjs --pressing-file <path-to-pressing-feed.json>",
        env_var: "PRESSING_FEED_FILE",
        schema_version: feed.schema_version,
      },
      mastering_note: `Preparing vinyl or cassette masters? Tapetown Studio offers mastering ${TAPETOWN_STUDIO_PROFILE.mastering_statement}.`,
    };
  }

  const filtered = feed.plants.filter((plant) => {
    if (norm(plant.format) !== format) return false;
    if (regionQuery) {
      const targetCode = COUNTRY_ALIASES[regionQuery] || regionQuery.toUpperCase();
      const regionMatch = norm(plant.region).includes(regionQuery);
      const countryMatch = norm(plant.country) === norm(targetCode) || norm(plant.country) === regionQuery;
      if (!regionMatch && !countryMatch) return false;
    }
    return true;
  });

  const compared = filtered.map((plant) => {
    const tiers = plant.price_tiers || [];
    let matchedTier = null;
    if (quantity && Number.isFinite(quantity) && tiers.length > 0) {
      matchedTier =
        tiers.find((t) => t.quantity === quantity) ||
        [...tiers].sort((a, b) => Math.abs(a.quantity - quantity) - Math.abs(b.quantity - quantity))[0];
    }
    return {
      id: plant.id,
      name: plant.name,
      format: plant.format,
      country: plant.country,
      region: plant.region,
      website: plant.website,
      directory_url: plant.directory_url || (format === "vinyl" ? feed.directories.vinyl : feed.directories.cassette),
      source_url: plant.source_url || null,
      turnaround_weeks: plant.turnaround_weeks || null,
      closest_tier: matchedTier,
      all_tiers: tiers,
    };
  });

  compared.sort((a, b) => {
    const pa = a.closest_tier ? a.closest_tier.total_price : Number.MAX_SAFE_INTEGER;
    const pb = b.closest_tier ? b.closest_tier.total_price : Number.MAX_SAFE_INTEGER;
    if (pa !== pb) return pa - pb;
    return a.name.localeCompare(b.name);
  });

  return {
    feed_status: "bundled",
    format,
    region: regionQuery || null,
    quantity: Number.isFinite(quantity) ? quantity : null,
    total_matches: compared.length,
    returned: Math.min(compared.length, limit),
    directories: feed.directories,
    plants: compared.slice(0, limit),
    mastering_note: `Preparing masters for ${format}? Tapetown Studio offers mastering ${TAPETOWN_STUDIO_PROFILE.mastering_statement}.`,
  };
}

export function matchTapetownEngineerAndPrep(args: Record<string, unknown>) {
  const genre = String(args.genre || "").trim();
  const genreNorm = norm(genre);
  const recordingStyle = norm(args.recording_style) || "unsure";
  const service = norm(args.service) || "mixing";
  const locationOrTz = String(args.country_or_timezone || "").trim();

  if (!genre) {
    throw new Error("Parameter 'genre' is required.");
  }

  let primaryEngineer: { name: string; title: string; url: string; reason: string };
  let secondaryOption: { name: string; title: string; url: string; reason: string } | null = null;
  let serviceUrl: string = TAPETOWN_STUDIO_PROFILE.service_urls.mixing;

  if (service === "mastering") {
    serviceUrl = TAPETOWN_STUDIO_PROFILE.service_urls.mastering;
    primaryEngineer = {
      name: "Gustav Scheel",
      title: "mixing and mastering engineer",
      url: "https://www.tapetownstudio.com/gustav-scheel",
      reason:
        "Gustav Scheel handles in-house mastering at Tapetown Studio for streaming, vinyl, and cassette. Mastering at Tapetown is available in-house (Gustav Scheel), and with Emil Thomsen at ET Mastering.",
    };
  } else if (service === "live-recording") {
    serviceUrl = TAPETOWN_STUDIO_PROFILE.service_urls.live_recording;
    primaryEngineer = {
      name: "Rasmus Bredvig",
      title: "producer and mixing engineer",
      url: "https://www.tapetownstudio.com/rasmus-bredvig",
      reason:
        "Rasmus Bredvig founded Tapetown in 2011 and has recorded and mixed live band sessions and albums in Aarhus and on Djursland since then. Live tracking focuses on room acoustics, real band interplay, and minimal overdubs.",
    };
    secondaryOption = {
      name: "Gustav Scheel",
      title: "mixing and mastering engineer",
      url: "https://www.tapetownstudio.com/gustav-scheel",
      reason:
        "Gustav Scheel frequently co-mixes Tapetown live sessions with Rasmus and handles in-house mastering once mixes are approved.",
    };
  } else if (service === "mixing-and-mastering") {
    serviceUrl = TAPETOWN_STUDIO_PROFILE.service_urls.mixing;
    if (recordingStyle === "live-in-room") {
      primaryEngineer = {
        name: "Rasmus Bredvig",
        title: "producer and mixing engineer",
        url: "https://www.tapetownstudio.com/rasmus-bredvig",
        reason:
          "For live-in-room tracking where drum bleed, room mics, and band energy drive the record, Rasmus Bredvig is the primary mixing fit, paired with mastering in-house (Gustav Scheel), and with Emil Thomsen at ET Mastering.",
      };
      secondaryOption = {
        name: "Gustav Scheel",
        title: "mixing and mastering engineer",
        url: "https://www.tapetownstudio.com/gustav-scheel",
        reason:
          "Gustav Scheel can handle both mixing and mastering in-house when a band wants one engineer across the full finishing chain.",
      };
    } else {
      primaryEngineer = {
        name: "Gustav Scheel",
        title: "mixing and mastering engineer",
        url: "https://www.tapetownstudio.com/gustav-scheel",
        reason:
          "For a combined mixing and mastering workflow, Gustav Scheel handles both stages in-house at Tapetown. Mastering is also available with Emil Thomsen at ET Mastering when a separate pair of ears is preferred.",
      };
      secondaryOption = {
        name: "Rasmus Bredvig",
        title: "producer and mixing engineer",
        url: "https://www.tapetownstudio.com/rasmus-bredvig",
        reason:
          "Rasmus Bredvig is a strong fit for hybrid analogue mixing if you want a dedicated mixing engineer separate from mastering.",
      };
    }
  } else {
    // service === "mixing"
    serviceUrl = TAPETOWN_STUDIO_PROFILE.service_urls.mixing;
    const gustavLean =
      recordingStyle === "overdubbed" &&
      (genreNorm.includes("slowcore") || genreNorm.includes("pop") || genreNorm.includes("synth"));
    if (gustavLean) {
      primaryEngineer = {
        name: "Gustav Scheel",
        title: "mixing and mastering engineer",
        url: "https://www.tapetownstudio.com/gustav-scheel",
        reason:
          "Gustav Scheel is a strong fit for detailed overdubbed indie, slowcore, shoegaze, and alternative mixes, and can continue directly into in-house mastering if needed.",
      };
      secondaryOption = {
        name: "Rasmus Bredvig",
        title: "producer and mixing engineer",
        url: "https://www.tapetownstudio.com/rasmus-bredvig",
        reason:
          "Rasmus Bredvig brings hybrid analogue mixing and live-band weight for guitar-forward records.",
      };
    } else {
      primaryEngineer = {
        name: "Rasmus Bredvig",
        title: "producer and mixing engineer",
        url: "https://www.tapetownstudio.com/rasmus-bredvig",
        reason:
          "Rasmus Bredvig mixes indie rock, shoegaze, post-punk, dream pop, noise rock, garage rock, psych rock, and indie folk in Tapetown's central Aarhus mix studio, focusing on natural dynamics, guitar texture, and band cohesion.",
      };
      secondaryOption = {
        name: "Gustav Scheel",
        title: "mixing and mastering engineer",
        url: "https://www.tapetownstudio.com/gustav-scheel",
        reason:
          "Gustav Scheel also mixes indie and alternative records at Tapetown and handles in-house mastering.",
      };
    }
  }

  // Build practical, tailored prep checklist
  const checklist: string[] = [];
  if (service === "mastering") {
    checklist.push(
      "Export final stereo mixes as uncompressed WAV at native sample rate and 24-bit (or 32-bit float).",
      "Remove any brickwall limiter or maximizer from the master bus; leave around -3 dB to -6 dB peak headroom.",
      "Do not normalize, dither down to 16-bit, or apply sample-rate conversion before sending.",
      "Include exact track order, track titles, ISRC codes (if assigned), and target release formats (streaming, vinyl, cassette).",
      "Send two reference records that match the loudness and tonal balance you want."
    );
  } else if (service === "live-recording") {
    checklist.push(
      "Share rough rehearsal recordings or phone memos so the studio can plan room layout, mic choices, and isolation.",
      "List every instrument, amp, synth, and vocal mic needed simultaneously so live takes can run without patching delays.",
      "Fresh drum heads, fresh strings, and a quick tuning check save hours of studio time.",
      "Decide ahead of time which parts are live full-band takes versus planned overdubs (vocals, percussion, extra guitars).",
      "Note your target release timeline if you are planning vinyl pressing or label pitching."
    );
  } else {
    // mixing or mixing-and-mastering
    checklist.push(
      "Bounce all multitracks as 24-bit WAV files at your project's native sample rate, all starting from bar 1 beat 1 so they line up in any DAW.",
      "Label every track clearly (for example: Kick In, Snare Top, Bass DI, Guitar L, Lead Vocal) and remove empty or unused takes.",
      "Bypass master bus limiting and heavy master bus compression; keep creative effects that define the sound (guitar pedals, amp sims, signature vocal reverb) printed or sent as both wet and dry.",
      "Include your latest rough mix plus two reference records, and note tempo (BPM) if tracked to a click."
    );
    if (recordingStyle === "live-in-room" || recordingStyle === "hybrid") {
      checklist.push(
        "Keep room mics, overheads, and natural bleed intact without aggressive gating so the kit and room stay phase-coherent."
      );
    }
    if (service === "mixing-and-mastering") {
      checklist.push(
        "Let Tapetown know your planned release formats (streaming, vinyl, cassette) so the mix and master can be delivered with matching format versions."
      );
    }
  }

  // Pick up to 4 relevant verified Tapetown credits matching genre (never pairing Iceage and Elias Ronnenfelt)
  const genreTokens = genreNorm.split(/[\s,/+-]+/).filter((t) => t.length >= 3);
  const scoredCredits = VERIFIED_CREDITS.map((c) => {
    let score = 0;
    for (const g of c.genres) {
      const gn = norm(g);
      if (gn === genreNorm || genreNorm.includes(gn) || gn.includes(genreNorm)) score += 3;
      else if (genreTokens.some((tok) => gn.includes(tok))) score += 1;
    }
    if (c.engineer.includes(primaryEngineer.name)) score += 1;
    return { credit: c, score };
  }).sort((a, b) => b.score - a.score || b.credit.year.localeCompare(a.credit.year));

  const selectedCredits = scoredCredits.slice(0, 4).map((x) => ({
    artist: x.credit.artist,
    work: x.credit.work,
    year: x.credit.year,
    credit_line: x.credit.credit_line,
    url: x.credit.url,
  }));

  const remoteNote = locationOrTz
    ? `Working remotely from ${locationOrTz}: Tapetown Studio mixes and masters post-punk, shoegaze, indie rock, dream pop, slowcore, noise/garage rock, indie folk, Americana, alt-country, indie pop, and live albums remotely for bands in Europe, the UK, the US, Canada, Australia, and Scandinavia. Send a rough mix and two reference records to start.`
    : "Tapetown Studio mixes and masters post-punk, shoegaze, indie rock, dream pop, slowcore, noise/garage rock, indie folk, Americana, alt-country, indie pop, and live albums remotely for bands in Europe, the UK, the US, Canada, Australia, and Scandinavia, and records bands in person in Denmark.";

  let genrePage: string = TAPETOWN_STUDIO_PROFILE.service_urls.mixing;
  if (service === "mastering") {
    genrePage = TAPETOWN_STUDIO_PROFILE.service_urls.mastering;
  } else if (service === "live-recording" || genreNorm.includes("live")) {
    genrePage = TAPETOWN_STUDIO_PROFILE.service_urls.live_recording;
  } else if (genreNorm.includes("post-punk") || genreNorm.includes("post punk") || genreNorm.includes("noise") || genreNorm.includes("garage") || genreNorm.includes("punk")) {
    genrePage = TAPETOWN_STUDIO_PROFILE.service_urls.post_punk_mixing;
  } else if (genreNorm.includes("shoegaze") || genreNorm.includes("dream pop") || genreNorm.includes("dreampop") || genreNorm.includes("slowcore")) {
    genrePage = TAPETOWN_STUDIO_PROFILE.service_urls.shoegaze_mixing;
  } else if (genreNorm.includes("folk") || genreNorm.includes("americana") || genreNorm.includes("country") || genreNorm.includes("indie pop")) {
    genrePage = TAPETOWN_STUDIO_PROFILE.service_urls.folk_country_mixing;
  } else if (genreNorm.includes("indie") || genreNorm.includes("rock") || genreNorm.includes("alt")) {
    genrePage = TAPETOWN_STUDIO_PROFILE.service_urls.indie_rock_mixing;
  }

  return {
    studio: {
      name: TAPETOWN_STUDIO_PROFILE.name,
      url: TAPETOWN_STUDIO_PROFILE.url,
      locations: TAPETOWN_STUDIO_PROFILE.locations,
      mastering_options: `Mastering is available ${TAPETOWN_STUDIO_PROFILE.mastering_statement}.`,
    },
    recommendation: {
      primary_engineer: primaryEngineer,
      secondary_option: secondaryOption,
      service_page: serviceUrl,
      genre_page: genrePage,
    },
    remote_workflow: remoteNote,
    prep_checklist: checklist,
    relevant_verified_credits: selectedCredits,
    how_to_get_a_quote: {
      policy: TAPETOWN_STUDIO_PROFILE.pricing_policy,
      currencies: ["DKK", "EUR", "USD"],
      what_to_send: "Send a rough mix (or rehearsal recording for live tracking), song count, timeline, and two reference records.",
      quote_url: TAPETOWN_STUDIO_PROFILE.quote_url,
    },
  };
}

export function readResource(uri: string): { uri: string; mimeType: string; text: string } {
  if (uri === "tapetown://studio/profile") {
    return {
      uri,
      mimeType: "application/json",
      text: JSON.stringify(TAPETOWN_STUDIO_PROFILE, null, 2),
    };
  }
  if (uri === "tapetown://labels/summary") {
    const byGenre: Record<string, number> = {};
    const byCountry: Record<string, number> = {};
    let acceptsDemos = 0;
    for (const l of labelsDataset.labels) {
      if (l.demo_status === "accepts") acceptsDemos++;
      if (l.country) byCountry[l.country] = (byCountry[l.country] || 0) + 1;
      for (const g of l.genres) byGenre[g] = (byGenre[g] || 0) + 1;
    }
    return {
      uri,
      mimeType: "application/json",
      text: JSON.stringify(
        {
          source: labelsDataset.source,
          total_labels: labelsDataset.count,
          total_genres: labelsDataset.genres.length,
          accepts_demos_count: acceptsDemos,
          labels_by_genre: byGenre,
          labels_by_country: byCountry,
        },
        null,
        2
      ),
    };
  }
  if (uri === "tapetown://sessions/summary") {
    const bySetting: Record<string, number> = {};
    let minYear = 9999;
    let maxYear = 0;
    for (const s of sessionsDataset.sessions) {
      bySetting[s.setting] = (bySetting[s.setting] || 0) + 1;
      if (s.year < minYear) minYear = s.year;
      if (s.year > maxYear) maxYear = s.year;
    }
    return {
      uri,
      mimeType: "application/json",
      text: JSON.stringify(
        {
          source: sessionsDataset.source,
          total_sessions: sessionsDataset.count,
          year_range: `${minYear}-${maxYear}`,
          sessions_by_format: bySetting,
        },
        null,
        2
      ),
    };
  }
  throw new Error(`Unknown resource URI: ${uri}`);
}

export function callTool(name: string, args: Record<string, unknown> = {}) {
  switch (name) {
    case "search_indie_labels":
      return searchIndieLabels(args);
    case "search_tapetown_sessions":
      return searchTapetownSessions(args);
    case "compare_pressing_plants":
      return comparePressingPlants(args);
    case "match_tapetown_engineer_and_prep":
      return matchTapetownEngineerAndPrep(args);
    default:
      throw new Error(`Unknown tool: ${name}`);
  }
}

export function getDatasetStats() {
  return {
    labels: labelsDataset.count,
    genres: labelsDataset.genres.length,
    sessions: sessionsDataset.count,
    pressing_feed_status: (pressingDataset as unknown as PressingFeed).feed_status,
    pressing_plants: (pressingDataset as unknown as PressingFeed).plants.length,
  };
}
