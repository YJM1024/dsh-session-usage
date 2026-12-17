/**
 * dsh-session-usage — host data layer.
 *
 * Reads DSH session logs (session.*.jsonl(.zstd)) straight from $DSH_HOME/sessions,
 * keeps a per-file day/hour usage ledger in $DSH_HOME/storages/session-usage/index.v1.json,
 * and aggregates a date range into per-session tokens + estimated cost.
 *
 * The log is the source of truth; the cache is only an acceleration and can be deleted
 * at any time. Nothing here depends on other plugins.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';

export const CACHE_VERSION = 2;
export const PRICE_BOOK_URL = 'https://models.dev/api.json';

const PROVIDER_ALIAS = {
  'deepseek-official': 'deepseek',
  'deepseek-account': 'deepseek',
  'kimi-coding': 'moonshotai',
  'minimax-cn': 'minimax',
  'zai-coding-cn': 'zhipuai',
  claude: 'anthropic',
  codex: 'openai',
  fireworks: 'fireworks-ai',
  together: 'togetherai',
  'vercel-ai-gateway': 'vercel',
  'kimi-code-plan-global': 'moonshotai',
  'kimi-code-plan-cn': 'moonshotai-cn',
  'zai-coding-plan': 'zai',
  'zhipuai-coding-plan': 'zhipuai',
  'xiaomi-token-plan-ams': 'xiaomi',
  'xiaomi-token-plan-cn': 'xiaomi',
  'xiaomi-token-plan-sgp': 'xiaomi',
  'minimax-coding-plan': 'minimax',
  'minimax-cn-coding-plan': 'minimax-cn',
};

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function normalizeId(id) {
  return String(id ?? '').replace(/^session-/, '');
}

export function dayKey(ts) {
  const d = new Date(ts);
  const y = d.getFullYear();
  if (!Number.isFinite(y) || y < 1970 || y > 9999) return null;
  return `${String(y).padStart(4, '0')}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function hourOf(ts) {
  return new Date(ts).getHours();
}

export function dayStartMs(date) {
  const m = DATE_RE.exec(date ?? '');
  if (!m) return null;
  const [y, mo, d] = date.split('-').map(Number);
  const dt = new Date(y, mo - 1, d);
  if (dt.getFullYear() !== y || dt.getMonth() !== mo - 1 || dt.getDate() !== d) return null;
  dt.setHours(0, 0, 0, 0);
  return dt.getTime();
}

export function addDays(date, n) {
  const ms = dayStartMs(date);
  if (ms === null) return date;
  const d = new Date(ms);
  d.setDate(d.getDate() + n);
  return dayKey(d.getTime());
}

export function isBeijingPeak(ts) {
  const d = new Date(ts + 288e5);
  const day = d.getUTCDay();
  if (day === 0 || day === 6) return false;
  const h = d.getUTCHours();
  return (h >= 9 && h < 12) || (h >= 14 && h < 18);
}

function isDeepseek(provider) {
  return (PROVIDER_ALIAS[provider] ?? provider) === 'deepseek';
}

function numOrNull(v) {
  if (typeof v === 'number') return Number.isFinite(v) ? Math.max(0, Math.round(v)) : null;
  if (typeof v === 'string' && v.trim() !== '') {
    const n = Number(v);
    if (Number.isFinite(n)) return Math.max(0, Math.round(n));
  }
  return null;
}

/** Deep-merge a usage ledger {provider:{model:{peak|off:{uncached,cacheRead,cacheWrite,output}}}}. */
export function addUsageMap(target, src) {
  if (!src) return target;
  for (const [provider, models] of Object.entries(src)) {
    if (!models || typeof models !== 'object') continue;
    const tp = (target[provider] ??= {});
    for (const [model, slots] of Object.entries(models)) {
      if (!slots || typeof slots !== 'object') continue;
      const tm = (tp[model] ??= {});
      for (const [slot, u] of Object.entries(slots)) {
        if (!u || typeof u !== 'object') continue;
        const tu = (tm[slot] ??= { uncached: 0, cacheRead: 0, cacheWrite: 0, output: 0 });
        tu.uncached += u.uncached ?? 0;
        tu.cacheRead += u.cacheRead ?? 0;
        tu.cacheWrite += u.cacheWrite ?? 0;
        tu.output += u.output ?? 0;
      }
    }
  }
  return target;
}

function firstUserText(t) {
  try {
    const d = t.data;
    const content = d?.content ?? d?.message?.content;
    if (typeof content === 'string') return content.replace(/\s+/g, ' ').trim().slice(0, 80);
    if (Array.isArray(content)) {
      for (const block of content) {
        if (typeof block === 'string') return block.replace(/\s+/g, ' ').trim().slice(0, 80);
        if (block && typeof block.text === 'string') return block.text.replace(/\s+/g, ' ').trim().slice(0, 80);
      }
    }
  } catch {}
  return undefined;
}

/**
 * Fold one session log into a compact ledger:
 * days[date] = { tokens, requests, last, u, h: { hour: { t, r, u } } }
 */
export function parseSessionText(raw, fallbackId) {
  const days = {};
  let header = null;
  let model;
  let provider;
  let stepStart;
  let title;
  let label;
  let firstUser;

  const day = (date) => (days[date] ??= { tokens: 0, requests: 0, last: 0, u: null, h: {}, m: {} });

  for (const line of raw.split('\n')) {
    if (!line) continue;
    let t;
    try {
      t = JSON.parse(line);
    } catch {
      continue;
    }
    switch (t.type) {
      case 'session':
        header = t;
        break;
      case 'request/header': {
        const cfg = t.data?.header?.config;
        if (typeof cfg?.model === 'string') model = cfg.model;
        if (typeof cfg?.provider === 'string') provider = cfg.provider;
        break;
      }
      case 'step/start':
        stepStart = t.time;
        break;
      case 'step/end':
        stepStart = undefined;
        break;
      case 'session/title': {
        const s = t.data?.title ?? t.data?.text;
        if (typeof s === 'string' && s.trim() !== '') title = s;
        break;
      }
      case 'subagent/descriptor':
        if (typeof t.data?.label === 'string' && t.data.label.trim() !== '') label = t.data.label;
        break;
      case 'session/end-seed':
        if (t.data?.inherited === true) {
          for (const k of Object.keys(days)) delete days[k];
          model = undefined;
          provider = undefined;
          stepStart = undefined;
        }
        break;
      case 'user/message':
        if (firstUser === undefined) firstUser = firstUserText(t);
        break;
      case 'assistant/message': {
        const tt = stepStart ?? t.time;
        const dk = dayKey(tt);
        if (dk === null) break;
        const d = day(dk);
        d.requests += 1;
        d.last = Math.max(d.last, t.time ?? tt);
        const u = t.data?.usage;
        if (!u) break;
        const vals = [numOrNull(u.inputTokens), numOrNull(u.cacheReadTokens), numOrNull(u.cacheWriteTokens), numOrNull(u.outputTokens)];
        if (vals.every((v) => v === null)) break;
        const [uncached, cacheRead, cacheWrite, output] = vals.map((v) => v ?? 0);
        const tokens = uncached + cacheRead + cacheWrite + output;
        d.tokens += tokens;
        const h = hourOf(tt);
        const hd = (d.h[h] ??= { t: 0, r: 0, u: null });
        hd.t += tokens;
        hd.r += 1;
        const minuteOfDay = h * 60 + new Date(tt).getMinutes();
        const md = ((d.m ??= {})[minuteOfDay] ??= { t: 0, r: 0, u: null });
        md.t += tokens;
        md.r += 1;
        if (model !== undefined) {
          const slot = isDeepseek(provider ?? '') && !isBeijingPeak(tt) ? 'off' : 'peak';
          const add = {
            [provider ?? '']: { [model]: { [slot]: { uncached, cacheRead, cacheWrite, output } } },
          };
          addUsageMap((d.u ??= {}), add);
          addUsageMap((hd.u ??= {}), add);
          addUsageMap((md.u ??= {}), add);
        }
        break;
      }
      default:
        break;
    }
  }

  return {
    id: normalizeId(header?.id ?? fallbackId),
    title: title ?? firstUser,
    cwd: header?.cwd,
    parent: header?.parentSession ? normalizeId(header.parentSession) : undefined,
    origin: header?.origin,
    label,
    createdAt: header?.createdAt,
    days,
  };
}

export function parseSessionFile(file, fallbackId) {
  const buf = fs.readFileSync(file);
  const raw = file.endsWith('.zstd') ? zlib.zstdDecompressSync(buf).toString('utf8') : buf.toString('utf8');
  return parseSessionText(raw, fallbackId);
}

function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
}

function writeJsonAtomic(file, value) {
  try {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const tmp = `${file}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(value));
    fs.renameSync(tmp, file);
  } catch {}
}

export function normalizeModelsDev(api) {
  const source = {};
  for (const [pid, prov] of Object.entries(api ?? {})) {
    if (!prov || typeof prov !== 'object' || !prov.models || typeof prov.models !== 'object') continue;
    const models = {};
    for (const [mid, m] of Object.entries(prov.models)) {
      if (!m || typeof m !== 'object') continue;
      const cost = m.cost;
      if (!cost || typeof cost !== 'object') continue;
      const canon = m.canonical_model_id ?? (typeof m.id === 'string' && m.id.includes('/') ? m.id : undefined);
      models[mid] = canon === undefined ? { cost } : { cost, canonical_model_id: canon };
    }
    if (Object.keys(models).length > 0) source[pid] = { models };
  }
  return source;
}

function costRate(cost) {
  if (!cost || typeof cost !== 'object') return null;
  const rateNum = (v) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : null);
  const input = rateNum(cost.input);
  const output = rateNum(cost.output);
  if (input === null || output === null) return null;
  return {
    miss: input,
    out: output,
    hit: rateNum(cost.cache_read) ?? input,
    write: rateNum(cost.cache_write) ?? input,
  };
}

export function createUsageService(options = {}) {
  const dshHome = options.dshHome ?? process.env.DSH_HOME ?? path.join(os.homedir(), '.dsh');
  const sessionsDir = path.join(dshHome, 'sessions');
  const storageDir = path.join(dshHome, 'storages', 'session-usage');
  const cacheFile = options.cacheFile ?? path.join(storageDir, 'index.v1.json');
  const priceFile = options.priceFile ?? path.join(storageDir, 'price-book.v1.json');
  const seedPriceFiles = options.seedPriceFiles ?? [
    path.join(dshHome, 'storages', 'dsh-context', 'price-book.v1.json'),
  ];

  let book; // undefined = not loaded; null = unavailable
  let pricePromise = null;

  function sourceFromApi(api) {
    // models.dev/api.json is a provider map. Accept both raw and pre-distilled books.
    const raw = api && typeof api === 'object' && api.providers && typeof api.providers === 'object' ? api.providers : api;
    if (raw && typeof raw === 'object') {
      for (const v of Object.values(raw)) {
        if (v && typeof v === 'object' && v.models && typeof v.models === 'object') {
          return normalizeModelsDev(raw);
        }
      }
    }
    return {};
  }

  async function ensurePriceBook() {
    if (book !== undefined) return book;
    if (pricePromise) return pricePromise;
    pricePromise = (async () => {
      let cached = readJson(priceFile);
      let cachedSource = cached?.source;
      if (cachedSource && !Object.values(cachedSource).some((p) => p?.models)) cachedSource = undefined;
      if (cachedSource) {
        book = { source: cachedSource, fetchedAt: cached?.fetchedAt ?? 0, origin: 'cache' };
        if (Date.now() - (cached?.fetchedAt ?? 0) < 7 * 86400000) return book;
      }
      try {
        const res = await fetch(PRICE_BOOK_URL, {
          headers: { accept: 'application/json' },
          signal: AbortSignal.timeout(8000),
        });
        if (res.ok) {
          const api = await res.json();
          const source = sourceFromApi(api);
          if (Object.keys(source).length > 0) {
            const out = { format: 1, fetchedAt: Date.now(), source };
            writeJsonAtomic(priceFile, out);
            book = { source, fetchedAt: out.fetchedAt, origin: 'network' };
            return book;
          }
        }
      } catch {}
      if (!book) {
        for (const seed of seedPriceFiles) {
          const j = readJson(seed);
          if (j?.source && Object.keys(j.source).length > 0) {
            book = { source: j.source, fetchedAt: j.fetchedAt ?? 0, origin: path.basename(path.dirname(seed)) };
            break;
          }
        }
      }
      if (book === undefined) book = null;
      return book;
    })();
    try {
      return await pricePromise;
    } finally {
      pricePromise = null;
    }
  }

  function rateFor(provider, model) {
    if (!book || !provider || !model) return null;
    const src = book.source;
    const aliased = PROVIDER_ALIAS[provider] ?? provider;
    for (const key of [aliased, provider]) {
      const models = src?.[key]?.models;
      if (!models) continue;
      const direct = models[model];
      if (direct?.cost) return costRate(direct.cost);
      const tail = model.includes('/') ? model.split('/').pop() : model;
      for (const m of Object.values(models)) {
        if (m?.canonical_model_id && (m.canonical_model_id === model || m.canonical_model_id.split('/').pop() === tail)) {
          const r = costRate(m.cost);
          if (r) return r;
        }
      }
    }
    const matches = [];
    for (const prov of Object.values(src ?? {})) {
      for (const [mid, m] of Object.entries(prov?.models ?? {})) {
        if (mid === model || (m?.canonical_model_id && m.canonical_model_id.split('/').pop() === model)) {
          const r = costRate(m?.cost);
          if (r) matches.push(r);
        }
      }
    }
    return matches.length === 1 ? matches[0] : null;
  }

  function unpricedModels(usage) {
    const out = new Set();
    for (const [provider, models] of Object.entries(usage ?? {})) {
      for (const model of Object.keys(models ?? {})) {
        if (!rateFor(provider, model)) out.add(`${provider}/${model}`);
      }
    }
    return [...out];
  }

  /** Convert a usage ledger into USD using the loaded price book (deepseek peak = 2x). */
  function costOf(usage) {
    if (!usage) return { usd: null, priced: false };
    let total = 0;
    let priced = false;
    for (const [provider, models] of Object.entries(usage)) {
      const deepseek = isDeepseek(provider);
      for (const [model, slots] of Object.entries(models ?? {})) {
        const rate = rateFor(provider, model);
        if (!rate) continue;
        for (const slot of ['peak', 'off']) {
          const u = slots?.[slot];
          if (!u) continue;
          const base =
            (u.cacheRead * rate.hit + u.uncached * rate.miss + u.cacheWrite * rate.write + u.output * rate.out) / 1e6;
          total += deepseek && slot === 'peak' ? base * 2 : base;
          priced = true;
        }
      }
    }
    return priced ? { usd: total, priced } : { usd: null, priced: false };
  }

  // ---------------- index cache ----------------
  let index = readIndex();

  function readIndex() {
    const j = readJson(cacheFile);
    if (j && j.version === CACHE_VERSION && j.entries && typeof j.entries === 'object') return j;
    return { version: CACHE_VERSION, entries: {} };
  }

  function saveIndex() {
    writeJsonAtomic(cacheFile, index);
  }

  function listSessionFiles() {
    const out = [];
    let workspaces;
    try {
      workspaces = fs.readdirSync(sessionsDir, { withFileTypes: true });
    } catch {
      return out;
    }
    for (const ws of workspaces) {
      if (!ws.isDirectory()) continue;
      const wsPath = path.join(sessionsDir, ws.name);
      let sessionDirs;
      try {
        sessionDirs = fs.readdirSync(wsPath, { withFileTypes: true });
      } catch {
        continue;
      }
      for (const s of sessionDirs) {
        if (!s.isDirectory()) continue;
        const sPath = path.join(wsPath, s.name);
        let files;
        try {
          files = fs.readdirSync(sPath, { withFileTypes: true });
        } catch {
          continue;
        }
        for (const f of files) {
          if (!f.isFile()) continue;
          if (!/^session\..*\.jsonl(\.zstd)?$/.test(f.name)) continue;
          const file = path.join(sPath, f.name);
          let stat;
          try {
            stat = fs.statSync(file);
          } catch {
            continue;
          }
          out.push({
            key: path.relative(sessionsDir, file).replaceAll('\\', '/'),
            file,
            mtime: stat.mtimeMs,
            size: stat.size,
          });
        }
      }
    }
    return out;
  }

  function parseRelevant(fromMs, toMs) {
    const files = listSessionFiles();
    const present = new Set(files.map((f) => f.key));
    for (const key of Object.keys(index.entries)) {
      if (!present.has(key)) delete index.entries[key];
    }
    const queue = files.filter((f) => {
      const cached = index.entries[f.key];
      if (cached && cached.mtime === f.mtime && cached.size === f.size) return false;
      // A session that produced usage on/after `from` has been written on/after `from`.
      return f.mtime >= fromMs - 60000;
    });
    return { files, queue };
  }

  async function refreshIndex(from, to, onProgress) {
    const fromMs = dayStartMs(from);
    const toMs = dayStartMs(to) + 86400000;
    if (fromMs === null || toMs === null) return { scanned: 0, parsed: 0, errors: [] };
    const { queue } = parseRelevant(fromMs, toMs);
    let parsed = 0;
    let processed = 0;
    let dirty = false;
    const errors = [];
    for (const f of queue) {
      try {
        const entry = parseSessionFile(f.file, path.basename(path.dirname(f.file)));
        entry.mtime = f.mtime;
        entry.size = f.size;
        delete entry.error;
        index.entries[f.key] = entry;
      } catch (error) {
        index.entries[f.key] = {
          mtime: f.mtime,
          size: f.size,
          id: normalizeId(path.basename(path.dirname(f.file))),
          days: {},
          error: String(error?.message ?? error),
        };
        errors.push({ file: f.key, error: String(error?.message ?? error) });
      }
      parsed++;
      processed++;
      dirty = true;
      if (onProgress && processed % 4 === 0) onProgress({ parsed, total: queue.length });
      if (processed % 4 === 0) await new Promise((r) => setImmediate(r));
    }
    if (dirty) saveIndex();
    return { scanned: queue.length, parsed, errors };
  }

  function entriesInRange(from, to) {
    const list = [];
    for (const entry of Object.values(index.entries)) {
      if (!entry || entry.error) continue;
      const dates = Object.keys(entry.days ?? {});
      if (dates.some((d) => d >= from && d <= to)) list.push(entry);
    }
    return list;
  }

  function resolveRoot(entry, byId) {
    let cur = entry;
    const seen = new Set();
    while (cur && cur.origin === 'subagent' && cur.parent) {
      if (seen.has(cur.id)) break;
      seen.add(cur.id);
      const parent = byId.get(cur.parent);
      cur = parent ?? { id: cur.parent, days: {} };
    }
    return cur?.id ?? entry.id;
  }

  async function query(params = {}) {
    const started = Date.now();
    let from = params.from;
    let to = params.to;
    if (!DATE_RE.test(from ?? '')) from = params.defaultFrom ?? addDays(dayKey(Date.now()), -6);
    if (!DATE_RE.test(to ?? '')) to = dayKey(Date.now());
    if (from > to) [from, to] = [to, from];
    if (dayStartMs(from) === null || dayStartMs(to) === null) throw new Error('日期格式应为 YYYY-MM-DD');
    const merge = params.merge !== false;
    const fromMs = dayStartMs(from);
    const toMs = dayStartMs(to) + 86400000;

    const bookInfo = await ensurePriceBook();
    const scan = await refreshIndex(from, to);

    const entries = entriesInRange(from, to);
    const byId = new Map();
    for (const e of Object.values(index.entries)) {
      if (e?.id && !e.error) byId.set(e.id, e);
    }

    // aggregate one entry over the range
    function sumEntry(entry) {
      const agg = { tokens: 0, requests: 0, last: 0, usage: null, days: {} };
      for (const [date, d] of Object.entries(entry.days ?? {})) {
        if (date < from || date > to) continue;
        agg.tokens += d.tokens;
        agg.requests += d.requests;
        agg.last = Math.max(agg.last, d.last ?? 0);
        addUsageMap((agg.usage ??= {}), d.u ?? {});
        const ad = (agg.days[date] ??= { tokens: 0, requests: 0, usage: null });
        ad.tokens += d.tokens;
        ad.requests += d.requests;
        addUsageMap((ad.usage ??= {}), d.u ?? {});
      }
      return agg;
    }

    const sumById = new Map();
    for (const e of entries) sumById.set(e.id, sumEntry(e));

    // global per-day / per-hour buckets
    const dayAgg = new Map();
    const hourAgg = new Map();
    for (const e of entries) {
      for (const [date, d] of Object.entries(e.days ?? {})) {
        if (date < from || date > to) continue;
        const da = dayAgg.get(date) ?? { tokens: 0, requests: 0, usage: null };
        da.tokens += d.tokens;
        da.requests += d.requests;
        addUsageMap((da.usage ??= {}), d.u ?? {});
        dayAgg.set(date, da);
        for (const [h, hd] of Object.entries(d.h ?? {})) {
          const key = Number(h);
          const ha = hourAgg.get(key) ?? { tokens: 0, requests: 0, usage: null };
          ha.tokens += hd.t;
          ha.requests += hd.r;
          addUsageMap((ha.usage ??= {}), hd.u ?? {});
          hourAgg.set(key, ha);
        }
      }
    }

    const totalUsage = {};
    let totalTokens = 0;
    let totalRequests = 0;
    for (const e of entries) {
      const agg = sumById.get(e.id);
      totalTokens += agg.tokens;
      totalRequests += agg.requests;
      addUsageMap(totalUsage, agg.usage ?? {});
    }
    const totalCost = costOf(totalUsage);

    function displayTitle(entry) {
      return entry?.title || entry?.label || entry?.id || '未命名会话';
    }

    const rows = [];
    if (merge) {
      const roots = new Map();
      for (const e of entries) {
        const agg = sumById.get(e.id);
        const rootId = resolveRoot(e, byId);
        let r = roots.get(rootId);
        if (!r) {
          const rootEntry = byId.get(rootId);
          r = {
            id: rootId,
            rootEntry: rootEntry && rootEntry.id === e.id ? rootEntry : rootEntry,
            tokens: 0,
            requests: 0,
            last: 0,
            usage: null,
            children: [],
          };
          roots.set(rootId, r);
        }
        if (e.id === rootId) {
          r.rootEntry = e;
        }
        r.tokens += agg.tokens;
        r.requests += agg.requests;
        r.last = Math.max(r.last, agg.last);
        addUsageMap((r.usage ??= {}), agg.usage ?? {});
        if (e.id !== rootId) {
          r.children.push({
            id: e.id,
            title: e.label || e.title || e.id,
            label: e.label,
            tokens: agg.tokens,
            requests: agg.requests,
            last: agg.last,
            costUsd: costOf(agg.usage ?? {}).usd,
          });
        }
      }
      for (const r of roots.values()) {
        const rootEntry = r.rootEntry ?? byId.get(r.id);
        r.children.sort((a, b) => b.tokens - a.tokens);
        rows.push({
          id: r.id,
          title: rootEntry ? displayTitle(rootEntry) : r.id,
          workspace: workspaceOf(rootEntry?.cwd ?? r.children[0]?.cwd),
          tokens: r.tokens,
          requests: r.requests,
          lastAt: r.last,
          costUsd: costOf(r.usage ?? {}).usd,
          children: r.children.map((c) => ({ ...c, workspace: workspaceOf(byId.get(c.id)?.cwd) })),
        });
      }
    } else {
      for (const e of entries) {
        const agg = sumById.get(e.id);
        rows.push({
          id: e.id,
          title: displayTitle(e),
          workspace: workspaceOf(e.cwd),
          tokens: agg.tokens,
          requests: agg.requests,
          lastAt: agg.last,
          costUsd: costOf(agg.usage ?? {}).usd,
          children: [],
        });
      }
    }
    rows.sort((a, b) => b.tokens - a.tokens);
    for (const row of rows) {
      row.costCny = row.costUsd === null ? null : row.costUsd / 0.15;
      for (const c of row.children) c.costCny = c.costUsd === null ? null : c.costUsd / 0.15;
    }

    const dates = [];
    for (let cur = from; cur <= to; cur = addDays(cur, 1)) {
      const da = dayAgg.get(cur);
      const cost = costOf(da?.usage ?? {});
      dates.push({
        date: cur,
        tokens: da?.tokens ?? 0,
        requests: da?.requests ?? 0,
        costUsd: cost.usd,
      });
      if (dates.length > 800) break;
    }

    const hours = () => {
      const out = [];
      for (let h = 0; h < 24; h++) {
        const ha = hourAgg.get(h);
        out.push({
          hour: h,
          tokens: ha?.tokens ?? 0,
          requests: ha?.requests ?? 0,
          costUsd: costOf(ha?.usage ?? {}).usd,
        });
      }
      return out;
    };

    const unpriced = unpricedModels(totalUsage);
    const granularity = ['minute', 'hour', 'day', 'week'].includes(params.granularity)
      ? params.granularity
      : from === to
        ? 'hour'
        : 'day';
    const hourByDate = new Map();
    const minuteByDate = new Map();
    for (const e of entries) {
      for (const [date, d] of Object.entries(e.days ?? {})) {
        if (date < from || date > to) continue;
        for (const [h, hd] of Object.entries(d.h ?? {})) {
          const key = date + '|' + h;
          const cur = hourByDate.get(key) ?? { tokens: 0, requests: 0, usage: null };
          cur.tokens += hd.t;
          cur.requests += hd.r;
          addUsageMap((cur.usage ??= {}), hd.u ?? {});
          hourByDate.set(key, cur);
        }
        for (const [mini, md] of Object.entries(d.m ?? {})) {
          const key = date + '|' + mini;
          const cur = minuteByDate.get(key) ?? { tokens: 0, requests: 0, usage: null };
          cur.tokens += md.t;
          cur.requests += md.r;
          addUsageMap((cur.usage ??= {}), md.u ?? {});
          minuteByDate.set(key, cur);
        }
      }
    }
    const pad2 = (n) => String(n).padStart(2, '0');
    const hm = (minuteIndex) => pad2(Math.floor(minuteIndex / 60)) + ':' + pad2(minuteIndex % 60);
    const toBucket = (label, title, agg) => ({
      label,
      title,
      tokens: agg?.tokens ?? 0,
      requests: agg?.requests ?? 0,
      costUsd: costOf(agg?.usage ?? {}).usd,
    });
    let buckets = [];
    if (granularity === 'minute') {
      const list = [];
      for (const [key, agg] of minuteByDate) {
        if (agg.tokens <= 0 && agg.requests <= 0) continue;
        const [date, mstr] = key.split('|');
        const mi = Number(mstr);
        const label = from === to ? hm(mi) : date.slice(5) + ' ' + hm(mi);
        list.push({ sort: date + '|' + String(mi).padStart(4, '0'), label, title: date + ' ' + hm(mi), agg });
      }
      list.sort((a, b) => (a.sort < b.sort ? -1 : a.sort > b.sort ? 1 : 0));
      buckets = list.map((x) => toBucket(x.label, x.title, x.agg));
    } else if (granularity === 'hour') {
      for (let cur = from; cur <= to; cur = addDays(cur, 1)) {
        for (let h = 0; h < 24; h++) {
          const agg = hourByDate.get(cur + '|' + h);
          const label = from === to ? pad2(h) + ':00' : cur.slice(5) + ' ' + pad2(h) + ':00';
          buckets.push(toBucket(label, cur + ' ' + pad2(h) + ':00', agg));
        }
      }
    } else if (granularity === 'week') {
      const weeks = new Map();
      for (let cur = from; cur <= to; cur = addDays(cur, 1)) {
        const d = new Date(dayStartMs(cur));
        const offset = (d.getDay() + 6) % 7;
        const wkStart = addDays(cur, -offset);
        const w = weeks.get(wkStart) ?? { tokens: 0, requests: 0, usage: null };
        const agg = dayAgg.get(cur);
        if (agg) {
          w.tokens += agg.tokens;
          w.requests += agg.requests;
          addUsageMap((w.usage ??= {}), agg.usage ?? {});
        }
        weeks.set(wkStart, w);
      }
      for (const [wk, agg] of [...weeks].sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
        buckets.push(toBucket(wk.slice(5), wk + ' 周', agg));
      }
    } else {
      for (const d of dates) {
        buckets.push(
          toBucket(d.date.slice(5), d.date, { tokens: d.tokens, requests: d.requests, usage: dayAgg.get(d.date)?.usage }),
        );
      }
    }
    return {
      ok: true,
      from,
      to,
      merge,
      totals: {
        tokens: totalTokens,
        requests: totalRequests,
        sessions: rows.length,
        costUsd: totalCost.usd,
        costCny: totalCost.usd === null ? null : totalCost.usd / 0.15,
      },
      days: dates,
      hours: from === to ? hours() : null,
      granularity,
      buckets,
      sessions: rows,
      coverage: {
        parsedNow: scan.parsed,
        scanErrors: scan.errors,
        priceReady: bookInfo !== null,
        priceSource: bookInfo?.origin ?? null,
        priceFetchedAt: bookInfo?.fetchedAt ?? null,
        unpricedModels: unpriced,
      },
      generatedAt: Date.now(),
      durationMs: Date.now() - started,
    };
  }

  function workspaceOf(cwd) {
    if (typeof cwd !== 'string' || cwd === '') return '';
    return cwd.replace(/\//g, '\\').split('\\').filter(Boolean).pop() ?? '';
  }

  return { query, ensurePriceBook, rateFor, costOf, dayStartMs };
}
