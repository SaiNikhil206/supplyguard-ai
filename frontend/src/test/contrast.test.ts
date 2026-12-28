import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const css = readFileSync(resolve(process.cwd(), 'src/index.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

/** Custom properties that apply in a theme, later rules winning; `.dark` inherits from `:root`. */
function tokens(scope: string): Map<string, string> {
  const rules = [...css.matchAll(/([:.\w][^{}@;]*)\{([^{}]*)\}/g)].map(([, sel, body]) => ({
    selectors: sel.split(',').map((s) => s.trim()),
    body,
  }));
  const out = new Map<string, string>();
  for (const s of scope === '.dark' ? [':root', '.dark'] : [':root']) {
    for (const r of rules.filter((x) => x.selectors.includes(s))) {
      for (const [, name, value] of r.body.matchAll(/--([\w-]+):\s*([^;]+);/g)) out.set(name, value.trim());
    }
  }
  return out;
}
function token(scope: string, name: string): [number, number, number] {
  const map = tokens(scope);
  let value = map.get(name);
  for (let alias = value?.match(/^var\(--([\w-]+)\)$/); alias; alias = value?.match(/^var\(--([\w-]+)\)$/)) value = map.get(alias[1]);
  const m = value?.match(/^([\d.]+)\s+([\d.]+)%\s+([\d.]+)%$/);
  if (!m) throw new Error(`token --${name} not found in ${scope}`);
  return [Number(m[1]), Number(m[2]) / 100, Number(m[3]) / 100];
}
function lum([h, s, l]: [number, number, number]): number {
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    const c = l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * f(0) + 0.7152 * f(8) + 0.0722 * f(4);
}
function ratio(scope: string, a: string, b: string): number {
  const [x, y] = [lum(token(scope, a)), lum(token(scope, b))];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

const TEXT_PAIRS: [string, string][] = [
  ['muted-text', 'card'],
  ['muted-text', 'surface-2'],
  ['muted-text', 'background'],
  ['muted-text', 'surface-3'],
  ['foreground', 'card'],
  ['primary-foreground', 'primary'],
  ['primary-foreground', 'primary-hover'],
  ['primary-foreground', 'primary-active'],
  ['primary', 'card'],
  ['primary', 'background'],
  ['accent-foreground', 'accent'],
  ['sidebar-fg', 'sidebar'],
  ['sidebar-muted', 'sidebar'],
  ['on-danger', 'danger-fill'],
  ['on-warning', 'warning-fill'],
  // The hero card is a gradient: its text has to pass on both ends.
  ...['hero-foreground', 'hero-muted', 'hero-line', 'hero-warn'].flatMap((t): [string, string][] => [
    [t, 'hero-from'],
    [t, 'hero-to'],
  ]),
  ...['success', 'warning', 'danger', 'info', 'high'].flatMap((t): [string, string][] => [
    [t, `${t}-soft`],
    [t, 'card'],
  ]),
  ...['sev-low', 'sev-medium', 'sev-high', 'sev-critical'].map((t): [string, string] => [t, 'card']),
];

describe.each([[':root'], ['.dark']])('contrast tokens in %s', (scope) => {
  it.each(TEXT_PAIRS)('%s on %s >= 4.5:1', (fg, bg) => expect(ratio(scope, fg, bg)).toBeGreaterThanOrEqual(4.5));
  it('input border on card and page >= 3:1 (WCAG 1.4.11)', () => {
    expect(ratio(scope, 'input', 'card')).toBeGreaterThanOrEqual(3);
    expect(ratio(scope, 'input', 'background')).toBeGreaterThanOrEqual(3);
  });
  it('chart series >= 3:1 on card (WCAG 1.4.11)', () => {
    for (const n of [1, 2, 3, 4]) expect(ratio(scope, `chart-${n}`, 'card'), `chart-${n}`).toBeGreaterThanOrEqual(3);
  });
  it('focus ring visible on card and background >= 3:1 (WCAG 1.4.11 / 2.4.11)', () => {
    expect(ratio(scope, 'ring', 'card')).toBeGreaterThanOrEqual(3);
    expect(ratio(scope, 'ring', 'background')).toBeGreaterThanOrEqual(3);
  });
});

describe('EasyStepIn brand tokens', () => {
  it('light primary is EasyStepIn blue #0F52BA (hue ~217, sat ~85%)', () => {
    const [h, s, l] = token(':root', 'primary');
    expect(Math.abs(h - 217)).toBeLessThanOrEqual(1);
    expect(s).toBeGreaterThanOrEqual(0.8);
    expect(Math.abs(l - 0.39)).toBeLessThanOrEqual(0.02);
  });
  it('dark primary is lighter than light primary', () => {
    expect(token('.dark', 'primary')[2]).toBeGreaterThan(token(':root', 'primary')[2]);
  });
  // Lime #ACDC04 is a highlight only: it fails as text on white, so it is allowed ONLY on dark/blue surfaces.
  it('lime fails as text on white (so it must never be used as text there)', () => {
    const lime = lum(token(':root', 'lime'));
    expect(1.05 / (lime + 0.05)).toBeLessThan(3);
  });
  it('lime on dark background >= 3:1 (graphical use) in dark theme', () => {
    expect(ratio('.dark', 'lime', 'background')).toBeGreaterThanOrEqual(3);
  });
  it('lime on the login panel (hsl 219 75% 13%) >= 3:1', () => {
    const lime = lum(token(':root', 'lime'));
    const panel = lum([219, 0.75, 0.13]);
    expect((lime + 0.05) / (panel + 0.05)).toBeGreaterThanOrEqual(3);
  });
});
