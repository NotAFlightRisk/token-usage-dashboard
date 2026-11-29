// @vitest-environment jsdom

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';
import MultiSelect from '../src/lib/components/MultiSelect.svelte';

let mounted: ReturnType<typeof mount> | undefined;

afterEach(() => {
  if (mounted) unmount(mounted);
  mounted = undefined;
  document.body.replaceChildren();
});

describe('header controls', () => {
  it('closes an open multi-select on Escape and restores focus to its trigger', () => {
    const target = document.createElement('div');
    document.body.append(target);
    mounted = mount(MultiSelect, {
      target,
      props: {
        label: 'Models',
        options: ['claude-sonnet-5'],
        selected: []
      }
    });
    flushSync();

    const trigger = target.querySelector<HTMLButtonElement>('.trigger');
    expect(trigger).not.toBeNull();
    trigger!.click();
    flushSync();

    const search = target.querySelector<HTMLInputElement>('.search');
    expect(search).not.toBeNull();
    search!.focus();
    search!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    flushSync();

    expect(target.querySelector('.menu')).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });

  it('allows segmented controls to wrap instead of forcing a narrow page wider', () => {
    const source = readFileSync(resolve('src/lib/components/Segmented.svelte'), 'utf8');
    expect(source).toMatch(/\.segmented\s*\{[^}]*flex-wrap:\s*wrap;/s);
  });
});
