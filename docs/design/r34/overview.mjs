import fs from 'node:fs';
import { createRequire } from 'node:module';
import { segmented, I, B, btn, link, card, head, sev, SEV, rail, statusCell, shell, pageHeader, live, page, chip } from './lib.mjs';
const req = createRequire('D:/hackathon/Hackathon-2027/frontend/package.json');
const { area, line, curveMonotoneX, arc, pie } = req('victory-vendor/d3-shape');

/* ---------- hero chart ---------- */
const ex = [20.1, 24.4, 27.9, 31, 34.2, 37.4, 40.6, 43.8, 47, 22.4, 25.7, 29.2, 32.6, 35.9];
const days = ['17 Nov', '18', '19', '20 Nov', '21', '22', '23 Nov', '24', '25', '26 Nov', '27', '28', '29 Nov', '30'];
const W = 740, H = 150, X = (i) => (i / (ex.length - 1)) * W, Y = (v) => H - 26 - (v / 52) * (H - 40);
const p = ex.map((v, i) => [X(i), Y(v)]);
const heroChart = `<div class="relative mt-3"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" class="block h-[9.5rem] w-full"><defs><linearGradient id="g" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="hsl(213 96% 72%)" stop-opacity=".38"/><stop offset="1" stop-color="hsl(213 96% 72%)" stop-opacity="0"/></linearGradient></defs>
${[15, 30, 45].map((v) => `<line x1="0" x2="${W}" y1="${Y(v)}" y2="${Y(v)}" stroke="white" stroke-opacity=".09" vector-effect="non-scaling-stroke"/>`).join('')}
<path d="${area().x((d) => d[0]).y1((d) => d[1]).y0(H).curve(curveMonotoneX)(p)}" fill="url(#g)"/><path d="${line().curve(curveMonotoneX)(p)}" fill="none" stroke="hsl(213 96% 80%)" stroke-width="2.25" vector-effect="non-scaling-stroke"/></svg>
${[15, 30, 45].map((v) => `<span class="absolute left-6 -translate-y-1/2 bg-transparent text-xs text-hero-muted/80" style="top:calc(${(Y(v) / H) * 100}% - 9px)">₹${v}L</span>`).join('')}
<div class="absolute inset-x-6 bottom-2 flex justify-between text-xs text-hero-muted">${['17 Nov', '20 Nov', '23 Nov', '26 Nov', '30 Nov'].map((d) => `<span>${d}</span>`).join('')}</div></div>`;

const hero = `<section class="relative flex min-w-0 flex-col justify-between overflow-hidden rounded-2xl hero-surface shadow-raised dark:ring-1 dark:ring-inset dark:ring-white/10 lg:col-span-8">
<div class="flex flex-wrap items-start justify-between gap-x-10 gap-y-5 px-6 pt-5">
  <div><h2 class="text-sm font-medium text-hero-muted">Exposure</h2>
    <p class="mt-1 text-5xl font-semibold tracking-[-0.035em]">₹44.8L</p>
    <p class="mt-1.5 flex flex-wrap items-center gap-x-2 text-13 text-hero-muted"><span class="inline-flex items-center gap-1 font-semibold text-[hsl(24_100%_78%)]">${I('ArrowUpRight', 'h-3.5 w-3.5', 2.4)}79%</span>since 17 Nov, across 3 open cases</p></div>
  <div class="w-full max-w-[17rem]"><div class="flex items-baseline justify-between"><h3 class="text-sm font-medium text-hero-muted">Recovered value</h3><span class="text-xl font-semibold tracking-[-0.02em]">₹21L</span></div>
    <div class="mt-2.5 flex h-2 gap-[3px]"><span class="rounded-full bg-lime" style="width:32%"></span><span class="flex-1 rounded-full bg-white/20"></span></div>
    <p class="mt-2 flex justify-between text-13 text-hero-muted"><span><span class="font-semibold text-white">32%</span> recovery rate</span>${`<a class="font-medium text-white underline-offset-4 hover:underline">View recovered cases</a>`}</p></div>
</div>${heroChart}</section>`;

const pending = card(`${head('Pending approvals', '', '<span class="inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-accent px-2 text-xs font-semibold text-accent-foreground">1</span>')}
<div class="flex flex-1 flex-col px-5 pb-5 pt-3"><div class="flex items-center gap-2 text-13 text-muted">${sev('High')}<span>Waiting 20 days</span></div>
<p class="mt-3 text-lg font-semibold leading-snug tracking-[-0.01em]">Line 2 fire halts production at Pune Forge</p>
<p class="mt-1 text-sm text-muted">Pune Forge &amp; Motors</p>
<dl class="mt-4 grid grid-cols-2 gap-px overflow-hidden rounded-md border bg-border"><div class="bg-surface-2/60 px-3 py-2"><dt class="text-xs text-muted">Exposure</dt><dd class="font-semibold">₹12,50,000</dd></div><div class="bg-surface-2/60 px-3 py-2"><dt class="text-xs text-muted">Purchase orders</dt><dd class="font-semibold">3</dd></div></dl>
<div class="mt-auto flex items-center gap-2 pt-5">${B('Review case', 'primary', I('ArrowRight'), 'flex-1')}${B('All approvals', 'ghost')}</div></div>`, 'lg:col-span-4');

const stat = (ic, label, v, extra) => `<div class="bg-card px-5 py-4"><dt class="flex items-center gap-2 text-13 text-muted">${I(ic, 'h-4 w-4')}${label}</dt><dd class="mt-1.5 flex flex-wrap items-baseline gap-x-2"><span class="text-2xl font-semibold tracking-[-0.02em]">${v}</span><span class="text-13 text-muted">${extra}</span></dd></div>`;
const strip = `<dl class="grid grid-cols-2 gap-px overflow-hidden rounded-lg border bg-border shadow-soft lg:grid-cols-4">
${stat('Activity', 'Open risk cases', 3, `<span class="font-semibold text-danger">+3</span> since 17 Nov`)}${stat('Building2', 'Suppliers', 12, 'in your network')}${stat('Boxes', 'Open POs', 52, 'awaiting delivery')}${stat('Truck', 'Active shipments', 23, 'in transit')}</dl>`;

/* ---------- pipeline ---------- */
const stages = [['Received', 0], ['Analyzing', 1], ['Recommendation ready', 0], ['Pending approval', 1], ['Approved', 0], ['Executing', 0], ['Recovered', 1]];
const pipeline = card(`${head('Cases by status', 'From detection to recovery', link('Open Risk Command Center'))}
<ol class="grid flex-1 grid-cols-1 content-center gap-x-1.5 gap-y-0 px-5 py-5 sm:grid-cols-[1fr_1fr_1.45fr_1fr_1fr_1fr_1fr]">${stages.map(([l, n], i) => `<li class="flex items-center gap-3 py-1.5 sm:flex-col sm:items-stretch sm:gap-0 sm:py-0"><span class="order-3 ml-auto text-2xl leading-none tracking-[-0.02em] sm:order-1 sm:ml-0 ${n ? 'font-semibold' : 'font-normal text-muted'}">${n}</span><span class="order-1 h-2.5 w-2.5 rounded-[3px] sm:order-2 sm:mt-3 sm:h-2 sm:w-full sm:rounded-full ${n ? (i === 6 ? 'bg-success-fill' : i === 3 ? 'bg-warning-fill' : 'bg-primary') : 'bg-surface-3'}"></span><span class="order-2 text-13 leading-tight sm:order-3 sm:mt-2.5 ${n ? 'font-medium text-foreground' : 'text-muted'}">${l}</span></li>`).join('')}</ol>
<dl class="flex flex-wrap gap-x-6 gap-y-2 rounded-b-lg border-t bg-surface-2/50 px-5 py-3 text-13">${[['CircleX', 'Execution failed', 1, 'text-danger'], ['Ban', 'Rejected', 1, 'text-muted'], ['Archive', 'Closed', 1, 'text-muted']].map(([ic, l, n, c]) => `<div class="flex items-center gap-1.5"><dt class="flex items-center gap-1.5 text-muted"><span class="${c}">${I(ic, 'h-3.5 w-3.5')}</span>${l}</dt><dd class="font-semibold">${n}</dd></div>`).join('')}</dl>`, 'lg:col-span-7');

/* ---------- severity ---------- */
const sevData = [['Critical', 0, 'danger'], ['High', 2, 'high'], ['Medium', 1, 'warning'], ['Low', 0, 'success']];
const arcs = pie().sort(null).value((d) => d[1]).padAngle(0.045)(sevData);
const ar = arc().innerRadius(51).outerRadius(66).cornerRadius(5);
const donut = `<svg viewBox="-70 -70 140 140" class="h-40 w-40 shrink-0">${arcs.filter((a) => a.data[1]).map((a) => `<path d="${ar(a)}" fill="hsl(var(--${a.data[2]}-fill))"/>`).join('')}<text text-anchor="middle" y="4" font-size="30" font-weight="600" fill="hsl(var(--foreground))">3</text><text text-anchor="middle" y="21" font-size="11.5" fill="hsl(var(--muted-text))">open cases</text></svg>`;
const legend = (rows) => `<ul class="w-full min-w-0 divide-y divide-border/70 text-sm">${rows.map(([l, n, t, pct]) => `<li class="flex items-center gap-2.5 py-2"><span class="h-2.5 w-2.5 rounded-[3px] bg-${t}-fill"></span><span class="${n ? '' : 'text-muted'}">${l}</span><span class="ml-auto font-semibold ${n ? '' : 'text-muted'}">${n}</span><span class="w-10 text-right text-13 text-muted">${pct}%</span></li>`).join('')}</ul>`;
const severity = card(`${head('Open cases by severity', 'Cases that still need action', link('View open cases'))}<div class="flex flex-1 flex-col items-center gap-x-7 gap-y-3 px-5 py-4 sm:flex-row">${donut}${legend([['Critical', 0, 'danger', 0], ['High', 2, 'high', 67], ['Medium', 1, 'warning', 33], ['Low', 0, 'success', 0]])}</div>`, 'lg:col-span-5');

/* ---------- trend / top / risk ---------- */
const tr = [0, 0, 1, 1, 1, 2, 2, 2, 3, 1, 1, 2, 3, 3];
const trend = card(`${head('Risk cases trend', 'Open cases per day')}<div class="flex-1 px-5 pb-4 pt-4"><div class="relative h-44">${[0, 1, 2, 3].map((v) => `<div class="absolute inset-x-0 border-t border-border/70" style="bottom:${20 + (v / 3) * 130}px"><span class="absolute -top-2 left-0 bg-card pr-2 text-xs text-muted">${v}</span></div>`).join('')}<div class="absolute inset-x-0 bottom-5 left-5 flex h-[130px] items-end gap-1.5">${tr.map((v, i) => `<span class="flex-1 rounded-t-[4px] ${i === tr.length - 1 ? 'bg-primary' : 'bg-primary/35'}" style="height:${(v / 3) * 100}%"></span>`).join('')}</div><div class="absolute bottom-0 left-5 right-0 flex justify-between text-xs text-muted"><span>17 Nov</span><span>23 Nov</span><span>30 Nov</span></div></div></div>`, 'lg:col-span-4');
const bars = (rows, tone = 'bg-primary') => `<ul class="flex h-full flex-col justify-between gap-3.5">${rows.map(([l, v, w, sub]) => `<li><div class="flex items-baseline justify-between gap-3"><a class="truncate font-medium hover:underline">${l}</a><span class="shrink-0 font-semibold">${v}</span></div>${sub ? `<p class="text-13 text-muted">${sub}</p>` : ''}<div class="mt-1.5 h-1.5 rounded-full bg-surface-3"><div class="h-full rounded-full ${tone}" style="width:${w}%"></div></div></li>`).join('')}</ul>`;
const top = card(`${head('Top suppliers by exposure', 'Open cases only', link('All suppliers'))}<div class="flex-1 px-5 pb-5 pt-4">${bars([['Pune Forge &amp; Motors', '₹12.5L', 100, '1 open case, 28% of exposure'], ['Taipei Semiconductor', '₹6.4L', 51, '1 open case, 14% of exposure'], ['Shenzhen Microtech', '₹4.8L', 38, '1 open case, 11% of exposure']])}</div>`, 'lg:col-span-4');
const risk = card(`${head('Suppliers by risk level', '12 suppliers rated today', link('Browse suppliers'))}<div class="flex-1 px-5 pb-3 pt-5"><div class="flex h-2.5 gap-[3px]">${[['danger', 8], ['high', 17], ['warning', 33], ['success', 42]].map(([t, w]) => `<span class="rounded-full bg-${t}-fill" style="width:${w}%"></span>`).join('')}</div><div class="mt-3">${legend([['Critical', 1, 'danger', 8], ['High', 2, 'high', 17], ['Medium', 4, 'warning', 33], ['Low', 5, 'success', 42]])}</div></div>`, 'lg:col-span-4');

/* ---------- feed / mix ---------- */
const feed = [['High', 'Line 2 fire halts production at Pune Forge', 'Pune Forge &amp; Motors', '2 Dec', 'Pending approval', '₹12.5L'], ['Medium', 'Port congestion delays Taipei shipments', 'Taipei Semiconductor', '1 Dec', 'Analyzing', '₹6.4L'], ['Critical', 'Road blockade stops Lagos deliveries', 'Lagos Logistics Co', '28 Nov', 'Recovered', '₹21L'], ['High', 'Batch QH-77 on hold at Shenzhen', 'Shenzhen Microtech', '26 Nov', 'Execution failed', '₹4.8L'], ['Low', 'Chennai Castings reduces capacity', 'Chennai Castings', '24 Nov', 'Rejected', '₹95K']];
const latest = card(`${head('Latest disruptions', 'Most recent risk cases', link('View all'))}<ul class="flex-1 px-2 pb-2 pt-2">${feed.map(([s, t, sup, d, st, amt]) => `<li><a class="group grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 rounded-md px-3 py-2.5 transition hover:bg-surface-2 sm:grid-cols-[auto_minmax(0,1fr)_9rem_4.5rem_auto]"><span class="flex h-9 w-9 items-center justify-center rounded-md ${SEV[s][3]}" title="${s}">${I(SEV[s][0], 'h-[18px] w-[18px]')}</span><span class="min-w-0"><span class="block truncate font-medium">${t}</span><span class="block truncate text-13 text-muted">${s} severity, ${sup}, ${d}</span></span><span class="col-start-2 sm:col-start-auto">${statusCell(st)}</span><span class="hidden text-right font-semibold sm:block">${amt}</span><span class="col-start-3 row-start-1 text-muted transition group-hover:translate-x-0.5 group-hover:text-primary sm:col-start-auto sm:row-start-auto">${I('ChevronRight')}</span></a></li>`).join('')}</ul>`, 'lg:col-span-8');
const _unused = (items, on) => `<div class="inline-flex h-8 items-center gap-0.5 rounded-md bg-surface-3/70 p-0.5 text-13 font-medium">${items.map((x) => `<button class="h-7 rounded-sm px-3 ${x === on ? 'bg-card text-foreground shadow-soft ring-1 ring-border' : 'text-muted hover:text-foreground'}">${x}</button>`).join('')}</div>`;
const mix = card(`${head('Suppliers by category', 'Where the network is concentrated')}<div class="flex-1 px-5 pb-5 pt-3">${segmented(['Category', 'Region'], 'Category')}<div class="mt-4">${bars([['Electronics', 4, 100], ['Metals', 3, 75], ['Logistics', 2, 50], ['Packaging', 2, 50], ['Chemicals', 1, 25]])}</div></div>`, 'lg:col-span-4');

const overview = shell('Overview', ['Workspace', 'Overview'], `<div class="space-y-5">
${pageHeader('Executive Overview', 'Good evening, Asha. Here is what is at risk and what needs a decision.', live('21:17') + B('Open Risk Command Center', 'secondary', I('ArrowRight')))}
<div class="grid gap-5 lg:grid-cols-12">${hero}${pending}</div>${strip}
<div class="grid gap-5 lg:grid-cols-12">${pipeline}${severity}</div>
<div class="grid gap-5 lg:grid-cols-12">${trend}${top}${risk}</div>
<div class="grid gap-5 lg:grid-cols-12">${latest}${mix}</div></div>`);
fs.writeFileSync('overview.html', page('Overview mock', overview));
