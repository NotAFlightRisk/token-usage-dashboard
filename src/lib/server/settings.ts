import { readMeta, writeMeta } from './db';
import { SCAN_INTERVALS } from '../intervals';
import type { Rate } from '../pricing';
import { RANGES } from '../range';
import { THEMES, type Theme } from '../themes';

export type Settings = {
  theme: Theme;
  range: string;
  metric: 'tokens' | 'cost';
  scanIntervalSec: number;
  claudeWindows: boolean;
  prices: Record<string, Rate>;
  hiddenColumns: string[];
};

const DEFAULTS: Settings = {
  theme: 'auto',
  range: '30d',
  metric: 'tokens',
  scanIntervalSec: 120,
  claudeWindows: true,
  prices: {},
  hiddenColumns: []
};

type Fields = Record<string, unknown>;

const isFields = (value: unknown): value is Fields =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isAmount = (value: unknown) =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0;

const isRate = (value: unknown) =>
  isFields(value) && [value.input, value.output, value.cacheRead, value.cacheWrite].every(isAmount);

const VALID: Record<keyof Settings, (value: unknown) => boolean> = {
  theme: (value) => THEMES.some((theme) => theme.id === value),
  range: (value) => RANGES.some((range) => range.id === value),
  metric: (value) => value === 'tokens' || value === 'cost',
  scanIntervalSec: (value) => SCAN_INTERVALS.some((interval) => interval.seconds === value),
  claudeWindows: (value) => typeof value === 'boolean',
  prices: (value) => isFields(value) && Object.values(value).every(isRate),
  hiddenColumns: (value) =>
    Array.isArray(value) && value.every((column) => typeof column === 'string')
};

const known = (key: string): key is keyof Settings => Object.hasOwn(VALID, key);

/** Only the settings we know, holding values we'd actually keep */
const sift = (input: unknown): Partial<Settings> =>
  isFields(input)
    ? Object.fromEntries(
        Object.entries(input).filter(([key, value]) => known(key) && VALID[key](value))
      )
    : {};

/** The patch as sent, or null if any of it is junk */
export function checkPatch(input: unknown): Partial<Settings> | null {
  if (!isFields(input)) return null;
  const patch = sift(input);
  return Object.keys(patch).length === Object.keys(input).length ? patch : null;
}

let cached: Settings | null = null;

export function settings(): Settings {
  if (cached) return cached;
  let stored: unknown = {};
  try {
    stored = JSON.parse(readMeta('settings') ?? '{}');
  } catch {
    stored = {};
  }
  cached = { ...DEFAULTS, ...sift(stored) };
  return cached;
}

export function saveSettings(patch: Partial<Settings>): Settings {
  const next = { ...settings(), ...patch };
  writeMeta('settings', JSON.stringify(next));
  cached = next;
  return next;
}

export const priceOverrides = (): Record<string, Rate> => settings().prices;
