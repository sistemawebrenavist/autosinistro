import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          navy: 'var(--brand-navy)',
          'navy-hover': 'var(--brand-navy-hover)',
          red: 'var(--brand-red)',
          'red-hover': 'var(--brand-red-hover)',
        },
        surface: {
          DEFAULT: 'var(--surface-bg)',
          subtle: 'var(--surface-subtle)',
        },
        status: {
          positive: 'var(--status-positive)',
          warning: 'var(--status-warning)',
          negative: 'var(--status-negative)',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
    },
  },
  plugins: [require('tailwindcss-animate')],
};

export default config;
