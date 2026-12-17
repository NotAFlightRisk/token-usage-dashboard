import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { beforeAll, expect, it } from 'vitest';

process.env.AIUSAGE_DB = join(mkdtempSync(join(tmpdir(), 'aiusage-')), 'usage.db');

let filtersFrom: typeof import('../src/lib/server/request').filtersFrom;

beforeAll(async () => {
  ({ filtersFrom } = await import('../src/lib/server/request'));
});

/** Builds the query the way the page does: one parameter per value */
const url = (filters: Record<string, string[]>) => {
  const params = new URLSearchParams({ range: '30d' });
  for (const [name, values] of Object.entries(filters)) {
    for (const value of values) params.append(name, value);
  }
  return new URL(`http://localhost/api/usage?${params}`);
};

it('keeps a project path with a comma in it whole', () => {
  const filters = filtersFrom(url({ projects: ['~/clients/acme, inc', '/work/one'] }));
  expect(filters.projects).toEqual(['~/clients/acme, inc', '/work/one']);
});

it('reads every filter list the same way', () => {
  const filters = filtersFrom(
    url({ tools: ['claude-code', 'codex'], models: ['a,b'], projects: ['/work/one'] })
  );
  expect(filters.tools).toEqual(['claude-code', 'codex']);
  expect(filters.models).toEqual(['a,b']);
  expect(filters.projects).toEqual(['/work/one']);
});

it('lets the unknown (empty) project be picked', () => {
  expect(filtersFrom(url({ projects: [''] })).projects).toEqual(['']);
  expect(filtersFrom(url({ projects: ['', '/work/one'] })).projects).toEqual(['', '/work/one']);
});

it('means no filter when a list is absent, and drops empty tools and models', () => {
  const filters = filtersFrom(url({ tools: [''], models: [''] }));
  expect(filters).toMatchObject({ tools: [], models: [], projects: [] });
});

it('caps each list at 200 values', () => {
  const many = Array.from({ length: 250 }, (_, i) => `/work/${i}`);
  expect(filtersFrom(url({ projects: many })).projects).toHaveLength(200);
});
