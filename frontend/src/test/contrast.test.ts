import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const css = readFileSync(resolve(process.cwd(), 'src/index.css'), 'utf8');

function block(selector: string): string {
  const start = css.indexOf(`${selector} {`);
  return css.slice(start, css.indexOf('}', start));
}
function token(scope: string, name: string): [number, number, number] {
  const m = block(scope).match(new RegExp(String.raw`--${name}:\s*([\d.]+)\s+([\d.]+)%\s+([\d.]+)%`));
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

describe.each([[':root'], ['.dark']])('contrast tokens in %s', (scope) => {
  it('muted text on card >= 4.5:1', () => expect(ratio(scope, 'muted-text', 'card')).toBeGreaterThanOrEqual(4.5));
  it('muted text on surface-2 >= 4.5:1', () => expect(ratio(scope, 'muted-text', 'surface-2')).toBeGreaterThanOrEqual(4.5));
  it('foreground on card >= 4.5:1', () => expect(ratio(scope, 'foreground', 'card')).toBeGreaterThanOrEqual(4.5));
  it('primary-foreground on primary >= 4.5:1', () => expect(ratio(scope, 'primary-foreground', 'primary')).toBeGreaterThanOrEqual(4.5));
  it('primary text on card >= 4.5:1', () => expect(ratio(scope, 'primary', 'card')).toBeGreaterThanOrEqual(4.5));
  it('input border on card >= 3:1 (WCAG 1.4.11)', () => expect(ratio(scope, 'input', 'card')).toBeGreaterThanOrEqual(3));
  it('primary text on background >= 4.5:1', () => expect(ratio(scope, 'primary', 'background')).toBeGreaterThanOrEqual(4.5));
  it('focus ring visible on card and background >= 3:1 (WCAG 1.4.11 / 2.4.11)', () => {
    expect(ratio(scope, 'ring', 'card')).toBeGreaterThanOrEqual(3);
    expect(ratio(scope, 'ring', 'background')).toBeGreaterThanOrEqual(3);
  });
  it('accent-foreground on accent >= 4.5:1', () => expect(ratio(scope, 'accent-foreground', 'accent')).toBeGreaterThanOrEqual(4.5));
  it('primary-hover keeps primary-foreground >= 4.5:1', () => {
    const [x, y] = [lum(token(scope, 'primary-hover')), lum(token(scope, 'primary-foreground'))];
    expect((Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)).toBeGreaterThanOrEqual(4.5);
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
