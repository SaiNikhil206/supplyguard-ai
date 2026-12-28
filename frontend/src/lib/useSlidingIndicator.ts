import { useCallback, useEffect, useState } from 'react';

const ACTIVE = '[data-state="active"], [aria-pressed="true"], [aria-current="page"]';

function track(node: HTMLElement): () => void {
  let frame = 0;
  let last: Element | null = null;

  const measure = () => {
    const active = node.querySelector<HTMLElement>(ACTIVE);
    let x = 0;
    let y = 0;
    // Offsets, not getBoundingClientRect: unaffected by scroll position and by a dialog's scale-in.
    let el: HTMLElement | null = active;
    while (el && el !== node) {
      x += el.offsetLeft;
      y += el.offsetTop;
      el = el.offsetParent as HTMLElement | null;
    }
    if (!active || !el || !active.offsetWidth) {
      delete node.dataset.indicator;
      last = null;
      return;
    }
    node.style.setProperty('--indicator-x', `${x}px`);
    node.style.setProperty('--indicator-y', `${y}px`);
    node.style.setProperty('--indicator-w', `${active.offsetWidth}px`);
    node.style.setProperty('--indicator-h', `${active.offsetHeight}px`);
    if (!node.dataset.indicator) {
      node.dataset.indicator = 'set';
      frame = requestAnimationFrame(() => {
        if (node.dataset.indicator) node.dataset.indicator = 'animate';
      });
    }
    // Bring a newly selected item into view by scrolling the container only, never the page.
    if (active !== last && node.scrollWidth > node.clientWidth) {
      if (x < node.scrollLeft) node.scrollLeft = x;
      else if (x + active.offsetWidth > node.scrollLeft + node.clientWidth) node.scrollLeft = x + active.offsetWidth - node.clientWidth;
    }
    last = active;
  };

  const resize = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
  const observeSizes = () => {
    resize?.observe(node);
    for (const child of Array.from(node.children)) resize?.observe(child);
  };
  const mutations = new MutationObserver((records) => {
    if (records.some((r) => r.type === 'childList')) observeSizes();
    measure();
  });
  mutations.observe(node, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-state', 'aria-pressed', 'aria-current'] });
  observeSizes();
  measure();

  return () => {
    cancelAnimationFrame(frame);
    resize?.disconnect();
    mutations.disconnect();
    // A re-run on the same node starts clean, so it can reach "animate" again.
    delete node.dataset.indicator;
  };
}

/**
 * Measures the active child of a container and publishes it as CSS variables (--indicator-x/-y/-w/-h),
 * so a pseudo-element can slide there. `data-indicator` is "set" after the first measure and "animate"
 * one frame later (no transition on first paint). Without a layout (jsdom, hidden) nothing is set, and
 * the active item's own style stays in charge. The container must be positioned (e.g. `relative`).
 * Works horizontally and vertically.
 */
export function useSlidingIndicator<T extends HTMLElement = HTMLElement>(): (node: T | null) => void {
  const [node, setNode] = useState<T | null>(null);

  useEffect(() => (node ? track(node) : undefined), [node]);

  return useCallback((next: T | null) => setNode(next), []);
}
