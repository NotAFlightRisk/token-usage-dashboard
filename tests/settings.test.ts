import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { beforeEach, expect, it, vi } from 'vitest';

let lib: typeof import('../src/lib/server/settings');

const rate = { input: 3, output: 15, cacheRead: 0.3, cacheWrite: 3.75 };

beforeEach(async () => {
  process.env.AIUSAGE_DB = join(mkdtempSync(join(tmpdir(), 'aiusage-')), 'usage.db');
  vi.resetModules();
  lib = await import('../src/lib/server/settings');
});

it('keeps a patch of known settings with good values', () => {
  const patch = { scanIntervalSec: 600, theme: 'nord', prices: { mine: rate }, hiddenColumns: [] };
  expect(lib.checkPatch(patch)).toEqual(patch);
});

it('refuses a scan interval that is not one of the options', () => {
  expect(lib.checkPatch({ scanIntervalSec: 'x' })).toBeNull();
  expect(lib.checkPatch({ scanIntervalSec: 1 })).toBeNull();
});

it('refuses a body that is not an object', () => {
  for (const body of [null, [], 'nord', 600]) expect(lib.checkPatch(body)).toBeNull();
});

it('refuses an unknown key, even next to good ones', () => {
  expect(lib.checkPatch({ theme: 'nord', admin: true })).toBeNull();
  expect(lib.checkPatch({ theme: 'nord', toString: 'sneaky' })).toBeNull();
});

it('refuses a price that is negative or missing a part', () => {
  expect(lib.checkPatch({ prices: { mine: { ...rate, output: -1 } } })).toBeNull();
  expect(lib.checkPatch({ prices: { mine: { input: 3, output: 15 } } })).toBeNull();
});

it('drops a bad value that was already saved, and keeps the rest', async () => {
  const { writeMeta } = await import('../src/lib/server/db');
  writeMeta('settings', JSON.stringify({ scanIntervalSec: 'x', theme: 'nord' }));
  expect(lib.settings()).toMatchObject({ scanIntervalSec: 120, theme: 'nord' });
});

it('answers junk with a 400 and saves none of it', async () => {
  const { POST } = await import('../src/routes/api/settings/+server');
  const request = new Request('http://localhost/api/settings', { method: 'POST', body: 'null' });
  await expect(POST({ request } as never)).rejects.toMatchObject({ status: 400 });
  expect(lib.settings().scanIntervalSec).toBe(120);
});
