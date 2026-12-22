import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

/** Keeps the v4 rules (docs/DESIGN_DIRECTION.md): token colours only, sentence case, text of 12px or more. */
const src = resolve(process.cwd(), 'src');
const ROOTS = ['components', 'features', 'layout', 'pages'];
/** Brand artwork (the logo and the tour's guide bot, drawn as SVG / 3D materials) keeps its own colours. */
const EXEMPT = ['components/Logo.tsx', 'features/tour/bot/GuideBot3D.tsx', 'features/tour/bot/StaticBot.tsx'];

const HUES = 'slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose';
const RULES: [string, RegExp][] = [
  ['raw palette class', new RegExp(String.raw`\b[a-z][a-z-]*-(?:${HUES})-(?:50|[1-9]00|950)\b`)],
  ['hex colour', /#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})(?![\w-])/],
  // `first-letter:uppercase` is how a title-case name is shown in sentence case, so it is allowed.
  ['uppercase', /(?<![\w.-]|first-letter:)uppercase(?![\w(-])/],
  ['text below 12px', /text-\[(?:\d|1[01])(?:\.\d+)?px\]/],
];

function files(dir: string): string[] {
  return readdirSync(join(src, dir), { withFileTypes: true }).flatMap((e) => {
    const path = `${dir}/${e.name}`;
    if (e.isDirectory()) return e.name === '__tests__' ? [] : files(path);
    return /\.tsx?$/.test(e.name) && !/\.test\./.test(e.name) ? [path] : [];
  });
}

const problems = (file: string) => {
  const lines = readFileSync(join(src, file), 'utf8').split('\n');
  return lines.flatMap((line, i) => RULES.filter(([, re]) => re.test(line)).map(([name, re]) => `${file}:${i + 1} ${name}: ${line.match(re)![0]}`));
};

describe('design tokens', () => {
  const all = ROOTS.flatMap(files).filter((f) => !EXEMPT.includes(f));

  it('scans the source folders', () => expect(all.length).toBeGreaterThan(50));

  it('every file follows the rules', () => {
    expect(all.flatMap(problems)).toEqual([]);
  });
});
