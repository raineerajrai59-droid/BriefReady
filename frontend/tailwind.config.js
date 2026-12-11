/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        canvas: '#F6F7FB',
        surface: '#FFFFFF',
        ink: {
          DEFAULT: '#20243A',
          muted: '#73798C',
        },
        hairline: '#EAECF2',
        saas: {
          blue: '#4F6BED',
          softBlue: '#EAF0FF',
          purple: '#8064D8',
          softPurple: '#F1EBFF',
          teal: '#159D91',
          softTeal: '#E4F7F3',
          orange: '#E99A42',
          softOrange: '#FFF2E2',
          pink: '#D96B9B',
          softPink: '#FCEBF3',
          green: '#399B70',
          softGreen: '#E7F6ED',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'sans-serif'],
        display: ['Plus Jakarta Sans', 'Inter', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'Monaco', 'Consolas', 'monospace'],
      },
      boxShadow: {
        card: '0 2px 8px rgba(32, 36, 58, 0.04), 0 1px 2px rgba(32, 36, 58, 0.03)',
        cardHover: '0 8px 20px -4px rgba(79, 107, 237, 0.12), 0 2px 6px rgba(32, 36, 58, 0.05)',
        popover: '0 12px 28px -6px rgba(32, 36, 58, 0.14), 0 2px 6px rgba(32, 36, 58, 0.06)',
      },
    },
  },
  plugins: [],
};
