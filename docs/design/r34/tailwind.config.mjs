import animate from 'file:///D:/hackathon/Hackathon-2027/frontend/node_modules/tailwindcss-animate/index.js';
const h = (n) => `hsl(var(--${n}) / <alpha-value>)`;
const tone = (n) => ({ DEFAULT: h(n), soft: h(`${n}-soft`), line: h(`${n}-line`), fill: h(`${n}-fill`) });
export default {
  darkMode: 'class', safelist: ['dark'],
  content: ['./*.html'],
  theme: {
    extend: {
      screens: { coarse: { raw: '(pointer: coarse)' } },
      colors: {
        border: { DEFAULT: h('border'), strong: h('border-strong') },
        input: h('input'), ring: h('ring'), background: h('background'), foreground: h('foreground'),
        primary: { DEFAULT: h('primary'), foreground: h('primary-foreground'), hover: h('primary-hover'), active: h('primary-active') },
        accent: { DEFAULT: h('accent'), foreground: h('accent-foreground') },
        muted: { DEFAULT: h('muted-text'), foreground: h('muted-text') },
        card: { DEFAULT: h('card'), foreground: h('foreground') },
        popover: { DEFAULT: h('popover'), foreground: h('foreground') },
        surface: { DEFAULT: h('card'), 2: h('surface-2'), 3: h('surface-3') },
        sidebar: { DEFAULT: h('sidebar'), fg: h('sidebar-fg'), muted: h('sidebar-muted'), border: h('sidebar-border') },
        hero: { DEFAULT: h('hero-from'), to: h('hero-to'), foreground: h('hero-foreground'), muted: h('hero-muted') },
        lime: h('lime'), 'on-danger': h('on-danger'), 'on-warning': h('on-warning'),
        success: tone('success'), warning: tone('warning'), danger: tone('danger'), info: tone('info'), high: tone('high'),
      },
      borderRadius: { sm: '6px', md: '8px', lg: '12px', xl: '14px', '2xl': '18px' },
      fontFamily: { sans: ['Outfit', 'ui-sans-serif', 'system-ui', 'Segoe UI', 'sans-serif'], mono: ['"JetBrains Mono"', 'ui-monospace', 'Consolas', 'monospace'] },
      fontSize: {
        xs: ['0.75rem', '1rem'], '13': ['0.8125rem', '1.125rem'], sm: ['0.875rem', '1.3125rem'], base: ['0.9375rem', '1.375rem'],
        lg: ['1.0625rem', '1.5rem'], xl: ['1.25rem', '1.75rem'], '2xl': ['1.5rem', '1.875rem'], '3xl': ['1.75rem', '2.125rem'], '4xl': ['2.25rem', '2.5rem'], '5xl': ['2.75rem', '2.875rem'],
      },
      boxShadow: {
        soft: '0 1px 2px 0 hsl(var(--shadow) / 0.05)',
        raised: '0 1px 2px 0 hsl(var(--shadow) / 0.06), 0 6px 16px -4px hsl(var(--shadow) / 0.10)',
        lift: '0 2px 6px -1px hsl(var(--shadow) / 0.08), 0 16px 32px -8px hsl(var(--shadow) / 0.18)',
        dialog: '0 8px 16px -6px hsl(var(--shadow) / 0.14), 0 32px 64px -16px hsl(var(--shadow) / 0.34)',
        button: 'inset 0 1px 0 0 hsl(0 0% 100% / 0.16), 0 1px 2px 0 hsl(var(--shadow) / 0.22)',
      },
    },
  },
  plugins: [animate],
};
