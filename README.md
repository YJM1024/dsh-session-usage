# dsh-session-usage

A DeepSeek Harness (DSH) plugin that answers one question: **for a date range, how many tokens and how much estimated cost did each session consume?**

It adds a "会话用量 / Session usage" entry to the left sidebar (next to Context Insights). Pick a range (today, yesterday, last 7 days, last 30 days, or custom start/end dates), and the page lists every session with its billed tokens, estimated cost, request count, and share of the range. Sub-agent sessions can be expanded under their root session or listed separately.

## Features

- Date-range filter with presets plus a custom start/end (a single day is supported; the trend chart then switches to hourly).
- KPI cards: billed tokens, estimated cost (USD and CNY), sessions, requests.
- Trend chart: Token and cost are independent checkboxes and can be shown together; granularity can be minute, hour, day or week; every bar carries its value label.
- Session list: search, sort by tokens / cost / recent activity, share bars, expandable sub-sessions.
- CSV export of the current view (roots and sub-sessions).
- Chinese and English UI.

## Scope and method

- **Data source:** DSH session logs under `$DSH_HOME/sessions/*/*/session.*.jsonl(.zstd)`. The plugin reads the `usage` of each `assistant/message` event, attributed to the day/hour of the request start (`step/start`, falling back to the message time), in the machine's local time zone.
- **Billed tokens:** uncached input + cache read + cache write + output.
- **Cost:** estimated from the models.dev price list. The price list is fetched from `https://models.dev/api.json`, cached at `$DSH_HOME/storages/session-usage/price-book.v1.json`, and refreshed after 7 days. DeepSeek prices are doubled during Beijing-time peak hours (Monday–Friday 09:00–12:00 and 14:00–18:00). Costs are estimates, not billing records. If the price list is unavailable, cost shows as empty; if the local `dsh-context` plugin already cached a price list, it is used as a read-only fallback.
- **Sessions:** by default (合并子 Agent / Merge sub-agents on), a root session's numbers include all sub-agent sessions that descend from it, and the sub-sessions are listed when the row is expanded. Turning the switch off lists every session on its own.
- **Cache:** per-file day/hour ledgers are kept at `$DSH_HOME/storages/session-usage/index.v1.json`, keyed by file mtime and size. Deleting the cache is safe; the next query rebuilds what it needs from the logs. The log is the only source of truth.
- 400-day history limit in the daily ledgers, matching the session log retention this plugin assumes.

## Install

From the DeepSeek Harness Web UI: **Plugins → Add plugin**, choose this package's directory (or a packed `.tgz`), then enable it.

From a checkout with the DSH CLI:

```sh
dsh plugin add /absolute/path/to/dsh-session-usage
```

After installation the profile recomposes; open **会话用量 / Session usage** from the sidebar panel list. If a client bundle update is not picked up, refresh the page. The first query for a long range reads more session logs and can take a few seconds; later queries are served from the cache.

## Notes and limitations

- The UI currently has no archived-sessions filter; all sessions found in the logs are counted.
- Cost coverage is shown as a warning when a model is missing from the price list.
- The plugin route is `GET /api/dsh-session-usage/query?from=YYYY-MM-DD&to=YYYY-MM-DD&merge=1|0`, same-origin, read-only (no writes to DSH data besides its own cache).

## License

MIT
