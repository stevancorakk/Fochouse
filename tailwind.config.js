/** @type {import('tailwindcss').Config} */
const v = name => `rgb(var(--${name}) / <alpha-value>)`

const SYSTEM = [
  'ui-rounded', '"SF Pro Rounded"', '-apple-system', 'BlinkMacSystemFont', '"SF Pro Text"', '"Segoe UI Variable Text"',
  '"Segoe UI"', 'Roboto', '"Helvetica Neue"', 'Arial', 'sans-serif',
]

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: ['class', '[data-theme="dark"]'],
  theme: {
    extend: {
      colors: {
        // Boje koje se menjaju sa temom (vrednosti su u src/index.css)
        ground: v('ground'),
        surface: v('surface'),
        ink: v('ink'),
        line: v('line'),
        muted: v('muted'),
        body: v('body'),
        faint: v('faint'),
        accent: { DEFAULT: '#636B2F', dark: '#3D4127', soft: v('accent-soft'), text: v('accent-text') },
        lime: '#D4DE95',
        sage: '#BAC095',
        ok: { bg: v('ok-bg'), fg: v('ok-fg') },
        warn: { bg: v('warn-bg'), fg: v('warn-fg'), line: v('warn-line') },
        danger: v('danger'),
        lvl: { 0: v('lvl0'), 1: v('lvl1'), 2: v('lvl2'), 3: v('lvl3'), 4: v('lvl4') },
        // Tamni paneli (meni, odbrojavanje, fokus) — tamni u obe teme
        night: v('night'),
        panel: { DEFAULT: v('panel'), track: v('panel-track') },
        heat: { DEFAULT: '#D4DE95', label: '#D4DE95' },
        side: '#DCDFC4',
      },
      fontFamily: {
        sans: SYSTEM,
        display: SYSTEM,
      },
    },
  },
  plugins: [],
}
