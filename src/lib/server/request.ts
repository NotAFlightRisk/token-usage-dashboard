import { resolveRange } from '../range';
import { settings } from './settings';
import type { Filters } from '../types';

export function filtersFrom(url: URL): Filters {
  const id = url.searchParams.get('range') || settings().range;
  const { from, to, range } = resolveRange(id);
  // each value is its own parameter (`projects=a&projects=b`), so a value can hold a comma;
  // an empty project is kept, as that's the "unknown" one (sessions with no working directory)
  const list = (name: string, keepEmpty = false) =>
    url.searchParams
      .getAll(name)
      .filter((value) => keepEmpty || value)
      .slice(0, 200);

  return {
    from,
    to,
    range,
    tools: list('tools'),
    models: list('models'),
    projects: list('projects', true)
  };
}
