import { afterEach, expect, it, vi } from 'vitest';
import { tooltip } from '../src/lib/tooltip';

afterEach(() => vi.unstubAllGlobals());

it.each([null, 'Settings'])('preserves the accessible name on update (%s)', (label) => {
  vi.stubGlobal('window', new EventTarget());
  const attributes = new Map<string, string>();
  if (label !== null) attributes.set('aria-label', label);
  const target = Object.assign(new EventTarget(), {
    getAttribute: (name: string) => attributes.get(name) ?? null,
    setAttribute: (name: string, value: string) => attributes.set(name, value)
  });
  const action = tooltip(target as unknown as Element, 'Initial hint');
  expect(action?.update).toBeTypeOf('function');

  try {
    for (const hint of ['First polling result', 'Second polling result']) {
      action?.update?.(hint);
      expect(target.getAttribute('aria-label')).toBe(label);
    }
  } finally {
    action?.destroy?.();
  }
});
