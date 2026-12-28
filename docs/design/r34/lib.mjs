import { createRequire } from 'node:module';
import fs from 'node:fs';
const FE = 'D:/hackathon/Hackathon-2027/frontend';
const req = createRequire(FE + '/package.json');
const React = req('react'); const { renderToStaticMarkup } = req('react-dom/server');
const lucide = await import('file:///' + FE + '/node_modules/lucide-react/dist/esm/lucide-react.mjs').catch(() => import('file:///' + FE + '/node_modules/lucide-react/dist/esm/lucide-react.js'));
export const I = (name, cls = 'h-4 w-4', sw = 1.9) => { if (!lucide[name]) throw new Error('no icon ' + name); return renderToStaticMarkup(React.createElement(lucide[name], { className: cls, strokeWidth: sw, 'aria-hidden': true })); };
export const emblem = 'data:image/png;base64,' + fs.readFileSync(FE + '/public/brand/easystepin-emblem.png').toString('base64');
export const page = (title, body) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title>
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500&family=Outfit:wght@400;500;600;700&display=block" rel="stylesheet"><link rel="stylesheet" href="out.css"></head><body>${body}</body></html>`;

/* ---------- recipes ---------- */
export const btn = {
  base: 'inline-flex h-9 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-md px-3.5 text-sm font-medium transition duration-150 active:scale-[0.98] coarse:h-11',
  primary: 'bg-primary text-primary-foreground shadow-button hover:bg-primary-hover active:bg-primary-active',
  secondary: 'border border-border-strong bg-card text-foreground shadow-soft hover:bg-surface-2',
  ghost: 'text-muted hover:bg-surface-2 hover:text-foreground',
  dangerOutline: 'border border-danger-line bg-card text-danger shadow-soft hover:bg-danger-soft',
  danger: 'bg-danger-fill text-on-danger shadow-button',
};
export const B = (label, v = 'primary', ic = '', extra = '') => `<button class="${btn.base} ${btn[v]} ${extra}">${label}${ic}</button>`;
export const link = (label) => `<a class="shrink-0 rounded-sm text-13 font-medium text-primary hover:underline" href="#">${label}</a>`;
export const card = (inner, cls = '') => `<section class="flex min-w-0 flex-col rounded-lg border bg-card shadow-soft ${cls}">${inner}</section>`;
export const head = (title, desc, right = '') => `<header class="flex items-start justify-between gap-3 px-5 pt-4"><div class="min-w-0"><h2 class="text-base font-semibold">${title}</h2>${desc ? `<p class="text-13 text-muted">${desc}</p>` : ''}</div>${right}</header>`;

export const SEV = {
  Critical: ['CircleAlert', 'bg-danger-fill text-on-danger border-transparent', 'danger', 'bg-danger-soft text-danger'],
  High: ['TriangleAlert', 'bg-high-soft text-high border-high-line', 'high', 'bg-high-soft text-high'],
  Medium: ['CircleAlert', 'bg-warning-soft text-warning border-warning-line', 'warning', 'bg-warning-soft text-warning'],
  Low: ['CircleCheck', 'bg-success-soft text-success border-success-line', 'success', 'bg-success-soft text-success'],
};
export const chip = (ic, label, cls) => `<span class="inline-flex h-6 items-center gap-1 whitespace-nowrap rounded-full border px-2 text-xs font-medium ${cls}">${I(ic, 'h-3.5 w-3.5')}${label}</span>`;
export const sev = (s) => chip(SEV[s][0], s, SEV[s][1]);

/* stage rail: detect, analyze, decide, execute, recover */
export const STATUS = {
  'Received': [1, 'go'], 'Analyzing': [2, 'go'], 'Recommendation ready': [3, 'go'], 'Pending approval': [3, 'wait'], 'Approved': [4, 'go'], 'Executing': [4, 'go'],
  'Recovered': [5, 'ok'], 'Execution failed': [4, 'bad'], 'Rejected': [3, 'off'], 'Closed': [5, 'off'],
};
export const rail = (s, w = 'w-[1.125rem]') => { const [n, k] = STATUS[s]; const done = { go: 'bg-primary', wait: 'bg-primary', ok: 'bg-success-fill', bad: 'bg-primary/45', off: 'bg-border-strong' }[k]; const cur = { go: 'bg-primary', wait: 'bg-warning-fill', ok: 'bg-success-fill', bad: 'bg-danger-fill', off: 'bg-muted' }[k];
  return `<span class="flex gap-[3px]" aria-hidden="true">${[1, 2, 3, 4, 5].map((i) => `<span class="h-1 ${w} rounded-full ${i < n ? done : i === n ? cur : 'bg-surface-3'}"></span>`).join('')}</span>`; };
export const statusCell = (s) => `<span class="inline-flex flex-col gap-1.5"><span class="whitespace-nowrap text-sm font-medium leading-none">${s}</span>${rail(s)}</span>`;

/* ---------- shell ---------- */
const NAV = [
  [null, [['LayoutDashboard', 'Overview']]],
  ['Supplier safeguard', [['Factory', 'Suppliers'], ['ShieldAlert', 'Risk Command Center'], ['Sparkles', 'Recommendations'], ['CircleCheckBig', 'Approvals', 1], ['GitCompareArrows', 'What-if']]],
  ['Governance', [['Users', 'Supplier Lifecycle'], ['Plug', 'Integration Center'], ['ScrollText', 'Audit Center'], ['FileCheck2', 'Reconciliation'], ['Coins', 'AI Usage & Billing'], ['Settings', 'Settings']]],
];
export const shell = (active, crumbs, main) => `
<div class="flex min-h-screen">
  <aside class="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-sidebar-border bg-sidebar md:flex">
    <div class="flex h-16 items-center gap-2.5 px-5"><span class="flex h-9 w-9 items-center justify-center rounded-md bg-white shadow-soft ring-1 ring-border"><img src="${emblem}" alt="" class="h-7 w-7"></span><div class="leading-tight"><p class="text-base font-semibold tracking-[-0.01em]">SupplyGuard <span class="text-primary">AI</span></p><p class="text-xs text-sidebar-muted">by EasyStepIn</p></div></div>
    <nav class="flex-1 space-y-5 px-3 pt-2">${NAV.map(([g, items]) => `<div>${g ? `<p class="mb-1 px-2.5 text-xs font-medium text-sidebar-muted">${g}</p>` : ''}<ul class="space-y-0.5">${items.map(([ic, label, n]) => {
      const on = label === active;
      return `<li><a class="relative flex h-9 items-center gap-2.5 rounded-md px-2 text-sm ${on ? 'bg-card font-semibold text-foreground shadow-raised ring-1 ring-border' : 'font-medium text-sidebar-fg hover:bg-foreground/[0.05] hover:text-foreground'}"><span class="flex h-6 w-6 items-center justify-center rounded-sm ${on ? 'bg-primary text-primary-foreground shadow-button' : 'text-sidebar-muted'}">${I(ic, on ? 'h-[15px] w-[15px]' : 'h-[18px] w-[18px]', on ? 2.1 : 1.8)}</span>${label}${n ? `<span class="ml-auto inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-xs font-semibold text-primary-foreground">${n}</span>` : ''}</a></li>`; }).join('')}</ul></div>`).join('')}</nav>
    <div class="border-t border-sidebar-border p-3"><button class="flex h-9 w-full items-center gap-2.5 rounded-md px-2 text-sm font-medium text-sidebar-fg hover:bg-foreground/[0.05]"><span class="flex h-6 w-6 items-center justify-center text-sidebar-muted">${I('PanelLeftClose', 'h-[18px] w-[18px]', 1.8)}</span>Collapse</button></div>
  </aside>
  <div class="flex min-w-0 flex-1 flex-col">
    <div class="sticky top-0 z-30 flex h-16 items-center gap-2 border-b bg-background/85 px-4 backdrop-blur-md md:px-8">
      <button class="flex h-10 w-10 items-center justify-center rounded-md text-muted md:hidden">${I('Menu', 'h-5 w-5')}</button>
      <nav class="flex min-w-0 items-center gap-1.5 text-sm text-muted">${crumbs.map((c, i) => i === crumbs.length - 1 ? `<span class="truncate font-medium text-foreground">${c}</span>` : `<a class="hidden rounded-sm hover:text-foreground sm:inline">${c}</a><span class="hidden text-border-strong sm:inline">${I('ChevronRight', 'h-3.5 w-3.5')}</span>`).join('')}</nav>
      <div class="ml-auto flex items-center gap-1">
        <span class="mr-1 hidden h-8 items-center gap-2 rounded-full border bg-card px-3 text-13 font-medium sm:inline-flex"><span class="h-2 w-2 rounded-full bg-success-fill ring-4 ring-success-fill/15"></span>Mock ERP<span class="font-normal text-muted">Connected</span></span>
        <button class="flex h-9 w-9 items-center justify-center rounded-md text-muted hover:bg-surface-2">${I('Moon', 'h-[18px] w-[18px]')}</button>
        <button class="flex h-9 w-9 items-center justify-center rounded-md text-muted hover:bg-surface-2">${I('CircleHelp', 'h-[18px] w-[18px]')}</button>
        <span class="mx-2 hidden h-6 w-px bg-border sm:block"></span>
        <button class="flex items-center gap-2.5 rounded-md py-1 pl-1 pr-2 hover:bg-surface-2"><span class="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">AA</span><span class="hidden text-left leading-tight lg:block"><span class="block text-sm font-medium">Asha Admin</span><span class="block text-xs text-muted">Acme Manufacturing, Admin</span></span></button>
      </div>
    </div>
    <main class="mx-auto w-full max-w-[1520px] flex-1 px-4 py-6 md:px-8 md:py-7">${main}</main>
    <footer class="px-4 pb-6 text-xs text-muted md:px-8">Built by EasyStepIn. © 2026 EasyStepIn</footer>
  </div>
</div>`;
export const pageHeader = (title, desc, right = '') => `<header class="flex flex-wrap items-end justify-between gap-x-6 gap-y-4"><div class="min-w-0"><h1 class="text-3xl font-semibold tracking-[-0.022em]">${title}</h1><p class="mt-1 max-w-[68ch] text-base text-muted">${desc}</p></div><div class="flex flex-wrap items-center gap-3">${right}</div></header>`;
export const live = (t) => `<span class="inline-flex items-center gap-2 text-13 text-muted"><span class="h-2 w-2 rounded-full bg-success-fill ring-4 ring-success-fill/15"></span>Live, updated ${t}</span>`;
export const segmented = (items, on) => `<div class="inline-flex h-9 items-center gap-0.5 rounded-md bg-surface-3/70 p-[3px] text-13 font-medium">${items.map((x) => `<button class="h-[30px] rounded-sm px-3 transition ${x === on ? 'bg-card text-foreground shadow-raised ring-1 ring-border' : 'text-muted hover:text-foreground'}">${x}</button>`).join('')}</div>`;
export const tabs = (items, on) => `<div class="relative flex gap-6 overflow-x-auto border-b">${items.map(([x, n]) => `<button class="relative flex h-10 shrink-0 items-center gap-2 text-sm transition-colors ${x === on ? 'font-semibold text-foreground after:absolute after:inset-x-0 after:-bottom-px after:h-0.5 after:rounded-full after:bg-primary' : 'font-medium text-muted hover:text-foreground'}">${x}${n != null ? `<span class="inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-xs font-semibold ${x === on ? 'bg-accent text-accent-foreground' : 'bg-surface-3 text-muted'}">${n}</span>` : ''}</button>`).join('')}</div>`;
const inputCls = 'h-9 w-full rounded-md border border-input bg-card px-3 text-sm shadow-soft placeholder:text-muted';
export const field = (label, ctl, hint = '', err = '') => `<label class="block"><span class="mb-1.5 block text-13 font-medium">${label}</span>${ctl}${err ? `<span class="mt-1.5 flex items-center gap-1.5 text-13 text-danger">${I('CircleAlert', 'h-3.5 w-3.5')}${err}</span>` : hint ? `<span class="mt-1.5 block text-13 text-muted">${hint}</span>` : ''}</label>`;
export const input = (v = '', ph = '', cls = '') => `<input class="${inputCls} ${cls}" value="${v}" placeholder="${ph}">`;
export const select = (v, cls = '') => `<span class="relative block ${cls}"><span class="${inputCls} flex items-center pr-9">${v}</span><span class="absolute right-2.5 top-2.5 text-muted">${I('ChevronDown')}</span></span>`;
export const search = (ph, cls = '') => `<span class="relative block ${cls}"><span class="absolute left-3 top-2.5 text-muted">${I('Search')}</span><input class="${inputCls} pl-9" placeholder="${ph}"></span>`;
export const alert = (t, ic, title, body, act = '') => `<div class="flex items-start gap-3 rounded-lg border border-${t}-line bg-${t}-soft px-4 py-3"><span class="mt-0.5 text-${t}">${I(ic, 'h-[18px] w-[18px]')}</span><div class="min-w-0 flex-1"><p class="font-semibold">${title}</p><p class="mt-0.5 text-foreground/80">${body}</p></div>${act}</div>`;
