import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/features/**/*.{js,ts,jsx,tsx,mdx}',
    './src/providers/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#f2f7f3',
          100: '#dfece2',
          200: '#bfd8c5',
          300: '#95bc9f',
          400: '#669a75',
          500: '#447d56',
          600: '#2f6343',
          700: '#245036',
          800: '#1d402c',
          900: '#183525',
          950: '#0d1f16',
        },
        surface: {
          DEFAULT: '#ffffff',
          muted: '#f7f8f6',
          subtle: '#f2f4f1',
        },
        ink: {
          DEFAULT: '#1f2a24',
          muted: '#5b6761',
          soft: '#6f7b75',
        },
        border: {
          DEFAULT: '#d9e1db',
          strong: '#b7c7bc',
        },
        success: { DEFAULT: '#2f7a4f', soft: '#eaf4ee' },
        warning: { DEFAULT: '#a8681d', soft: '#fbf4e8' },
        danger: { DEFAULT: '#b84a3c', soft: '#f9efee' },
        info: { DEFAULT: '#3f6f8f', soft: '#edf4f8' },
      },
      fontFamily: {
        sans: ['var(--font-sans)', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 2px rgba(24, 53, 37, 0.04), 0 1px 3px rgba(24, 53, 37, 0.02)',
      },
      borderRadius: {
        sm: '4px',
        DEFAULT: '6px',
        md: '8px',
      },
      maxWidth: {
        content: '1280px',
      },
      keyframes: {
        'fade-in': {
          from: { opacity: '0' },
          to: { opacity: '1' },
        },
      },
      animation: {
        'fade-in': 'fade-in 120ms ease-out',
      },
    },
  },
  plugins: [],
};

export default config;
