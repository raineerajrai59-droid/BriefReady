/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        canvas: '#F8F8FB',
        surface: '#FFFFFF',
        ink: {
          DEFAULT: '#181826',
          muted: '#475569',
        },
        hairline: '#E5E7EB',
        violet: {
          primary: '#6D4AFF',
          hover: '#5B39E6',
          soft: '#F3F0FF',
          border: '#DDD6FE',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'sans-serif'],
        display: ['Plus Jakarta Sans', 'Inter', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'Monaco', 'Consolas', 'monospace'],
      },
      boxShadow: {
        card: '0 1px 3px rgba(24, 24, 38, 0.04), 0 1px 2px rgba(24, 24, 38, 0.02)',
        cardHover: '0 8px 20px -6px rgba(109, 74, 255, 0.14), 0 2px 6px rgba(24, 24, 38, 0.04)',
        popover: '0 14px 32px -8px rgba(24, 24, 38, 0.16), 0 2px 8px rgba(24, 24, 38, 0.06)',
      },
    },
  },
  plugins: [],
};
