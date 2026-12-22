/** Recharts colours as token strings, so no chart needs a hex value and both themes work. */
export const chartTheme = {
  primary: 'hsl(var(--primary))',
  /** Only for charts where the reader must tell series apart, in this order. */
  series: ['hsl(var(--chart-1))', 'hsl(var(--chart-2))', 'hsl(var(--chart-3))', 'hsl(var(--chart-4))'],
  grid: 'hsl(var(--border))',
  axisTick: { fill: 'hsl(var(--muted-text))', fontSize: 12 },
  cursor: { fill: 'hsl(var(--surface-2))', stroke: 'hsl(var(--border-strong))' },
} as const;
