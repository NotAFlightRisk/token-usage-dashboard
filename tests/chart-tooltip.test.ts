import { render } from 'svelte/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import Calendar from '../src/lib/components/Calendar.svelte';
import { tooltip } from '../src/lib/tooltip.js';

class TooltipAnchor extends EventTarget {
  constructor(
    readonly namespaceURI: string,
    private readonly tabindex = false
  ) {
    super();
  }

  hasAttribute(name: string) {
    return name === 'tabindex' && this.tabindex;
  }
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('chart tooltips', () => {
  it.each([
    ['a passive SVG mark', 'http://www.w3.org/2000/svg', false, false],
    ['an explicitly focusable SVG mark', 'http://www.w3.org/2000/svg', true, true],
    ['an HTML control', 'http://www.w3.org/1999/xhtml', false, true]
  ])(
    'keeps pointer listeners and only adds suitable focus listeners for %s',
    (_, ns, tabindex, focus) => {
      vi.stubGlobal('window', new EventTarget());
      const anchor = new TooltipAnchor(ns, tabindex);
      const add = vi.spyOn(anchor, 'addEventListener');
      const remove = vi.spyOn(anchor, 'removeEventListener');
      const action = tooltip(anchor as unknown as Element, 'Synthetic tooltip');
      const expected = [
        'pointerenter',
        'pointerleave',
        ...(focus ? ['focusin', 'focusout'] : [])
      ].sort();

      expect(add.mock.calls.map(([type]) => type).sort()).toEqual(expected);
      action?.destroy?.();
      expect(remove.mock.calls.map(([type]) => type).sort()).toEqual(expected);
    }
  );
});

async function setupTooltip() {
  // Each test has its own document and shared tooltip element.
  vi.resetModules();
  const { tooltip } = await import('../src/lib/tooltip.js');
  const classes = new Set<string>();
  const tip = {
    classList: {
      add: (name: string) => classes.add(name),
      remove: (name: string) => classes.delete(name)
    },
    textContent: '',
    style: {},
    setAttribute: vi.fn(),
    getBoundingClientRect: () => ({ width: 40, height: 20 })
  };
  vi.stubGlobal(
    'document',
    Object.assign(new EventTarget(), {
      createElement: () => tip,
      body: { append: vi.fn() }
    })
  );
  const window = Object.assign(new EventTarget(), { innerWidth: 390 });
  vi.stubGlobal('window', window);
  const anchor = Object.assign(new TooltipAnchor('http://www.w3.org/2000/svg'), {
    getBoundingClientRect: () => ({ left: 40, width: 10, top: 80, bottom: 90 })
  });
  return { tooltip, anchor, tip, classes };
}

it('refreshes the visible hint when its value changes during a poll', async () => {
  const { tooltip, anchor, tip, classes } = await setupTooltip();
  const action = tooltip(anchor as unknown as Element, '1.2k');
  const other = tooltip(
    new TooltipAnchor('http://www.w3.org/1999/xhtml') as unknown as Element,
    'Other'
  );

  anchor.dispatchEvent(new Event('pointerenter'));
  action?.update?.('3.9k');
  other?.update?.('Unrelated');
  other?.destroy?.();
  expect(tip.textContent).toBe('3.9k');
  expect(classes.has('is-open')).toBe(true);

  window.dispatchEvent(new Event('scroll'));
  expect(classes.has('is-open')).toBe(false);
  anchor.dispatchEvent(new Event('pointerenter'));
  action?.update?.(undefined);
  expect(classes.has('is-open')).toBe(false);
  action?.update?.('8.1k');
  expect(classes.has('is-open')).toBe(false);
  action?.destroy?.();
});

it('keeps a tapped SVG tooltip open until an outside tap or scroll', async () => {
  const { tooltip, anchor, classes } = await setupTooltip();
  const action = tooltip(anchor as unknown as Element, 'Synthetic tooltip');
  const touch = (type: string) => Object.assign(new Event(type), { pointerType: 'touch' });

  anchor.dispatchEvent(touch('pointerenter'));
  action?.update?.('Refreshed tooltip');
  anchor.dispatchEvent(touch('pointerleave'));
  expect(classes.has('is-open')).toBe(true);
  window.dispatchEvent(new Event('scroll'));
  expect(classes.has('is-open')).toBe(false);

  anchor.dispatchEvent(touch('pointerenter'));
  document.dispatchEvent(touch('pointerdown'));
  expect(classes.has('is-open')).toBe(false);
  action?.destroy?.();
});

describe('calendar keyboard entry point', () => {
  it.each([
    ['tokens', '4.2k tokens'],
    ['cost', '$5.50']
  ] as const)('exposes one day control with the latest %s value', (metric, value) => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 17, 12));
    const { body } = render(Calendar, {
      props: {
        days: [{ day: '2026-12-17', total: 4200, cost: 5.5, events: 3 }],
        metric,
        oldest: new Date(2026, 0, 1).getTime()
      }
    });

    expect(body.match(/type="range"/gu) ?? []).toHaveLength(1);
    expect(body).toContain('aria-label="Daily usage by date"');
    expect(body).toContain(`aria-valuetext="Thu 17 Dec - ${value}"`);
  });
});
