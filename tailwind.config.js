/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans Variable"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono Variable"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      colors: {
        // Ciepły "ember" pomarańcz — kolor marki
        brand: {
          50: '#fff5ef',
          100: '#ffe8d9',
          200: '#ffcdb0',
          300: '#ffab7d',
          400: '#ff8247',
          500: '#f9631f',
          600: '#e64a0c',
          700: '#bf380b',
          800: '#982e11',
          900: '#7a2911',
          950: '#421206',
        },
        // Głęboki grafitowo-granatowy — tła ciemnych paneli
        ink: {
          700: '#1c2740',
          800: '#141d31',
          900: '#0e1626',
          950: '#080d18',
        },
        slate: {
          850: '#151e2e',
          950: '#0b1120',
        }
      },
      boxShadow: {
        soft: '0 1px 2px rgba(15, 23, 42, 0.04), 0 4px 16px -6px rgba(15, 23, 42, 0.08)',
        lift: '0 2px 4px rgba(15, 23, 42, 0.04), 0 12px 32px -10px rgba(15, 23, 42, 0.18)',
        glow: '0 6px 20px -6px rgba(249, 99, 31, 0.55)',
      },
    },
  },
  plugins: [],
}
