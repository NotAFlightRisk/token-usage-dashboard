import { describe, expect, it } from 'vitest';
import { compact, modelName, moneyCompact, projectName } from '../src/lib/format';

describe('compact numbers', () => {
  it.each([
    [0, '0'],
    [999, '999'],
    [999.5, '1.0k'],
    [1000, '1.0k'],
    [9949, '9.9k'],
    [9950, '10k'],
    [9999, '10k'],
    [999499, '999k'],
    [999500, '1.0M'],
    [1000000, '1.0M'],
    [999600000, '1.0B'],
    [999500000000, '1.0T'],
    [-999500, '-1.0M'],
    [-9999, '-10k']
  ])('formats %s as %s', (value, expected) => {
    expect(compact(value)).toBe(expected);
  });

  it('uses the promoted unit for compact money', () => {
    expect(moneyCompact(999999)).toBe('$1.0M');
  });
});

describe('model names', () => {
  it('drops the release stamp so one model is not listed twice', () => {
    expect(modelName('claude-haiku-4-5-20251001')).toBe('claude-haiku-4-5');
  });

  it('drops the vendor prefix OpenRouter puts on the front', () => {
    expect(modelName('anthropic/claude-sonnet-5')).toBe('claude-sonnet-5');
  });

  it('leaves a name that only looks like it ends in a date', () => {
    expect(modelName('gpt-5')).toBe('gpt-5');
    expect(modelName('claude-opus-5')).toBe('claude-opus-5');
  });
});

describe('project names', () => {
  it('shows the last folder of a POSIX path', () => {
    expect(projectName('/home/me/repo')).toBe('repo');
    expect(projectName('/home/me/repo/')).toBe('repo');
  });

  it('shows the last folder of a Windows path', () => {
    expect(projectName('C:\\Users\\me\\repo')).toBe('repo');
    expect(projectName('C:\\Users\\me\\repo\\')).toBe('repo');
    expect(projectName('C:/Users/me/repo')).toBe('repo');
  });

  it('keeps a bare root and falls back for an empty path', () => {
    expect(projectName('/')).toBe('/');
    expect(projectName('')).toBe('unknown');
  });
});
