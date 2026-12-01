/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './app/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        // Thème « Océan profond »
        ocean: {
          950: '#050d1a',
          900: '#0b2540',
          700: '#0e7490',
          accent: '#22d3ee',
          soft: '#67e8f9',
          pale: '#a5f3fc',
          ink: '#e6f6ff',
        },
        // Couleurs de score (cf. lib/ui/format.ts, TONE_COLORS)
        score: {
          good: '#4ade80',
          mid: '#facc15',
          bad: '#f87171',
        },
        coef: {
          high: '#fdba74',
        },
      },
      fontFamily: {
        sans: ['var(--font-inter)', 'system-ui', '-apple-system', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
