/**
 * dsh-session-usage — Host half.
 *
 * Registers one same-origin JSON route:
 *   GET /api/dsh-session-usage/query?from=YYYY-MM-DD&to=YYYY-MM-DD&merge=1
 * The data is computed straight from the session logs under $DSH_HOME/sessions.
 */
import { createUsageService } from './lib/usage.js';

export const inject = ['webServer'];

const ROUTE_PATH = '/api/dsh-session-usage/query';

function sendJson(res, status, value) {
  const body = JSON.stringify(value);
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'content-length': Buffer.byteLength(body),
    'cache-control': 'no-store',
  });
  res.end(body);
}

export function apply(ctx) {
  const service = createUsageService();

  ctx.effect(
    () =>
      ctx.webServer.register({
        kind: 'exact',
        path: ROUTE_PATH,
        handler: async (req, res) => {
          try {
            if (req.method !== 'GET' && req.method !== 'HEAD') {
              res.writeHead(405, { allow: 'GET, HEAD', 'content-type': 'application/json; charset=utf-8' });
              res.end(JSON.stringify({ ok: false, error: 'method-not-allowed' }));
              return;
            }
            const url = new URL(req.url ?? '/', 'http://localhost');
            const from = url.searchParams.get('from') ?? undefined;
            const to = url.searchParams.get('to') ?? undefined;
            if (from !== undefined && !/^\d{4}-\d{2}-\d{2}$/.test(from)) {
              sendJson(res, 400, { ok: false, error: 'bad-from' });
              return;
            }
            if (to !== undefined && !/^\d{4}-\d{2}-\d{2}$/.test(to)) {
              sendJson(res, 400, { ok: false, error: 'bad-to' });
              return;
            }
            const value = await service.query({
              from,
              to,
              merge: url.searchParams.get('merge') !== '0',
              granularity: url.searchParams.get('gran') ?? undefined,
            });
            if (req.method === 'HEAD') {
              res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
              res.end();
              return;
            }
            sendJson(res, 200, value);
          } catch (error) {
            sendJson(res, 500, { ok: false, error: String(error?.message ?? error) });
          }
        },
      }),
    'dsh-session-usage: query route',
  );
}
