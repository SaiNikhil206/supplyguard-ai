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
});
