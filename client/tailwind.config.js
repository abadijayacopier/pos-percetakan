import forms from '@tailwindcss/forms';
import tailwindScrollbar from 'tailwind-scrollbar';

/** @type {import('tailwindcss').Config} */
export default {
  content: [
    './index.html',
    './src/**/*.{js,ts,jsx,tsx}',
  ],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Inter"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        display: ['"Plus Jakarta Sans"', '"Inter"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        pos: ['"Plus Jakarta Sans"', '"Inter"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        code: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
        barcode: ['"Libre Barcode 39"', 'cursive'],
      },
      borderRadius: {
        'coui-xs': 'var(--coui-radius-xs)',
        'coui-sm': 'var(--coui-radius-sm)',
        'coui-md': 'var(--coui-radius-md)',
        'coui-lg': 'var(--coui-radius-lg)',
        'coui-pill': 'var(--coui-radius-pill)',
      },
      colors: {
        primary: '#137fec',
        'primary-light': '#38bdf8',
        'primary-dark': '#0b4a8b',
        'background-light': '#eef4fb',
        'background-dark': '#070d18',
        coui: {
          canvas: 'var(--coui-bg-canvas)',
          surface: 'var(--coui-surface-glass)',
          elevated: 'var(--coui-surface-elevated)',
          glass: 'var(--coui-surface-glass-strong)',
          border: 'var(--coui-border-subtle)',
          rim: 'var(--coui-border-rim)',
          accent: 'var(--coui-accent)',
          accentDeep: 'var(--coui-accent-deep)',
        },
      },
      boxShadow: {
        'coui-glass': 'var(--coui-shadow-glass)',
        'coui-float': 'var(--coui-shadow-float)',
        'coui-glow': 'var(--coui-shadow-glow)',
      },
    },
  },
  plugins: [
    forms,
    tailwindScrollbar,
  ],
};
