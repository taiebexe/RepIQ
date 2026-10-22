import type { Config } from 'tailwindcss'

const config: Config = {
  darkMode: 'class',
  content: [
    './app/**/*.{ts,tsx}',
    './components/**/*.{ts,tsx}',
    './lib/**/*.{ts,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        canvas: '#0c0c0b',
        surface: '#141413',
        raised: '#1c1c1a',
        line: {
          DEFAULT: '#262624',
          strong: '#363633',
        },
        ink: {
          DEFAULT: '#f0efec',
          2: '#c3c2b7',
        },
        muted: '#8a8983',
        faint: '#5e5d58',
        accent: {
          DEFAULT: '#e8642c',
          hover: '#f07843',
        },
        positive: '#3dbb5e',
        negative: '#f07171',
        caution: '#f0b429',
      },
      fontFamily: {
        sans: ['var(--font-sans)', 'system-ui', '-apple-system', 'sans-serif'],
      },
      fontSize: {
        '2xs': ['0.6875rem', { lineHeight: '1rem' }],
      },
      letterSpacing: {
        tightish: '-0.011em',
      },
    },
  },
  plugins: [],
}

export default config
