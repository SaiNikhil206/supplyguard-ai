import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

/** Keeps the v4 rules (docs/DESIGN_DIRECTION.md): token colours only, sentence case, text of 12px or more. */
const src = resolve(process.cwd(), 'src');
const ROOTS = ['components', 'features', 'layout', 'pages'];
/** Brand artwork drawn as SVG keeps its own colours. */
const EXEMPT = ['components/Logo.tsx'];

/** Files not migrated yet. The list only shrinks: a file that became clean must be removed. */
const TODO: string[] = [
  'features/erp/api.ts',
  'features/overview/CaseLists.tsx',
  'features/overview/KpiCard.tsx',
  'features/overview/TrendCharts.tsx',
  'features/overview/charts/RecoveryRadial.tsx',
  'features/overview/charts/palette.ts',
  'features/tour/TourIntro.tsx',
  'features/tour/TourOverlay.tsx',
  'features/tour/bot/GuideBot3D.tsx',
  'features/tour/bot/StaticBot.tsx',
  'layout/AppShell.tsx',
  'layout/ErpStatusPill.tsx',
  'layout/SidebarNav.tsx',
  'layout/SidebarNavV2.tsx',
  'layout/nav.ts',
  'layout/sidebarV2/SidebarUserCard.tsx',
  'pages/ExecutiveOverview.tsx',
];

const HUES = 'slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose';
const RULES: [string, RegExp][] = [
  ['raw palette class', new RegExp(String.raw`\b[a-z][a-z-]*-(?:${HUES})-(?:50|[1-9]00|950)\b`)],
  ['hex colour', /#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})(?![\w-])/],
  ['uppercase', /(?<![\w.-])uppercase(?![\w(-])/],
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

  it('files outside the TODO list follow the rules', () => {
    expect(all.filter((f) => !TODO.includes(f)).flatMap(problems)).toEqual([]);
  });

  it('every TODO file still needs work', () => {
    expect(TODO.filter((f) => !all.includes(f) || problems(f).length === 0)).toEqual([]);
  });
});
