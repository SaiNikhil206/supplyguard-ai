import animate from 'tailwindcss-animate';
import plugin from 'tailwindcss/plugin';

const h = (name) => `hsl(var(--${name}) / <alpha-value>)`;
/** A status hue: text/icon (DEFAULT), background (soft), border (line), solid mark (fill). */
const tone = (name) => ({ DEFAULT: h(name), soft: h(`${name}-soft`), line: h(`${name}-line`), fill: h(`${name}-fill`) });

const raised = '0 1px 2px 0 hsl(var(--shadow) / 0.06), 0 6px 16px -4px hsl(var(--shadow) / 0.10)';

/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    container: { center: true, padding: '1rem' },
    extend: {
      colors: {
        border: { DEFAULT: h('border'), strong: h('border-strong') },
        input: h('input'),
        ring: h('ring'),
        background: h('background'),
        foreground: h('foreground'),
        primary: { DEFAULT: h('primary'), foreground: h('primary-foreground'), hover: h('primary-hover'), active: h('primary-active') },
        lime: h('lime'),
        secondary: { DEFAULT: h('secondary'), foreground: h('secondary-foreground') },
        destructive: { DEFAULT: h('destructive'), foreground: h('destructive-foreground') },
        // NOTE: `muted` is the muted TEXT colour (legacy screens use text-muted); backgrounds use surface-2.
        muted: { DEFAULT: h('muted-text'), foreground: h('muted-text') },
        accent: { DEFAULT: h('accent'), foreground: h('accent-foreground') },
        popover: { DEFAULT: h('popover'), foreground: h('popover-foreground') },
        card: { DEFAULT: h('card'), foreground: h('card-foreground') },
        surface: { DEFAULT: h('card'), 2: h('surface-2'), 3: h('surface-3') },
        // legacy aliases kept so existing screens keep working
        bg: h('background'),
        text: h('foreground'),
        'primary-fg': h('primary-foreground'),
        sidebar: { DEFAULT: h('sidebar'), fg: h('sidebar-fg'), muted: h('sidebar-muted'), border: h('sidebar-border') },
        warm: { DEFAULT: h('warm'), foreground: h('warm-foreground') },
        hero: { DEFAULT: h('hero-from'), to: h('hero-to'), foreground: h('hero-foreground'), muted: h('hero-muted'), line: h('hero-line'), warn: h('hero-warn') },
        success: tone('success'),
        warning: tone('warning'),
        danger: tone('danger'),
        info: tone('info'),
        high: tone('high'),
        'on-danger': h('on-danger'),
        'on-warning': h('on-warning'),
        chart: { 1: h('chart-1'), 2: h('chart-2'), 3: h('chart-3'), 4: h('chart-4') },
        sev: { low: h('sev-low'), medium: h('sev-medium'), high: h('sev-high'), critical: h('sev-critical') },
      },
      borderRadius: { sm: '6px', md: '8px', lg: '12px', xl: '14px', '2xl': '18px' },
      fontFamily: {
        sans: ['"Outfit Variable"', 'Outfit', 'ui-sans-serif', 'system-ui', 'Segoe UI', 'Roboto', 'sans-serif'],
        mono: ['"JetBrains Mono Variable"', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'Consolas', 'monospace'],
      },
      fontSize: {
        xs: ['0.75rem', '1rem'],
        13: ['0.8125rem', '1.125rem'],
        sm: ['0.875rem', '1.3125rem'],
        base: ['0.9375rem', '1.375rem'],
        lg: ['1.0625rem', '1.5rem'],
        xl: ['1.25rem', '1.75rem'],
        '2xl': ['1.5rem', '1.875rem'],
        '3xl': ['1.75rem', '2.125rem'],
        '4xl': ['2.25rem', '2.5rem'],
        '5xl': ['2.75rem', '2.875rem'],
      },
      backgroundImage: {
        'sidebar-gradient': 'linear-gradient(180deg, hsl(var(--sidebar-from)) 0%, hsl(var(--sidebar-to)) 100%)',
        'brand-gradient': 'linear-gradient(135deg, hsl(var(--primary)) 0%, hsl(var(--brand-2)) 100%)',
        'warm-gradient': 'linear-gradient(135deg, hsl(var(--warm)) 0%, hsl(var(--brand-3)) 100%)',
      },
      boxShadow: {
        soft: '0 1px 2px 0 hsl(var(--shadow) / 0.05)',
        raised,
        lift: '0 2px 6px -1px hsl(var(--shadow) / 0.08), 0 16px 32px -8px hsl(var(--shadow) / 0.18)',
        dialog: '0 8px 16px -6px hsl(var(--shadow) / 0.14), 0 32px 64px -16px hsl(var(--shadow) / 0.34)',
        button: 'inset 0 1px 0 0 hsl(0 0% 100% / 0.16), 0 1px 2px 0 hsl(var(--shadow) / 0.22)',
        glow: raised, // alias until part 2
      },
      transitionDuration: { DEFAULT: '180ms', fast: '120ms', slow: '240ms', slower: '320ms' },
      transitionTimingFunction: { DEFAULT: 'cubic-bezier(.2,.8,.2,1)' },
      keyframes: {
        shimmer: { from: { backgroundPosition: '200% 0' }, to: { backgroundPosition: '-200% 0' } },
        'accordion-down': { from: { height: '0' }, to: { height: 'var(--radix-accordion-content-height)' } },
        'accordion-up': { from: { height: 'var(--radix-accordion-content-height)' }, to: { height: '0' } },
      },
      animation: {
        shimmer: 'shimmer 1.6s linear infinite',
        'accordion-down': 'accordion-down 240ms cubic-bezier(.2,.8,.2,1)',
        'accordion-up': 'accordion-up 240ms cubic-bezier(.2,.8,.2,1)',
      },
    },
  },
  plugins: [
    animate,
    // A plugin, not a `raw` screen: a raw entry in `screens` would disable every `max-*` variant.
    plugin(({ addVariant }) => addVariant('coarse', '@media (pointer: coarse)')),
  ],
};
