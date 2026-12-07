import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

// The app uses hash routing: a raw <a href="/risk"> would leave the hash router and hit a 404.
// Internal navigation must use <Link>/<NavLink>/<Navigate>/navigate().
const SRC = join(process.cwd(), 'src');
const RAW_INTERNAL_HREF = /\bhref\s*=\s*(?:"\/(?!\/)|'\/(?!\/)|\{\s*[`'"]\/(?!\/))/;
const RAW_LOCATION_NAV = /\b(?:window\.)?location\.(?:href|pathname)\s*=(?!=)|\blocation\.(?:assign|replace)\(/;

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) return files(p);
    return /\.(ts|tsx)$/.test(name) && !/\.test\.tsx?$/.test(name) ? [p] : [];
  });
}

describe('hash routing guard', () => {
  const sources = files(SRC).map((p) => ({ rel: relative(SRC, p), text: readFileSync(p, 'utf8') }));

  it('scans source files', () => expect(sources.length).toBeGreaterThan(20));

  it('has no raw internal href="/..." in src', () => {
    const bad = sources.filter((s) => RAW_INTERNAL_HREF.test(s.text)).map((s) => s.rel);
    expect(bad).toEqual([]);
  });

  it('does not navigate by assigning window.location paths', () => {
    const bad = sources
      .filter((s) => !s.rel.startsWith('routes') && RAW_LOCATION_NAV.test(s.text))
      .map((s) => s.rel);
    expect(bad).toEqual([]);
  });

  it('guard regex catches the bad patterns', () => {
    expect(RAW_INTERNAL_HREF.test('<a href="/risk">')).toBe(true);
    expect(RAW_INTERNAL_HREF.test("<a href={`/risk/${id}`}>")).toBe(true);
    expect(RAW_INTERNAL_HREF.test('<a href="https://x.io">')).toBe(false);
    expect(RAW_INTERNAL_HREF.test('<a href="//cdn.x.io">')).toBe(false);
    expect(RAW_LOCATION_NAV.test("window.location.href = '/login'")).toBe(true);
  });
});
