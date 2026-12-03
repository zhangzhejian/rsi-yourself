// Derived from Agent Observatory, Copyright (c) 2026 contributors. MIT license: ./LICENSE

// vendor/token-core/upstream/shared/locales/kit/zh-CN.json
var kitText = {
  listSeparator: "\u3001"
};

// vendor/token-core/upstream/shared/i18n.ts
var SOURCE_LANGUAGE = "zh-CN";
var PLURAL_CATEGORIES = ["zero", "one", "two", "few", "many", "other"];
var META_SECTION = "$meta";
var FORMS_LANGUAGE = "$language";
var PLACEHOLDER = /\{([A-Za-z_][A-Za-z0-9_]*)\}/g;
var hasOwn = (value, name) => Object.prototype.hasOwnProperty.call(value, name);
var isObject = (value) => typeof value === "object" && value !== null && !Array.isArray(value);
function isPluralForms(value) {
  if (!isObject(value) || !hasOwn(value, "other")) return false;
  const names = Object.keys(value);
  return names.every((name) => (PLURAL_CATEGORIES.includes(name) || name === FORMS_LANGUAGE) && typeof value[name] === "string");
}
var isMessage = (value) => typeof value === "string" || isPluralForms(value);
function lookup(catalog, id2) {
  const at = id2.indexOf(".");
  if (at <= 0) return void 0;
  const section = id2.slice(0, at), name = id2.slice(at + 1);
  if (section === META_SECTION || !hasOwn(catalog, section)) return void 0;
  const entries = catalog[section];
  if (!isObject(entries) || !hasOwn(entries, name)) return void 0;
  const message = entries[name];
  return isMessage(message) ? message : void 0;
}
var pluralRules = /* @__PURE__ */ new Map();
function makePluralRule(language) {
  try {
    const rules = new Intl.PluralRules(language);
    if (typeof rules.select(1) === "string") return (count7) => rules.select(count7);
  } catch {
  }
  const primary = language.split("-")[0].toLowerCase();
  if (["zh", "ja", "ko", "vi", "th", "id", "ms", "lo", "my", "km", "yue"].includes(primary)) return () => "other";
  if (primary === "fr" || primary === "pt") return (count7) => count7 < 2 ? "one" : "other";
  return (count7) => count7 === 1 ? "one" : "other";
}
function pluralCategory(language, count7) {
  if (!Number.isFinite(count7)) return "other";
  let rule = pluralRules.get(language);
  if (!rule) {
    rule = makePluralRule(language);
    pluralRules.set(language, rule);
  }
  return rule(Math.abs(count7));
}
function pickForm(message, params, language) {
  if (typeof message === "string") return message;
  const category = pluralCategory(message[FORMS_LANGUAGE] ?? language, Number(params?.count));
  return hasOwn(message, category) ? message[category] : message.other;
}
var paramText = (value) => value === void 0 || value === null ? "" : String(value);
function format(message, params, language = SOURCE_LANGUAGE) {
  const text5 = pickForm(message, params, language);
  if (!params || text5.indexOf("{") < 0) return text5;
  return text5.replace(PLACEHOLDER, (whole, name) => hasOwn(params, name) ? paramText(params[name]) : whole);
}
function createTranslator(language, layers, options = {}) {
  const showId = options.missing !== "empty";
  const message = (id2) => {
    for (const layer of layers) {
      const found = lookup(layer, id2);
      if (found !== void 0) return found;
    }
    return void 0;
  };
  return {
    language,
    hash: options.hash ?? "",
    t: (id2, params) => {
      const found = message(id2);
      return found === void 0 ? showId ? id2 : "" : format(found, params, language);
    },
    message
  };
}
var defaults = [{ kitText }];
var sourceTranslator = createTranslator(SOURCE_LANGUAGE, defaults, { missing: "empty" });
var bound = null;
var listeners = /* @__PURE__ */ new Set();
var translator = () => bound ?? sourceTranslator;
var t = (id2, params) => (bound ?? sourceTranslator).t(id2, params);
function onTextChange(listener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

// vendor/token-core/upstream/shared/text.ts
var t2 = (id2, params) => t(id2, params);

// vendor/token-core/upstream/server/tokens/store.ts
import { createHash as createHash4 } from "node:crypto";
import { homedir as homedir5 } from "node:os";

// vendor/token-core/upstream/server/stats-directory.ts
import { createHash as createHash2 } from "node:crypto";
import { basename as basename2 } from "node:path";

// vendor/token-core/upstream/server/token-session.ts
import { homedir as homedir3 } from "node:os";
import { dirname as dirname2 } from "node:path";

// vendor/token-core/upstream/server/tokens/roots.ts
import { realpathSync } from "node:fs";
import { open, realpath, stat } from "node:fs/promises";
import { homedir, tmpdir } from "node:os";
import { basename, dirname, isAbsolute, join, resolve, sep } from "node:path";

// vendor/token-core/upstream/shared/tokens.ts
import { defineRpc as defineRpc2 } from "@getpaseo/plugin";
import { z as z2 } from "zod";

// vendor/token-core/upstream/shared/stats.ts
import { defineRpc } from "@getpaseo/plugin";
import { z } from "zod";
var STATS_RANGES = ["7d", "30d", "90d"];
var statsRangeDays = { "7d": 7, "30d": 30, "90d": 90 };
var count = z.number().int().nonnegative();
var duration = z.number().nonnegative().finite();
var iso = z.iso.datetime();
var day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
var statsTimeZoneSchema = z.string().min(1).max(64).regex(/^[A-Za-z][A-Za-z0-9_+-]*(?:\/[A-Za-z0-9_+-]+)*$/);
var statsMetricsSchema = z.object({
  /** Agents created in the period, archived ones included; `childSessions` are the sub-agents among them. */
  sessions: count,
  childSessions: count,
  /** Observed turns: started, and how the finished ones ended. */
  turns: count,
  completed: count,
  failed: count,
  canceled: count,
  /** Summed turn durations; `runSamples` = finished turns that had a duration. */
  runMs: duration,
  runSamples: count,
  /** Wall-clock time with at least one turn running, and the most turns running at once. */
  busyMs: duration,
  peakParallel: count,
  /** Permission requests and the time spent waiting on them. */
  approvals: count,
  waitMs: duration,
  /** Timeline content of finished turns (from `contentSince` on). */
  userMessages: count,
  assistantMessages: count,
  toolCalls: count,
  toolFailures: count,
  /** edit + write tool calls, lines they added / removed, and distinct files changed per turn (summed over turns). */
  edits: count,
  linesAdded: count,
  linesRemoved: count,
  filesChanged: count,
  shellCalls: count,
  webCalls: count,
  subagentCalls: count,
  errors: count,
  compactions: count
});
var statsDaySchema = statsMetricsSchema.extend({ day });
var statsBreakdownRowSchema = statsMetricsSchema.extend({
  key: z.string().min(1).max(1024),
  label: z.string().max(240),
  /** anthropic / openai / google / xai / moonshot / deepseek / bytedance / other; null for projects. */
  vendor: z.string().max(40).nullable(),
  activeDays: count,
  lastActiveAt: iso.nullable(),
  /** Currently running turns and non-archived sessions. */
  running: count,
  open: count,
  /** Sums of the latest reported context window use over agents that reported one. */
  contextUsed: count.nullable(),
  contextMax: count.nullable()
});
var TOOL_KINDS = ["shell", "read", "edit", "search", "web", "agent", "plan", "other"];
var statsToolSchema = z.object({ name: z.string().max(160), kind: z.enum(TOOL_KINDS), calls: count, failures: count });
var statsSnapshotSchema = z.object({
  generatedAt: iso,
  range: z.enum(STATS_RANGES),
  utcOffsetMinutes: z.number().int().min(-840).max(840),
  /** The IANA zone the days were grouped in; null (or absent from older servers) when the fixed offset was used. */
  timeZone: statsTimeZoneSchema.nullable().optional(),
  /** Local calendar days of the range, oldest first; the last one is today. */
  from: day,
  to: day,
  /** Earliest turn observation (incl. backfill) and start of timeline content collection. */
  observedSince: iso.nullable(),
  contentSince: iso.nullable(),
  /** The directory walk stopped early (very large hosts); session counts are then lower bounds. */
  directoryTruncated: z.boolean(),
  totals: statsMetricsSchema,
  /** The equally long period right before the range, for period-over-period changes. */
  previous: statsMetricsSchema,
  allTime: statsMetricsSchema,
  /** One entry per local day of the range, oldest first. */
  daily: z.array(statsDaySchema).max(90),
  /** 52 weeks + the current week, Monday-aligned: `start` is a Monday, arrays have one value per day up to today. */
  calendar: z.object({ start: day, sessions: z.array(count).max(371), turns: z.array(count).max(371) }),
  /** Range totals by local weekday × hour: index = weekday * 24 + hour. */
  punchcard: z.object({ sessions: z.array(count).length(168), turns: z.array(count).length(168) }),
  streak: z.object({ current: count, longest: count, longestEnd: day.nullable(), activeDays: count, activeDaysAllTime: count }),
  records: z.object({
    busiestDay: z.object({ day, sessions: count, turns: count }).nullable(),
    longestTurn: z.object({ ms: duration, agentId: z.string().max(256), title: z.string().max(240), model: z.string().max(240).nullable(), at: iso }).nullable(),
    peakParallel: z.object({ count, at: iso }).nullable(),
    busiestSession: z.object({ agentId: z.string().max(256), title: z.string().max(240), turns: count }).nullable()
  }),
  live: z.object({ open: count, running: count, approvals: count, unread: count, idle: count }),
  subagents: z.object({ parents: count, children: count, maxFanout: count, maxDepth: count }),
  models: z.array(statsBreakdownRowSchema).max(24),
  providers: z.array(statsBreakdownRowSchema).max(24),
  vendors: z.array(statsBreakdownRowSchema).max(12),
  projects: z.array(statsBreakdownRowSchema).max(24),
  /** Rows beyond the limits above are summed into one row with key "__other__" (label 其他). */
  tools: z.array(statsToolSchema).max(24),
  toolKinds: z.array(statsToolSchema).max(TOOL_KINDS.length)
});
var revision = z.string().min(1).max(80);
var statsResponseSchema = z.discriminatedUnion("mode", [
  statsSnapshotSchema.extend({ mode: z.literal("full"), unchanged: z.literal(false), revision }),
  z.object({ mode: z.literal("unchanged"), unchanged: z.literal(true), revision })
]);
var getStats = defineRpc({
  name: "observatory.stats.get",
  // `timeZone` is optional so older clients keep working (fixed offset); the server also falls back to the offset for a
  // zone it does not know, or whose current offset disagrees with the device's (outdated time zone data on either side).
  input: z.object({ range: z.enum(STATS_RANGES), utcOffsetMinutes: z.number().int().min(-840).max(840), timeZone: statsTimeZoneSchema.optional(), revision: revision.optional() }),
  output: statsResponseSchema
});
function vendorOf(model2, provider) {
  const text5 = `${model2 ?? ""} ${provider ?? ""}`.toLowerCase();
  if (/claude|opus|sonnet|haiku|fable|anthropic/.test(text5)) return "anthropic";
  if (/gpt|codex|openai|\bo[134]\b|o[134]-/.test(text5)) return "openai";
  if (/gemini|google|palm|bard/.test(text5)) return "google";
  if (/grok|xai/.test(text5)) return "xai";
  if (/kimi|moonshot/.test(text5)) return "moonshot";
  if (/deepseek/.test(text5)) return "deepseek";
  if (/doubao|seed|trae|volc|byte/.test(text5)) return "bytedance";
  if (/qwen|tongyi/.test(text5)) return "alibaba";
  if (/glm|zhipu/.test(text5)) return "zhipu";
  return "other";
}
var vendorNames = {
  anthropic: "Anthropic",
  openai: "OpenAI",
  google: "Google",
  xai: "xAI",
  moonshot: "Moonshot",
  deepseek: "DeepSeek",
  bytedance: t2("sharedStats.m002"),
  alibaba: t2("sharedStats.m003"),
  zhipu: t2("sharedStats.m004"),
  other: t2("sharedStats.m005")
};
onTextChange(() => {
  vendorNames = {
    anthropic: "Anthropic",
    openai: "OpenAI",
    google: "Google",
    xai: "xAI",
    moonshot: "Moonshot",
    deepseek: "DeepSeek",
    bytedance: t2("sharedStats.m002"),
    alibaba: t2("sharedStats.m003"),
    zhipu: t2("sharedStats.m004"),
    other: t2("sharedStats.m005")
  };
});

// vendor/token-core/upstream/shared/tokens.ts
var count2 = z2.number().int().nonnegative();
var duration2 = z2.number().nonnegative().finite();
var iso2 = z2.iso.datetime();
var day2 = z2.string().regex(/^\d{4}-\d{2}-\d{2}$/);
var rate = z2.number().nonnegative().finite();
var TOKEN_SOURCES = ["claude", "codex", "grok", "pi", "omp", "opencode", "codebuddy", "qoder", "gemini", "qwen", "cline", "roo", "kilo", "hermes", "mimo", "dsh", "kimi", "zcode"];
var tokenSourceNames = { claude: "Claude Code", codex: "Codex", grok: "Grok CLI", pi: "Pi", omp: "oh-my-pi", opencode: "OpenCode", codebuddy: "CodeBuddy", qoder: "Qoder", gemini: "Gemini CLI", qwen: "Qwen Code", cline: "Cline", roo: "Roo Code", kilo: "Kilo Code", hermes: "Hermes", mimo: "MiMoCode", dsh: "DeepSeek Harness", kimi: "Kimi Code", zcode: "ZCode" };
var TOKEN_UNMATCHED = "__unmatched__";
var WHOLE_TURN_SOURCES = { claude: false, codex: false, grok: true, pi: false, omp: false, opencode: false, codebuddy: true, qoder: false, gemini: true, qwen: false, cline: true, roo: true, kilo: true, hermes: true, mimo: false, dsh: true, kimi: false, zcode: false };
var MAX_TOKEN_ROOTS = 64;
var tokenCountsSchema = z2.object({
  /** Model responses (API calls). */
  calls: count2,
  input: count2,
  cacheWrite: count2,
  cacheRead: count2,
  output: count2,
  reasoning: count2,
  /**
   * Response time summed over calls whose request start is known (previous log line), and those calls' output.
   * Output speed (TPS) = genOutput / genMs × 1000. Response time includes time to first token.
   */
  genMs: duration2,
  genOutput: count2,
  /** Workbench pricing: 1-hour cache writes (within cacheWrite) and the priority-tier share of each bucket (billed ×2). */
  cacheWrite1h: count2.default(0),
  priorityInput: count2.default(0),
  priorityCacheRead: count2.default(0),
  priorityCacheWrite: count2.default(0),
  priorityOutput: count2.default(0)
});
var tokenDaySchema = tokenCountsSchema.extend({ day: day2 });
var tokenRowSchema = tokenCountsSchema.extend({
  key: z2.string().min(1).max(1024),
  label: z2.string().max(240),
  /** Vendor of the model (see `vendorOf` in ./stats); null for sources and projects. */
  vendor: z2.string().max(40).nullable(),
  /** Distinct provider sessions with calls in the range. */
  sessions: count2,
  lastAt: iso2.nullable()
});
var tokenSessionSchema = tokenCountsSchema.extend({
  sessionId: z2.string().min(1).max(256),
  source: z2.enum(TOKEN_SOURCES),
  /** Model with the most calls in the range. */
  model: z2.string().max(240).nullable(),
  project: z2.string().max(240),
  agentId: z2.string().max(256).nullable(),
  title: z2.string().max(240).nullable(),
  firstAt: iso2,
  lastAt: iso2,
  /** Calls made by the session's subagents (included in the counts). */
  subagentCalls: count2
});
var tokenSnapshotSchema = z2.object({
  generatedAt: iso2,
  range: z2.enum(STATS_RANGES),
  utcOffsetMinutes: z2.number().int(),
  /** The IANA zone the days and hours were grouped in (2.14); null (or absent from older servers) for the fixed offset. */
  timeZone: statsTimeZoneSchema.nullable().optional(),
  from: day2,
  to: day2,
  totals: tokenCountsSchema,
  /** The equally long period right before `from`. */
  previous: tokenCountsSchema,
  allTime: tokenCountsSchema,
  /** One row per local day, oldest first, `from`…`to` inclusive (7 / 30 / 90 rows). */
  daily: z2.array(tokenDaySchema).max(90),
  /** Total tokens by local hour of day (0–23) within the range. */
  hours: z2.array(count2).length(24),
  /** Sorted by total tokens; beyond the limits one "__other__" row (label 其他). */
  models: z2.array(tokenRowSchema).max(24),
  sources: z2.array(tokenRowSchema).max(TOKEN_SOURCES.length),
  projects: z2.array(tokenRowSchema).max(24),
  /**
   * By Paseo provider (2.13): a session counts for the provider of the agent whose `persistence.sessionId` it is, so
   * custom providers that share one log directory are told apart. Ranked by total tokens (beyond 24 one "__other__"
   * row), then one TOKEN_UNMATCHED row (未关联会话) for the sessions no agent matches and whose source names no
   * provider (sessions of a provider base are rows of their own source). Absent while the agent directory
   * has not been read (everything would look unmatched).
   */
  providers: z2.array(tokenRowSchema).max(26).optional(),
  /** Top sessions by total tokens in the range. */
  sessions: z2.array(tokenSessionSchema).max(20),
  records: z2.object({
    peakDay: z2.object({ day: day2, total: count2 }).nullable(),
    /** Fastest call with ≥ 1 s response time and ≥ 100 output tokens. */
    fastest: z2.object({ tps: rate, model: z2.string().max(240).nullable(), at: iso2, output: count2 }).nullable(),
    /** Call with the most output tokens. */
    biggest: z2.object({ output: count2, model: z2.string().max(240).nullable(), at: iso2 }).nullable()
  }),
  /** Per-call output speed percentiles over the range (calls as in `records.fastest`). */
  speed: z2.object({ p50: rate.nullable(), p90: rate.nullable() }),
  /** Share of total tokens in the range from sessions matched to Paseo agents (0–1), null without tokens. */
  paseoShare: z2.number().min(0).max(1).nullable(),
  coverage: z2.object({
    earliestAt: iso2.nullable(),
    latestAt: iso2.nullable(),
    /** First import of existing logs; counts grow while it runs. */
    backfill: z2.object({ done: z2.boolean(), files: count2, filesDone: count2, bytes: count2, bytesDone: count2 }),
    roots: z2.array(z2.object({ source: z2.enum(TOKEN_SOURCES), path: z2.string().max(1024), files: count2, error: z2.string().max(240).nullable() })).max(MAX_TOKEN_ROOTS),
    /** A budget cut the import (2.12): too many logs, too many bytes, an oversized dedupe index, or a scan stopped early. */
    truncated: z2.object({ files: z2.boolean(), bytes: z2.boolean(), index: z2.boolean(), scan: z2.boolean() }).optional()
  })
});
var TOKEN_IMPORT_LIMITS = { files: 2e4, bytes: 64 * 1024 ** 3, index: 75e4, scanEntries: 25e4 };
var revision2 = z2.string().min(1).max(80);
var offset = z2.number().int().min(-840).max(840);
var tokenResponseSchema = z2.discriminatedUnion("mode", [
  tokenSnapshotSchema.extend({ mode: z2.literal("full"), unchanged: z2.literal(false), revision: revision2 }),
  z2.object({ mode: z2.literal("unchanged"), unchanged: z2.literal(true), revision: revision2 })
]);
var getTokens = defineRpc2({
  name: "observatory.tokens.get",
  // `timeZone` is optional (2.14) as on observatory.stats.get: older clients, and zones this server does not know or whose
  // current offset disagrees with the device's, fall back to the fixed offset.
  input: z2.object({ range: z2.enum(STATS_RANGES), utcOffsetMinutes: offset, timeZone: statsTimeZoneSchema.optional(), revision: revision2.optional() }),
  output: tokenResponseSchema
});
var tokenLiveAgentSchema = z2.object({
  sessionId: z2.string().min(1).max(256),
  source: z2.enum(TOKEN_SOURCES),
  agentId: z2.string().max(256).nullable(),
  title: z2.string().max(240).nullable(),
  model: z2.string().max(240).nullable(),
  /** Output tokens per second over the last 2 minutes (spread over each call's response time). Whole-turn sources
   * have no response time: their rate is the arrival rate (completed steps' output ÷ the trailing window) and
   * `arrival` is set so clients can tell the two measures apart. */
  outputPerSec: rate,
  /** True when the row's harness logs whole-turn records (no response time) — the rate above is an arrival rate. */
  arrival: z2.boolean().optional(),
  /** Output tokens per bucket over the last 2 minutes (12 × 10 s), oldest first — the row's mini chart. Whole-turn
   * steps land as one pulse in the bucket they completed in. */
  recent: z2.array(count2).length(12),
  output10m: count2,
  calls10m: count2,
  lastCallAt: iso2
});
var tokenLiveSchema = z2.object({
  generatedAt: iso2,
  bucketMs: z2.literal(1e4),
  /** Start of the first bucket. */
  start: iso2,
  output: z2.array(count2).max(360),
  /** Whole-turn sources' arrival pulses (their output lands in the bucket each step completed in) — a dimmed
   * second series behind `output`; unlike `output` it must not raise the axis or the peak. */
  arrivalOutput: z2.array(count2).max(360).optional(),
  input: z2.array(count2).max(360),
  calls: z2.array(count2).max(360),
  now: z2.object({ outputPerSec: rate, inputPerSec: rate, callsPerMin: rate }),
  /** Highest 10 s bucket in the window, as tokens per second. */
  peak: z2.object({ outputPerSec: rate, at: iso2 }).nullable(),
  /** Sorted by outputPerSec, then lastCallAt. */
  agents: z2.array(tokenLiveAgentSchema).max(12),
  /** Total tokens since local midnight (for the hero), and output since local midnight. */
  today: z2.object({ total: count2, output: count2, calls: count2 })
});
var getTokenLive = defineRpc2({
  name: "observatory.tokens.live",
  input: z2.object({
    windowMinutes: z2.union([z2.literal(30), z2.literal(60)]),
    utcOffsetMinutes: offset,
    /** The device's IANA zone for `today`'s local midnight (2.14), as on observatory.tokens.get. */
    timeZone: statsTimeZoneSchema.optional(),
    /** "agents" returns empty series (for the session list's running rows); "full" everything. */
    detail: z2.enum(["full", "agents"])
  }),
  output: tokenLiveSchema
});
function emptyTokenCounts() {
  return {
    calls: 0,
    input: 0,
    cacheWrite: 0,
    cacheRead: 0,
    output: 0,
    reasoning: 0,
    genMs: 0,
    genOutput: 0,
    cacheWrite1h: 0,
    priorityInput: 0,
    priorityCacheRead: 0,
    priorityCacheWrite: 0,
    priorityOutput: 0
  };
}
function addTokenCounts(target, delta) {
  for (const key of Object.keys(emptyTokenCounts())) target[key] += delta[key] ?? 0;
  return target;
}
var tokenTotal = (counts) => counts.input + counts.cacheWrite + counts.cacheRead + counts.output;
var tokenInput = (counts) => counts.input + counts.cacheWrite + counts.cacheRead;

// vendor/token-core/upstream/server/tokens/roots.ts
var MAX_ROOTS = MAX_TOKEN_ROOTS;
var CONFIG_ENV = {
  claude: [{ name: "CLAUDE_CONFIG_DIR", folders: ["projects"], standard: (home) => join(home, ".claude") }],
  codex: [{ name: "CODEX_HOME", folders: ["sessions", "archived_sessions"], standard: (home) => join(home, ".codex") }],
  grok: [{ name: "GROK_HOME", folders: ["sessions"], standard: (home) => join(home, ".grok") }],
  kimi: [{ name: "KIMI_CODE_HOME", folders: ["sessions"], standard: (home) => join(home, ".kimi-code") }],
  zcode: [{ name: "ZCODE_HOME", folders: ["cli/db"], standard: (home) => join(home, ".zcode") }],
  pi: [{ name: "PI_CODING_AGENT_SESSION_DIR", folders: [""], standard: null }, { name: "PI_CODING_AGENT_DIR", folders: ["sessions"], standard: (home) => join(home, ".pi", "agent") }],
  // oh-my-pi honours Pi's variables; PI_CONFIG_DIR (its home, `.omp` unless set) moves the default roots in
  // `defaultRoots` only — providerRoots reads the first two entries, the session directory and the agent directory, as for Pi.
  omp: [{ name: "PI_CODING_AGENT_SESSION_DIR", folders: [""], standard: null }, { name: "PI_CODING_AGENT_DIR", folders: ["sessions"], standard: (home) => join(home, ".omp", "agent") }],
  // OpenCode moves with XDG_DATA_HOME (there is no dedicated variable in OpenCode itself).
  opencode: [{ name: "XDG_DATA_HOME", folders: ["opencode"], standard: (home) => join(home, ".local", "share", "opencode") }],
  codebuddy: [{ name: "CODEBUDDY_CONFIG_DIR", folders: ["projects"], standard: (home) => join(home, ".codebuddy") }],
  qoder: [{ name: "QODER_CONFIG_DIR", folders: ["projects"], standard: (home) => join(home, ".qoder") }],
  gemini: [{ name: "GEMINI_CLI_HOME", folders: ["tmp"], standard: (home) => join(home, ".gemini") }],
  qwen: [{ name: "QWEN_RUNTIME_DIR", folders: ["projects"], standard: (home) => join(home, ".qwen") }],
  // Cline / Roo / Kilo live in VS Code family globalStorage directories, which no variable moves; the platform
  // host directories are standard roots (defaultRoots), and provider discovery has nothing to add for them.
  cline: [],
  roo: [],
  kilo: [],
  // Hermes / MiMoCode / dsh keep their databases at fixed paths with no moving variable.
  hermes: [],
  mimo: [],
  dsh: []
};
var MAX_CANDIDATES = 3;
var LAUNCHER_MAX_BYTES = 64 * 1024;
var INTERPRETER = /^(?:sh|bash|zsh|dash|env|node|bun|deno|python[0-9.]*|perl|ruby)$/;
var SHELLS = /^(?:sh|bash|zsh|dash|ksh|ash|mksh)$/;
var SHELL_PREFIX = /^(?:exec|command|nohup|export)$/;
var ASSIGNMENT = /^[A-Za-z_][A-Za-z0-9_]*=/;
var ENV_ARGUMENT = /^(?:-u|--unset|-C|--chdir|-S|--split-string)$/;
var INLINE_FLAG = /^-[A-Za-z]*c[A-Za-z]*$/;
var piAgentDir = (home, env) => env.PI_CODING_AGENT_DIR || join(home, ".pi", "agent");
var VSCODE_HOSTS = ["Code", "Code - Insiders", "VSCodium", "Cursor", "Windsurf"];
var CLINE_FAMILY_EXT_IDS = ["saoudrizwan.claude-dev", "rooveterinaryinc.roo-cline", "kilocode.kilo-code"];
var CLINE_FAMILY_SOURCES = ["cline", "roo", "kilo"];
function vscodeGlobalStorageBases(home) {
  if (process.platform === "darwin") return VSCODE_HOSTS.map((host) => join(home, "Library", "Application Support", host, "User", "globalStorage"));
  if (process.platform === "win32") return VSCODE_HOSTS.map((host) => join(home, "AppData", "Roaming", host, "User", "globalStorage"));
  const desktop = VSCODE_HOSTS.map((host) => join(home, ".config", host, "User", "globalStorage"));
  return [...desktop, join(home, ".vscode-server", "data", "User", "globalStorage"), join(home, ".vscode-server-insiders", "data", "User", "globalStorage")];
}
function clineFamilyRoots(home) {
  const roots = [];
  for (const [index, extId] of CLINE_FAMILY_EXT_IDS.entries()) {
    for (const base of vscodeGlobalStorageBases(home)) {
      roots.push({ source: CLINE_FAMILY_SOURCES[index], path: join(base, extId, "tasks") });
    }
  }
  return roots;
}
var ompAgentDir = (home, env) => env.PI_CODING_AGENT_DIR || join(home, env.PI_CONFIG_DIR || ".omp", "agent");
function defaultRoots(context = { home: homedir(), env: process.env }) {
  const { home, env } = context;
  const roots = [
    { source: "claude", path: join(env.CLAUDE_CONFIG_DIR || join(home, ".claude"), "projects") },
    { source: "claude", path: join(home, ".claude", "projects") },
    { source: "claude", path: join(home, ".config", "claude", "projects") },
    ...CONFIG_ENV.codex[0].folders.map((folder) => ({ source: "codex", path: join(env.CODEX_HOME || join(home, ".codex"), folder) })),
    // 2.14: Grok CLI and Pi. The daemon's environment first, then the standard directory.
    { source: "grok", path: join(env.GROK_HOME || join(home, ".grok"), "sessions") },
    { source: "grok", path: join(home, ".grok", "sessions") },
    { source: "pi", path: env.PI_CODING_AGENT_SESSION_DIR || join(piAgentDir(home, env), "sessions") },
    { source: "pi", path: join(home, ".pi", "agent", "sessions") },
    // 2.18: oh-my-pi. A PI_CODING_AGENT_DIR or PI_CODING_AGENT_SESSION_DIR set for Pi is where it writes too: the
    // duplicates above are dropped, and those sessions count once, as Pi.
    { source: "omp", path: env.PI_CODING_AGENT_SESSION_DIR || join(ompAgentDir(home, env), "sessions") },
    { source: "omp", path: join(home, ".omp", "agent", "sessions") },
    // 2.18: OpenCode. Its data directory holds the database and the legacy storage tree beside each other.
    { source: "opencode", path: join(env.XDG_DATA_HOME || join(home, ".local", "share"), "opencode") },
    { source: "opencode", path: join(home, ".local", "share", "opencode") },
    // 2.18: CodeBuddy Code and Qoder keep one `.jsonl` per session under their projects directory.
    { source: "codebuddy", path: join(env.CODEBUDDY_CONFIG_DIR || join(home, ".codebuddy"), "projects") },
    { source: "codebuddy", path: join(home, ".codebuddy", "projects") },
    { source: "qoder", path: join(env.QODER_CONFIG_DIR || join(home, ".qoder"), "projects") },
    { source: "qoder", path: join(home, ".qoder", "projects") },
    // The Chinese edition keeps its own home when no variable moves it.
    { source: "qoder", path: join(home, ".qoder-cn", "projects") },
    // 2.18: Gemini CLI's chat records and Qwen Code's transcripts.
    { source: "gemini", path: join(env.GEMINI_CLI_HOME || join(home, ".gemini"), "tmp") },
    { source: "gemini", path: join(home, ".gemini", "tmp") },
    { source: "qwen", path: join(env.QWEN_RUNTIME_DIR || join(home, ".qwen"), "projects") },
    { source: "qwen", path: join(home, ".qwen", "projects") },
    // 2.18: Cline / Roo Code / Kilo Code task transcripts in every VS Code family host's globalStorage.
    ...clineFamilyRoots(home),
    // 2.18: Hermes's state database, MiMoCode's OpenCode-shaped database, dsh's cost ledger.
    { source: "hermes", path: join(home, ".hermes") },
    { source: "mimo", path: join(home, ".local", "share", "mimocode") },
    { source: "dsh", path: join(home, ".dsh", "storages", "cost-meter") },
    { source: "kimi", path: join(env.KIMI_CODE_HOME || join(home, ".kimi-code"), "sessions") },
    { source: "kimi", path: join(home, ".kimi-code", "sessions") },
    { source: "zcode", path: join(env.ZCODE_HOME || join(home, ".zcode"), "cli", "db") },
    { source: "zcode", path: join(home, ".zcode", "cli", "db") }
  ];
  return roots.filter((root, index) => roots.findIndex((other) => resolve(other.path) === resolve(root.path)) === index);
}
var temporaryRoots = null;
function temporaryDirectories() {
  if (temporaryRoots) return temporaryRoots;
  const roots = /* @__PURE__ */ new Set([resolve(tmpdir()), "/tmp", "/private/tmp"]);
  try {
    roots.add(realpathSync(tmpdir()));
  } catch {
  }
  return temporaryRoots = [...roots];
}
function isInsightDirectory(cwd2) {
  return /^paseo-insight-[A-Za-z0-9]{6}$/.test(basename(cwd2)) && temporaryDirectories().includes(resolve(dirname(cwd2)));
}
function isTemporaryDirectory(cwd2) {
  if (!isAbsolute(cwd2)) return false;
  const path = resolve(cwd2);
  return temporaryDirectories().some((root) => path.startsWith(root.endsWith(sep) ? root : root + sep));
}
function literalPath(value, home) {
  let text5 = value.trim();
  if (text5.length >= 2 && (text5[0] === '"' || text5[0] === "'") && text5.at(-1) === text5[0]) text5 = text5.slice(1, -1);
  if (text5 === "~" || text5 === "$HOME" || text5 === "${HOME}") return home;
  for (const prefix of ["~/", "$HOME/", "${HOME}/"]) if (text5.startsWith(prefix)) {
    text5 = join(home, text5.slice(prefix.length));
    break;
  }
  if (!text5 || /[$`\n]/.test(text5) || !isAbsolute(text5)) return null;
  return resolve(text5);
}
function shellWord(raw, home) {
  let out = "", index = 0;
  if (raw === "~" || raw.startsWith("~/")) {
    out = home;
    index = 1;
  }
  const expand = (at) => {
    const match = /^\$(?:HOME(?![A-Za-z0-9_])|\{HOME\})/.exec(raw.slice(at, at + 8));
    if (match) out += home;
    return match ? at + match[0].length : -1;
  };
  while (index < raw.length) {
    const char = raw[index];
    if (char === "'") {
      const end = raw.indexOf("'", index + 1);
      if (end < 0) return null;
      out += raw.slice(index + 1, end);
      index = end + 1;
    } else if (char === '"') {
      for (index++; ; ) {
        const inner = raw[index];
        if (inner === void 0 || inner === "`") return null;
        if (inner === '"') {
          index++;
          break;
        }
        if (inner === "\\" && /["\\$`]/.test(raw[index + 1] ?? "")) {
          out += raw[index + 1];
          index += 2;
        } else if (inner === "$") {
          index = expand(index);
          if (index < 0) return null;
        } else {
          out += inner;
          index++;
        }
      }
    } else if (char === "\\") {
      if (index + 1 >= raw.length) return null;
      out += raw[index + 1];
      index += 2;
    } else if (char === "$") {
      index = expand(index);
      if (index < 0) return null;
    } else if (/[`*?[\]{}]/.test(char)) return null;
    else {
      out += char;
      index++;
    }
  }
  return out && !out.includes("\n") && isAbsolute(out) ? resolve(out) : null;
}
var commandParts = (command) => Array.isArray(command) ? command.filter((part) => typeof part === "string").slice(0, 16) : [];
function launchOf(words) {
  let launched = false, env = false, skip = false, interpreter = null;
  for (const [index, word] of words.entries()) {
    if (skip) {
      skip = false;
      continue;
    }
    if (ASSIGNMENT.test(word)) continue;
    if (launched && word.startsWith("-")) {
      if (!env && interpreter && INLINE_FLAG.test(word)) return { program: null, interpreter, script: words[index + 1] ?? null };
      skip = env && ENV_ARGUMENT.test(word);
      continue;
    }
    const name = basename(word);
    if (INTERPRETER.test(name) || SHELL_PREFIX.test(name)) {
      launched = true;
      env = name === "env";
      if (!env && INTERPRETER.test(name)) interpreter = name;
      continue;
    }
    return { program: word, interpreter, script: null };
  }
  return { program: null, interpreter, script: null };
}
var programWord = (words) => launchOf(words).program;
function commandPrograms(command) {
  const script = inlineScript(command);
  const words = script === null ? [programWord(commandParts(command))] : script.split(/[;&|\n()]+/).map((simple) => programWord(simple.trim().split(/\s+/).map((word) => word.replace(/^(["'])(.*)\1$/, "$2"))));
  return words.filter((word) => !!word);
}
var ACP_COMMANDS = [[/^kimi(?:$|[-_.])/i, "kimi"], [/^zcode(?:$|[-_.])/i, "zcode"], [/^grok(?:$|[-_.])/i, "grok"], [/^pi(?:$|[-_.])/, "pi"], [/^omp(?:$|[-_.])/, "omp"]];
function providerSource(id2, entry) {
  const base = typeof entry.extends === "string" && entry.extends.trim() ? entry.extends.trim() : id2;
  if (base === "claude" || base === "codex" || base === "pi" || base === "omp" || base === "opencode" || base === "codebuddy" || base === "qoder" || base === "gemini" || base === "qwen" || base === "cline" || base === "roo" || base === "kilo" || base === "hermes" || base === "mimo" || base === "dsh" || base === "kimi" || base === "zcode") return base;
  if (base !== "acp") return null;
  for (const word of commandPrograms(entry.command)) {
    const name = basename(word), source2 = ACP_COMMANDS.find(([pattern]) => pattern.test(name))?.[1];
    if (source2) return source2;
  }
  return null;
}
var escapeName = (name) => name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
function literalAssignments(text5, name, home, shell = true) {
  const key = escapeName(name), quoted = `("[^"\\n]*"|'[^'\\n]*')`, target = `(?:\\[[ \\t]*["']${key}["'][ \\t]*\\]|\\.${key})`;
  const patterns = [
    ...shell ? [[new RegExp(`^[ \\t]*(?:export[ \\t]+)?${key}=("[^"\\n]*"|'[^'\\n]*'|[^\\s;&|#]+)`, "gm"), false]] : [],
    [new RegExp(`["']${key}["'][ \\t]*:[ \\t]*${quoted}`, "g"), false],
    [new RegExp(`${target}[ \\t]*=[ \\t]*${quoted}`, "g"), false],
    [new RegExp(`${target}[ \\t]*(?:\\?\\?|\\|\\|)=[ \\t]*${quoted}`, "g"), true],
    [new RegExp(`setdefault\\([ \\t]*["']${key}["'][ \\t]*,[ \\t]*${quoted}`, "g"), true]
  ];
  const found = [];
  for (const [pattern, fallback] of patterns) for (const match of text5.matchAll(pattern)) {
    const path = literalPath(match[1], home);
    if (path) found.push({ at: match.index + Math.max(0, match[0].search(/\S/)), path, fallback });
  }
  return found.sort((a, b) => a.at - b.at);
}
function launcherCandidates(command, home) {
  const word = programWord(commandParts(command)), path = word ? literalPath(word, home) : null;
  return path ? [path] : [];
}
function inlineScript(command) {
  return launchOf(commandParts(command)).script;
}
async function readLauncherText(path) {
  try {
    const details = await stat(path);
    if (!details.isFile() || details.size > LAUNCHER_MAX_BYTES) return null;
    const handle = await open(path, "r");
    try {
      const buffer = Buffer.alloc(details.size);
      const { bytesRead } = await handle.read(buffer, 0, details.size, 0);
      const content = buffer.subarray(0, bytesRead);
      return content.includes(0) ? null : content.toString("utf8");
    } finally {
      await handle.close();
    }
  } catch {
    return null;
  }
}
async function piSettingsSessionDir(agentDir, context) {
  const text5 = await (context.readText ?? readLauncherText)(join(agentDir, "settings.json"));
  if (!text5) return null;
  try {
    const value = JSON.parse(text5)?.sessionDir;
    return typeof value === "string" ? literalPath(value, context.home) : null;
  } catch {
    return null;
  }
}
function shellCommands(script) {
  const commands = [], open6 = [], heredocs = [];
  let words = [], word = "", started = false, quoted = false, keyword = false, depth = 0, subshell = 0, after = false;
  const end = (separator) => {
    endWord();
    if (words.length) commands.push({ words, sure: !after && depth === 0 && subshell === 0 && separator !== "|" && separator !== "&" });
    if (separator === "&&" || separator === "||" || separator === "|") after = true;
    else if (words.length || keyword) after = false;
    words = [];
    keyword = false;
  };
  function endWord() {
    if (!started) return;
    const done = word, plain = !quoted;
    word = "";
    started = false;
    quoted = false;
    if (plain && done === "{") {
      if (words.length) end(";");
      depth++;
      keyword = true;
      return;
    }
    if (plain && !words.length) {
      if (/^(?:if|case|for|select|while|until)$/.test(done)) {
        depth++;
        keyword = true;
        return;
      }
      if (/^(?:fi|esac|done|\})$/.test(done)) {
        depth = Math.max(0, depth - 1);
        keyword = true;
        return;
      }
      if (/^(?:then|else|elif|do|!|function)$/.test(done)) {
        keyword = true;
        return;
      }
    }
    words.push(done);
  }
  for (let index = 0; index < script.length; index++) {
    const char = script[index], next = script[index + 1] ?? "", top = open6.at(-1);
    if (top === "'") {
      word += char;
      if (char === "'") open6.pop();
      continue;
    }
    if (char === "\\") {
      if (next !== "\n") {
        word += char + next;
        started = true;
      }
      index++;
      continue;
    }
    if (top) {
      word += char;
      if (char === '"') {
        if (top === '"') open6.pop();
        else open6.push('"');
      } else if (char === "'" && top !== '"') open6.push("'");
      else if (char === "`") {
        if (top === "`") open6.pop();
        else open6.push("`");
      } else if (char === "$" && (next === "(" || next === "{")) {
        word += next;
        index++;
        open6.push(next === "(" ? ")" : "}");
      } else if (char === "(" && top === ")") open6.push(")");
      else if ((char === ")" || char === "}") && top === char) open6.pop();
      continue;
    }
    if (char === "'" || char === '"' || char === "`") {
      word += char;
      started = quoted = true;
      open6.push(char);
      continue;
    }
    if (char === "$" && (next === "(" || next === "{")) {
      word += char + next;
      started = quoted = true;
      index++;
      open6.push(next === "(" ? ")" : "}");
      continue;
    }
    if (char === "#" && !started) {
      const stop = script.indexOf("\n", index);
      index = (stop < 0 ? script.length : stop) - 1;
      continue;
    }
    if (char === "\n") {
      end(";");
      for (const heredoc of heredocs.splice(0)) {
        for (let start = index + 1; ; ) {
          const stop = script.indexOf("\n", start), line = script.slice(start, stop < 0 ? script.length : stop);
          index = stop < 0 ? script.length : stop;
          if ((heredoc.tabs ? line.replace(/^\t+/, "") : line) === heredoc.name || stop < 0) break;
          start = stop + 1;
        }
      }
      continue;
    }
    if (char === " " || char === "	" || char === "\r") {
      endWord();
      continue;
    }
    if (char === "<" && next === "<" && script[index + 2] !== "<") {
      const heredoc = /^<<(-?)[ \t]*(?:'([^'\n]*)'|"([^"\n]*)"|\\?([^\s;&|<>()]+))/.exec(script.slice(index, index + 256));
      if (heredoc) {
        heredocs.push({ name: heredoc[2] ?? heredoc[3] ?? heredoc[4], tabs: heredoc[1] === "-" });
        word += heredoc[0];
        started = true;
        index += heredoc[0].length - 1;
        continue;
      }
    }
    if (char === "&" && (word.endsWith(">") || word.endsWith("<") || next === ">")) {
      word += char;
      started = true;
      continue;
    }
    if (char === "|" && word.endsWith(">")) {
      word += char;
      started = true;
      continue;
    }
    if (char === ";") {
      end(";");
      if (next === ";") index++;
      continue;
    }
    if (char === "&") {
      if (next === "&") {
        end("&&");
        index++;
      } else end("&");
      continue;
    }
    if (char === "|") {
      if (next === "|") {
        end("||");
        index++;
      } else end("|");
      continue;
    }
    if (char === "(") {
      end(";");
      subshell++;
      continue;
    }
    if (char === ")") {
      end(";");
      subshell = Math.max(0, subshell - 1);
      continue;
    }
    word += char;
    started = true;
  }
  end(";");
  return commands;
}
function apply(values, step) {
  const next = step.kind === "set" ? [{ path: step.path, via: step.via }] : step.kind === "unset" ? [{ path: null, via: step.via }] : step.kind === "default" ? values.map((value) => value.path === null ? { path: step.path, via: step.via } : value) : [...values];
  const merged = step.sure ? next : [...values, ...next], kept = [];
  for (const value of merged.reverse()) if (!kept.some((other) => other.path === value.path)) kept.push(value);
  return kept.slice(0, MAX_CANDIDATES).reverse();
}
function plainValue(raw, via, home) {
  const path = raw === "" ? null : literalPath(raw, home);
  return { kind: raw === "" ? "unset" : path ? "set" : "unknown", path, via, sure: true };
}
function shellValue(raw, name, home, via, sure) {
  if (raw === "" || raw === '""' || raw === "''") return { kind: "unset", path: null, via, sure };
  const fallback = new RegExp(`^("?)\\$\\{${escapeName(name)}:?[-=](.*)\\}\\1$`, "s").exec(raw);
  const path = shellWord(fallback ? fallback[2] : raw, home);
  return { kind: !path ? "unknown" : fallback ? "default" : "set", path, via, sure };
}
function environmentWords(words, start, name, bare, value) {
  const steps = [], unset = () => ({ ...value(""), kind: "unset", path: null });
  let env = false, at = start;
  for (; at < words.length; at++) {
    const word = words[at];
    if (env && word.startsWith("-")) {
      if (word === "-i" || word === "--ignore-environment" || word === "-") steps.push(unset());
      else if (word === "-u" || word === "--unset") {
        if (words[++at] === name) steps.push(unset());
      } else if (/^(?:-u|--unset=)./.test(word)) {
        if (word.replace(/^-u|^--unset=/, "") === name) steps.push(unset());
      } else if (ENV_ARGUMENT.test(word)) at++;
      continue;
    }
    if (ASSIGNMENT.test(word)) {
      if ((env || bare) && word.startsWith(`${name}=`)) steps.push(value(word.slice(name.length + 1)));
      continue;
    }
    if (basename(word) !== "env") break;
    env = true;
  }
  return { steps, next: at };
}
var LEADERS = /^(?:exec|command|builtin|nohup|time|noglob)$/;
var DECLARE = /^(?:export|declare|typeset|readonly|local)$/;
function commandSteps(words, name, home, sure, via) {
  let index = 0, exec = false;
  for (; index < words.length && LEADERS.test(words[index]); index++) if (words[index] === "exec") exec = true;
  const first = words[index], value = (raw) => shellValue(raw, name, home, via, sure);
  if (first === void 0) return [];
  if (DECLARE.test(first)) return words.slice(index + 1).filter((word) => word.startsWith(`${name}=`)).map((word) => value(word.slice(name.length + 1)));
  if (first === "unset") return words.slice(index + 1).includes(name) ? [{ kind: "unset", path: null, via, sure }] : [];
  const { steps, next } = environmentWords(words, index, name, true, value);
  return next < words.length && !exec && words[next] !== "exec" ? steps.map((step) => ({ ...step, sure: false })) : steps;
}
var shellSteps = (script, name, home, via) => shellCommands(script).flatMap(({ words, sure }) => commandSteps(words, name, home, sure, via));
var CONDITIONAL = /\b(?:if|elif|else|unless|when|case|for|while|try|except|catch|lambda)\b|&&|\|\||\?/;
function scriptSteps(text5, name, home, via) {
  return literalAssignments(text5, name, home, false).map(({ at, path, fallback }) => {
    const before = text5.slice(text5.lastIndexOf("\n", at - 1) + 1, at);
    return { kind: fallback ? "default" : "set", path, via, sure: !/^[ \t]/.test(before) && !CONDITIONAL.test(before) };
  });
}
function runsInShell(text5, interpreter, path) {
  if (interpreter) return SHELLS.test(interpreter);
  const shebang = /^#![ \t]*(\S+)([^\n]*)/.exec(text5);
  if (!shebang) return !/\.(?:py|js|mjs|cjs|ts|rb|pl)$/i.test(path);
  const words = [shebang[1], ...shebang[2].trim().split(/\s+/)].filter(Boolean).map((word) => basename(word));
  return SHELLS.test((words[0] === "env" ? words.slice(1).find((word) => !word.startsWith("-")) : words[0]) ?? "");
}
async function candidates(entry, name, context, read) {
  const { home } = context;
  let values = [{ path: literalPath(context.env[name] ?? "", home), via: "daemon" }];
  const run = (steps) => {
    for (const step of steps) values = apply(values, step);
  };
  const env = entry.env && typeof entry.env === "object" && !Array.isArray(entry.env) ? entry.env : {};
  if (typeof env[name] === "string") run([plainValue(env[name], "env", home)]);
  const parts = commandParts(entry.command), launch = launchOf(parts);
  run(environmentWords(parts, 0, name, false, (raw) => plainValue(raw, "command", home)).steps);
  if (launch.script !== null) run(SHELLS.test(launch.interpreter ?? "") ? shellSteps(launch.script, name, home, "command") : scriptSteps(launch.script, name, home, "command"));
  for (const path of launcherCandidates(entry.command, home)) {
    const text5 = await read(path);
    if (text5) run(runsInShell(text5, launch.interpreter, path) ? shellSteps(text5, name, home, "launcher") : scriptSteps(text5, name, home, "launcher"));
  }
  return values;
}
async function providerRoots(providers, context) {
  const found = [], texts = /* @__PURE__ */ new Map(), readText = context.readText ?? readLauncherText;
  const read = (path) => {
    let text5 = texts.get(path);
    if (!text5) texts.set(path, text5 = readText(path));
    return text5;
  };
  for (const [id2, raw] of Object.entries(providers ?? {})) {
    if (!raw || typeof raw !== "object") continue;
    const entry = raw, source2 = providerSource(id2, entry);
    if (!source2) continue;
    const add = (path, via) => {
      if (!found.some((root) => root.provider === id2 && root.path === path)) found.push({ source: source2, path, provider: id2, via });
    };
    const [first, agent] = CONFIG_ENV[source2], unset = [];
    if (!first) continue;
    for (const value of (await candidates(entry, first.name, context, read)).reverse()) {
      const directory = value.path ?? first.standard?.(context.home) ?? null;
      if (!directory) unset.push(value);
      else if (value.via !== "daemon") for (const folder of first.folders) add(folder ? join(directory, folder) : directory, value.via);
    }
    if (!agent || !unset.length) continue;
    for (const value of (await candidates(entry, agent.name, context, read)).reverse()) {
      const directory = value.path ?? agent.standard(context.home);
      const sessions = await piSettingsSessionDir(directory, { ...context, readText: read });
      if (sessions) add(sessions, "settings");
      else if (value.via !== "daemon") add(join(directory, agent.folders[0]), value.via);
    }
  }
  return found;
}
async function rootIdentity(path) {
  try {
    return await realpath(path);
  } catch {
    return resolve(path);
  }
}

// vendor/token-core/upstream/server/tokens/values.ts
import { createHash } from "node:crypto";
var object = (value) => value && typeof value === "object" && !Array.isArray(value) ? value : {};
var text = (value, limit = 256) => typeof value === "string" ? value.slice(0, limit) : "";
var count3 = (value) => typeof value === "number" && Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0;
var callKey = (parts) => createHash("sha256").update(JSON.stringify(parts)).digest("hex").slice(0, 16);
var validStart = (start, at) => start !== null && at - start >= 100 && at - start <= 9e5 ? start : null;

// vendor/token-core/upstream/server/zcode-session.ts
import { constants } from "node:fs";
import { open as open2 } from "node:fs/promises";
import { homedir as homedir2 } from "node:os";
import { join as join2 } from "node:path";
var MAX_BYTES = 4 * 1024 * 1024;
var CACHE_MS = 5e3;
async function readAliases(path) {
  let handle;
  try {
    handle = await open2(path, constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0));
  } catch {
    return null;
  }
  try {
    const details = await handle.stat();
    if (!details.isFile() || details.size > MAX_BYTES) return null;
    const buffer = Buffer.alloc(details.size);
    let read = 0;
    while (read < buffer.length) {
      const { bytesRead } = await handle.read(buffer, read, buffer.length - read, read);
      if (!bytesRead) return null;
      read += bytesRead;
    }
    return buffer.toString("utf8");
  } catch {
    return null;
  } finally {
    await handle.close();
  }
}
var ZcodeSessions = class {
  homes;
  now;
  readText;
  aliases = /* @__PURE__ */ new Map();
  expiresAt = -Infinity;
  pending = null;
  constructor(options = {}) {
    const home = options.home ?? homedir2(), env = options.env ?? process.env;
    this.homes = [.../* @__PURE__ */ new Set([...options.homes ?? [], env.ZCODE_HOME || join2(home, ".zcode"), join2(home, ".zcode")])];
    this.now = options.now ?? Date.now;
    this.readText = options.readText ?? readAliases;
  }
  async resolve(id2) {
    if (id2.startsWith("sess_")) return id2;
    if (!this.pending && this.now() >= this.expiresAt) {
      this.pending = this.refresh().finally(() => {
        this.expiresAt = this.now() + CACHE_MS;
        this.pending = null;
      });
    }
    if (this.pending) await this.pending;
    return this.aliases.get(id2) ?? id2;
  }
  async refresh() {
    const next = /* @__PURE__ */ new Map();
    for (const home of this.homes) {
      try {
        const text5 = await this.readText(join2(home, "v2", "acp-lazy-sessions.json"));
        if (text5 === null || Buffer.byteLength(text5) > MAX_BYTES) continue;
        for (const [key, value] of Object.entries(object(JSON.parse(text5)))) {
          const native = object(value).zcodeSid;
          if (key.length <= 256 && typeof native === "string" && /^sess_[A-Za-z0-9_-]{1,240}$/.test(native) && !next.has(key)) next.set(key, native);
        }
      } catch {
      }
    }
    this.aliases = next;
  }
};

// vendor/token-core/upstream/server/token-session.ts
var OTHER_BUILTINS = /* @__PURE__ */ new Set(["claude", "codex", "grok", "pi", "kimi"]);
function tokenSessionId(provider, persistence) {
  const record3 = object(persistence);
  if (typeof record3.sessionId !== "string") return null;
  const id2 = record3.sessionId.trim();
  if (provider !== "zcode" || !id2.startsWith("plugin:")) return id2.slice(0, 256) || null;
  if (id2.length > 8192) return null;
  try {
    const envelope = object(JSON.parse(id2.slice(7))), session = envelope.version === 1 ? object(envelope.data).sessionId : null;
    return typeof session === "string" && session.trim().length > 0 && session.length <= 256 ? session.trim() : null;
  } catch {
    return null;
  }
}
var TokenSessions = class {
  constructor(options = {}) {
    this.options = options;
    this.zcode = new ZcodeSessions(options);
    this.now = options.now ?? Date.now;
  }
  options;
  zcode;
  custom = /* @__PURE__ */ new Map();
  expiresAt = -Infinity;
  pending = null;
  now;
  async resolve(provider, persistence, paseo) {
    if (typeof provider === "string" && !OTHER_BUILTINS.has(provider) && paseo?.config?.get) await this.refresh(paseo);
    const aliases = (typeof provider === "string" ? this.custom.get(provider) : void 0) ?? (provider === "zcode" ? this.zcode : void 0);
    const id2 = tokenSessionId(aliases ? "zcode" : provider, persistence);
    return aliases && id2 ? aliases.resolve(id2) : id2;
  }
  /** Only actual provider definitions identify a custom ZCode provider; its display id is never guessed. */
  refresh(paseo) {
    if (this.pending) return this.pending;
    if (this.now() < this.expiresAt) return Promise.resolve();
    this.pending = (async () => {
      let timer;
      try {
        const { config } = await Promise.race([paseo.config.get(), new Promise((_resolve, reject) => {
          timer = setTimeout(() => reject(new Error("READ_ERROR")), 1500);
          timer.unref?.();
        })]);
        const providers = Object.fromEntries(Object.entries(object(config.providers)).filter(([id2, raw]) => providerSource(id2, object(raw)) === "zcode"));
        const roots = await providerRoots(providers, { home: this.options.home ?? homedir3(), env: this.options.env ?? process.env });
        this.custom = new Map(Object.keys(providers).map((id2) => [id2, new ZcodeSessions({
          ...this.options,
          homes: roots.filter((root) => root.provider === id2).map((root) => dirname2(dirname2(root.path)))
        })]));
      } catch {
      } finally {
        if (timer) clearTimeout(timer);
      }
    })().finally(() => {
      this.expiresAt = this.now() + 3e5;
      this.pending = null;
    });
    return this.pending;
  }
};

// vendor/token-core/upstream/server/stats-directory.ts
var text2 = (value, max) => value?.trim().slice(0, max) || null;
var count4 = (value) => typeof value === "number" && Number.isFinite(value) && value >= 0 ? Math.floor(value) : null;
function descriptor({ agent, project }, sessionId) {
  const cwdName = basename2(agent.cwd).slice(0, 1024);
  return {
    id: agent.id,
    createdAt: agent.createdAt,
    provider: text2(agent.provider, 1024) ?? "unknown",
    model: text2(agent.model, 1024),
    parentAgentId: text2(agent.labels?.["paseo.parent-agent-id"], 256),
    // i18n-ignore: Legacy fallback project key is persisted and must not depend on the display language.
    projectKey: text2(project?.projectKey, 1024) ?? (cwdName || "\u672A\u77E5"),
    projectName: text2(project?.projectName, 240) ?? (cwdName.slice(0, 240) || t2("serverStatsDirectory.m001")),
    status: agent.status,
    archivedAt: agent.archivedAt ?? null,
    title: text2(agent.title, 240),
    requiresAttention: !!agent.requiresAttention,
    attentionReason: agent.attentionReason ?? null,
    pendingPermissions: agent.pendingPermissions?.length ?? 0,
    activeTurn: !!agent.activeTurn,
    lastUserMessageAt: agent.lastUserMessageAt ?? null,
    updatedAt: agent.updatedAt ?? null,
    contextUsed: count4(agent.lastUsage?.contextWindowUsedTokens),
    contextMax: count4(agent.lastUsage?.contextWindowMaxTokens),
    sessionId,
    cwd: agent.cwd,
    workspaceId: text2(agent.workspaceId, 256),
    scheduleId: text2(agent.labels?.["paseo.schedule-id"], 80),
    scheduleRunId: text2(agent.labels?.["paseo.schedule-run"], 120)
  };
}
var StatsDirectory = class {
  constructor(now = Date.now, sessions = new TokenSessions({ now })) {
    this.now = now;
    this.sessions = sessions;
  }
  now;
  sessions;
  agents = [];
  truncated = false;
  digest = "empty";
  loaded = false;
  refreshedAt = -Infinity;
  expiresAt = -Infinity;
  textKey = "";
  pending = null;
  refresh(paseo) {
    if (this.pending) return this.pending;
    const textKey = `${translator().language}:${translator().hash}`;
    if (this.textKey === textKey && this.now() < this.expiresAt) return Promise.resolve();
    this.textKey = textKey;
    this.pending = this.walk(paseo).catch(() => {
    }).finally(() => {
      this.expiresAt = this.now() + 6e4;
      this.pending = null;
    });
    return this.pending;
  }
  async walk(paseo) {
    const refreshedAt = this.now();
    const deadline = performance.now() + 2e4;
    const agents = /* @__PURE__ */ new Map();
    const cursors = /* @__PURE__ */ new Set();
    let cursor, truncated = false;
    for (let page = 0; page < 20; page++) {
      let timer;
      let result;
      try {
        result = await Promise.race([
          paseo.agents.list({
            filter: { includeArchived: true },
            sort: [{ key: "created_at", direction: "desc" }],
            page: { limit: 200, ...cursor ? { cursor } : {} },
            timeout: 15e3
          }),
          new Promise((_resolve, reject) => {
            timer = setTimeout(() => reject(new Error(t2("serverStatsDirectory.m002"))), Math.max(0, deadline - performance.now()));
            timer.unref?.();
          })
        ]);
      } finally {
        if (timer) clearTimeout(timer);
      }
      const descriptors = await Promise.all(result.entries.map(async (entry) => descriptor(entry, await this.sessions.resolve(entry.agent.provider, entry.agent.persistence, paseo))));
      for (const agent of descriptors) agents.set(agent.id, agent);
      if (!result.pageInfo.hasMore) break;
      const next = result.pageInfo.nextCursor;
      if (!next || cursors.has(next) || page === 19) {
        truncated = true;
        break;
      }
      cursors.add(next);
      cursor = next;
    }
    this.agents = [...agents.values()];
    this.truncated = truncated;
    this.loaded = true;
    this.refreshedAt = refreshedAt;
    this.digest = createHash2("sha256").update(JSON.stringify([truncated, [...this.agents].sort((a, b) => a.id.localeCompare(b.id))])).digest("hex").slice(0, 20);
  }
};

// vendor/token-core/upstream/server/stats-types.ts
var STATS_HOUR_MS = 36e5;
var STATS_DAY_MS = 864e5;
var statsDayText = (day3) => new Date(day3 * STATS_DAY_MS).toISOString().slice(0, 10);
var statsLocalDay = (at, zone) => Math.floor((at + zone.offsetAt(at)) / STATS_DAY_MS);
var statsLocalHour = (at, zone) => new Date(at + zone.offsetAt(at)).getUTCHours();
var SLOT_MS = 15 * 6e4;
var SLOTS_PER_DAY = STATS_DAY_MS / SLOT_MS;
var MAX_ZONES = 8;
var MAX_CACHED = 2e4;
var tables = /* @__PURE__ */ new Map();
function wallOffset(format2, at) {
  try {
    const part = {};
    for (const { type, value } of format2.formatToParts(at)) if (type !== "literal") part[type] = Number(value);
    const offset2 = Date.UTC(part.year, part.month - 1, part.day, part.hour % 24, part.minute, part.second) - Math.floor(at / 1e3) * 1e3;
    return Number.isFinite(offset2) && Math.abs(offset2) <= 18 * STATS_HOUR_MS ? offset2 : null;
  } catch {
    return null;
  }
}
function createTable(timeZone) {
  let format2;
  try {
    format2 = new Intl.DateTimeFormat("en-US", {
      timeZone,
      calendar: "gregory",
      numberingSystem: "latn",
      hourCycle: "h23",
      year: "numeric",
      month: "numeric",
      day: "numeric",
      hour: "numeric",
      minute: "numeric",
      second: "numeric"
    });
  } catch {
    return null;
  }
  if (wallOffset(format2, Date.now()) === null) return null;
  const slots = /* @__PURE__ */ new Map(), days = /* @__PURE__ */ new Map();
  const slot = (index) => {
    if (!slots.has(index)) {
      if (slots.size >= MAX_CACHED) slots.clear();
      slots.set(index, wallOffset(format2, index * SLOT_MS));
    }
    return slots.get(index);
  };
  return { offset: (at) => {
    const day3 = Math.floor(at / STATS_DAY_MS);
    if (!days.has(day3)) {
      if (days.size >= MAX_CACHED) days.clear();
      const start = slot(day3 * SLOTS_PER_DAY), end = slot((day3 + 1) * SLOTS_PER_DAY);
      days.set(day3, start !== null && start === end ? start : null);
    }
    return days.get(day3) ?? slot(Math.floor(at / SLOT_MS));
  } };
}
function zoneTable(timeZone) {
  if (!statsTimeZoneSchema.safeParse(timeZone).success) return null;
  if (tables.has(timeZone)) {
    const table2 = tables.get(timeZone);
    tables.delete(timeZone);
    tables.set(timeZone, table2);
    return table2;
  }
  const table = createTable(timeZone);
  tables.set(timeZone, table);
  while (tables.size > MAX_ZONES) tables.delete(tables.keys().next().value);
  return table;
}
function statsZone(utcOffsetMinutes, timeZone, now = Date.now()) {
  const fixed = utcOffsetMinutes * 6e4, table = timeZone ? zoneTable(timeZone) : null;
  if (!timeZone || !table || table.offset(now) !== fixed) return { name: null, offsetAt: () => fixed };
  return { name: timeZone, offsetAt: (at) => table.offset(at) ?? fixed };
}

// vendor/token-core/upstream/server/telemetry.ts
import { join as join4 } from "node:path";
import { z as z6 } from "zod";

// vendor/token-core/upstream/server/paseo-home.ts
import { chmod, lstat, mkdir } from "node:fs/promises";
import { homedir as homedir4 } from "node:os";
import { isAbsolute as isAbsolute2, join as join3, resolve as resolve2 } from "node:path";
var reported = /* @__PURE__ */ new Set();
function resolvePaseoHome(options = {}) {
  const env = options.env ?? process.env, home = options.home ?? homedir4();
  const raw = env.PASEO_HOME?.trim(), fallback = join3(home, ".paseo");
  if (!raw) return fallback;
  if (raw === "~") return home;
  if (raw.startsWith("~/")) return resolve2(home, raw.slice(2));
  if (isAbsolute2(raw)) return resolve2(raw);
  if (!reported.has(raw)) {
    reported.add(raw);
    (options.log ?? ((message) => console.warn(message)))(`[agent-observatory] PASEO_HOME "${raw.slice(0, 200)}" is neither an absolute path nor ~/\u2026; using ${fallback}`);
  }
  return fallback;
}
async function ensurePrivateDirectory(path) {
  await mkdir(path, { recursive: true, mode: 448 });
  const info = await lstat(path);
  if (info.isDirectory() && (info.mode & 63) !== 0 && info.uid === (process.getuid?.() ?? info.uid)) await chmod(path, 448);
}

// vendor/token-core/upstream/shared/telemetry.ts
import { defineRpc as defineRpc3 } from "@getpaseo/plugin";
import { z as z3 } from "zod";

// vendor/token-core/upstream/shared/reply.ts
var REPLY_NUDGES = ["go-ahead", "keep-going"];
var QUICK_REPLIES = {
  "go-ahead": [{ key: "go", text: t2("sharedReply.m004"), tone: "green", icon: "Play", rearm: true }, { key: "hold", text: t2("sharedReply.m005"), tone: "amber", icon: "CirclePause", rearm: false }],
  "keep-going": [{ key: "finish", text: t2("sharedReply.m006"), tone: "green", icon: "Play", rearm: true }, { key: "hold", text: t2("sharedReply.m007"), tone: "amber", icon: "CirclePause", rearm: false }]
};
var PROCEED = "\u7EE7\u7EED|\u5F00\u59CB|\u63A5\u7740|\u52A8\u624B|\u6267\u884C|\u63D0\u4EA4|\u5408\u5E76|\u5408\u5165|\u63A8\u9001|\u53D1\u5E03|\u53D1\u7248|\u90E8\u7F72|\u4E0A\u7EBF|\u5E94\u7528|\u5B9E\u65BD|\u843D\u5730|\u8FC1\u79FB|\u6E05\u7406|\u5220\u9664|\u56DE\u6EDA|\u91CD\u542F|\u8FD0\u884C|\u8DD1|\u6539|\u4FEE|\u8865|\u52A0|\u5199|\u66F4\u65B0|\u5904\u7406|\u505A|\u63A8|\u5408|\u53D1";
var COMMIT = "\u7EE7\u7EED|\u5F00\u59CB|\u52A8\u624B|\u6267\u884C|\u63D0\u4EA4|\u5408\u5E76|\u5408\u5165|\u63A8\u9001|\u53D1\u5E03|\u53D1\u7248|\u90E8\u7F72|\u4E0A\u7EBF|\u5B9E\u65BD|\u8FC1\u79FB";
var ACTIONS = "fix|update|add|run|re-?run|write|implement|refactor|patch|change|apply|create|remove|delete|migrate|deploy|push|commit|merge|test|check|look|investigate|debug|finish|complete|handle|tackle|wire|hook|move|rename|clean|build|rebuild|install|configure|convert|port|rework|rewrite|address|resolve|split|extract|replace|bump|regenerate|verify|review|start|continue|proceed|begin|work|take|do|make|try|open|dig|trace|profile|document|draft|prepare|sync|rebase|tag|release|ship|publish|generate|scaffold|set";
var GO_AHEAD_ASKS = [
  /^(那|那么|所以|另外|顺便|对了|好的?|ok)?[，,\s]*(要不要|需不需要|要|需要|是否要|是否需要)(我|我们)\S/i,
  // i18n-ignore: Match original Chinese provider/user text; this is parser data.
  // i18n-ignore: Literal Chinese syntax is matched against provider or user content.
  new RegExp(`^(\u90A3|\u90A3\u4E48|\u6240\u4EE5|\u597D\u7684?)?[\uFF0C,\\s]*(\u6211|\u6211\u4EEC)(\u73B0\u5728|\u8FD9\u5C31|\u9A6C\u4E0A|\u63A5\u7740|\u7EE7\u7EED|\u5148|\u518D|\u5C31|\u76F4\u63A5|\u53EF\u4EE5|\u80FD)*(${PROCEED})(?!\u7684|\u5F97).{0,40}(\u5417|\u4E48|\u561B)[\uFF1F?]`),
  // i18n-ignore: Literal Chinese syntax is matched against provider or user content.
  new RegExp(`^(\u662F\u5426|\u8981\u4E0D\u8981|\u8981|\u73B0\u5728|\u90A3\u5C31)(\u73B0\u5728|\u9A6C\u4E0A|\u7ACB\u5373|\u76F4\u63A5|\u5C31|\u5148|\u518D|\u4E5F|\u987A\u624B|\u987A\u4FBF)?(${PROCEED})(?!\u7684|\u5F97)`),
  // i18n-ignore: Literal Chinese syntax is matched against provider or user content.
  new RegExp(`^(\u53EF\u4EE5|\u80FD)(${COMMIT})\u4E86?(\u5417|\u4E48|\u561B)`),
  /^(是否|要不要|要|那就|就)(按|照)(这个|这|上面|以上|该|此|你的)?(方案|计划|思路|步骤|做法|改法|顺序)/,
  // i18n-ignore: Match original Chinese provider/user text; this is parser data.
  /^(我|我们)(也|还)?(可以|能)(帮你|顺手|顺便|再|接着|继续|一并)?.{2,60}[，,]\s*(需要|要)(吗|么|不)?[？?]$/,
  // i18n-ignore: Match original Chinese provider/user text; this is parser data.
  /^(so|then|also|and|ok(ay)?|great|alright)?[,\s]*(do you )?want me to\b/i,
  /^(so|then|also|and)?[,\s]*(would|do) you like me to\b/i,
  /^(so|then|also|and)?[,\s]*(shall|should) (i|we)\b/i,
  /^(can|may|could) (i|we) (go ahead|proceed|continue|start|begin|move on|now)\b/i,
  /^(is it |would it be )?(ok(ay)?|fine|alright|good)( with you)? (if i|to|for me to)\b/i,
  /^(ready|good|ok(ay)?) to (go|proceed|ship|merge|deploy|start|continue|push|release)\b/i,
  /^(proceed|continue|go ahead|ship it|merge it|deploy it|push it)\b/i,
  /^how about (i|we)\b/i
];
var KEEP_GOING = [
  /^(接下来|下一步|然后|随后|紧接着|现在|那|那么|好的?|ok)[，,：:\s]*(我|我们)(就|会|将|再|要|来|去|准备|打算|继续|开始|马上|立即|立刻|着手|动手|先)/i,
  // i18n-ignore: Match original Chinese provider/user text; this is parser data.
  /^(我|我们)(接下来|下一步|然后|随后|现在|马上|这就|紧接着|接着|立即|立刻|先|再)(就|会|将|再|要|来|去|继续|开始|把|处理|修|改|跑|写|补|更新|实现|检查|看|整理|排查|迁移|部署|提交)/,
  // i18n-ignore: Match original Chinese provider/user text; this is parser data.
  /^(我|我们)(会|将)(继续|接着|马上|立即|立刻|开始|着手|动手)/,
  // i18n-ignore: Match original Chinese provider/user text; this is parser data.
  /^(我|我们)来(修|改|处理|跑|写|补|看|检查|实现|更新|整理|排查)/,
  // i18n-ignore: Match original Chinese provider/user text; this is parser data.
  /^(我|我们)(继续|接着)(把|做|处理|修|改|跑|写|补|实现|完成|迁移|更新|检查)/,
  // i18n-ignore: Match original Chinese provider/user text; this is parser data.
  /^让我(们)?(先|再|来|继续|接着|现在)?(看看|看一下|检查|修|改|跑|处理|补|写|更新|实现|试|排查|确认|研究|整理)/,
  // i18n-ignore: Match original Chinese provider/user text; this is parser data.
  new RegExp(`^(next|now|then|after that|afterwards|from here|so|ok(ay)?|alright|great|right)[,:]?\\s+(i('ll| will| am going to|'m going to|'m about to)|let me|we('ll| will))\\s+(now\\s+|next\\s+|go ahead and\\s+|also\\s+)?(${ACTIONS})\\b`, "i"),
  new RegExp(`^(i|we)('ll| will| am going to|'m going to|'re going to| are going to|'m about to| am about to)\\s+(now\\s+|next\\s+|then\\s+|go ahead and\\s+|proceed to\\s+|also\\s+)?(${ACTIONS})\\b`, "i"),
  new RegExp(`^let me (now |next |go ahead and |quickly |also )?(${ACTIONS})\\b`, "i"),
  /^(moving on|proceeding|continuing|next up)\b/i,
  /^(now|next|then)[,]?\s+(i|we) (need|have) to\b/i
];
onTextChange(() => {
  QUICK_REPLIES = {
    "go-ahead": [{ key: "go", text: t2("sharedReply.m004"), tone: "green", icon: "Play", rearm: true }, { key: "hold", text: t2("sharedReply.m005"), tone: "amber", icon: "CirclePause", rearm: false }],
    "keep-going": [{ key: "finish", text: t2("sharedReply.m006"), tone: "green", icon: "Play", rearm: true }, { key: "hold", text: t2("sharedReply.m007"), tone: "amber", icon: "CirclePause", rearm: false }]
  };
});

// vendor/token-core/upstream/shared/telemetry.ts
var changeRequestSchema = z3.object({ url: z3.string().max(2e3).regex(/^https?:\/\//), label: z3.string().max(40), kind: z3.enum(["mr", "pr"]) });
var agentTelemetrySchema = z3.object({
  agentId: z3.string().min(1).max(256),
  turnStartedAt: z3.iso.datetime().nullable(),
  turnEndedAt: z3.iso.datetime().nullable(),
  outcome: z3.enum(["completed", "failed", "canceled"]).nullable(),
  completedTurns: z3.number().int().nonnegative(),
  failedTurns: z3.number().int().nonnegative(),
  canceledTurns: z3.number().int().nonnegative(),
  totalRunMs: z3.number().nonnegative(),
  permissionWaitMs: z3.number().nonnegative(),
  /** The latest turn's final reply: when it was written and whether it hands the next step to the user (待回复). Never its text. */
  replyAt: z3.iso.datetime().nullable().optional(),
  replyAsks: z3.boolean().nullable().optional(),
  /**
   * When the user marked the Agent answered (待回复 → 已答复) although they sent nothing: a reply that asks counts as answered
   * while it was written at or before this time, so a newer reply asks again. Null or absent: not marked.
   */
  replyAnsweredAt: z3.iso.datetime().nullable().optional(),
  /** What that reply invites (快捷回复, opus-B26), its category only; cleared with `replyAsks` by the next turn. */
  replyNudge: z3.enum(REPLY_NUDGES).nullable().optional(),
  /** The user message (its time) a backfill already read the reply for, so each turn's tail is fetched at most once. */
  replyFor: z3.iso.datetime().nullable().optional(),
  /**
   * Why the latest turn stopped when that is not simply done (usage limit with its reset, empty, unfinished). Never text.
   * `resetGuessed`: the notice named no time zone, so the reset is read in the devices' (grok-F2). `closedMidTurn`: the host
   * closed the Agent while the turn was open, which raises no attention of its own. `seenAt`: 知道了 here (opus-F34).
   */
  stop: z3.object({
    kind: z3.enum(["quota", "silent", "unfinished"]),
    resetAt: z3.iso.datetime().nullable(),
    resetGuessed: z3.boolean().optional(),
    at: z3.iso.datetime(),
    closedMidTurn: z3.boolean().optional(),
    seenAt: z3.iso.datetime().nullable().optional()
  }).nullable().optional(),
  /** The latest merge or pull request a final reply linked to (opus-B16): its URL and `!12` / `#34`, never the reply. */
  link: changeRequestSchema.nullable().optional()
});
var telemetryEventSchema = z3.object({
  id: z3.string().min(1).max(128),
  agentId: z3.string().min(1).max(256),
  agentTitle: z3.string().max(160),
  at: z3.iso.datetime(),
  type: z3.enum([
    "created",
    "turn_started",
    "turn_completed",
    "turn_failed",
    "turn_canceled",
    "permission_requested",
    "permission_resolved",
    "archived"
  ]),
  label: z3.string().max(160),
  /** Generated lifecycle text is rendered by stable type; old freeform labels remain untouched. */
  localized: z3.boolean().optional(),
  permissionAllowed: z3.boolean().optional(),
  durationMs: z3.number().nonnegative().optional()
});
var telemetrySnapshotSchema = z3.object({
  startedAt: z3.iso.datetime(),
  persistenceError: z3.string().nullable(),
  agents: z3.array(agentTelemetrySchema).max(2e3),
  events: z3.array(telemetryEventSchema).max(500)
});
var revision3 = z3.string().min(1).max(80);
var telemetryResponseSchema = z3.discriminatedUnion("mode", [
  telemetrySnapshotSchema.extend({ mode: z3.literal("full"), unchanged: z3.literal(false), revision: revision3 }),
  // `eventCount` is how many events the server retains in this scope; the client trims to it after merging.
  telemetrySnapshotSchema.extend({ mode: z3.literal("delta"), unchanged: z3.literal(false), revision: revision3, eventCount: z3.number().int().nonnegative().max(500) }),
  z3.object({ mode: z3.literal("unchanged"), unchanged: z3.literal(true), revision: revision3 })
]);
var getTelemetry = defineRpc3({
  name: "observatory.telemetry.get",
  input: z3.object({ agentId: z3.string().min(1).max(256).optional(), revision: revision3.optional() }),
  output: telemetryResponseSchema
});
var setReplyAnswered = defineRpc3({
  name: "observatory.reply.answered",
  input: z3.object({ agentId: z3.string().min(1).max(256), replyAt: z3.iso.datetime(), answered: z3.boolean() }),
  output: z3.object({ status: z3.enum(["ok", "stale"]), replyAnsweredAt: z3.iso.datetime().nullable(), message: z3.string().max(300) })
});

// vendor/token-core/upstream/server/analytics.ts
import { z as z5 } from "zod";

// vendor/token-core/upstream/shared/analytics.ts
import { defineRpc as defineRpc4 } from "@getpaseo/plugin";
import { z as z4 } from "zod";
var count5 = z4.number().nonnegative().finite();
var sample = count5.nullable();
var ANALYTICS_DAYS = 28;
var ANALYTICS_REPLY_HOURS = 8 * 24;
var activityMetricsSchema = z4.object({
  eventCount: count5,
  started: count5,
  completed: count5,
  failed: count5,
  canceled: count5,
  runMs: count5,
  runSamples: count5.default(0),
  waitMs: count5,
  /** Peak reported samples, deliberately not additive provider billing totals. */
  inputTokens: sample,
  outputTokens: sample,
  cachedTokens: sample,
  costUsd: sample,
  usageSamples: count5
});
var analyticsBucketSchema = activityMetricsSchema.extend({
  bucketStart: z4.iso.datetime(),
  coveredMs: count5.optional(),
  /** Local days only: the device's calendar date (`bucketStart` is the UTC hour the day's first bucket starts at). */
  day: z4.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  /**
   * A local day from before hourly history (2.13 and older kept 7 days of hours): its UTC calendar day of the same date
   * stands in, so its edges can be off by the zone's offset. Gone once that history ages out (28 days).
   */
  approximate: z4.boolean().optional()
});
var analyticsZoneSchema = z4.object({
  name: z4.string().max(64).nullable(),
  offsets: z4.array(z4.tuple([z4.number().int().nonnegative(), z4.number().int().min(-1080).max(1080)])).min(1).max(64)
});
var observationIntervalSchema = z4.object({ start: z4.iso.datetime(), end: z4.iso.datetime() });
var agentAnalyticsSchema = activityMetricsSchema.extend({
  agentId: z4.string().min(1).max(256),
  provider: z4.string().max(128),
  workspaceId: z4.string().max(512).nullable(),
  projectId: z4.string().max(1024).nullable(),
  projectName: z4.string().max(240).nullable(),
  projectRootPath: z4.string().max(2048).nullable()
});
var usageSampleSchema = z4.object({
  id: z4.string().max(128),
  agentId: z4.string().max(256),
  provider: z4.string().max(128),
  workspaceId: z4.string().max(512).nullable(),
  projectId: z4.string().max(1024).nullable(),
  at: z4.iso.datetime(),
  inputTokens: sample,
  outputTokens: sample,
  cachedTokens: sample,
  costUsd: sample
});
var analyticsSnapshotSchema = z4.object({
  startedAt: z4.iso.datetime(),
  updatedAt: z4.iso.datetime(),
  persistenceError: z4.string().nullable(),
  usageBasis: z4.literal("provider_reported_snapshot"),
  usageAggregation: z4.literal("peak_per_bucket"),
  /** UTC hour buckets of the heatmap's local days (older servers: the last 168 UTC hours). */
  hours: z4.array(analyticsBucketSchema).max(ANALYTICS_REPLY_HOURS),
  /** Local days with activity, oldest first, each with `day` (older servers: UTC calendar days without it). */
  days: z4.array(analyticsBucketSchema).max(ANALYTICS_DAYS),
  agents: z4.array(agentAnalyticsSchema).max(2e3),
  usage: z4.array(usageSampleSchema).max(1e3),
  agentsTruncated: z4.boolean(),
  coverageIntervals: z4.array(observationIntervalSchema).max(2048).optional(),
  coverageResolutionMs: count5.optional(),
  projectId: z4.string().nullable().optional(),
  projectHistoryTruncated: z4.boolean().optional(),
  /** The device clock the days and hours follow; null: the client sent none, so they are UTC (and say so). */
  zone: analyticsZoneSchema.nullable().optional(),
  /** Hour buckets are complete from here on; before it only UTC days were kept (data from 2.13 and older). */
  hourlyFrom: z4.iso.datetime().optional()
});
var revision4 = z4.string().min(1).max(80);
var analyticsResponseSchema = z4.discriminatedUnion("mode", [
  analyticsSnapshotSchema.extend({ mode: z4.literal("full"), unchanged: z4.literal(false), revision: revision4 }),
  z4.object({ mode: z4.literal("unchanged"), unchanged: z4.literal(true), revision: revision4, coverageTail: observationIntervalSchema.nullable() })
]);
var getAnalytics = defineRpc4({ name: "observatory.analytics.get", input: z4.object({
  projectId: z4.string().min(1).max(1024).optional(),
  revision: revision4.optional(),
  utcOffsetMinutes: z4.number().int().min(-840).max(840).optional(),
  timeZone: statsTimeZoneSchema.optional()
}), output: analyticsResponseSchema });

// vendor/token-core/upstream/server/analytics.ts
var HOUR_BUCKETS = (ANALYTICS_DAYS + 1) * 24;
var DAY_BUCKETS = ANALYTICS_DAYS + 1;
var attributedBucketSchema = analyticsBucketSchema.extend({ agentId: z5.string(), projectId: z5.string().nullable(), period: z5.enum(["hour", "day"]) });
var stateSchema = z5.object({
  startedAt: z5.iso.datetime(),
  updatedAt: z5.iso.datetime(),
  hours: z5.array(analyticsBucketSchema).max(HOUR_BUCKETS + 24),
  days: z5.array(analyticsBucketSchema).max(DAY_BUCKETS + 2),
  agents: z5.array(agentAnalyticsSchema).max(2e3),
  usage: z5.array(usageSampleSchema).max(1e3),
  agentsTruncated: z5.boolean(),
  coverageIntervals: z5.array(observationIntervalSchema).max(2048).optional(),
  attributedBuckets: z5.array(attributedBucketSchema).max(18e3).optional(),
  attributionStartedAt: z5.iso.datetime().optional(),
  projectHistoryTruncated: z5.boolean().optional(),
  hourlyFrom: z5.iso.datetime().optional()
});

// vendor/token-core/upstream/server/telemetry.ts
var MAX_AGENTS = 2e3;
var MAX_EVENTS = 500;
var MAX_ACTIVE_TURNS = 8;
var MAX_TURN_HISTORY = 32;
var MAX_PERMISSIONS = 32;
var MAX_PERMISSION_HISTORY = 64;
var MAX_FILE_BYTES = 64 * 1024 * 1024;
var COVERAGE_WRITE_MS = 10 * 6e4;
var agentStateSchema = z6.object({
  summary: agentTelemetrySchema,
  updatedAt: z6.number().finite().nonnegative(),
  latestTurnKey: z6.string().max(80).nullable(),
  activeTurns: z6.array(z6.object({ key: z6.string().max(80), at: z6.number().finite().nonnegative() })).max(MAX_ACTIVE_TURNS),
  endedTurns: z6.array(z6.string().max(80)).max(MAX_TURN_HISTORY),
  pendingPermissions: z6.array(z6.object({ key: z6.string().max(80), at: z6.number().finite().nonnegative() })).max(MAX_PERMISSIONS),
  resolvedPermissions: z6.array(z6.string().max(80)).max(MAX_PERMISSION_HISTORY),
  permissionWaitStartedAt: z6.number().finite().nonnegative().nullable()
});
var savedStateSchema = z6.object({
  version: z6.literal(1),
  startedAt: z6.iso.datetime(),
  agents: z6.array(agentStateSchema).max(MAX_AGENTS),
  events: z6.array(telemetryEventSchema).max(MAX_EVENTS),
  analytics: z6.unknown().optional()
});
function telemetryDirectory() {
  return join4(resolvePaseoHome(), "plugin-data", "agent-observatory");
}

// vendor/token-core/upstream/server/tokens/data.ts
import { basename as basename3 } from "node:path";

// vendor/token-core/upstream/server/tokens/types.ts
var HOUR = 36e5;
var DAY = 24 * HOUR;
var hourOf = (at) => Math.floor(at / HOUR) * HOUR;
var dayOf = (at) => Math.floor(at / DAY) * DAY;
var iso3 = (at) => new Date(at).toISOString();
var safeError = (error) => {
  const code = error?.code;
  return typeof code === "string" && /^[A-Z0-9_]{1,32}$/.test(code) ? code : "READ_ERROR";
};

// vendor/token-core/upstream/server/tokens/data.ts
function emptyData() {
  return {
    hours: /* @__PURE__ */ new Map(),
    days: /* @__PURE__ */ new Map(),
    sessionHours: /* @__PURE__ */ new Map(),
    projectHours: /* @__PURE__ */ new Map(),
    sessions: /* @__PURE__ */ new Map(),
    recordHours: /* @__PURE__ */ new Map(),
    recent: /* @__PURE__ */ new Map(),
    mutable: /* @__PURE__ */ new Map(),
    earliestAt: null,
    latestAt: null,
    threads: /* @__PURE__ */ new Map()
  };
}
var sessionKey = (source2, sessionId) => `${source2}:${sessionId}`;
var MAX_THREADS = 2e4;
function noteThread(data, child, parent) {
  if (!child || !parent || child === parent || data.threads.get(child) === parent) return false;
  data.threads.delete(child);
  data.threads.set(child, parent);
  while (data.threads.size > MAX_THREADS) data.threads.delete(data.threads.keys().next().value);
  return true;
}
function rootSession(data, source2, sessionId) {
  if (source2 !== "codex" || !data.threads.size) return sessionId;
  let id2 = sessionId;
  for (let hop = 0; hop < 8; hop++) {
    const parent = data.threads.get(id2);
    if (!parent || parent === sessionId) break;
    id2 = parent;
  }
  return id2;
}
var bucketKey = (at, source2, model2) => JSON.stringify([at, source2, model2]);
var sessionHourKey = (row) => JSON.stringify([row.at, row.source, row.sessionId, row.model]);
var projectHourKey = (row) => JSON.stringify([row.at, row.cwd]);
var projectName = (cwd2) => (basename3(cwd2) || t2("serverTokensData.m001")).slice(0, 240);
var countKeys = Object.keys(emptyTokenCounts());
var modelCalls = (call) => call.calls !== void 0 && call.calls > 1 ? Math.floor(call.calls) : 1;
function callCounts(call) {
  return {
    calls: modelCalls(call),
    input: call.input,
    cacheWrite: call.cacheWrite,
    cacheRead: call.cacheRead,
    output: call.output,
    reasoning: call.reasoning,
    genMs: call.start === null ? 0 : call.at - call.start,
    genOutput: call.start === null ? 0 : call.output,
    cacheWrite1h: call.cacheWrite1h ?? 0,
    priorityInput: call.priority ? call.input : 0,
    priorityCacheRead: call.priority ? call.cacheRead : 0,
    priorityCacheWrite: call.priority ? call.cacheWrite : 0,
    priorityOutput: call.priority ? call.output : 0
  };
}
function increment(target, delta, sign) {
  for (const key of countKeys) target[key] = Math.max(0, target[key] + sign * delta[key]);
}
var speedBin = (tps) => Math.round(Math.log(Math.max(1e-3, tps)) / Math.log(1.04));
var binSpeed = (bin) => Math.pow(1.04, bin);
var RECORD_DEPTH = 3;
var sortRecords = (items, kind) => items.sort((a, b) => (kind === "fastest" ? b.tps - a.tps : b.output - a.output) || a.at - b.at).slice(0, RECORD_DEPTH);
function callRecord(call, kind) {
  const ms = call.start === null ? 0 : call.at - call.start;
  if (kind === "fastest" ? ms < 1e3 || call.output < 100 : modelCalls(call) > 1 || WHOLE_TURN_SOURCES[call.source]) return null;
  return { key: call.key, at: call.at, model: call.model, output: call.output, tps: ms ? call.output / ms * 1e3 : 0 };
}
function record(data, call, sign) {
  const at = hourOf(call.at), row = data.recordHours.get(at) ?? { at, speeds: {}, fastest: [], biggest: [] };
  data.recordHours.set(at, row);
  const ms = call.start === null ? 0 : call.at - call.start, eligible = ms >= 1e3 && call.output >= 100;
  const tps = ms ? call.output / ms * 1e3 : 0;
  if (eligible) {
    const key = String(speedBin(tps));
    row.speeds[key] = Math.max(0, (row.speeds[key] ?? 0) + sign);
    if (!row.speeds[key]) delete row.speeds[key];
  }
}
function rebuildRecords(data, at) {
  const row = data.recordHours.get(at);
  if (!row) return;
  for (const kind of ["fastest", "biggest"]) {
    const items = [...(kind === "fastest" ? row.settledFastest : row.settledBiggest) ?? []];
    for (const call of data.mutable.values()) if (hourOf(call.at) === at) {
      const item = callRecord(call, kind);
      if (item) items.push(item);
    }
    row[kind] = sortRecords(items, kind);
  }
  if (!row.fastest.length && !row.biggest.length && !Object.keys(row.speeds).length) data.recordHours.delete(at);
}
function settleBounds(row, at) {
  if (!row) return;
  row.settledFirstAt = Math.min(row.settledFirstAt ?? at, at);
  row.settledLastAt = Math.max(row.settledLastAt ?? at, at);
}
function rebuildBounds(row, calls, matches) {
  if (!row) return;
  let first = row.settledFirstAt ?? Infinity, last = row.settledLastAt ?? -Infinity;
  for (const call of calls) if (matches(call)) {
    first = Math.min(first, call.at);
    last = Math.max(last, call.at);
  }
  if (Number.isFinite(first)) row.firstAt = first;
  if (Number.isFinite(last)) row.lastAt = last;
}
function rebuildCallBounds(data, call, now) {
  const hour = hourOf(call.at), recent = hour >= dayOf(now) - 91 * DAY, at = recent ? hour : dayOf(call.at);
  const map = recent ? data.hours : data.days, key = bucketKey(at, call.source, call.model);
  rebuildBounds(map.get(key), data.mutable.values(), (other) => bucketKey(recent ? hourOf(other.at) : dayOf(other.at), other.source, other.model) === key);
  if (!recent) return;
  const id2 = sessionKey(call.source, call.sessionId), sk = JSON.stringify([hour, call.source, call.sessionId, call.model]);
  rebuildBounds(data.sessions.get(id2), data.mutable.values(), (other) => sessionKey(other.source, other.sessionId) === id2);
  rebuildBounds(data.sessionHours.get(sk), data.mutable.values(), (other) => hourOf(other.at) === hour && other.source === call.source && other.sessionId === call.sessionId && other.model === call.model);
  rebuildBounds(data.projectHours.get(JSON.stringify([hour, call.cwd])), data.mutable.values(), (other) => hourOf(other.at) === hour && other.cwd === call.cwd);
}
function rebuildCoverage(data) {
  let first = Infinity, last = -Infinity;
  for (const rows of [data.hours, data.days]) for (const row of rows.values()) {
    first = Math.min(first, row.firstAt ?? row.at);
    last = Math.max(last, row.lastAt);
  }
  data.earliestAt = Number.isFinite(first) ? first : null;
  data.latestAt = Number.isFinite(last) ? last : null;
}
function settleCall(data, call, now) {
  const current = data.mutable.get(call.key);
  if (!current) return;
  data.mutable.delete(call.key);
  const hour = hourOf(current.at), recent = hour >= dayOf(now) - 91 * DAY, at = recent ? hour : dayOf(current.at);
  settleBounds(data.hours.get(bucketKey(hour, current.source, current.model)) ?? data.days.get(bucketKey(at, current.source, current.model)), current.at);
  if (!recent) return;
  settleBounds(data.sessions.get(sessionKey(current.source, current.sessionId)), current.at);
  settleBounds(data.sessionHours.get(JSON.stringify([hour, current.source, current.sessionId, current.model])), current.at);
  settleBounds(data.projectHours.get(JSON.stringify([hour, current.cwd])), current.at);
  const row = data.recordHours.get(hour);
  if (!row) return;
  for (const kind of ["fastest", "biggest"]) {
    const name = kind === "fastest" ? "settledFastest" : "settledBiggest", item = callRecord(current, kind);
    if (item) row[name] = sortRecords([...row[name] ?? [], item], kind);
  }
}
function apply2(data, call, sign, now) {
  const delta = callCounts(call), hour = hourOf(call.at), recent = hour >= dayOf(now) - 91 * DAY;
  const at = recent ? hour : dayOf(call.at), map = recent ? data.hours : data.days, key = bucketKey(at, call.source, call.model);
  const bucket2 = map.get(key) ?? { at, source: call.source, model: call.model, firstAt: call.at, lastAt: call.at, ...emptyTokenCounts() };
  increment(bucket2, delta, sign);
  bucket2.firstAt = Math.min(bucket2.firstAt ?? call.at, call.at);
  bucket2.lastAt = Math.max(bucket2.lastAt, call.at);
  if (bucket2.calls) map.set(key, bucket2);
  else map.delete(key);
  if (!recent) return;
  const id2 = sessionKey(call.source, call.sessionId);
  let meta = data.sessions.get(id2);
  if (!meta && sign > 0) {
    meta = {
      sessionId: call.sessionId,
      source: call.source,
      cwd: call.cwd,
      project: projectName(call.cwd),
      firstAt: call.at,
      lastAt: call.at,
      models: /* @__PURE__ */ Object.create(null),
      subagentCalls: 0
    };
    data.sessions.set(id2, meta);
  }
  if (meta) {
    meta.firstAt = Math.min(meta.firstAt, call.at);
    meta.lastAt = Math.max(meta.lastAt, call.at);
    if (call.cwd) {
      meta.cwd = call.cwd;
      meta.project = projectName(call.cwd);
    }
    const model2 = call.model ?? "unknown";
    Object.defineProperty(meta.models, model2, { value: Math.max(0, (Object.hasOwn(meta.models, model2) ? meta.models[model2] : 0) + sign * delta.calls), enumerable: true, configurable: true, writable: true });
    meta.subagentCalls = Math.max(0, meta.subagentCalls + (call.subagent ? sign * delta.calls : 0));
    const attribution = {
      at: hour,
      source: call.source,
      model: call.model,
      sessionId: call.sessionId,
      cwd: call.cwd,
      firstAt: call.at,
      lastAt: call.at,
      subagentCalls: 0,
      ...emptyTokenCounts()
    };
    const sk = sessionHourKey(attribution), row2 = data.sessionHours.get(sk) ?? attribution;
    increment(row2, delta, sign);
    row2.firstAt = Math.min(row2.firstAt, call.at);
    row2.lastAt = Math.max(row2.lastAt, call.at);
    row2.subagentCalls = Math.max(0, row2.subagentCalls + (call.subagent ? sign * delta.calls : 0));
    if (row2.calls) data.sessionHours.set(sk, row2);
    else data.sessionHours.delete(sk);
  }
  const project = { at: hour, cwd: call.cwd, lastAt: call.at, ...emptyTokenCounts() }, pk = projectHourKey(project);
  const row = data.projectHours.get(pk) ?? project;
  increment(row, delta, sign);
  row.lastAt = Math.max(row.lastAt, call.at);
  if (row.calls) data.projectHours.set(pk, row);
  else data.projectHours.delete(pk);
  record(data, call, sign);
}
function addCall(data, call, previous, now) {
  if (previous && hourOf(previous.at) < dayOf(now) - 91 * DAY && data.hours.has(bucketKey(hourOf(previous.at), previous.source, previous.model))) pruneData(data, now);
  if (previous) apply2(data, previous, -1, now);
  apply2(data, call, 1, now);
  data.mutable.set(call.key, call);
  if (previous) {
    rebuildCallBounds(data, previous, now);
    rebuildCallBounds(data, call, now);
    rebuildCoverage(data);
  }
  if (previous && hourOf(previous.at) !== hourOf(call.at)) rebuildRecords(data, hourOf(previous.at));
  rebuildRecords(data, hourOf(call.at));
  data.earliestAt = Math.min(data.earliestAt ?? call.at, call.at);
  data.latestAt = Math.max(data.latestAt ?? call.at, call.at);
  if (call.at >= now - 75 * 6e4) data.recent.set(call.key, call);
}
function pruneData(data, now) {
  const cutoff = dayOf(now) - 91 * DAY, oldest = dayOf(now) - 399 * DAY;
  for (const [key, row] of data.hours) if (row.at < cutoff) {
    data.hours.delete(key);
    const day3 = dayOf(row.at), dk = bucketKey(day3, row.source, row.model);
    const daily = data.days.get(dk) ?? { at: day3, source: row.source, model: row.model, firstAt: row.firstAt ?? row.at, lastAt: row.lastAt, ...emptyTokenCounts() };
    increment(daily, row, 1);
    daily.firstAt = Math.min(daily.firstAt ?? row.at, row.firstAt ?? row.at);
    daily.lastAt = Math.max(daily.lastAt, row.lastAt);
    if (row.settledFirstAt !== void 0) settleBounds(daily, row.settledFirstAt);
    if (row.settledLastAt !== void 0) settleBounds(daily, row.settledLastAt);
    data.days.set(dk, daily);
  }
  for (const [key, row] of data.days) if (row.at < oldest) data.days.delete(key);
  const retained = [...data.sessions.entries()].sort((a, b) => b[1].lastAt - a[1].lastAt).filter(([, row]) => row.lastAt >= cutoff).slice(0, 5e3);
  data.sessions = new Map(retained);
  for (const [key, row] of data.sessionHours) if (row.at < cutoff || !data.sessions.has(sessionKey(row.source, row.sessionId))) data.sessionHours.delete(key);
  for (const [key, row] of data.projectHours) if (row.at < cutoff) data.projectHours.delete(key);
  for (const at of data.recordHours.keys()) if (at < cutoff) data.recordHours.delete(at);
  for (const [key, call] of data.recent) if (call.at < now - 75 * 6e4) data.recent.delete(key);
  for (const [key, call] of data.mutable) if (dayOf(call.at) < oldest) data.mutable.delete(key);
  rebuildCoverage(data);
}

// vendor/token-core/upstream/server/tokens/ingester.ts
import { lstat as lstat3, readdir } from "node:fs/promises";
import { basename as basename9, dirname as dirname6, isAbsolute as isAbsolute4, join as join7, resolve as resolve3 } from "node:path";
import { setImmediate as yieldLoop5 } from "node:timers/promises";

// vendor/token-core/upstream/server/tokens/parser.ts
import { basename as basename5, dirname as dirname4 } from "node:path";

// vendor/token-core/upstream/server/tokens/kimi-parser.ts
import { constants as constants2 } from "node:fs";
import { open as open3 } from "node:fs/promises";
import { basename as basename4, dirname as dirname3, join as join5 } from "node:path";
async function readKimiMetadata(file) {
  const path = join5(dirname3(dirname3(dirname3(file.path))), "state.json");
  let handle;
  try {
    handle = await open3(path, constants2.O_RDONLY | (constants2.O_NOFOLLOW ?? 0));
    const details = await handle.stat();
    if (!details.isFile() || details.size > 1024 * 1024) return;
    const row = object(JSON.parse(await handle.readFile("utf8")));
    if (typeof row.cwd === "string") file.state.cwd = row.cwd.slice(0, 4096);
    file.state.metaSeen = true;
  } catch {
  } finally {
    await handle?.close();
  }
}
function parseKimiLine(line, file, sink) {
  if (!/"type"\s*:\s*"(?:profile.bind|llm.request|usage.record)"/.test(line)) return;
  let row;
  try {
    row = object(JSON.parse(line));
  } catch {
    return;
  }
  const state = file.state;
  if (row.type === "profile.bind" || row.type === "llm.request") {
    const model3 = row.modelAlias || row.model;
    if (typeof model3 === "string") state.model = model3.slice(0, 240);
    if (row.type === "llm.request") state.inputAt = typeof row.time === "number" && Number.isFinite(row.time) ? row.time : null;
    return;
  }
  const usage = object(row.usage), at = row.time;
  if (row.type !== "usage.record" || !usage || typeof at !== "number" || !Number.isFinite(at) || at < 0 || ![usage.inputOther, usage.output, usage.inputCacheRead, usage.inputCacheCreation].some((n) => typeof n === "number" && Number.isFinite(n))) return;
  const agent = basename4(dirname3(file.path));
  const model2 = typeof row.model === "string" ? row.model.slice(0, 240) : state.model;
  const candidate2 = { forked: false, call: {
    key: callKey(["kimi", state.sessionId, agent, at, state.inputAt, model2]),
    source: "kimi",
    sessionId: state.sessionId,
    cwd: state.cwd,
    at,
    start: validStart(state.inputAt, at),
    model: model2,
    input: count3(usage.inputOther),
    cacheRead: count3(usage.inputCacheRead),
    cacheWrite: count3(usage.inputCacheCreation),
    output: count3(usage.output),
    reasoning: 0,
    subagent: agent !== "main"
  } };
  const previous = state.open?.call.key === candidate2.call.key ? state.open : null;
  const settled = previous ? null : state.open;
  state.open = candidate2;
  sink(candidate2, previous, file, settled);
}

// vendor/token-core/upstream/server/tokens/parser.ts
var stamp = (value) => {
  const at = typeof value === "number" ? value : typeof value === "string" ? Date.parse(value) : NaN;
  return Number.isFinite(at) && at >= 0 ? at : null;
};
function subagentParent(source2) {
  const subagent = object(object(source2).subagent);
  return text(object(subagent.thread_spawn).parent_thread_id) || text(subagent.parent_thread_id) || null;
}
var GROK_USAGE_FILE = "usage.json";
function piSessionId(name) {
  const id2 = name.slice(name.lastIndexOf("_") + 1);
  return id2 && id2 !== name && /^[A-Za-z0-9-]{8,256}$/.test(id2) ? id2 : name;
}
var piParent = (path) => path.endsWith(".jsonl") ? piSessionId(basename5(path, ".jsonl")) : "";
function piCreatedAt(path) {
  const match = /^(\d{4}-\d{2}-\d{2})T(\d{2})-(\d{2})-(\d{2})-(\d{3})Z_/.exec(basename5(path));
  const at = match ? Date.parse(`${match[1]}T${match[2]}:${match[3]}:${match[4]}.${match[5]}Z`) : NaN;
  return Number.isFinite(at) ? at : null;
}
function initialParser(path, parentSession, source2) {
  const name = basename5(path, ".jsonl");
  const grok = source2 === "grok" || source2 === void 0 && basename5(path) === GROK_USAGE_FILE;
  const opencodeSession = source2 === "opencode" && basename5(path) !== "opencode.db" ? basename5(dirname4(path)) : null;
  const clineSession = source2 === "cline" || source2 === "roo" || source2 === "kilo" ? basename5(dirname4(path)) : null;
  let sessionId;
  if (parentSession) sessionId = parentSession;
  else if (source2 === "kimi") sessionId = basename5(dirname4(dirname4(dirname4(path))));
  else if (grok) sessionId = basename5(dirname4(path));
  else if (opencodeSession !== null) sessionId = opencodeSession;
  else if (clineSession !== null) sessionId = clineSession;
  else if (source2 === "pi" || source2 === "omp") sessionId = piSessionId(name);
  else if (name.startsWith("rollout-")) sessionId = name.match(/([a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12})$/i)?.[1] ?? name;
  else sessionId = name;
  return {
    sessionId: sessionId.slice(0, 256),
    cwd: "",
    model: null,
    inputAt: null,
    lastTotal: null,
    open: null,
    openInputAt: null,
    sessions: [sessionId.slice(0, 256)],
    links: [],
    hasForks: false,
    metaSeen: false,
    pendingRecord: false,
    legacySessionId: sessionId.slice(0, 256),
    parentThread: null
  };
}
function remember(list, id2) {
  if (id2 && !list.includes(id2) && list.length < 256) list.push(id2);
}
function emit(file, candidate2, start, sink) {
  const state = file.state, previous = state.open?.call.key === candidate2.call.key ? state.open : null;
  const settled = previous ? null : state.open;
  if (previous) {
    candidate2.call = {
      ...previous.call,
      at: Math.max(previous.call.at, candidate2.call.at),
      output: Math.max(previous.call.output, candidate2.call.output),
      reasoning: Math.max(previous.call.reasoning, candidate2.call.reasoning)
    };
    candidate2.call.start = validStart(state.openInputAt, candidate2.call.at);
    candidate2.forked = previous.forked;
  } else state.openInputAt = start;
  state.open = candidate2;
  sink(candidate2, previous, file, settled);
}
function parsePiLine(line, file, sink) {
  if (!/"type"\s*:\s*"(?:session|message|compaction|branch_summary|model_change|model_usage)"/.test(line)) return;
  let row;
  try {
    row = object(JSON.parse(line));
  } catch {
    return;
  }
  const state = file.state;
  if (row.type === "session") {
    state.sessionId = text(row.id) || state.sessionId;
    state.legacySessionId = state.sessionId;
    remember(state.sessions, state.sessionId);
    state.cwd = text(row.cwd, 4096) || state.cwd;
    const parentPath = text(row.parentSession, 4096), parent = piParent(parentPath);
    if (parent !== state.sessionId) remember(state.links, parent);
    state.hasForks ||= !!parentPath;
    return;
  }
  if (row.type === "model_change") {
    state.model = text(row.modelId, 240) || state.model;
    return;
  }
  const at = stamp(row.timestamp), entry = text(row.id, 64);
  if (at === null) return;
  let usage, model2 = state.model, start = null, key;
  if (row.type === "message") {
    const message = object(row.message);
    if (message.role === "assistant") {
      model2 = text(message.responseModel, 240) || text(message.model, 240) || state.model;
      state.model = model2;
      start = typeof message.timestamp === "number" && Number.isFinite(message.timestamp) ? message.timestamp : null;
      const response = text(message.responseId, 1024);
      key = response ? [file.source, response] : [file.source, entry, text(row.timestamp, 64)];
    } else if (message.role === "toolResult") key = [file.source, "tool", entry, text(row.timestamp, 64)];
    else return;
    usage = object(message.usage);
  } else {
    usage = object(row.usage);
    model2 = text(row.model, 240) || model2;
    key = [file.source, row.type, entry, text(row.timestamp, 64)];
  }
  const input = count3(usage.input), cacheWrite = count3(usage.cacheWrite), cacheRead = count3(usage.cacheRead), output = count3(usage.output);
  if (!input && !cacheWrite && !cacheRead && !output) return;
  const call = {
    key: callKey(key),
    source: file.source,
    sessionId: state.sessionId,
    cwd: state.cwd,
    model: model2,
    at,
    start: validStart(start, at),
    input,
    cacheWrite,
    cacheRead,
    output,
    reasoning: Math.min(output, count3(usage.reasoning)),
    subagent: false
  };
  const created = state.hasForks ? piCreatedAt(file.path) : null;
  emit(file, { call, forked: state.hasForks && (created === null || at < created) }, call.start, sink);
}
function parseGrokUsage(content, file, sink) {
  let row;
  try {
    row = object(JSON.parse(content));
  } catch {
    return false;
  }
  const state = file.state;
  remember(state.sessions, text(row.sessionId));
  for (const raw of Array.isArray(row.turns) ? row.turns.slice(0, 2e4) : []) {
    const turn = object(raw), at = stamp(turn.endedAt);
    if (at === null) continue;
    const models = Object.entries(object(turn.modelUsage)).filter(([, usage]) => usage && typeof usage === "object").slice(0, 16);
    const parts = models.length ? models.map(([model2, usage]) => [model2.slice(0, 240) || null, object(usage)]) : [[text(turn.primaryModelId, 240) || null, turn]];
    for (const [model2, usage] of parts) {
      const all = count3(usage.inputTokens), cacheRead = Math.min(all, count3(usage.cachedReadTokens)), cacheWrite = Math.min(all - cacheRead, count3(usage.cacheCreationTokens));
      const output = count3(usage.outputTokens), calls = Math.max(1, count3(usage.modelCalls));
      if (!all && !output) continue;
      const call = {
        key: callKey(["grok", text(turn.endedAt, 64), count3(turn.turnNumber), model2, all, output]),
        source: "grok",
        sessionId: state.sessionId,
        cwd: state.cwd,
        model: model2,
        at,
        start: null,
        input: all - cacheRead - cacheWrite,
        cacheWrite,
        cacheRead,
        output,
        reasoning: Math.min(output, count3(usage.reasoningTokens)),
        subagent: false,
        ...calls > 1 ? { calls } : {}
      };
      emit(file, { call, forked: false }, null, sink);
    }
  }
  return true;
}
function parseOpendencodeMessage(message, file, sink, subagent) {
  const time2 = object(message.time), at = stamp(time2.completed), start = stamp(time2.created);
  if (at === null) return;
  const tokens = object(message.tokens), cache = object(tokens.cache);
  const input = count3(tokens.input), cacheWrite = count3(cache.write), cacheRead = count3(cache.read);
  const reasoning = count3(tokens.reasoning), output = count3(tokens.output) + reasoning;
  if (!input && !cacheWrite && !cacheRead && !output) return;
  const id2 = text(message.id, 256);
  if (!id2) return;
  const state = file.state;
  state.sessionId = text(message.sessionID, 256) || state.sessionId;
  remember(state.sessions, state.sessionId);
  const cwd2 = text(object(message.path).cwd, 4096);
  if (cwd2) state.cwd = cwd2;
  const call = {
    key: callKey([file.source, id2]),
    source: file.source,
    sessionId: state.sessionId,
    cwd: state.cwd,
    model: text(message.modelID, 240) || null,
    at,
    start: validStart(start, at),
    input,
    cacheWrite,
    cacheRead,
    output,
    reasoning,
    subagent
  };
  emit(file, { call, forked: false }, start, sink);
}
function parseOpendencodeDoc(content, file, sink) {
  let row;
  try {
    row = object(JSON.parse(content));
  } catch {
    return false;
  }
  if (text(row.role, 32) !== "assistant") return true;
  parseOpendencodeMessage(row, file, sink, false);
  return true;
}
function parseQoderLine(line, file, sink) {
  if (!/"type"\s*:\s*"(?:assistant|user|runtime-config)"/.test(line)) return;
  let row;
  try {
    row = object(JSON.parse(line));
  } catch {
    return;
  }
  const state = file.state;
  if (row.type === "runtime-config") {
    state.model = text(row.model, 240) || state.model;
    return;
  }
  const session = text(row.sessionId, 256) || state.sessionId;
  state.sessionId = session;
  remember(state.sessions, session);
  if (typeof row.cwd === "string") state.cwd = text(row.cwd, 4096);
  const at = stamp(row.timestamp);
  if (row.type === "user") {
    if (at !== null) state.inputAt = at;
    return;
  }
  if (row.type !== "assistant" || at === null || row.isApiErrorMessage === true) return;
  const message = object(row.message), usage = object(message.usage), messageId = text(message.id, 1024);
  if (!messageId || !Object.keys(usage).length) return;
  const input = count3(usage.input_tokens), cacheWrite = count3(usage.cache_creation_input_tokens), cacheRead = count3(usage.cache_read_input_tokens);
  if (!input && !cacheWrite && !cacheRead && !count3(usage.output_tokens)) return;
  const call = {
    key: callKey(["qoder", messageId]),
    source: "qoder",
    sessionId: session,
    cwd: state.cwd,
    model: text(message.model, 240) || state.model,
    at,
    start: validStart(state.inputAt, at),
    input,
    cacheWrite,
    cacheRead,
    output: count3(usage.output_tokens),
    reasoning: 0,
    subagent: row.isSidechain === true
  };
  emit(file, { call, forked: false }, state.inputAt, sink);
}
function parseCodebuddyLine(line, file, sink) {
  if (!/"type"\s*:\s*"(?:session-meta|function_call|message)"/.test(line)) return;
  let row;
  try {
    row = object(JSON.parse(line));
  } catch {
    return;
  }
  const state = file.state;
  if (row.type === "session-meta") {
    state.sessionId = text(row.sessionId, 256) || state.sessionId;
    remember(state.sessions, state.sessionId);
    return;
  }
  const at = stamp(row.timestamp);
  const provider = object(row.providerData), usage = object(provider.usage), raw = object(provider.rawUsage);
  if (at === null || !Object.keys(usage).length && !Object.keys(raw).length) return;
  const session = file.parentSession ?? (text(row.sessionId, 256) || state.sessionId);
  state.sessionId = session;
  remember(state.sessions, session);
  if (typeof row.cwd === "string") state.cwd = text(row.cwd, 4096);
  const inputDetails = Array.isArray(usage.inputTokensDetails) ? object(usage.inputTokensDetails[0]) : {};
  const outputDetails = Array.isArray(usage.outputTokensDetails) ? object(usage.outputTokensDetails[0]) : {};
  const promptDetails = object(raw.prompt_tokens_details), completionDetails = object(raw.completion_tokens_details);
  let cacheRead, cacheWrite, output, reasoning, total;
  if (Object.keys(usage).length) {
    total = count3(usage.inputTokens);
    cacheRead = Math.min(total, count3(inputDetails.cached_tokens));
    cacheWrite = count3(raw.cache_creation_input_tokens);
    output = count3(usage.outputTokens);
    reasoning = Math.min(output, count3(outputDetails.reasoning_tokens));
  } else {
    total = count3(raw.prompt_tokens);
    cacheRead = Math.min(total, count3(raw.prompt_cache_hit_tokens) || count3(promptDetails.cached_tokens));
    cacheWrite = count3(raw.cache_creation_input_tokens);
    output = count3(raw.completion_tokens);
    reasoning = Math.min(output, count3(completionDetails.reasoning_tokens));
  }
  const input = Math.max(0, total - cacheRead - cacheWrite);
  if (!input && !cacheRead && !cacheWrite && !output) return;
  const model2 = text(provider.requestModelId, 240) || text(provider.model, 240) || state.model;
  state.model = model2;
  const response = text(provider.messageId, 256) || text(row.callId, 256) || text(row.id, 64);
  const call = {
    key: callKey(["codebuddy", session, response, count3(provider.stepSeq)]),
    source: "codebuddy",
    sessionId: session,
    cwd: state.cwd,
    model: model2,
    at,
    start: null,
    input,
    cacheWrite,
    cacheRead,
    output,
    reasoning,
    subagent: file.parentSession !== null
  };
  emit(file, { call, forked: false }, null, sink);
}
function parseGeminiLine(lineText, file, sink) {
  if (!/"(?:\$set|sessionId)"|"type"\s*:\s*"gemini"/.test(lineText)) return;
  let row;
  try {
    row = object(JSON.parse(lineText));
  } catch {
    return;
  }
  const state = file.state;
  const update = object(row.$set);
  const session = text(row.sessionId, 256) || text(update.sessionId, 256);
  if (session) {
    state.sessionId = session;
    remember(state.sessions, session);
  }
  const window = row.type === "gemini" ? [row] : update.messages;
  if (!Array.isArray(window)) return;
  for (const entry of window.slice(-2e3)) {
    const message = object(entry);
    if (text(message.type, 32) !== "gemini") continue;
    const tokens = object(message.tokens);
    const at = stamp(message.timestamp);
    const id2 = text(message.id, 256);
    if (at === null || !id2) continue;
    const prompt = count3(tokens.input), cacheRead = Math.min(prompt, count3(tokens.cached));
    const reasoning = count3(tokens.thoughts), output = count3(tokens.output) + reasoning;
    const input = Math.max(0, prompt - cacheRead) + count3(tokens.tool);
    if (!input && !cacheRead && !output) continue;
    const model2 = text(message.model, 240) || state.model;
    state.model = model2;
    const call = {
      key: callKey(["gemini", id2]),
      source: "gemini",
      sessionId: state.sessionId,
      cwd: state.cwd,
      model: model2,
      at,
      start: null,
      input,
      cacheWrite: 0,
      cacheRead,
      output,
      reasoning,
      subagent: false
    };
    emit(file, { call, forked: false }, null, sink);
  }
}
function parseQwenLine(lineText, file, sink) {
  if (!/"type"\s*:\s*"(?:assistant|user)"/.test(lineText)) return;
  let row;
  try {
    row = object(JSON.parse(lineText));
  } catch {
    return;
  }
  const state = file.state;
  const session = text(row.sessionId, 256) || state.sessionId;
  state.sessionId = session;
  remember(state.sessions, session);
  if (typeof row.cwd === "string") state.cwd = text(row.cwd, 4096);
  const at = stamp(row.timestamp);
  if (row.type === "user") {
    if (at !== null) state.inputAt = at;
    return;
  }
  if (row.type !== "assistant" || at === null) return;
  const usage = object(row.usageMetadata);
  if (!Object.keys(usage).length) return;
  const uuid = text(row.uuid, 256);
  if (!uuid) return;
  const prompt = count3(usage.promptTokenCount), cacheRead = Math.min(prompt, count3(usage.cachedContentTokenCount));
  const output = count3(usage.candidatesTokenCount);
  const input = Math.max(0, prompt - cacheRead);
  if (!input && !cacheRead && !output) return;
  const call = {
    key: callKey(["qwen", uuid]),
    source: "qwen",
    sessionId: session,
    cwd: state.cwd,
    model: text(row.model, 240) || state.model,
    at,
    start: validStart(state.inputAt, at),
    input,
    cacheWrite: 0,
    cacheRead,
    output,
    reasoning: Math.min(output, count3(usage.thoughtsTokenCount)),
    subagent: false
  };
  emit(file, { call, forked: false }, state.inputAt, sink);
}
function parseClineDoc(content, file, sink) {
  let rows;
  try {
    rows = JSON.parse(content);
  } catch {
    return false;
  }
  if (!Array.isArray(rows)) return true;
  const state = file.state;
  for (const entry of rows.slice(-2e4)) {
    const row = object(entry);
    const say = text(row.say, 64);
    const subagent = say === "subagent_usage";
    if (say !== "api_req_started" && !subagent) continue;
    let report;
    try {
      report = JSON.parse(String(row.text ?? ""));
    } catch {
      continue;
    }
    if (!report || typeof report !== "object" || Array.isArray(report)) continue;
    const usage = report;
    const at = stamp(row.ts);
    if (at === null) continue;
    const input = count3(usage.tokensIn), cacheWrite = count3(usage.cacheWrites), cacheRead = count3(usage.cacheReads), output = count3(usage.tokensOut);
    if (!input && !cacheWrite && !cacheRead && !output) continue;
    const call = {
      key: callKey([file.source, state.sessionId, String(at), input, output]),
      source: file.source,
      sessionId: state.sessionId,
      cwd: state.cwd,
      model: null,
      at,
      start: null,
      input,
      cacheWrite,
      cacheRead,
      output,
      reasoning: 0,
      subagent
    };
    emit(file, { call, forked: false }, null, sink);
  }
  return true;
}
function dshToday(now = /* @__PURE__ */ new Date()) {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}
var dshDayStamp = () => `${dshToday()}T${(/* @__PURE__ */ new Date()).toISOString().slice(0, 10)}`;
function parseDshLedger(content, file, sink) {
  let document;
  try {
    document = object(JSON.parse(content));
  } catch {
    return false;
  }
  const days = object(document.days);
  const state = file.state;
  const dates = Object.keys(days).sort();
  const todayLocal = dshToday(), todayUtc = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
  const last = dates.at(-1);
  for (const date of dates) {
    if (date === last && (date === todayLocal || date === todayUtc)) continue;
    const baseAt = stamp(date);
    if (baseAt === null) continue;
    const daySessions = object(days[date]).sessions;
    for (const entry of Array.isArray(daySessions) ? daySessions : []) {
      const session = object(entry);
      const sessionId = text(session.id, 256);
      if (!sessionId) continue;
      const at = stamp(session.at) ?? baseAt + 432e5;
      for (const [route, modelUsage] of Object.entries(object(session.byProviderModel))) {
        const usage = object(modelUsage);
        const input = count3(usage.input), cacheRead = count3(usage.cacheRead), cacheWrite = count3(usage.cacheWrite), output = count3(usage.output);
        if (!input && !cacheRead && !cacheWrite && !output) continue;
        const call = {
          key: callKey(["dsh", sessionId, route, date]),
          source: "dsh",
          sessionId,
          cwd: state.cwd,
          model: route.slice(0, 240) || null,
          at,
          start: null,
          input,
          cacheWrite,
          cacheRead,
          output,
          reasoning: Math.min(output, count3(usage.reasoning)),
          subagent: false,
          calls: Math.max(1, count3(usage.calls))
        };
        emit(file, { call, forked: false }, null, sink);
      }
    }
  }
  state.day = dshDayStamp();
  return true;
}
function parseLine(line, file, sink) {
  if (file.source === "kimi") {
    parseKimiLine(line, file, sink);
    return;
  }
  if (file.source === "pi" || file.source === "omp") {
    parsePiLine(line, file, sink);
    return;
  }
  if (file.source === "qoder") {
    parseQoderLine(line, file, sink);
    return;
  }
  if (file.source === "codebuddy") {
    parseCodebuddyLine(line, file, sink);
    return;
  }
  if (file.source === "gemini") {
    parseGeminiLine(line, file, sink);
    return;
  }
  if (file.source === "qwen") {
    parseQwenLine(line, file, sink);
    return;
  }
  if (file.source === "grok") return;
  if (file.source === "claude") {
    if (!/"type"\s*:\s*"(?:assistant|user)"/.test(line)) return;
  } else if (!/"(?:session_meta|turn_context|thread_settings_applied|token_count|token_usage_record|user_message|function_call_output|custom_tool_call_output|task_started)"/.test(line) && !/"role"\s*:\s*"user"/.test(line)) return;
  let row;
  try {
    row = object(JSON.parse(line));
  } catch {
    return;
  }
  const state = file.state, at = stamp(row.timestamp);
  if (file.source === "claude") {
    const session = file.parentSession ?? (text(row.sessionId) || state.sessionId);
    state.sessionId = session;
    remember(state.sessions, session);
    if (typeof row.cwd === "string") state.cwd = text(row.cwd, 4096);
    const fork = object(row.forkedFrom), parent = text(fork.sessionId);
    remember(state.links, parent);
    if (row.type === "user") {
      if (at !== null) state.inputAt = at;
      return;
    }
    if (row.type !== "assistant" || at === null || row.isApiErrorMessage === true) return;
    const message = object(row.message), usage2 = object(message.usage), messageId = text(message.id, 1024);
    if (!messageId || message.model === "<synthetic>" || !Object.keys(usage2).length) return;
    const model2 = text(message.model, 240) || null;
    const call2 = {
      key: callKey(["claude", messageId, text(row.requestId, 1024)]),
      source: "claude",
      sessionId: session,
      cwd: state.cwd,
      model: model2,
      at,
      start: validStart(state.inputAt, at),
      input: count3(usage2.input_tokens),
      cacheWrite: count3(usage2.cache_creation_input_tokens),
      cacheRead: count3(usage2.cache_read_input_tokens),
      output: count3(usage2.output_tokens),
      reasoning: 0,
      cacheWrite1h: Math.min(count3(usage2.cache_creation_input_tokens), count3(object(usage2.cache_creation).ephemeral_1h_input_tokens)),
      subagent: file.parentSession !== null || row.isSidechain === true
    };
    const forked = !!row.forkedFrom;
    state.hasForks ||= forked;
    emit(file, { call: call2, forked }, state.inputAt, sink);
    return;
  }
  const payload = object(row.payload);
  if (row.type === "session_meta") {
    if (state.metaSeen) {
      state.legacySessionId = text(payload.id) || state.legacySessionId;
      if (state.legacySessionId !== state.sessionId) remember(state.links, state.legacySessionId);
      return;
    }
    state.metaSeen = true;
    state.sessionId = text(payload.id) || state.sessionId;
    state.legacySessionId = state.sessionId;
    remember(state.sessions, state.sessionId);
    state.cwd = text(payload.cwd, 4096) || state.cwd;
    remember(state.links, text(payload.forked_from_id));
    const parent = subagentParent(payload.source);
    state.threadId = state.sessionId;
    state.parentThread = parent && parent !== state.sessionId ? parent : null;
    if (state.parentThread) remember(state.links, state.parentThread);
    return;
  }
  if (row.type === "turn_context") {
    state.model = text(payload.model, 240) || state.model;
    state.cwd = text(payload.cwd, 4096) || state.cwd;
    return;
  }
  if (row.type === "event_msg" && payload.type === "thread_settings_applied") {
    state.serviceTier = text(object(payload.thread_settings).service_tier, 32).toLowerCase() || null;
    return;
  }
  if (row.type === "event_msg" && (payload.type === "user_message" || payload.type === "task_started") || row.type === "response_item" && (payload.type === "function_call_output" || payload.type === "custom_tool_call_output" || payload.type === "message" && payload.role === "user")) {
    if (at !== null) state.inputAt = at;
    return;
  }
  const isRecord = row.type === "token_usage_record";
  if (!isRecord && (row.type !== "event_msg" || payload.type !== "token_count") || at === null) return;
  const info = object(payload.info), usage = object(isRecord ? payload.usage : info.last_token_usage);
  const total = object(isRecord ? payload.thread_token_usage : info.total_token_usage);
  if (!Object.keys(usage).length || !Object.keys(total).length) return;
  const cumulative = JSON.stringify([total.input_tokens, total.cached_input_tokens, total.cache_write_input_tokens, total.output_tokens, total.reasoning_output_tokens, total.total_tokens].map(count3));
  const cachedNow = count3(usage.cached_input_tokens), writtenNow = count3(usage.cache_write_input_tokens), open6 = state.open?.call;
  const sameUsage = !!open6 && open6.cacheRead === cachedNow && open6.cacheWrite === writtenNow && open6.output === count3(usage.output_tokens) && open6.input === Math.max(0, count3(usage.input_tokens) - cachedNow - writtenNow);
  if (!isRecord && state.pendingRecord && (cumulative === state.lastTotal || sameUsage) && state.open) {
    state.lastTotal = cumulative;
    emit(file, { ...state.open, call: { ...state.open.call, at } }, state.openInputAt, sink);
    state.pendingRecord = false;
    return;
  }
  if (state.lastTotal === cumulative) return;
  state.lastTotal = cumulative;
  if (isRecord) {
    state.sessionId = text(payload.thread_id) || state.sessionId;
    state.legacySessionId = state.sessionId;
    remember(state.sessions, state.sessionId);
  }
  const cached = count3(usage.cached_input_tokens), written = count3(usage.cache_write_input_tokens);
  const response = text(payload.response_id, 1024);
  const call = {
    key: callKey(isRecord && response ? ["codex", response] : ["codex", state.legacySessionId, at, cumulative]),
    source: "codex",
    sessionId: state.sessionId,
    cwd: state.cwd,
    model: state.model,
    at,
    start: validStart(state.inputAt, at),
    input: Math.max(0, count3(usage.input_tokens) - cached - written),
    cacheRead: cached,
    cacheWrite: written,
    output: count3(usage.output_tokens),
    reasoning: count3(usage.reasoning_output_tokens),
    priority: priorityTier(text(payload.service_tier, 32) || text(info.service_tier, 32) || text(usage.service_tier, 32) || state.serviceTier),
    // Records a subagent rollout inherited from another thread (their thread_id is not its own) are that thread's calls.
    subagent: !!state.parentThread && state.sessionId === state.threadId
  };
  emit(file, { call, forked: false }, state.inputAt, sink);
  state.inputAt = null;
  state.pendingRecord = isRecord;
}
function priorityTier(tier) {
  const t3 = (tier ?? "").toLowerCase();
  return t3 === "priority" || t3 === "fast";
}

// vendor/token-core/upstream/server/tokens/hermes-db.ts
import { DatabaseSync } from "node:sqlite";
import { stat as stat2 } from "node:fs/promises";
import { basename as basename6 } from "node:path";
import { setImmediate as yieldLoop } from "node:timers/promises";
var HERMES_DB_FILE = "state.db";
var HERMES_BATCH = 512;
var HERMES_LOOKBACK = 86400;
var isHermesDb = (file) => file.source === "hermes" && basename6(file.path) === HERMES_DB_FILE;
async function readHermesStateDb(file, sink, onBytes, sessionIds) {
  if (sessionIds?.length === 0) return false;
  const initialOffset = file.offset, initialSize = file.size, initialMtime = file.mtime;
  const details = await stat2(file.path);
  file.size = details.size;
  file.mtime = details.mtimeMs;
  const db = new DatabaseSync(file.path, { readOnly: true });
  try {
    const read = db.prepare(
      "SELECT m.session_id AS sessionId, m.model AS model, SUM(m.api_call_count) AS calls, SUM(m.input_tokens) AS input, SUM(m.output_tokens) AS output, SUM(m.cache_read_tokens) AS cacheRead, SUM(m.cache_write_tokens) AS cacheWrite, SUM(m.reasoning_tokens) AS reasoning, s.ended_at AS endedAt, s.parent_session_id AS parent, s.cwd AS cwd FROM session_model_usage m JOIN sessions s ON s.id = m.session_id WHERE s.ended_at IS NOT NULL AND (s.ended_at > ? OR (s.ended_at = ? AND (m.session_id > ? OR (m.session_id = ? AND m.model > ?)))) " + (sessionIds ? `AND m.session_id IN (${sessionIds.map(() => "?").join(",")}) ` : "") + "GROUP BY m.session_id, m.model ORDER BY s.ended_at, m.session_id, m.model LIMIT " + HERMES_BATCH
    );
    let cursor = Math.max(0, file.offset - HERMES_LOOKBACK), cursorSession = "", cursorModel = "", watermark = file.offset;
    for (; ; ) {
      const batch = read.all(cursor, cursor, cursorSession, cursorSession, cursorModel, ...sessionIds ?? []);
      for (const row of batch) {
        cursor = Math.max(cursor, Number(row.endedAt ?? 0));
        cursorSession = String(row.sessionId ?? "");
        cursorModel = String(row.model ?? "");
        watermark = Math.max(watermark, cursor);
        const sessionId = String(row.sessionId ?? "").slice(0, 256);
        if (!sessionId) continue;
        const atSeconds = Number(row.endedAt ?? 0);
        const at = Number.isFinite(atSeconds) && atSeconds > 0 ? Math.round(atSeconds * 1e3) : null;
        if (at === null) continue;
        const input = Number(row.input ?? 0) || 0, cacheRead = Number(row.cacheRead ?? 0) || 0, cacheWrite = Number(row.cacheWrite ?? 0) || 0;
        const output = Number(row.output ?? 0) || 0, reasoning = Number(row.reasoning ?? 0) || 0;
        if (!input && !cacheRead && !cacheWrite && !output) continue;
        const model2 = String(row.model ?? "").slice(0, 240) || null;
        const calls = Math.max(1, Number(row.calls ?? 1) || 1);
        const call = {
          key: callKey(["hermes", sessionId, model2 ?? ""]),
          source: "hermes",
          sessionId,
          cwd: String(row.cwd ?? "").slice(0, 4096),
          model: model2,
          at,
          start: null,
          input,
          cacheWrite,
          cacheRead,
          output,
          reasoning,
          subagent: row.parent != null,
          calls
        };
        sink({ call, forked: false }, null, file, null);
        onBytes?.(512);
      }
      if (batch.length < HERMES_BATCH) break;
      await yieldLoop();
    }
    file.offset = watermark;
    return file.offset !== initialOffset || file.size !== initialSize || file.mtime !== initialMtime;
  } finally {
    db.close();
  }
}

// vendor/token-core/upstream/server/tokens/opencode-db.ts
import { DatabaseSync as DatabaseSync2 } from "node:sqlite";
import { stat as stat3 } from "node:fs/promises";
import { basename as basename7 } from "node:path";
import { setImmediate as yieldLoop2 } from "node:timers/promises";
var OPENCODE_DB_FILE = "opencode.db";
var MIMO_DB_FILE = "mimocode.db";
var OPENCODE_DB_WINDOW = 512;
var OPENCODE_DB_BATCH = 512;
var isOpendencodeDb = (file) => file.source === "opencode" && basename7(file.path) === OPENCODE_DB_FILE;
var isMimoDb = (file) => file.source === "mimo" && basename7(file.path) === MIMO_DB_FILE;
async function readOpendencodeDb(file, sink, onBytes, sessionIds) {
  if (sessionIds && !sessionIds.length) return false;
  const details = await stat3(file.path);
  file.size = details.size;
  file.mtime = details.mtimeMs;
  const start = file.offset;
  const db = new DatabaseSync2(file.path, { readOnly: true });
  try {
    const filter = sessionIds ? ` AND m.session_id IN (${sessionIds.map(() => "?").join(",")})` : "";
    const top = db.prepare("SELECT max(m.rowid) AS top FROM message m WHERE 1=1" + filter).get(...sessionIds ?? []).top ?? 0;
    if (top < file.offset) file.offset = 0;
    const read = db.prepare(
      "SELECT m.rowid AS rowid, m.id AS id, m.session_id AS sessionId, m.data AS data, s.parent_id AS parent FROM message m LEFT JOIN session s ON s.id = m.session_id WHERE m.rowid > ?" + filter + " ORDER BY m.rowid LIMIT " + OPENCODE_DB_BATCH
    );
    let cursor = Math.max(0, file.offset - OPENCODE_DB_WINDOW);
    for (; ; ) {
      const batch = read.all(cursor, ...sessionIds ?? []);
      for (const row of batch) {
        cursor = Math.max(cursor, Number(row.rowid));
        let message;
        try {
          message = JSON.parse(String(row.data));
        } catch {
          continue;
        }
        if (!message || typeof message !== "object" || Array.isArray(message)) continue;
        const fields = message;
        if (typeof fields.role === "string" && fields.role !== "assistant") continue;
        if (typeof fields.id !== "string") fields.id = String(row.id ?? "");
        if (typeof fields.sessionID !== "string") fields.sessionID = String(row.sessionId ?? "");
        parseOpendencodeMessage(fields, file, sink, row.parent != null);
        onBytes?.(String(row.data).length);
      }
      file.offset = cursor;
      if (batch.length < OPENCODE_DB_BATCH) break;
      await yieldLoop2();
    }
    return file.offset !== start;
  } finally {
    db.close();
  }
}

// vendor/token-core/upstream/server/tokens/reader.ts
import { constants as constants3 } from "node:fs";
import { open as open4 } from "node:fs/promises";
import { basename as basename8, dirname as dirname5, isAbsolute as isAbsolute3, join as join6 } from "node:path";
import { setImmediate as yieldLoop4 } from "node:timers/promises";

// vendor/token-core/upstream/server/tokens/zcode-reader.ts
import { lstat as lstat2 } from "node:fs/promises";
import { setImmediate as yieldLoop3 } from "node:timers/promises";
async function databaseDetails(path) {
  const details = await lstat2(path);
  if (!details.isFile() || details.isSymbolicLink()) return null;
  const wal = await lstat2(path + "-wal").catch((error) => {
    if (error.code === "ENOENT") return null;
    throw error;
  });
  return wal && (!wal.isFile() || wal.isSymbolicLink()) ? null : { details, wal };
}
async function tailZcode(file, sink, onBytes, onReset) {
  const identity = await databaseDetails(file.path);
  if (!identity) return false;
  const { details, wal } = identity;
  const signature = [details.dev, details.ino, details.size, details.mtimeMs, wal?.ino ?? 0, wal?.size ?? 0, wal?.mtimeMs ?? 0].join(":");
  const saved = file.state.zcode;
  if (saved?.signature === signature && (saved.row === 0 || saved.anchor)) return false;
  const { DatabaseSync: DatabaseSync3 } = await import("node:sqlite");
  const db = new DatabaseSync3(file.path, { readOnly: true });
  try {
    db.exec("PRAGMA query_only=ON; PRAGMA busy_timeout=1000; BEGIN");
    const last = Number(db.prepare("SELECT coalesce(max(rowid),0) AS last FROM part").get().last);
    const anchor = saved?.row ? db.prepare("SELECT id FROM part WHERE rowid=?").get(saved.row) : null;
    if (details.dev !== file.dev || details.ino !== file.ino || last < (saved?.row ?? 0) || saved?.row && (!saved.anchor || !anchor || callKey(["zcode-row", anchor.id]) !== saved.anchor)) {
      onReset?.(file.state);
      file.state = initialParser(file.path, null, file.source);
    }
    const cursor = file.state.zcode ?? { row: 0, signature: "" };
    file.state.zcode = cursor;
    const query = db.prepare(`SELECT p.rowid AS cursor, p.id, p.session_id,
      json_extract(p.data,'$.type') AS kind,
      CASE WHEN json_extract(p.data,'$.type')='step-finish' THEN json_extract(p.data,'$.tokens') END AS tokens,
      p.time_created AS at,
      CASE WHEN json_extract(p.data,'$.type')='step-finish' THEN json_extract(m.data,'$.modelId') END AS model,
      CASE WHEN json_extract(p.data,'$.type')='step-finish' THEN json_extract(m.data,'$.time.created') END AS start,
      s.directory AS cwd, s.parent_id AS parent, s.time_created AS sessionCreated, s.task_type AS taskType
      FROM part p LEFT JOIN message m ON p.message_id=m.id LEFT JOIN session s ON p.session_id=s.id
      WHERE p.rowid>? AND p.rowid<=? ORDER BY p.rowid LIMIT 256`);
    while (cursor.row < last) {
      const rows = query.all(cursor.row, last);
      if (!rows.length) {
        cursor.row = last;
        break;
      }
      for (const row of rows) {
        if (row.kind === "step-finish" && typeof row.tokens === "string" && typeof row.session_id === "string") {
          const usage = object(JSON.parse(row.tokens)), at = Number(row.at), sessionId = row.session_id.slice(0, 256);
          if (usage && Number.isFinite(at) && at >= 0 && !(row.parent && typeof row.start === "number" && typeof row.sessionCreated === "number" && row.start < row.sessionCreated)) {
            const cacheRead = count3(object(usage.cache).read), cacheWrite = count3(object(usage.cache).write);
            const candidate2 = { forked: false, call: {
              key: callKey(["zcode", row.id]),
              source: "zcode",
              sessionId,
              cwd: typeof row.cwd === "string" ? row.cwd.slice(0, 4096) : "",
              at,
              start: validStart(typeof row.start === "number" ? row.start : null, at),
              model: typeof row.model === "string" ? row.model.slice(0, 240) : null,
              input: Math.max(0, count3(usage.input) - cacheRead - cacheWrite),
              cacheRead,
              cacheWrite,
              output: count3(usage.output),
              reasoning: count3(usage.reasoning),
              subagent: row.taskType === "subagent_child" || sessionId.startsWith("sess_subagent_")
            } };
            if (!file.state.sessions.includes(sessionId) && file.state.sessions.length < 5e3) file.state.sessions.push(sessionId);
            sink(candidate2, null, file, file.state.open);
            file.state.open = candidate2;
          }
        }
        cursor.row = Number(row.cursor);
        cursor.anchor = callKey(["zcode-row", row.id]);
      }
      onBytes?.(Buffer.byteLength(JSON.stringify(rows)));
      await yieldLoop3();
    }
    cursor.signature = signature;
    file.dev = details.dev;
    file.ino = details.ino;
    file.size = details.size;
    file.mtime = Math.max(details.mtimeMs, wal?.mtimeMs ?? 0);
    file.offset = details.size;
    file.partialBytes = 0;
    return true;
  } finally {
    db.close();
  }
}

// vendor/token-core/upstream/server/tokens/reader.ts
var CHUNK = 256 * 1024;
var MAX_LINE = 16 * 1024 * 1024;
var OPEN_FLAGS = constants3.O_RDONLY | (constants3.O_NOFOLLOW ?? 0);
async function readFirstLine(path, limit = 1024 * 1024) {
  let handle;
  try {
    handle = await open4(path, OPEN_FLAGS);
  } catch {
    return null;
  }
  try {
    const parts = [], buffer = Buffer.allocUnsafe(64 * 1024);
    for (let position = 0; position < limit; ) {
      const { bytesRead } = await handle.read(buffer, 0, Math.min(buffer.length, limit - position), position);
      if (!bytesRead) return null;
      const end = buffer.subarray(0, bytesRead).indexOf(10);
      parts.push(Buffer.from(buffer.subarray(0, end < 0 ? bytesRead : end)));
      if (end >= 0) return Buffer.concat(parts).toString("utf8");
      position += bytesRead;
    }
    return null;
  } catch {
    return null;
  } finally {
    await handle.close();
  }
}
async function grokCwd(path) {
  const group = dirname5(dirname5(path));
  try {
    const decoded = decodeURIComponent(basename8(group));
    if (isAbsolute3(decoded)) return decoded.slice(0, 4096);
  } catch {
  }
  let handle;
  try {
    handle = await open4(join6(group, ".cwd"), OPEN_FLAGS);
  } catch {
    return "";
  }
  try {
    const buffer = Buffer.alloc(4096), { bytesRead } = await handle.read(buffer, 0, buffer.length, 0), text5 = buffer.subarray(0, bytesRead).toString("utf8").trim();
    return isAbsolute3(text5) && !text5.includes("\n") ? text5 : "";
  } catch {
    return "";
  } finally {
    await handle.close();
  }
}
async function tailFile(file, sink, onBytes, onReset) {
  if (file.source === "zcode") return tailZcode(file, sink, onBytes, onReset);
  let handle;
  try {
    handle = await open4(file.path, OPEN_FLAGS);
  } catch (error) {
    if (error.code === "ELOOP") return false;
    throw error;
  }
  try {
    return await (file.source === "grok" ? readWhole(file, handle, sink, parseGrokUsage, true, MAX_WHOLE_FILE, onBytes) : file.source === "opencode" && !isOpendencodeDb(file) ? readWhole(file, handle, sink, parseOpendencodeDoc, false, MAX_WHOLE_FILE, onBytes) : file.source === "cline" || file.source === "roo" || file.source === "kilo" ? readWhole(file, handle, sink, parseClineDoc, false, MAX_TASK_FILE, onBytes) : file.source === "dsh" ? readWhole(file, handle, sink, parseDshLedger, false, MAX_TASK_FILE, onBytes, file.state.day !== dshDayStamp()) : tailOpen(file, handle, sink, onBytes, onReset));
  } finally {
    await handle.close();
  }
}
var MAX_WHOLE_FILE = 4 * 1024 * 1024;
var MAX_TASK_FILE = 64 * 1024 * 1024;
async function readWhole(file, handle, sink, parse, workingDirectory, maxBytes, onBytes, force = false) {
  const details = await handle.stat();
  if (!details.isFile()) return false;
  const changed = details.dev !== file.dev || details.ino !== file.ino || details.size !== file.size || details.mtimeMs !== file.mtime;
  if (!force && !changed && file.offset === details.size) return false;
  file.dev = details.dev;
  file.ino = details.ino;
  file.size = details.size;
  file.mtime = details.mtimeMs;
  file.partialBytes = 0;
  if (details.size > maxBytes) {
    file.offset = details.size;
    return changed;
  }
  const buffer = Buffer.alloc(details.size);
  let read = 0;
  while (read < buffer.length) {
    const { bytesRead } = await handle.read(buffer, read, buffer.length - read, read);
    if (!bytesRead) break;
    read += bytesRead;
  }
  onBytes?.(read);
  if (workingDirectory && !file.state.cwd) file.state.cwd = await grokCwd(file.path);
  const parsed = read === details.size && parse(buffer.subarray(0, read).toString("utf8"), file, sink);
  if (parsed) file.offset = details.size;
  return changed || parsed;
}
async function tailOpen(file, handle, sink, onBytes, onReset) {
  const details = await handle.stat();
  if (!details.isFile()) return false;
  const initialOffset = file.offset;
  const changed = details.dev !== file.dev || details.ino !== file.ino || details.size !== file.size || details.mtimeMs !== file.mtime;
  if (details.dev !== file.dev || details.ino !== file.ino || details.size < file.offset || details.size < file.size || details.size === file.size && details.mtimeMs !== file.mtime && file.offset === details.size) {
    onReset?.(file.state);
    file.offset = 0;
    file.partialBytes = 0;
    file.state = initialParser(file.path, file.parentSession, file.source);
  }
  if (!changed && file.partialBytes > 0 && file.offset + file.partialBytes === details.size) return false;
  file.dev = details.dev;
  file.ino = details.ino;
  file.size = details.size;
  file.mtime = details.mtimeMs;
  if (file.source === "kimi" && !file.state.metaSeen) await readKimiMetadata(file);
  if (file.offset >= details.size) return changed;
  let position = file.offset, committed = file.offset, carry = Buffer.alloc(0), skipping = false, yieldedAt = performance.now();
  const buffer = Buffer.allocUnsafe(CHUNK);
  while (position < details.size) {
    const { bytesRead } = await handle.read(buffer, 0, Math.min(CHUNK, details.size - position), position);
    if (!bytesRead) break;
    const chunkStart = position;
    position += bytesRead;
    onBytes?.(bytesRead);
    let begin = 0;
    for (let end = buffer.indexOf(10, begin); end !== -1 && end < bytesRead; end = buffer.indexOf(10, begin)) {
      if (!skipping) {
        const line = carry.length ? Buffer.concat([carry, buffer.subarray(begin, end)]) : buffer.subarray(begin, end);
        if (line.length <= MAX_LINE) parseLine(line.toString("utf8"), file, sink);
      }
      carry = Buffer.alloc(0);
      skipping = false;
      begin = end + 1;
      committed = chunkStart + begin;
      file.offset = committed;
      if (performance.now() - yieldedAt >= 20) {
        await yieldLoop4();
        yieldedAt = performance.now();
      }
    }
    if (!skipping && begin < bytesRead) {
      carry = Buffer.concat([carry, buffer.subarray(begin, bytesRead)]);
      if (carry.length > MAX_LINE) {
        carry = Buffer.alloc(0);
        skipping = true;
      }
    }
    if (performance.now() - yieldedAt >= 20) {
      await yieldLoop4();
      yieldedAt = performance.now();
    }
  }
  file.partialBytes = position - committed;
  return changed || file.offset !== initialOffset;
}

// vendor/token-core/upstream/server/tokens/ingester.ts
var SEEN_DAYS = 60;
var MAX_LOSSES = 2e4;
var isTaskMessages = (source2, name) => (source2 === "cline" || source2 === "roo" || source2 === "kilo") && name === "ui_messages.json";
var isLog = (source2, name) => source2 === "zcode" ? name === "db.sqlite" : source2 === "kimi" ? name === "wire.jsonl" : name.endsWith(".jsonl") && (source2 !== "codex" || name.startsWith("rollout-")) || isTaskMessages(source2, name) || source2 === "dsh" && name === "ledger.json";
var subagentLog = (source2, path) => (source2 === "claude" || source2 === "codebuddy") && basename9(dirname6(path)) === "subagents";
function grokGroupCwd(name) {
  try {
    const cwd2 = decodeURIComponent(name);
    return isAbsolute4(cwd2) ? cwd2 : null;
  } catch {
    return null;
  }
}
var TokenIngester = class {
  constructor(options) {
    this.options = options;
    this.now = options.now ?? Date.now;
    this.limits = { ...TOKEN_IMPORT_LIMITS, ...options.limits };
    this.roots = (options.roots ?? defaultRoots()).slice(0, MAX_ROOTS).map((root) => ({ ...root, files: 0, error: null }));
    this.baseRoots = this.roots.length;
    this.lossFloor = this.now();
  }
  options;
  roots;
  /** The roots given at construction (the standard ones); roots appended later come from provider configs. */
  baseRoots;
  /**
   * Roots added after the first import (a custom provider's config directory, a source an upgrade added) that no scan has listed yet.
   * What such a root holds when first listed was never seen: those logs (`freshFiles`) import calls past `seenFloor`. The root leaves
   * the set at that scan; logs that appear in it later are deduplicated like any other, so a session resumed or forked from one older
   * than the dedupe window does not count the turns it copies again (r3-F2).
   */
  lateRoots = /* @__PURE__ */ new Set();
  /** Logs found at their late root's first listing, until their first import ends. */
  freshFiles = /* @__PURE__ */ new Set();
  files = /* @__PURE__ */ new Map();
  seen = /* @__PURE__ */ new Map();
  /** Keys older than this were pruned from `seen`; null until the first prune after the initial import. */
  seenFloor = null;
  backfill = { done: false, files: 0, filesDone: 0, bytes: 0, bytesDone: 0 };
  diagnostics = { calls: 0, duplicates: 0, corrections: 0, bytesRead: 0 };
  limits;
  /** Which budget cut the last scan (files, bytes, scan) or the dedupe index (until the plugin restarts). */
  truncated = { files: false, bytes: false, index: false, scan: false };
  /**
   * What 恢复后续跑's 「确认没有」 needs to know of the index (./source.ts `findMarker`; codex-obs-resume-recheck5-F1, F2), kept by
   * the scans the ledger makes anyway; no scan is ever made for a question. `scanned`: the last scan to end (when it began,
   * whether a budget cut it). `clean`: per source, when the last scan began that listed every root of that source whole with no
   * budget cut. A root added drops `scanned` and its source's `clean` until a scan lists it; a scan going on when it is added
   * lists it too, its walk reading the roots as it reaches them (codex-obs-resume-recheck6-F1). `losses`: per session id, when
   * one of its logs last left the index (deleted, a symlink now, its root gone) or lost what the index had read of it (replaced,
   * cut short; noted as the read that finds it starts over, `read`); `rootLosses`: per source, when a root listed before could
   * not be listed any more (gone or unreadable). `linked`: the session ids one of whose logs is a symlink (or not a regular file), and
   * the sources a root of which holds a symlinked directory, at the last scan: logs that are never read. Nothing is known of
   * losses before this ingester began watching, nor of those past MAX_LOSSES (`lossFloor`).
   */
  scanned = null;
  clean = /* @__PURE__ */ new Map();
  losses = /* @__PURE__ */ new Map();
  rootLosses = /* @__PURE__ */ new Map();
  linked = { ids: /* @__PURE__ */ new Set(), sources: /* @__PURE__ */ new Set() };
  lossFloor;
  /** Roots this ingester has listed: one not listed later was lost (`rootLosses`); an optional root never there was not. */
  listedRoots = /* @__PURE__ */ new Set();
  now;
  pending = Promise.resolve();
  closed = false;
  /**
   * Appends roots (never reorders: saved files refer to roots by index) and skips paths already watched. `late`
   * roots appear after the first import; nothing in them was seen before, so the logs they hold when first listed
   * keep calls older than the dedupe window instead of treating them as copied history. Returns how many were added.
   */
  addRoots(roots, late = true) {
    let added = 0;
    for (const root of roots) {
      if (this.roots.length >= MAX_ROOTS) break;
      if (this.roots.some((other) => resolve3(other.path) === resolve3(root.path))) continue;
      this.roots.push({ source: root.source, path: root.path, ...root.provider ? { provider: root.provider } : {}, files: 0, error: null });
      if (late) this.lateRoots.add(this.roots.length - 1);
      this.clean.delete(root.source);
      this.scanned = null;
      added++;
    }
    return added;
  }
  /**
   * After restoring a ledger saved by a version that did not watch some of today's roots (2.14 adds Grok and Pi): those
   * roots were never imported, so like roots found later, what they hold when first listed keeps calls past the dedupe window.
   */
  markNewRoots(saved) {
    for (const [index, root] of this.roots.entries()) {
      if (!saved.some((other) => other.source === root.source && resolve3(other.path) === resolve3(root.path))) this.lateRoots.add(index);
    }
  }
  changed() {
    this.options.onChange?.();
  }
  consume(candidate2, previous, phase, settled, fresh = false) {
    if (settled?.accepted) this.options.onSettle?.(settled.call);
    const call = candidate2.call;
    if (call.at < this.now() - 400 * DAY || call.at > this.now() + DAY) return;
    if (phase === "original" && candidate2.forked || phase === "fork" && !candidate2.forked) return;
    if (previous?.accepted && previous.call.key === call.key) {
      candidate2.accepted = true;
      if (call.at === previous.call.at && call.start === previous.call.start && call.output === previous.call.output && call.reasoning === previous.call.reasoning && call.input === previous.call.input && call.cacheRead === previous.call.cacheRead && call.cacheWrite === previous.call.cacheWrite && call.model === previous.call.model) {
        this.diagnostics.duplicates++;
        return;
      }
      this.seen.set(call.key, call.at);
      this.diagnostics.corrections++;
      this.options.onCall(call, previous.call);
      this.changed();
      return;
    }
    if (this.seen.has(call.key) || !fresh && this.seenFloor !== null && call.at < this.seenFloor) {
      this.diagnostics.duplicates++;
      return;
    }
    this.seen.set(call.key, call.at);
    candidate2.accepted = true;
    this.diagnostics.calls++;
    if (this.seen.size > this.limits.index) this.trimSeen();
    this.options.onCall(call, null);
    this.changed();
  }
  /**
   * Keeps the newest 90 % of the index cap. Calls older than the oldest key kept are then treated like expired keys:
   * copied history, dropped instead of counted again.
   */
  trimSeen() {
    const times = [...this.seen.values()].sort((a, b) => b - a), floor = times[Math.max(0, Math.floor(this.limits.index * 0.9) - 1)];
    for (const [key, at] of this.seen) if (at < floor) this.seen.delete(key);
    this.seenFloor = Math.max(this.seenFloor ?? floor, floor);
    this.truncated.index = true;
  }
  /**
   * Directory traversal ignores symlinks and tolerates vanished/unreadable entries. It visits at most `scanEntries`
   * entries; new logs are admitted newest first while the file and byte budgets last. A walk cut short keeps the
   * files it did not reach.
   */
  async scan() {
    const added = [], found = /* @__PURE__ */ new Set(), late = /* @__PURE__ */ new Set(), startedAt = this.now();
    const linked = { ids: /* @__PURE__ */ new Set(), sources: /* @__PURE__ */ new Set() };
    let candidates2 = [];
    let lastYield = performance.now(), visited = 0, stopped = false;
    for (const [rootIndex, root] of this.roots.entries()) {
      root.files = 0;
      root.error = null;
      if (this.lateRoots.has(rootIndex)) late.add(rootIndex);
      let listed = false;
      const list = async (path) => {
        try {
          const entries = await readdir(path, { withFileTypes: true });
          if (path === root.path) listed = true;
          return entries;
        } catch (error) {
          if (error.code !== "ENOENT") root.error = safeError(error);
          return null;
        }
      };
      const visit = () => {
        if (stopped || ++visited > this.limits.scanEntries) stopped = true;
        return !stopped;
      };
      const pause = async () => {
        if (performance.now() - lastYield >= 20) {
          await yieldLoop5();
          lastYield = performance.now();
        }
      };
      const note = async (child, known) => {
        found.add(child);
        root.files++;
        if (this.files.has(child)) return;
        try {
          const details = known ?? await lstat3(child);
          if (details.isFile()) candidates2.push({ path: child, root: rootIndex, source: root.source, details });
        } catch (error) {
          if (error.code !== "ENOENT") root.error = safeError(error);
        }
      };
      const walk = async (path, depth) => {
        const entries = await list(path);
        for (const entry of entries ?? []) {
          if (!visit()) return;
          const child = join7(path, entry.name);
          if (entry.isDirectory() && depth < 12) await walk(child, depth + 1);
          else if (entry.isFile() && isLog(root.source, entry.name)) await note(child);
          else if (entry.isSymbolicLink() || !entry.isDirectory() && !entry.isFile()) {
            if (isLog(root.source, entry.name)) {
              if (!subagentLog(root.source, child)) linked.ids.add(initialParser(child, null, root.source).sessionId);
            } else linked.sources.add(root.source);
          }
          await pause();
        }
      };
      const scanGrok = async () => {
        for (const group of await list(root.path) ?? []) {
          if (!visit()) return;
          const cwd2 = grokGroupCwd(group.name);
          if (!group.isDirectory() || cwd2 !== null && isInsightDirectory(cwd2)) continue;
          for (const session of await list(join7(root.path, group.name)) ?? []) {
            if (!visit()) return;
            if (session.isDirectory()) {
              const usage = join7(root.path, group.name, session.name, GROK_USAGE_FILE);
              let details = null;
              try {
                details = await lstat3(usage);
              } catch (error) {
                if (error.code !== "ENOENT") root.error = safeError(error);
              }
              if (details?.isFile()) await note(usage, details);
            }
            await pause();
          }
        }
      };
      const scanOpenCode = async () => {
        const database = join7(root.path, OPENCODE_DB_FILE);
        let details = null;
        try {
          details = await lstat3(database);
        } catch (error) {
          if (error.code !== "ENOENT") root.error = safeError(error);
        }
        if (details?.isFile()) {
          if (!visit()) return;
          await note(database, details);
        }
        const legacy = join7(root.path, "storage", "message");
        for (const session of await list(legacy) ?? []) {
          if (!visit() || !session.isDirectory()) continue;
          for (const message of await list(join7(legacy, session.name)) ?? []) {
            if (!visit()) return;
            if (!message.name.endsWith(".json")) continue;
            const path = join7(legacy, session.name, message.name);
            let stats = null;
            try {
              stats = await lstat3(path);
            } catch (error) {
              if (error.code !== "ENOENT") root.error = safeError(error);
            }
            if (stats?.isFile()) await note(path, stats);
            await pause();
          }
          await pause();
        }
      };
      const scanMimo = async () => {
        const database = join7(root.path, MIMO_DB_FILE);
        let details = null;
        try {
          details = await lstat3(database);
        } catch (error) {
          if (error.code !== "ENOENT") root.error = safeError(error);
        }
        if (details?.isFile()) {
          if (!visit()) return;
          await note(database, details);
        }
      };
      const scanHermes = async () => {
        const database = join7(root.path, HERMES_DB_FILE);
        let details = null;
        try {
          details = await lstat3(database);
        } catch (error) {
          if (error.code !== "ENOENT") root.error = safeError(error);
        }
        if (details?.isFile()) {
          if (!visit()) return;
          await note(database, details);
        }
      };
      await (root.source === "grok" ? scanGrok() : root.source === "opencode" ? scanOpenCode() : root.source === "mimo" ? scanMimo() : root.source === "hermes" ? scanHermes() : walk(root.path, 0));
      if (listed) {
        this.lateRoots.delete(rootIndex);
        this.listedRoots.add(rootIndex);
      } else if (this.listedRoots.has(rootIndex)) this.rootLosses.set(root.source, this.now());
      if (stopped) break;
    }
    if (!stopped) {
      const gone = /* @__PURE__ */ new Map();
      for (const [path, file] of this.files) if (!found.has(path) && file.source !== "grok" && file.source !== "kimi" && file.source !== "zcode") gone.set(`${file.source}:${file.dev}:${file.ino}:${basename9(path)}`, file);
      if (gone.size) candidates2 = candidates2.filter(({ path, root, source: source2, details }) => {
        const key = `${source2}:${details.dev}:${details.ino}:${basename9(path)}`, file = gone.get(key);
        if (!file) return true;
        gone.delete(key);
        this.files.delete(file.path);
        if (this.freshFiles.delete(file.path)) this.freshFiles.add(path);
        file.path = path;
        file.root = root;
        this.files.set(path, file);
        return false;
      });
    }
    let bytes = 0, overFiles = false, overBytes = false;
    for (const file of this.files.values()) bytes += file.size;
    candidates2.sort((a, b) => b.details.mtimeMs - a.details.mtimeMs || a.path.localeCompare(b.path));
    for (const { path, root, source: source2, details } of candidates2) {
      if (this.files.size >= this.limits.files) {
        overFiles = true;
        continue;
      }
      if (bytes + details.size > this.limits.bytes) {
        overBytes = true;
        continue;
      }
      const parentSession = subagentLog(source2, path) ? basename9(dirname6(dirname6(path))) : null;
      const file = {
        path,
        root,
        source: source2,
        parentSession,
        dev: details.dev,
        ino: details.ino,
        size: details.size,
        mtime: details.mtimeMs,
        offset: 0,
        partialBytes: 0,
        state: initialParser(path, parentSession, source2),
        imported: false
      };
      this.files.set(path, file);
      added.push(file);
      bytes += details.size;
      if (late.has(root)) this.freshFiles.add(path);
    }
    if (!stopped) {
      for (const [path, file] of this.files) if (!found.has(path) && !this.roots[file.root]?.error) {
        if (file.state.open?.accepted) this.options.onSettle?.(file.state.open.call);
        this.files.delete(path);
        this.freshFiles.delete(path);
        this.noteLoss(file);
      }
    }
    Object.assign(this.truncated, { files: overFiles, bytes: overBytes, scan: stopped });
    const cut = overFiles || overBytes || stopped;
    this.scanned = { startedAt, cut };
    if (!cut) {
      for (const source2 of new Set(this.roots.map((root) => root.source))) if (!this.roots.some((root) => root.source === source2 && root.error !== null)) this.clean.set(source2, startedAt);
    }
    this.linked = stopped ? { ids: /* @__PURE__ */ new Set([...this.linked.ids, ...linked.ids]), sources: /* @__PURE__ */ new Set([...this.linked.sources, ...linked.sources]) } : linked;
    added.sort((a, b) => a.mtime - b.mtime || a.path.localeCompare(b.path));
    return added;
  }
  async read(file, phase, progress = false) {
    const oldState = file.state, fresh = !file.imported && this.freshFiles.has(file.path);
    const sink = (call, previous, _file, settled) => this.consume(call, previous, phase, settled, fresh);
    const onBytes = (bytes) => {
      this.diagnostics.bytesRead += bytes;
      if (progress) this.backfill.bytesDone = Math.min(this.backfill.bytes, this.backfill.bytesDone + bytes);
    };
    try {
      if (isOpendencodeDb(file) || isMimoDb(file)) {
        if (await readOpendencodeDb(file, sink, onBytes)) this.changed();
        return;
      }
      if (isHermesDb(file)) {
        if (await readHermesStateDb(file, sink, onBytes)) this.changed();
        return;
      }
      if (await tailFile(file, sink, onBytes, (lost) => this.noteLoss(file, lost))) this.changed();
    } catch (error) {
      const root = this.roots[file.root];
      if (root) root.error = safeError(error);
      this.changed();
    } finally {
      if (file.state !== oldState && oldState.open?.accepted) this.options.onSettle?.(oldState.open.call);
      this.noteThread(file);
    }
  }
  /** One of these sessions' logs left the index or lost what the index had read of it (`losses`). A Claude subagent's log is no session's own. */
  noteLoss(file, state = file.state) {
    if (file.parentSession !== null) return;
    const at = this.now();
    for (const id2 of /* @__PURE__ */ new Set([initialParser(file.path, null, file.source).sessionId, state.sessionId, ...state.sessions])) if (id2) {
      this.losses.delete(id2);
      this.losses.set(id2, at);
    }
    for (const [id2, when] of this.losses) {
      if (this.losses.size <= MAX_LOSSES) break;
      this.losses.delete(id2);
      this.lossFloor = Math.max(this.lossFloor, when);
    }
  }
  /** The last scan to end: when it began, and whether a budget cut it (null before the first, and from a root added until a scan lists it). */
  lastScan() {
    return this.scanned;
  }
  /** When the last scan began that listed every root of `source` whole with no budget cut; -Infinity before one. */
  cleanSince(source2) {
    return this.clean.get(source2) ?? -Infinity;
  }
  /**
   * Whether these sessions may have lost a log since `since`: one left the index or lost what the index had read of it since
   * then, a root of these sources could not be listed since then, one of their logs is a symlink, a root of these sources holds
   * a symlinked directory, or the record does not reach back that far (before this ingester began watching; past MAX_LOSSES).
   */
  lostSince(ids, sources, since) {
    if (since <= this.lossFloor) return true;
    for (const id2 of ids) if (this.linked.ids.has(id2) || (this.losses.get(id2) ?? -Infinity) >= since) return true;
    for (const source2 of sources) if (this.linked.sources.has(source2) || (this.rootLosses.get(source2) ?? -Infinity) >= since) return true;
    return false;
  }
  noteThread(file) {
    const { threadId, parentThread } = file.state;
    if (file.source === "codex" && threadId && parentThread) this.options.onThread?.(threadId, parentThread);
  }
  /**
   * Codex rollouts read before 2.13 were parsed without their subagent parent. Their first line (`session_meta`, at most
   * 1 MB) is read once to learn it, so subagent threads counted earlier move to their parent session too. Returns how
   * many states were completed (they are saved with the next checkpoint).
   */
  async probeThreads() {
    let probed = 0;
    for (const file of [...this.files.values()]) {
      if (this.closed) break;
      if (file.source !== "codex" || !file.state.metaSeen || file.state.parentThread !== void 0) continue;
      const line = await readFirstLine(file.path);
      let payload = {};
      try {
        const row = line ? JSON.parse(line) : null;
        if (row?.type === "session_meta" && row.payload && typeof row.payload === "object") payload = row.payload;
      } catch {
      }
      const own = typeof payload.id === "string" && payload.id ? payload.id.slice(0, 256) : file.state.legacySessionId, parent = subagentParent(payload.source);
      file.state.threadId = own;
      file.state.parentThread = parent && parent !== own ? parent.slice(0, 256) : null;
      if (file.state.parentThread && !file.state.links.includes(file.state.parentThread) && file.state.links.length < 256) file.state.links.push(file.state.parentThread);
      this.noteThread(file);
      probed++;
    }
    return probed;
  }
  /**
   * Originals across all files win before copied fork history; the second pass only visits files with forks: Claude's lines
   * marked `forkedFrom`, and the entries a Pi fork copied (older than the fork itself, see the parser), so a fork read first
   * (older on disk than the session it came from) does not take the replies that session wrote.
   */
  async importFiles(files, progress = false) {
    for (const file of files) {
      if (this.closed) return;
      await this.read(file, file.imported ? "all" : "original", progress);
      if (progress) {
        this.backfill.filesDone++;
        this.changed();
      }
    }
    for (const file of files) {
      if (this.closed) return;
      if (file.imported) continue;
      if (file.state.hasForks && (file.source === "claude" || file.source === "pi" || file.source === "omp")) {
        const second = { ...file, offset: 0, state: initialParser(file.path, file.parentSession, file.source) };
        await this.read(second, "fork");
        if (second.state.open?.accepted) file.state.open = second.state.open;
      }
      file.imported = true;
      this.freshFiles.delete(file.path);
    }
  }
  /** The first import, queued like the polls: a rescan asked meanwhile never interleaves with it. */
  backfillAll() {
    const run = this.pending.then(async () => {
      await this.scan();
      const files = [...this.files.values()].sort((a, b) => a.mtime - b.mtime || a.path.localeCompare(b.path));
      this.backfill.files = files.length;
      this.backfill.filesDone = 0;
      this.backfill.bytes = files.reduce((n, f) => n + f.size, 0);
      this.backfill.bytesDone = files.reduce((n, f) => n + Math.min(f.offset, f.size), 0);
      this.changed();
      await this.importFiles(files, true);
      this.backfill.done = !this.closed;
      this.changed();
    });
    this.pending = run.then(() => {
    }, () => {
    });
    return run;
  }
  poll(rescan = false) {
    this.pending = this.pending.then(async () => {
      if (this.closed) return;
      const added = rescan ? await this.scan() : [];
      if (added.length) {
        await this.importFiles(added);
        this.changed();
      }
      const newPaths = new Set(added.map((file) => file.path));
      for (const file of this.files.values()) {
        if (this.closed) break;
        if (!newPaths.has(file.path) && (rescan || file.source === "zcode" || file.mtime >= this.now() - 9e5)) await this.read(file, "all");
      }
      if (rescan) {
        const cutoff = this.now() - SEEN_DAYS * DAY;
        for (const [key, at] of this.seen) if (at < cutoff) this.seen.delete(key);
        this.seenFloor = Math.max(this.seenFloor ?? cutoff, cutoff);
      }
    }).catch(() => {
    });
    return this.pending;
  }
  async close() {
    this.closed = true;
    await this.pending;
  }
};

// vendor/token-core/upstream/server/tokens/persistence.ts
import { randomUUID } from "node:crypto";
import { open as open5, readFile, rename, stat as stat4, unlink } from "node:fs/promises";
import { join as join8, resolve as resolve4, sep as sep2 } from "node:path";
import { z as z7 } from "zod";
var MAX_BYTES2 = 64 * 1024 * 1024;
var time = z7.number().finite().nonnegative();
var count6 = z7.number().int().nonnegative();
var source = z7.enum(TOKEN_SOURCES);
var id = z7.string().min(1).max(256);
var cwd = z7.string().max(4096);
var model = z7.string().max(240).nullable();
var hash = z7.string().regex(/^[a-f0-9]{16}$/);
var callSchema = z7.object({
  key: hash,
  source,
  sessionId: id,
  cwd,
  at: time,
  start: time.nullable(),
  model,
  input: count6,
  cacheWrite: count6,
  cacheRead: count6,
  output: count6,
  reasoning: count6,
  subagent: z7.boolean(),
  cacheWrite1h: count6.optional(),
  priority: z7.boolean().optional(),
  // 2.14: model calls of a Grok turn record (absent: one).
  calls: count6.optional()
});
var candidate = z7.object({ call: callSchema, forked: z7.boolean(), accepted: z7.boolean().optional() });
var parser = z7.object({
  sessionId: id,
  cwd,
  model,
  inputAt: time.nullable(),
  lastTotal: z7.string().max(512).nullable(),
  open: candidate.nullable(),
  openInputAt: time.nullable(),
  sessions: z7.array(id).max(5e3),
  links: z7.array(id).max(256),
  hasForks: z7.boolean(),
  metaSeen: z7.boolean(),
  pendingRecord: z7.boolean(),
  legacySessionId: id,
  // 2.13: a Codex rollout's own thread and the parent thread of a subagent rollout (null: not a subagent; absent: saved before 2.13).
  zcode: z7.object({ row: count6, signature: z7.string().max(512), anchor: hash.optional() }).optional(),
  day: z7.string().max(32).optional(),
  threadId: id.optional(),
  parentThread: id.nullable().optional(),
  serviceTier: z7.string().max(32).nullable().optional()
});
var fileSchema = z7.object({
  path: z7.string().max(8192),
  root: count6,
  source,
  parentSession: id.nullable(),
  dev: count6,
  ino: count6,
  size: count6,
  mtime: time,
  offset: count6,
  partialBytes: count6,
  state: parser,
  imported: z7.boolean()
});
var bounds = { settledFirstAt: time.optional(), settledLastAt: time.optional() };
var bucket = tokenCountsSchema.extend({ at: time, source, model, firstAt: time.optional(), lastAt: time, ...bounds });
var sessionHour = bucket.extend({ sessionId: id, cwd, firstAt: time, subagentCalls: count6 });
var projectHour = tokenCountsSchema.extend({ at: time, cwd, lastAt: time, ...bounds });
var record2 = z7.object({ key: hash, at: time, model, output: count6, tps: time });
var savedSchema = z7.object({
  version: z7.literal(2),
  change: count6,
  earliestAt: time.nullable(),
  latestAt: time.nullable(),
  roots: z7.array(z7.object({ source, path: z7.string().max(4096), provider: z7.string().min(1).max(256).optional() })).max(MAX_TOKEN_ROOTS),
  hours: z7.array(bucket).max(25e4),
  days: z7.array(bucket).max(1e5),
  sessionDays: z7.array(z7.object({ day: time, sessionId: id, source, hours: z7.array(sessionHour).max(24e3) })).max(46e4),
  projectDays: z7.array(z7.object({ day: time, cwd, hours: z7.array(projectHour).max(24) })).max(46e4),
  sessions: z7.array(z7.object({
    sessionId: id,
    source,
    cwd,
    project: z7.string().max(240),
    firstAt: time,
    lastAt: time,
    models: z7.record(z7.string().max(240), count6),
    subagentCalls: count6,
    ...bounds
  })).max(5e3),
  recordHours: z7.array(z7.object({
    at: time,
    speeds: z7.record(z7.string(), count6),
    fastest: z7.array(record2).max(32),
    biggest: z7.array(record2).max(32),
    settledFastest: z7.array(record2).max(32).optional(),
    settledBiggest: z7.array(record2).max(32).optional()
  })).max(92 * 24),
  recent: z7.array(callSchema).max(1e5),
  mutable: z7.array(callSchema).max(1e5),
  seen: z7.array(z7.tuple([hash, time])).max(1e6),
  seenFloor: time.nullable().optional(),
  files: z7.array(fileSchema).max(5e4),
  /** Codex subagent thread → parent thread (2.13). */
  threads: z7.array(z7.tuple([id, id])).max(MAX_THREADS).optional()
});
var TokenPersistence = class {
  constructor(directory) {
    this.directory = directory;
    this.file = join8(directory, "tokens.json");
  }
  directory;
  file;
  readable = true;
  async restore(ingester) {
    const empty = { data: emptyData(), change: 0 };
    let content;
    try {
      const details = await stat4(this.file);
      if (details.size > MAX_BYTES2) {
        await this.quarantine();
        return empty;
      }
      content = await readFile(this.file, "utf8");
    } catch (error) {
      if (error.code !== "ENOENT") {
        this.readable = false;
        console.warn(t2("serverTokensPersistence.m001", { value1: safeError(error) }));
      }
      return empty;
    }
    let saved;
    try {
      saved = savedSchema.parse(JSON.parse(content));
    } catch {
      await this.quarantine();
      return empty;
    }
    const data = emptyData();
    data.earliestAt = saved.earliestAt;
    data.latestAt = saved.latestAt;
    for (const row of saved.hours) data.hours.set(bucketKey(row.at, row.source, row.model), row);
    for (const row of saved.days) data.days.set(bucketKey(row.at, row.source, row.model), row);
    for (const group of saved.sessionDays) for (const row of group.hours) data.sessionHours.set(sessionHourKey(row), row);
    for (const group of saved.projectDays) for (const row of group.hours) data.projectHours.set(projectHourKey(row), row);
    for (const row of saved.sessions) data.sessions.set(sessionKey(row.source, row.sessionId), row);
    for (const row of saved.recordHours) {
      for (const kind of ["fastest", "biggest", "settledFastest", "settledBiggest"]) if (row[kind]) row[kind] = row[kind].slice(0, RECORD_DEPTH);
      data.recordHours.set(row.at, row);
    }
    for (const row of saved.recent) data.recent.set(row.key, row);
    for (const row of saved.mutable) data.mutable.set(row.key, row);
    for (const [child, parent] of saved.threads ?? []) noteThread(data, child, parent);
    for (const [key, at] of saved.seen) ingester.seen.set(key, at);
    ingester.seenFloor = saved.seenFloor ?? null;
    ingester.addRoots(saved.roots, false);
    ingester.markNewRoots(saved.roots);
    for (const file of saved.files) {
      const oldRoot = saved.roots[file.root];
      const root = ingester.roots.findIndex((candidate2) => candidate2.source === oldRoot?.source && resolve4(candidate2.path) === resolve4(oldRoot.path));
      if (root < 0 || !resolve4(file.path).startsWith(resolve4(ingester.roots[root].path) + sep2) || file.source !== ingester.roots[root].source) continue;
      file.root = root;
      ingester.files.set(file.path, file);
    }
    return { data, change: saved.change };
  }
  async quarantine() {
    try {
      await rename(this.file, `${this.file}.corrupt`);
    } catch {
      this.readable = false;
    }
  }
  serialize(data, ingester, change) {
    const sessionDays = /* @__PURE__ */ new Map(), projectDays = /* @__PURE__ */ new Map();
    for (const row of data.sessionHours.values()) {
      const day3 = dayOf(row.at), key = JSON.stringify([day3, row.source, row.sessionId]);
      const group = sessionDays.get(key) ?? { day: day3, sessionId: row.sessionId, source: row.source, hours: [] };
      group.hours.push(row);
      sessionDays.set(key, group);
    }
    for (const row of data.projectHours.values()) {
      const day3 = dayOf(row.at), key = JSON.stringify([day3, row.cwd]);
      const group = projectDays.get(key) ?? { day: day3, cwd: row.cwd, hours: [] };
      group.hours.push(row);
      projectDays.set(key, group);
    }
    return JSON.stringify({
      version: 2,
      change,
      earliestAt: data.earliestAt,
      latestAt: data.latestAt,
      roots: ingester.roots.map(({ source: rootSource, path, provider }) => ({ source: rootSource, path, ...provider ? { provider } : {} })),
      hours: [...data.hours.values()],
      days: [...data.days.values()],
      sessionDays: [...sessionDays.values()],
      projectDays: [...projectDays.values()],
      sessions: [...data.sessions.values()],
      recordHours: [...data.recordHours.values()],
      recent: [...data.recent.values()],
      mutable: [...data.mutable.values()],
      seen: [...ingester.seen],
      seenFloor: ingester.seenFloor,
      files: [...ingester.files.values()],
      threads: [...data.threads]
    });
  }
  async write(payload, durable = false) {
    if (!this.readable) return false;
    if (Buffer.byteLength(payload) > MAX_BYTES2) {
      console.warn(t2("serverTokensPersistence.m002"));
      return false;
    }
    const temporary = `${this.file}.${process.pid}.${randomUUID()}.tmp`;
    try {
      await ensurePrivateDirectory(this.directory);
      const handle = await open5(temporary, "wx", 384);
      try {
        await handle.writeFile(payload, "utf8");
        if (durable) await handle.sync();
      } finally {
        await handle.close();
      }
      await rename(temporary, this.file);
      return true;
    } catch (error) {
      console.warn(t2("serverTokensPersistence.m003", { value1: safeError(error) }));
      return false;
    } finally {
      await unlink(temporary).catch(() => {
      });
    }
  }
};

// vendor/token-core/upstream/server/tokens/snapshot.ts
import { createHash as createHash3 } from "node:crypto";
function text3(value, bytes = 96) {
  if (Buffer.byteLength(value) <= bytes) return value;
  let result = "";
  for (const char of value) {
    if (Buffer.byteLength(result + char) > bytes - 3) break;
    result += char;
  }
  return result + "\u2026";
}
var nullableText = (value) => value === null ? null : text3(value);
function wireKey(value) {
  return Buffer.byteLength(value) <= 160 ? value : `${text3(value, 135)}:${createHash3("sha256").update(value).digest("hex").slice(0, 20)}`;
}
function getRow(rows, key, label, vendor) {
  let row = rows.get(key);
  if (!row) {
    row = { key, label, vendor, ids: /* @__PURE__ */ new Set(), lastAt: -Infinity, ...emptyTokenCounts() };
    rows.set(key, row);
  }
  return row;
}
function sortedRows(rows) {
  return [...rows.values()].sort((a, b) => tokenTotal(b) - tokenTotal(a) || a.key.localeCompare(b.key));
}
var TOKEN_TEMPORARY_PROJECT = "__temporary__";
function projectFor(cwd2, projects) {
  const agent = projects.get(cwd2);
  if (!agent && isTemporaryDirectory(cwd2)) return { key: TOKEN_TEMPORARY_PROJECT, label: t2("serverTokensSnapshot.m001") };
  return { key: agent?.projectKey || cwd2 || "unknown", label: agent?.projectName || projectName(cwd2) };
}
function projectRows(rows, limit) {
  const selected = rows.length <= limit ? rows : rows.slice(0, limit - 1);
  if (rows.length > limit) {
    const other = { key: "__other__", label: t2("serverTokensSnapshot.m002"), vendor: null, ids: /* @__PURE__ */ new Set(), lastAt: -Infinity, ...emptyTokenCounts() };
    for (const row of rows.slice(limit - 1)) {
      addTokenCounts(other, row);
      for (const id2 of row.ids) other.ids.add(id2);
      other.lastAt = Math.max(other.lastAt, row.lastAt);
    }
    selected.push(other);
  }
  return selected.map((row) => ({
    ...emptyTokenCounts(),
    ...Object.fromEntries(Object.keys(emptyTokenCounts()).map((key) => [key, row[key]])),
    key: wireKey(row.key),
    label: text3(row.label),
    vendor: row.vendor,
    sessions: row.ids.size,
    lastAt: Number.isFinite(row.lastAt) ? iso3(row.lastAt) : null
  }));
}
function percentile(speeds, quantile) {
  let total = 0;
  for (const n of speeds.values()) total += n;
  if (!total) return null;
  const target = Math.ceil(total * quantile);
  let count7 = 0;
  for (const [bin, n] of [...speeds].sort((a, b) => a[0] - b[0])) {
    count7 += n;
    if (count7 >= target) return binSpeed(bin);
  }
  return null;
}
function buildTokenSnapshot(data, input, now, directory, coverage, owners = /* @__PURE__ */ new Map()) {
  const zone = statsZone(input.utcOffsetMinutes, input.timeZone, now), length = statsRangeDays[input.range];
  const localDay = (at) => statsLocalDay(at, zone), today = localDay(now);
  const from = today - (length - 1), previousFrom = from - length, oldest = dayOf(now) - 399 * DAY;
  const totals = emptyTokenCounts(), previous = emptyTokenCounts(), allTime = emptyTokenCounts();
  const daily = Array.from({ length }, (_, index) => ({ day: statsDayText(from + index), ...emptyTokenCounts() }));
  const hours = Array(24).fill(0), models = /* @__PURE__ */ new Map(), sources = /* @__PURE__ */ new Map(), projects = /* @__PURE__ */ new Map();
  const agents = /* @__PURE__ */ new Map(), cwdAgents = /* @__PURE__ */ new Map();
  for (const agent of [...directory.agents].sort((a, b) => b.createdAt.localeCompare(a.createdAt) || a.id.localeCompare(b.id))) {
    if (agent.sessionId && !agents.has(agent.sessionId)) agents.set(agent.sessionId, agent);
    if (agent.cwd && !cwdAgents.has(agent.cwd)) cwdAgents.set(agent.cwd, agent);
  }
  const inRange = (at) => {
    if (at > now) return false;
    const day3 = localDay(at);
    return day3 >= from && day3 <= today;
  };
  for (const map of [data.hours, data.days]) for (const bucket2 of map.values()) {
    if (bucket2.at > now || bucket2.at < oldest) continue;
    addTokenCounts(allTime, bucket2);
    const at = map === data.days ? bucket2.at + 12 * HOUR : bucket2.at, day3 = localDay(at);
    if (day3 >= previousFrom && day3 < from) addTokenCounts(previous, bucket2);
    if (day3 < from || day3 > today) continue;
    addTokenCounts(totals, bucket2);
    addTokenCounts(daily[day3 - from], bucket2);
    hours[statsLocalHour(at, zone)] += tokenTotal(bucket2);
    const model2 = getRow(models, bucket2.model ?? "unknown", bucket2.model ?? t2("serverTokensSnapshot.m003"), vendorOf(bucket2.model, null));
    const source2 = getRow(sources, bucket2.source, tokenSourceNames[bucket2.source], null);
    for (const row of [model2, source2]) {
      addTokenCounts(row, bucket2);
      row.lastAt = Math.max(row.lastAt, bucket2.lastAt);
    }
  }
  for (const bucket2 of data.projectHours.values()) {
    if (!inRange(bucket2.at)) continue;
    const project = projectFor(bucket2.cwd, cwdAgents), row = getRow(projects, project.key, project.label, null);
    addTokenCounts(row, bucket2);
    row.lastAt = Math.max(row.lastAt, bucket2.lastAt);
  }
  const sessions = /* @__PURE__ */ new Map(), providers = /* @__PURE__ */ new Map(), providerModels = /* @__PURE__ */ new Map();
  const fallbackRows = /* @__PURE__ */ new Set(), attributedRows = /* @__PURE__ */ new Set();
  for (const bucket2 of data.sessionHours.values()) {
    if (!inRange(bucket2.at)) continue;
    const root = rootSession(data, bucket2.source, bucket2.sessionId), child = root !== bucket2.sessionId;
    const id2 = sessionKey(bucket2.source, root), project = projectFor(bucket2.cwd, cwdAgents), agent = agents.get(root);
    models.get(bucket2.model ?? "unknown")?.ids.add(id2);
    sources.get(bucket2.source)?.ids.add(id2);
    projects.get(project.key)?.ids.add(id2);
    const claimed = owners.get(id2) ?? owners.get(sessionKey(bucket2.source, bucket2.sessionId));
    const owner = agent?.provider ?? claimed ?? bucket2.source ?? null;
    if (owner !== null && (agent?.provider || claimed !== void 0)) attributedRows.add(owner);
    else if (owner !== null) fallbackRows.add(owner);
    const provider = getRow(providers, owner ?? TOKEN_UNMATCHED, owner ?? t2("serverTokensSnapshot.m004"), null);
    addTokenCounts(provider, bucket2);
    provider.lastAt = Math.max(provider.lastAt, bucket2.lastAt);
    provider.ids.add(id2);
    if (owner) {
      const mix = providerModels.get(owner) ?? /* @__PURE__ */ new Map();
      mix.set(bucket2.model, (mix.get(bucket2.model) ?? 0) + bucket2.calls);
      providerModels.set(owner, mix);
    }
    let row = sessions.get(id2);
    if (!row) {
      row = {
        sessionId: root,
        source: bucket2.source,
        cwd: bucket2.cwd,
        firstAt: bucket2.firstAt,
        lastAt: bucket2.lastAt,
        subagentCalls: 0,
        models: /* @__PURE__ */ new Map(),
        ...emptyTokenCounts()
      };
      sessions.set(id2, row);
    }
    addTokenCounts(row, bucket2);
    row.firstAt = Math.min(row.firstAt, bucket2.firstAt);
    if (bucket2.lastAt >= row.lastAt) {
      row.cwd = bucket2.cwd;
      row.lastAt = bucket2.lastAt;
    }
    row.subagentCalls += child ? bucket2.calls : bucket2.subagentCalls;
    row.models.set(bucket2.model, (row.models.get(bucket2.model) ?? 0) + bucket2.calls);
  }
  const matched = emptyTokenCounts();
  for (const row of providers.values()) addTokenCounts(matched, row);
  const rest = Object.fromEntries(Object.keys(matched).map((key) => [key, Math.max(0, totals[key] - matched[key])]));
  if (rest.calls || tokenTotal(rest)) addTokenCounts(getRow(providers, TOKEN_UNMATCHED, t2("serverTokensSnapshot.m005"), null), rest);
  for (const [provider, mix] of providerModels) {
    const top = [...mix].sort((a, b) => b[1] - a[1] || (a[0] ?? "").localeCompare(b[0] ?? ""))[0]?.[0] ?? null;
    providers.get(provider).vendor = vendorOf(top, provider);
  }
  for (const key of fallbackRows) if (!attributedRows.has(key)) {
    const row = providers.get(key), name = tokenSourceNames[key];
    if (row && name) row.label = name;
  }
  const unmatched = providers.get(TOKEN_UNMATCHED), providerRanked = sortedRows(new Map([...providers].filter(([key]) => key !== TOKEN_UNMATCHED)));
  const providerRows = (limit) => directory.loaded ? [...projectRows(providerRanked, limit), ...unmatched ? projectRows([unmatched], 1) : []] : void 0;
  let paseoTokens = 0;
  for (const row of sessions.values()) if (agents.has(row.sessionId)) paseoTokens += tokenTotal(row);
  const sessionRows = [...sessions.values()].sort((a, b) => tokenTotal(b) - tokenTotal(a) || a.sessionId.localeCompare(b.sessionId)).slice(0, 20).map((row) => {
    const agent = agents.get(row.sessionId), model2 = [...row.models].sort((a, b) => b[1] - a[1] || (a[0] ?? "").localeCompare(b[0] ?? ""))[0]?.[0] ?? null;
    return {
      ...addTokenCounts(emptyTokenCounts(), row),
      sessionId: row.sessionId.slice(0, 256),
      source: row.source,
      model: nullableText(model2),
      project: text3(projectFor(row.cwd || data.sessions.get(sessionKey(row.source, row.sessionId))?.cwd || "", cwdAgents).label),
      agentId: agent?.id.slice(0, 256) ?? null,
      title: nullableText(agent?.title ?? null),
      firstAt: iso3(row.firstAt),
      lastAt: iso3(row.lastAt),
      subagentCalls: row.subagentCalls
    };
  });
  let fastest = null, biggest = null;
  const speeds = /* @__PURE__ */ new Map();
  for (const row of data.recordHours.values()) {
    if (!inRange(row.at)) continue;
    for (const [bin, n] of Object.entries(row.speeds)) speeds.set(Number(bin), (speeds.get(Number(bin)) ?? 0) + n);
    for (const item of row.fastest) if (item.at <= now && (!fastest || item.tps > fastest.tps || item.tps === fastest.tps && item.at < fastest.at)) fastest = item;
    for (const item of row.biggest) if (item.at <= now && (!biggest || item.output > biggest.output || item.output === biggest.output && item.at < biggest.at)) biggest = item;
  }
  const peakDay = daily.reduce((peak, row) => tokenTotal(row) > (peak?.total ?? 0) ? { day: row.day, total: tokenTotal(row) } : peak, null);
  const modelRows = sortedRows(models), projectBreakdown = sortedRows(projects);
  const roots = coverage.roots.slice(0, MAX_TOKEN_ROOTS);
  const rootPathBytes = Math.min(512, Math.floor(8192 / Math.max(1, roots.length)));
  const result = {
    generatedAt: iso3(now),
    range: input.range,
    utcOffsetMinutes: input.utcOffsetMinutes,
    timeZone: zone.name,
    from: statsDayText(from),
    to: statsDayText(today),
    totals,
    previous,
    allTime,
    daily,
    hours,
    models: projectRows(modelRows, 24),
    sources: projectRows(sortedRows(sources), TOKEN_SOURCES.length),
    projects: projectRows(projectBreakdown, 24),
    sessions: sessionRows,
    records: {
      peakDay,
      fastest: fastest ? { tps: fastest.tps, model: nullableText(fastest.model), at: iso3(fastest.at), output: fastest.output } : null,
      biggest: biggest ? { output: biggest.output, model: nullableText(biggest.model), at: iso3(biggest.at) } : null
    },
    speed: { p50: percentile(speeds, 0.5), p90: percentile(speeds, 0.9) },
    paseoShare: tokenTotal(totals) ? Math.min(1, paseoTokens / tokenTotal(totals)) : null,
    coverage: { ...coverage, backfill: { ...coverage.backfill }, roots: roots.map((root) => ({ source: root.source, path: text3(root.path, rootPathBytes), files: root.files, error: root.error === null ? null : text3(root.error, 160) })) }
  };
  const providerList = providerRows(24);
  if (providerList) result.providers = providerList;
  let modelLimit = 24, projectLimit = 24, providerLimit = 24;
  while (Buffer.byteLength(JSON.stringify(result)) >= 59e3) {
    if (result.sessions.length > 5) result.sessions.pop();
    else if ((result.providers?.length ?? 0) > 4 && providerLimit >= Math.max(modelLimit, projectLimit)) result.providers = providerRows(--providerLimit);
    else if (result.models.length > 2 && modelLimit >= projectLimit) result.models = projectRows(modelRows, --modelLimit);
    else if (result.projects.length > 2) result.projects = projectRows(projectBreakdown, --projectLimit);
    else if (result.models.length > 2) result.models = projectRows(modelRows, --modelLimit);
    else break;
  }
  return result;
}

// vendor/token-core/upstream/server/tokens/store.ts
var DISCOVERY_MS = 5 * 6e4;
var TokenStore = class {
  data = emptyData();
  ingester;
  directory;
  persistence;
  initialized;
  ready;
  now;
  change = 0;
  dirty = false;
  closed = false;
  writeTimer = null;
  pollTimer = null;
  writes = Promise.resolve();
  lastScan = 0;
  lastPrune = 0;
  discoveredAt = -Infinity;
  discovering = null;
  rootContext;
  cached = /* @__PURE__ */ new Map();
  constructor(options = {}) {
    this.now = options.now ?? Date.now;
    this.directory = options.agents ?? new StatsDirectory(this.now);
    this.rootContext = options.rootContext ?? { home: homedir5(), env: process.env };
    this.persistence = new TokenPersistence(options.directory ?? telemetryDirectory());
    this.ingester = new TokenIngester({
      roots: options.roots,
      now: this.now,
      limits: options.limits,
      onCall: (call, previous) => {
        addCall(this.data, call, previous, this.now());
        if (this.data.sessions.size > 5100) pruneData(this.data, this.now());
      },
      onSettle: (call) => settleCall(this.data, call, this.now()),
      onChange: () => this.changed(),
      onThread: (child, parent) => {
        if (noteThread(this.data, child, parent)) this.changed();
      }
    });
    this.initialized = this.persistence.restore(this.ingester).then(async (saved) => {
      this.data = saved.data;
      this.change += saved.change;
      pruneData(this.data, this.now());
      this.lastPrune = dayOf(this.now());
      await this.ingester.scan();
      if (await this.ingester.probeThreads()) this.changed();
    });
    this.ready = this.initialized.then(() => this.ingester.backfillAll()).catch((error) => {
      console.warn(t2("serverTokensStore.m001", { value1: safeError(error) }));
    }).finally(() => {
      this.lastScan = this.now();
      if (options.poll !== false) this.schedulePoll();
    });
  }
  changed() {
    this.change++;
    this.dirty = true;
    this.cached.clear();
    this.scheduleWrite();
  }
  scheduleWrite() {
    if (this.closed || this.writeTimer) return;
    this.writeTimer = setTimeout(() => {
      this.writeTimer = null;
      void this.flush();
    }, 6e4);
    this.writeTimer.unref?.();
  }
  schedulePoll() {
    if (this.closed || this.pollTimer) return;
    this.pollTimer = setTimeout(() => {
      this.pollTimer = null;
      void this.poll().finally(() => this.schedulePoll());
    }, 2e3);
    this.pollTimer.unref?.();
  }
  async poll(forceScan = false) {
    await this.ready;
    if (this.closed) return;
    const now = this.now(), rescan = forceScan || now - this.lastScan >= 3e4;
    await this.ingester.poll(rescan);
    if (rescan) this.lastScan = now;
    if (dayOf(now) !== this.lastPrune) {
      pruneData(this.data, now);
      this.lastPrune = dayOf(now);
      this.changed();
    } else for (const [key, call] of this.data.recent) if (call.at < now - 75 * 6e4) this.data.recent.delete(key);
  }
  /**
   * Custom providers built on Claude Code, Codex, Grok CLI or Pi (see ./roots) that keep their logs elsewhere, from the
   * daemon's provider config: their `env`, command line or launcher text, or Pi's settings. New roots are watched from the
   * next scan. A root that only one custom provider uses, and that is not a standard one, is that provider's (gemini-B9):
   * its sessions without a Paseo agent count for it. Read at most every 5 minutes.
   */
  discover(paseo) {
    if (this.discovering) return this.discovering;
    if (this.closed || this.now() - this.discoveredAt < DISCOVERY_MS) return Promise.resolve();
    this.discoveredAt = this.now();
    this.discovering = (async () => {
      await this.initialized;
      let timer;
      const { config } = await Promise.race([paseo.config.get(), new Promise((_resolve, reject) => {
        timer = setTimeout(() => reject(new Error("timeout")), 1e4);
        timer.unref?.();
      })]).finally(() => clearTimeout(timer));
      const providers = { pi: {}, ...config.providers };
      const found = await providerRoots(providers, this.rootContext);
      const identities = await Promise.all(this.ingester.roots.map((root) => rootIdentity(root.path)));
      const known = new Set(identities), standard = new Set(identities.slice(0, this.ingester.baseRoots));
      const claims = /* @__PURE__ */ new Map(), fresh = [];
      for (const root of found) {
        const identity = await rootIdentity(root.path);
        const providersOf = claims.get(identity) ?? /* @__PURE__ */ new Set();
        providersOf.add(root.provider);
        claims.set(identity, providersOf);
        if (!known.has(identity)) {
          known.add(identity);
          fresh.push({ source: root.source, path: root.path });
        }
      }
      if (this.closed) return;
      const added = this.ingester.addRoots(fresh);
      let owned = false;
      for (const [index, root] of this.ingester.roots.entries()) {
        const identity = identities[index] ?? await rootIdentity(root.path), owners = claims.get(identity);
        const owner = !standard.has(identity) && owners?.size === 1 ? [...owners][0] : void 0;
        if (root.provider !== owner) {
          if (owner) root.provider = owner;
          else delete root.provider;
          owned = true;
        }
      }
      if (!added && !owned) return;
      this.changed();
      if (added) void this.poll(true);
    })().catch(() => {
    }).finally(() => {
      this.discovering = null;
    });
    return this.discovering;
  }
  coverage() {
    return {
      earliestAt: this.data.earliestAt === null ? null : iso3(this.data.earliestAt),
      latestAt: this.data.latestAt === null ? null : iso3(this.data.latestAt),
      backfill: { ...this.ingester.backfill },
      roots: this.ingester.roots.map((root) => ({ source: root.source, path: root.path.slice(0, 1024), files: root.files, error: root.error })),
      truncated: { ...this.ingester.truncated }
    };
  }
  /** Sessions read from a root one custom provider owns: session key → that provider (Provider 用量 for unmatched sessions). */
  owners() {
    const owners = /* @__PURE__ */ new Map();
    for (const file of this.ingester.files.values()) {
      const provider = this.ingester.roots[file.root]?.provider;
      if (provider) for (const id2 of [file.state.sessionId, ...file.state.sessions]) owners.set(sessionKey(file.source, id2), provider);
    }
    return owners;
  }
  async read(input, paseo) {
    await this.initialized;
    if (paseo) await this.directory.refresh(paseo);
    const now = this.now();
    if (dayOf(now) !== this.lastPrune) {
      pruneData(this.data, now);
      this.lastPrune = dayOf(now);
      this.changed();
    }
    const zone = statsZone(input.utcOffsetMinutes, input.timeZone, now), today = statsDayText(statsLocalDay(now, zone));
    const revision5 = createHash4("sha256").update(JSON.stringify([translator().language, translator().hash, this.change, input.range, input.utcOffsetMinutes, zone.name, today, this.directory.digest, this.ingester.roots, this.ingester.backfill, this.ingester.truncated])).digest("hex").slice(0, 24);
    if (input.revision === revision5) return { mode: "unchanged", unchanged: true, revision: revision5 };
    const cached = this.cached.get(revision5);
    if (cached) return cached;
    const snapshot = buildTokenSnapshot(this.data, { range: input.range, utcOffsetMinutes: input.utcOffsetMinutes, timeZone: zone.name }, now, this.directory, this.coverage(), this.owners());
    const result = { ...snapshot, mode: "full", unchanged: false, revision: revision5 };
    this.cached.set(revision5, result);
    if (this.cached.size > 8) this.cached.delete(this.cached.keys().next().value);
    return result;
  }
  /** Serialized writes cannot interleave checkpoints. No periodic write occurs while clean. */
  flush(durable = false) {
    if (this.writeTimer) {
      clearTimeout(this.writeTimer);
      this.writeTimer = null;
    }
    this.writes = this.writes.then(async () => {
      await this.initialized;
      if (!this.dirty) return;
      pruneData(this.data, this.now());
      const change = this.change, payload = this.persistence.serialize(this.data, this.ingester, change);
      if (await this.persistence.write(payload, durable)) this.dirty = this.change !== change;
    }).catch((error) => {
      console.warn(t2("serverTokensStore.m002", { value1: safeError(error) }));
    }).finally(() => {
      if (this.dirty) this.scheduleWrite();
    });
    return this.writes;
  }
  async close() {
    if (this.closed) {
      await this.writes;
      return;
    }
    this.closed = true;
    if (this.pollTimer) clearTimeout(this.pollTimer);
    if (this.writeTimer) clearTimeout(this.writeTimer);
    await this.ingester.close();
    await this.ready;
    await this.flush(true);
  }
};

// vendor/token-core/upstream/server/tokens/live.ts
var BUCKET = 1e4;
var bucketOf = (at) => Math.floor(at / BUCKET) * BUCKET;
function text4(value) {
  if (value === null || Buffer.byteLength(value) <= 96) return value;
  let result = "";
  for (const char of value) {
    if (Buffer.byteLength(result + char) > 93) break;
    result += char;
  }
  return result + "\u2026";
}
function portion(call, left, right) {
  if (call.start === null || call.start >= call.at) return call.at >= left && call.at <= right ? call.output : 0;
  const progress = (at) => Math.max(0, Math.min(1, (at - call.start) / (call.at - call.start)));
  return Math.max(0, Math.round(call.output * progress(right)) - Math.round(call.output * progress(left)));
}
function spread(call, start, output) {
  const endIndex = Math.floor((call.at - start) / BUCKET);
  if (call.start === null || call.start >= call.at) {
    if (endIndex >= 0 && endIndex < output.length) output[endIndex] += call.output;
    return;
  }
  const first = Math.max(0, Math.floor((call.start - start) / BUCKET)), last = Math.min(output.length - 1, endIndex);
  for (let index = first; index <= last; index++) output[index] += portion(call, start + index * BUCKET, start + (index + 1) * BUCKET);
}
function buildTokenLive(data, input, now, directory) {
  const count7 = input.windowMinutes * 6, start = bucketOf(now) - (count7 - 1) * BUCKET, miniStart = bucketOf(now) - 11 * BUCKET;
  const output = input.detail === "full" ? Array(count7).fill(0) : [], read = output.map(() => 0), calls = output.map(() => 0);
  const arrivalOutput = input.detail === "full" ? Array(count7).fill(0) : [];
  const zone = statsZone(input.utcOffsetMinutes, input.timeZone, now), localDay = statsLocalDay(now, zone), today = { total: 0, output: 0, calls: 0 };
  for (const bucket2 of data.hours.values()) if (bucket2.at <= now && statsLocalDay(bucket2.at, zone) === localDay) {
    today.total += tokenTotal(bucket2);
    today.output += bucket2.output;
    today.calls += bucket2.calls;
  }
  const agents = /* @__PURE__ */ new Map();
  for (const agent of directory.agents) if (agent.sessionId) {
    const prior = agents.get(agent.sessionId);
    if (!prior || agent.createdAt > prior.createdAt) agents.set(agent.sessionId, agent);
  }
  const rows = /* @__PURE__ */ new Map();
  let nowOutput = 0, nowInput = 0, nowCalls = 0;
  for (const call of data.recent.values()) {
    if (call.at > now) continue;
    const wholeTurn = WHOLE_TURN_SOURCES[call.source];
    if (input.detail === "full") {
      const endIndex = Math.floor((call.at - start) / BUCKET);
      if (wholeTurn) {
        spread(call, start, arrivalOutput);
        if (endIndex >= 0 && endIndex < count7) calls[endIndex] += modelCalls(call);
      } else {
        spread(call, start, output);
        if (endIndex >= 0 && endIndex < count7) {
          read[endIndex] += tokenInput(call);
          calls[endIndex] += modelCalls(call);
        }
      }
    }
    if (call.at >= now - 6e4) {
      nowOutput += portion(call, now - 6e4, now);
      nowInput += tokenInput(call);
      nowCalls += modelCalls(call);
    }
    if (call.at < now - 6e5) continue;
    const root = rootSession(data, call.source, call.sessionId), key = sessionKey(call.source, root), agent = agents.get(root);
    let row = rows.get(key);
    if (!row) {
      row = {
        sessionId: root,
        source: call.source,
        agentId: agent?.id ?? null,
        title: text4(agent?.title ?? null),
        model: text4(call.model),
        outputPerSec: 0,
        recent: Array(12).fill(0),
        output10m: 0,
        calls10m: 0,
        lastCallAt: iso3(call.at),
        arrival: wholeTurn || void 0
      };
      rows.set(key, row);
    }
    row.output10m += call.output;
    row.calls10m += modelCalls(call);
    row.outputPerSec += portion(call, now - 12e4, now) / 120;
    spread(call, miniStart, row.recent);
    if (iso3(call.at) >= row.lastCallAt) {
      row.lastCallAt = iso3(call.at);
      row.model = text4(call.model);
    }
  }
  let peak = null;
  if (input.detail === "full") for (let i = 0; i < output.length; i++) {
    if (output[i] > (peak?.outputPerSec ?? 0) * 10) peak = { outputPerSec: output[i] / 10, at: iso3(start + i * BUCKET) };
  }
  const result = {
    generatedAt: iso3(now),
    bucketMs: BUCKET,
    start: iso3(start),
    output,
    arrivalOutput: input.detail === "full" ? arrivalOutput : void 0,
    input: read,
    calls,
    now: { outputPerSec: nowOutput / 60, inputPerSec: nowInput / 60, callsPerMin: nowCalls },
    peak,
    agents: [...rows.values()].sort((a, b) => b.outputPerSec - a.outputPerSec || b.lastCallAt.localeCompare(a.lastCallAt) || a.sessionId.localeCompare(b.sessionId)).slice(0, 12),
    today
  };
  while (result.agents.length && Buffer.byteLength(JSON.stringify(result)) >= 11900) result.agents.pop();
  return result;
}
export {
  TokenStore,
  buildTokenLive
};
