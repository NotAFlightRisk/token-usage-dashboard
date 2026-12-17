import { describe, expect, it } from 'vitest';
import { countOptionLabels, filterOptions } from '../src/lib/filter-options.js';

describe('filter options', () => {
  const work = '/example/work/Web';
  const personal = '/example/personal/Web';
  const docs = '/example/docs';
  const projects = [work, personal, docs];
  const basename = (value: string) => value.split('/').at(-1) ?? value;

  it('finds the exact project ID using the parent path, case-insensitively', () => {
    expect(filterOptions(projects, 'PERSONAL/we', basename)).toEqual([personal]);
  });

  it('keeps short-label search, order and the empty and unmatched cases', () => {
    expect(filterOptions(projects, 'web', basename)).toEqual([work, personal]);
    expect(filterOptions(projects, '', basename)).toEqual(projects);
    expect(filterOptions(projects, 'missing', basename)).toEqual([]);
  });

  it('counts duplicate labels across every option, not just matching options', () => {
    expect([...countOptionLabels(projects, basename)]).toEqual([
      ['Web', 2],
      ['docs', 1]
    ]);
  });

  it('finds a model by its provider or dated raw ID', () => {
    const models = ['provider/atlas-4', 'atlas-4-20261215'];
    const modelName = (value: string) => basename(value).replace(/-\d{8}$/, '');
    expect(filterOptions(models, 'provider/', modelName)).toEqual([models[0]]);
    expect(filterOptions(models, '20261215', modelName)).toEqual([models[1]]);
    expect([...countOptionLabels(models, modelName)]).toEqual([['atlas-4', 2]]);
  });
});
