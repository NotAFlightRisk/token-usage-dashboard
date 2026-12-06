import { describe, expect, it } from 'vitest';
import { previousRange, resolveRange } from '../src/lib/range';

const now = new Date(2026, 8, 9, 14, 30).getTime();

describe('ranges', () => {
  it('starts a multi-day range at midnight, so the daily chart and the totals agree', () => {
    const { from } = resolveRange('7d', now);
    const start = new Date(from);

    expect(start.getHours()).toBe(0);
    expect(start.getDate()).toBe(3);
  });

  it('counts today as one of the days', () => {
    expect(new Date(resolveRange('today', now).from).getDate()).toBe(9);
  });

  it('reaches back to nothing for all time', () => {
    expect(resolveRange('all', now).from).toBe(0);
  });

  it('falls back to a sensible default for a range it does not know', () => {
    expect(resolveRange('last-tuesday', now).range).toBe('30d');
  });
});

describe('the range before', () => {
  it('compares today so far with yesterday up to the same time', () => {
    const { from, to } = previousRange(resolveRange('today', now));
    expect(from).toBe(new Date(2026, 8, 8).getTime());
    expect(to).toBe(new Date(2026, 8, 8, 14, 30).getTime());
  });

  it('keeps the same wall clock time across a clock change', () => {
    const after = new Date(2026, 9, 26, 14, 30).getTime();
    const { from, to } = previousRange(resolveRange('7d', after));
    expect(from).toBe(new Date(2026, 9, 13).getTime());
    expect(to).toBe(new Date(2026, 9, 19, 14, 30).getTime());
  });

  it('has nothing before all time', () => {
    expect(previousRange(resolveRange('all', now))).toEqual({ from: 0, to: 0 });
  });
});
