/**
 * Canonical Tapetown Studio facts, engineer profiles, verified credits,
 * prep checklists, and house-rule validators.
 *
 * Strictly aligned with repos/site-ops/sites/tapetownstudio.md (all 12 House Rules).
 */

export const TAPETOWN_STUDIO_PROFILE = {
  name: "Tapetown Studio",
  url: "https://www.tapetownstudio.com/",
  organization_id: "https://www.tapetownstudio.com/#organization",
  founded_year: 2011,
  founded_note: "Founded in 2011 at Feedback in Viby, Denmark.",
  track_record: {
    artists_worked_with: "More than 200 artists since 2011.",
    press_coverage: "More than 130 independent music publications across 19 countries since 2013.",
  },
  locations: {
    mix_studio: "Mix studio in central Aarhus, Denmark (open and operating).",
    recording_studio: "Recording studio on Djursland, Denmark.",
    the_reserve:
      "Building The Reserve at Friland on Djursland, inside Mols Bjerge National Park, about 30 minutes from Aarhus and under 10 minutes from Aarhus Airport, opening in 2027 (400 m2 complex with about 200 m2 of studios plus art space and accommodation).",
    the_reserve_url: "https://thereserve.dk/",
    history_note: "The former Lydhavnen recording studio in Aarhus closed in 2024.",
  },
  pricing_policy:
    "Tapetown Studio does not publish fixed rates or price ranges. Every project is quoted individually after hearing a rough mix, in DKK, EUR, or USD.",
  remote_mixing_and_mastering: {
    summary:
      "Tapetown Studio mixes and masters post-punk, shoegaze, indie rock, dream pop, slowcore, noise/garage rock, indie folk, Americana, alt-country, indie pop, and live albums remotely for bands in Europe, the UK, the US, Canada, Australia, and Scandinavia. Every project is quoted individually in DKK, EUR, or USD after hearing a rough mix, with no public prices.",
    genres: [
      "post-punk",
      "shoegaze",
      "indie rock",
      "dream pop",
      "slowcore",
      "noise/garage rock",
      "indie folk",
      "Americana",
      "alt-country",
      "indie pop",
      "live albums",
    ],
    regions: ["Europe", "UK", "US", "Canada", "Australia", "Scandinavia"],
  },
  mastering_statement: "in-house (Gustav Scheel), and with Emil Thomsen at ET Mastering",
  quote_url: "https://www.tapetownstudio.com/contact",
  service_urls: {
    mixing: "https://www.tapetownstudio.com/online-mixing",
    mastering: "https://www.tapetownstudio.com/online-mastering",
    post_punk_mixing: "https://www.tapetownstudio.com/post-punk-mixing",
    shoegaze_mixing: "https://www.tapetownstudio.com/shoegaze-mixing",
    indie_rock_mixing: "https://www.tapetownstudio.com/indie-rock-mixing",
    folk_country_mixing: "https://www.tapetownstudio.com/folk-country-mixing",
    live_recording: "https://www.tapetownstudio.com/live-recording-mixing",
    press: "https://www.tapetownstudio.com/press",
    contact: "https://www.tapetownstudio.com/contact",
  },
  sister_tools: {
    tools_hub: "https://tools.tapetownstudio.com/",
    preflight: "https://prep.tapetownstudio.com/",
    mix_notes_markers: "https://markers.tapetownstudio.com/",
    release_credits: "https://credits.tapetownstudio.com/",
    phase_lab: "https://phase.tapetownstudio.com/",
    vinyl_side_planner: "https://vinylplanner.tapetownstudio.com/",
    recall_sheet: "https://recall.tapetownstudio.com/",
    room_acoustics: "https://acoustics.tapetownstudio.com/",
    tempo_map_extractor: "https://tempo.tapetownstudio.com/",
    session_bag: "https://archive.tapetownstudio.com/",
    ab_match: "https://ab.tapetownstudio.com/",
    null_delta: "https://null.tapetownstudio.com/",
    patchbay_craft: "https://patchbay.tapetownstudio.com/",
    stream_norm: "https://loudness.tapetownstudio.com/",
    ir_sweep: "https://ir.tapetownstudio.com/",
    split_sheet: "https://splits.tapetownstudio.com/",
    mcp_server: "https://mcp.tapetownstudio.com/",
    sessions: "https://sessions.tapetownstudio.com/",
    indie_labels: "https://indielabels.tapetownstudio.com/",
    vinyl_pressing: "https://vinylpressing.tapetownstudio.com/",
    cassette_duplication: "https://cassetteduplication.tapetownstudio.com/",
    music_blogs: "https://musicblogs.tapetownstudio.com/",
  },
  engineers: [
    {
      name: "Rasmus Bredvig",
      title: "producer and mixing engineer",
      url: "https://www.tapetownstudio.com/rasmus-bredvig",
      orcid: "https://orcid.org/0009-0009-3449-3097",
      services: ["production", "live recording", "mixing"],
      strengths: [
        "Live-in-room band tracking and natural drum/room acoustics",
        "Hybrid analogue and digital mixing for post-punk, shoegaze, indie rock, dream pop, noise/garage rock, and live albums",
        "Preserving raw performance energy, bleed, and tape-style midrange cohesion",
      ],
    },
    {
      name: "Gustav Scheel",
      alternate_name: "Gustav Tom Scheel",
      title: "mixing and mastering engineer",
      url: "https://www.tapetownstudio.com/gustav-scheel",
      personal_site: "https://www.gustavscheel.com/",
      services: ["mixing", "mastering"],
      strengths: [
        "In-house dynamic mastering for streaming, vinyl, and cassette",
        "Combined mixing and mastering workflows with one point of contact",
        "Mixing for indie folk, Americana, alt-country, slowcore, indie pop, shoegaze, and live sessions",
      ],
    },
  ],
  external_mastering_partner: {
    name: "Emil Thomsen",
    studio: "ET Mastering",
    note: "Mastering at Tapetown is offered in-house (Gustav Scheel), and with Emil Thomsen at ET Mastering.",
  },
} as const;

export interface VerifiedCredit {
  artist: string;
  work: string;
  year: string;
  engineer: string;
  genres: string[];
  kind: "session" | "record";
  credit_line: string;
  url: string;
}

/**
 * Canonical verified credits checked against anchor-meta.csv and sessions.json.
 * Never pairs Iceage and Elias Ronnenfelt redundantly in the same output.
 */
export const VERIFIED_CREDITS: VerifiedCredit[] = [
  {
    artist: "The Murder Capital",
    work: "For Everything",
    year: "2020",
    engineer: "Rasmus Bredvig",
    genres: ["post-punk", "alternative-rock", "indie-rock"],
    kind: "session",
    credit_line: "Tapetown Session 'For Everything' (2020), recorded and mixed by Rasmus Bredvig at Tapetown in Aarhus.",
    url: "https://sessions.tapetownstudio.com/#the-murder-capital-for-everything",
  },
  {
    artist: "Ulrika Spacek",
    work: "Mimi Pretend / Everything, All the Time",
    year: "2017",
    engineer: "Rasmus Bredvig",
    genres: ["shoegaze", "psych-rock", "indie-rock", "krautrock"],
    kind: "session",
    credit_line: "Live at Tapetown (2017), recorded and mixed by Rasmus Bredvig at Tapetown in Aarhus.",
    url: "https://sessions.tapetownstudio.com/#ulrika-spacek-mimi-pretend",
  },
  {
    artist: "Bambara",
    work: "Mythic Love + Birds",
    year: "2022",
    engineer: "Rasmus Bredvig",
    genres: ["post-punk", "noise-rock"],
    kind: "session",
    credit_line: "Tapetown Session 'Mythic Love' and 'Birds' (2022), recorded at Grapehouse Studio in Copenhagen and mixed by Rasmus Bredvig.",
    url: "https://sessions.tapetownstudio.com/#bambara-mythic-love-birds",
  },
  {
    artist: "Iceage",
    work: "Seven-song Tapetown Session",
    year: "2021",
    engineer: "Rasmus Bredvig",
    genres: ["post-punk", "punk-rock", "indie-rock"],
    kind: "session",
    credit_line: "Tapetown Session (2021): seven songs recorded and mixed by Rasmus Bredvig at Tapetown in Aarhus.",
    url: "https://sessions.tapetownstudio.com/#iceage",
  },
  {
    artist: "Mint Field",
    work: "Ella Se Queda / Jardin de la Paz",
    year: "2019",
    engineer: "Rasmus Bredvig",
    genres: ["shoegaze", "dream-pop", "indie-rock"],
    kind: "session",
    credit_line: "Tapetown Sessions (2019), recorded and mixed by Rasmus Bredvig at Tapetown in Aarhus.",
    url: "https://sessions.tapetownstudio.com/#mint-field-ella-se-queda",
  },
  {
    artist: "Hater",
    work: "Blushing",
    year: "2018",
    engineer: "Rasmus Bredvig",
    genres: ["indie-pop", "dream-pop", "indie-rock"],
    kind: "session",
    credit_line: "Live at Tapetown 'Blushing' (2018), recorded and mixed by Rasmus Bredvig at Tapetown in Aarhus.",
    url: "https://sessions.tapetownstudio.com/#hater-blushing",
  },
  {
    artist: "The Telescopes",
    work: "You Can't Reach What You Hunger + Something in My Brain",
    year: "2017",
    engineer: "Rasmus Bredvig",
    genres: ["shoegaze", "noise-rock", "psych-rock"],
    kind: "session",
    credit_line: "Live at Tapetown (2017), recorded and mixed by Rasmus Bredvig at Tapetown in Aarhus.",
    url: "https://sessions.tapetownstudio.com/#the-telescopes",
  },
  {
    artist: "Les Big Byrd",
    work: "A Little More Numb / Gerausche",
    year: "2019",
    engineer: "Rasmus Bredvig",
    genres: ["psych-rock", "shoegaze", "indie-rock"],
    kind: "session",
    credit_line: "Tapetown Sessions (2019), recorded and mixed by Rasmus Bredvig at Tapetown in Aarhus.",
    url: "https://sessions.tapetownstudio.com/#les-big-byrd-gerausche",
  },
  {
    artist: "The Psychotic Monks",
    work: "Coherent Appearance / Jam",
    year: "2021",
    engineer: "Rasmus Bredvig",
    genres: ["post-punk", "noise-rock", "psych-rock"],
    kind: "session",
    credit_line: "Tapetown Session (2021), recorded and mixed by Rasmus Bredvig at Tapetown in Aarhus.",
    url: "https://sessions.tapetownstudio.com/#the-psychotic-monks-coherent-appearance-jam",
  },
  {
    artist: "Brimheim",
    work: "Live on KEXP",
    year: "2022",
    engineer: "Rasmus Bredvig",
    genres: ["indie-rock", "indie-folk", "alternative-rock", "dream-pop"],
    kind: "session",
    credit_line: "Live on KEXP (2022), recorded by Jonna Aspeklev and Rasmus Bredvig; mixed by Rasmus Bredvig, assisted by Jonna Aspeklev.",
    url: "https://sessions.tapetownstudio.com/#brimheim-live-on-kexp",
  },
  {
    artist: "Rigmor",
    work: "Live on KEXP",
    year: "2022",
    engineer: "Rasmus Bredvig",
    genres: ["indie-folk", "indie-rock", "indie-pop"],
    kind: "session",
    credit_line: "Live on KEXP (2022), recorded by Jonna Aspeklev and Rasmus Bredvig; mixed by Rasmus Bredvig, assisted by Jonna Aspeklev.",
    url: "https://sessions.tapetownstudio.com/#rigmor-live-on-kexp",
  },
  {
    artist: "Abdomen",
    work: "Yes, I Don't Know",
    year: "2025",
    engineer: "Rasmus Bredvig",
    genres: ["post-punk", "noise-rock", "punk-rock", "garage-rock"],
    kind: "record",
    credit_line: "Yes, I Don't Know (FatCat, 2025), produced by Rasmus Bredvig at Tapetown.",
    url: "https://www.tapetownstudio.com/press",
  },
  {
    artist: "Catch the Breeze",
    work: "Glow / Into the Wide",
    year: "2018-2022",
    engineer: "Rasmus Bredvig",
    genres: ["shoegaze", "dream-pop", "post-rock"],
    kind: "record",
    credit_line: "Glow (2018), recorded at Tapetown and engineered and mixed by Rasmus Bredvig; Into the Wide (2022), recorded live at Tapetown.",
    url: "https://www.tapetownstudio.com/press",
  },
  {
    artist: "shinyhunt",
    work: "city of no one",
    year: "2026",
    engineer: "Rasmus Bredvig and Gustav Scheel",
    genres: ["shoegaze", "dream-pop", "indie-rock", "alternative-rock"],
    kind: "session",
    credit_line: "Tapetown Session 'city of no one' (2026), mixed by Rasmus Bredvig and Gustav Scheel.",
    url: "https://sessions.tapetownstudio.com/#shinyhunt-city-of-no-one",
  },
  {
    artist: "deathcrash",
    work: "Empty Heavy + Somersaults",
    year: "2026",
    engineer: "Gustav Scheel and Rasmus Bredvig",
    genres: ["slowcore", "post-rock", "emo", "indie-rock"],
    kind: "session",
    credit_line: "Tapetown live concert session at Vera, Groningen (2026), mixed by Gustav Scheel and Rasmus Bredvig.",
    url: "https://sessions.tapetownstudio.com/#deathcrash-empty-heavy-somersaults",
  },
  {
    artist: "Meejah x Hiraki",
    work: "All Contrast / Dead Calls",
    year: "2026",
    engineer: "Rasmus Bredvig and Gustav Scheel",
    genres: ["post-rock", "post-hardcore", "noise-rock", "alternative-rock"],
    kind: "session",
    credit_line: "Tapetown Sessions (2026), recorded on location by Troels Damgaard Holm and Tim Wobke, mixed by Rasmus Bredvig and Gustav Scheel.",
    url: "https://sessions.tapetownstudio.com/#meejah-x-hiraki-all-contrast",
  },
  {
    artist: "L.A. Witch",
    work: "Live at Loppen",
    year: "2026",
    engineer: "Rasmus Bredvig and Gustav Scheel",
    genres: ["garage-rock", "psych-rock", "post-punk", "indie-rock"],
    kind: "session",
    credit_line: "Live at Loppen, Copenhagen (2026), mixed by Rasmus Bredvig and Gustav Scheel at Tapetown Studio; mastered by Emil Thomsen at ET Mastering.",
    url: "https://sessions.tapetownstudio.com/#la-witch-live-at-loppen",
  },
  {
    artist: "Baench",
    work: "Watch You Go + Bloody Feeling",
    year: "2026",
    engineer: "Gustav Scheel and Rasmus Bredvig",
    genres: ["post-punk", "shoegaze", "indie-rock", "darkwave"],
    kind: "session",
    credit_line: "Tapetown live session (2026), mixed by Gustav Scheel and Rasmus Bredvig.",
    url: "https://sessions.tapetownstudio.com/#baench-watch-you-go-bloody-feeling",
  },
];

export const HOUSE_RULE_PATTERNS = {
  email: /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}|mailto:/i,
  djurslandTowns: /\b(ebeltoft|rønde|ronde|feldballe|stenvad)\b/i,
  brandFirewall: /\b(shitty plugins|meme plugins|audio pope|onchain audio|offsites|brainrot audio|cursed dsp)\b/i,
  wrongRasmusTitle: /\b(head producer|rasmus bredvig[^.\n]{0,60}mastering engineer)\b/i,
  unconfirmedCredits: /\b(dev hynes|little simz)\b/i,
  superlativesOrFiller: /\b(world-class|game-changer|delve|leverage|seamless|unlock|greatest|top-tier|leading studio|best studio)\b/i,
  vatOrPayment: /\b(vat|sales tax|paypal|stripe|credit card|wire transfer|wise)\b/i,
  emDash: /—/,
};

/**
 * Checks a brand-authored string against all Tapetown House Rules.
 * Returns a list of violation descriptions (empty array = clean).
 */
export function checkHouseRules(text: string): string[] {
  const violations: string[] = [];
  for (const [name, re] of Object.entries(HOUSE_RULE_PATTERNS)) {
    const m = re.exec(text);
    if (m) {
      violations.push(`${name}: matched "${m[0]}"`);
    }
  }
  return violations;
}
