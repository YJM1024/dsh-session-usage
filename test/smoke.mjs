// Self-contained smoke test: builds a fake DSH_HOME, folds two session logs, checks the range query.
// Run: node test/smoke.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { createUsageService } from '../lib/usage.js';

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'dsu-smoke-'));
const wsDir = path.join(root, 'sessions', '--fake-ws--');

function writeSession(folder, events) {
  const dir = path.join(wsDir, folder);
  fs.mkdirSync(dir, { recursive: true });
  const raw = events.map((e) => JSON.stringify(e)).join('\n') + '\n';
  fs.writeFileSync(path.join(dir, 'session.v4.jsonl.zstd'), zlib.zstdCompressSync(Buffer.from(raw, 'utf8')));
}

const t1 = new Date(2026, 0, 5, 10, 0, 0).getTime(); // local 10:00
const t2 = new Date(2026, 0, 5, 11, 0, 0).getTime(); // local 11:00
const usage = { inputTokens: 100, cacheReadTokens: 200, cacheWriteTokens: 10, outputTokens: 50 };

writeSession('session-root-a', [
  { type: 'session', version: 4, id: 'session-root-a', createdAt: t1, cwd: 'E:\\fake\\ws' },
  { type: 'session/title', seq: 0, time: t1, data: { title: 'Root session' } },
  { type: 'step/start', seq: 1, time: t1, data: { turn: 1, step: 1 } },
  { type: 'request/header', seq: 2, time: t1, data: { header: { config: { provider: 'deepseek-account', model: 'deepseek-flash' } } } },
  { type: 'assistant/message', seq: 3, time: t1 + 1000, data: { turn: 1, step: 1, usage } },
  { type: 'step/end', seq: 4, time: t1 + 1000, data: {} },
]);

writeSession('child-b', [
  { type: 'session', version: 4, id: 'child-b', createdAt: t2, cwd: 'E:\\fake\\ws', parentSession: 'session-root-a', origin: 'subagent' },
  { type: 'subagent/descriptor', seq: 0, time: t2, data: { label: 'child task' } },
  { type: 'step/start', seq: 1, time: t2, data: { turn: 1, step: 1 } },
  { type: 'request/header', seq: 2, time: t2, data: { header: { config: { provider: 'deepseek-account', model: 'deepseek-flash' } } } },
  { type: 'assistant/message', seq: 3, time: t2 + 1000, data: { turn: 1, step: 1, usage } },
  { type: 'step/end', seq: 4, time: t2 + 1000, data: {} },
]);

const priceFile = path.join(root, 'price.json');
fs.writeFileSync(
  priceFile,
  JSON.stringify({
    format: 1,
    fetchedAt: Date.now(),
    source: { deepseek: { models: { 'deepseek-flash': { cost: { input: 0.15, output: 0.6, cache_read: 0.003, cache_write: 0.15 } } } } },
  })
);

const svc = createUsageService({ dshHome: root, priceFile, seedPriceFiles: [] });

const day = await svc.query({ from: '2026-01-05', to: '2026-01-05', merge: true });
assert.equal(day.totals.tokens, 720, 'two requests of 360 tokens each');
assert.equal(day.totals.requests, 2);
assert.equal(day.totals.sessions, 1, 'child merged into root');
assert.equal(day.sessions[0].title, 'Root session');
assert.equal(day.sessions[0].children.length, 1);
assert.equal(day.sessions[0].children[0].title, 'child task');
// 10:00 and 11:00 local are inside the DeepSeek peak window, so the price doubles.
const base = (100 * 0.15 + 200 * 0.003 + 10 * 0.15 + 50 * 0.6) / 1e6;
assert.ok(Math.abs(day.totals.costUsd - base * 2 * 2) < 1e-12, 'peak-doubled cost');
assert.equal(day.hours.find((h) => h.hour === 10).tokens, 360);
assert.equal(day.hours.find((h) => h.hour === 11).tokens, 360);
assert.equal(day.granularity, 'hour');
assert.equal(day.buckets.length, 24);
assert.equal(day.buckets[10].tokens, 360);

const minute = await svc.query({ from: '2026-01-05', to: '2026-01-05', merge: true, granularity: 'minute' });
assert.equal(minute.buckets.length, 2, 'two active minute buckets');
assert.deepEqual(minute.buckets.map((b) => b.label), ['10:00', '11:00']);

const weekly = await svc.query({ from: '2026-01-01', to: '2026-01-11', merge: true, granularity: 'week' });
assert.equal(weekly.totals.tokens, 720);
assert.ok(weekly.buckets.length >= 2, 'two calendar weeks');

const split = await svc.query({ from: '2026-01-05', to: '2026-01-05', merge: false });
assert.equal(split.totals.sessions, 2);
assert.equal(split.totals.tokens, 720);

const range = await svc.query({ from: '2026-01-01', to: '2026-01-07', merge: true });
assert.equal(range.totals.tokens, 720);
assert.equal(range.days.length, 7);
assert.equal(range.days.find((d) => d.date === '2026-01-05').tokens, 720);
assert.equal(range.hours, null);

const empty = await svc.query({ from: '2026-02-01', to: '2026-02-02', merge: true });
assert.equal(empty.totals.tokens, 0);
assert.equal(empty.sessions.length, 0);

fs.rmSync(root, { recursive: true, force: true });
console.log('smoke test passed');
