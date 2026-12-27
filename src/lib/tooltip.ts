import type { Action } from 'svelte/action';

let holder: HTMLDivElement | null = null;
let active: { node: Element; touch: boolean } | null = null;

function hide() {
  holder?.classList.remove('is-open');
  active = null;
}

function element(): HTMLDivElement {
  if (holder) return holder;
  holder = document.createElement('div');
  holder.className = 'app-tooltip';
  holder.setAttribute('role', 'tooltip');
  document.body.append(holder);
  document.addEventListener(
    'pointerdown',
    (event) => {
      if (active?.touch && !event.composedPath().includes(active.node)) hide();
    },
    true
  );
  window.addEventListener('scroll', hide, true);
  return holder;
}

/** Fixed to the viewport so a panel with its own scrollbar can't clip it. */
export const tooltip: Action<Element, string | undefined> = (node, text) => {
  let current = text;
  // In Chromium, a focus listener by itself adds an SVG mark to the Tab order.
  const tracksFocus =
    node.namespaceURI === 'http://www.w3.org/1999/xhtml' || node.hasAttribute('tabindex');

  const render = (value: string) => {
    const tip = element();
    tip.textContent = value;
    tip.classList.add('is-open');

    const anchor = node.getBoundingClientRect();
    const box = tip.getBoundingClientRect();
    const left = Math.min(
      Math.max(8, anchor.left + anchor.width / 2 - box.width / 2),
      window.innerWidth - box.width - 8
    );
    const above = anchor.top > box.height + 12;
    tip.style.left = `${left}px`;
    tip.style.top = `${above ? anchor.top - box.height - 8 : anchor.bottom + 8}px`;
  };

  const show = (event: Event) => {
    if (!current) return;
    active = {
      node,
      touch:
        !tracksFocus &&
        event.type === 'pointerenter' &&
        (event as PointerEvent).pointerType === 'touch'
    };
    render(current);
  };

  // Keep a tapped SVG hint readable after the finger is lifted, without focusing the mark.
  const leave = (event: Event) => {
    if (active?.node !== node) return;
    if (!active.touch || (event as PointerEvent).pointerType !== 'touch') hide();
  };

  node.addEventListener('pointerenter', show);
  node.addEventListener('pointerleave', leave);
  if (tracksFocus) {
    node.addEventListener('focusin', show);
    node.addEventListener('focusout', leave);
  }

  return {
    update: (next) => {
      if (current === next) return;
      current = next;
      if (active?.node !== node) return;
      if (current) render(current);
      else hide();
    },
    destroy: () => {
      if (active?.node === node) hide();
      node.removeEventListener('pointerenter', show);
      node.removeEventListener('pointerleave', leave);
      if (tracksFocus) {
        node.removeEventListener('focusin', show);
        node.removeEventListener('focusout', leave);
      }
    }
  };
};
