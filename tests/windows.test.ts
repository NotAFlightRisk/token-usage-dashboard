import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

let handle: DatabaseSync;
let refreshClaudeWindows: typeof import('../src/lib/server/windows').refreshClaudeWindows;

const answer = (status: number, body: object = {}) =>
  vi.fn(async () => Response.json(body, { status }));

const ids = () =>
  (handle.prepare('select id from windows order by id').all() as { id: string }[]).map(
    (row) => row.id
  );

beforeEach(async () => {
  const dir = mkdtempSync(join(tmpdir(), 'aiusage-'));
  writeFileSync(join(dir, '.credentials.json'), '{"claudeAiOauth":{"accessToken":"t"}}');
  process.env.AIUSAGE_DB = join(dir, 'usage.db');
  process.env.AIUSAGE_CLAUDE_DIR = dir;
  vi.resetModules();
  ({ refreshClaudeWindows } = await import('../src/lib/server/windows'));
  handle = (await import('../src/lib/server/db')).db();
  handle.exec(`
    insert into windows (id, tool, label, used_percent, seen_at) values
      ('claude-five_hour', 'claude-code', 'Claude 5-hour', 3, 1),
      ('codex-primary', 'codex', 'Codex 5-hour', 0, 1);
  `);
});

afterEach(() => vi.unstubAllGlobals());

it('drops the Claude windows a good read leaves out', async () => {
  vi.stubGlobal('fetch', answer(200, { five_hour: null, seven_day: { utilization: 43 } }));
  await refreshClaudeWindows();
  expect(ids()).toEqual(['claude-seven_day', 'codex-primary']);
});

it('keeps the last good read when the check fails', async () => {
  vi.stubGlobal('fetch', answer(500));
  await refreshClaudeWindows();
  expect(ids()).toEqual(['claude-five_hour', 'codex-primary']);
});

it('drops every Claude window once the check is turned off', async () => {
  (await import('../src/lib/server/settings')).saveSettings({ claudeWindows: false });
  await refreshClaudeWindows();
  expect(ids()).toEqual(['codex-primary']);
});

it('lets a forced check skip the ten minute wait', async () => {
  const fetch = answer(200, { seven_day: { utilization: 43 } });
  vi.stubGlobal('fetch', fetch);
  await refreshClaudeWindows();
  await refreshClaudeWindows();
  await refreshClaudeWindows(true);
  expect(fetch).toHaveBeenCalledTimes(2);
});

it('holds the half hour after a 429, even when forced', async () => {
  const fetch = answer(429);
  vi.stubGlobal('fetch', fetch);
  await refreshClaudeWindows(true);
  await refreshClaudeWindows(true);
  expect(fetch).toHaveBeenCalledTimes(1);
});
