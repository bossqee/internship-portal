/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class',
  content: [
    './src/app/**/*.{js,jsx}',
    './src/components/**/*.{js,jsx}',
    './src/lib/**/*.{js,jsx}',
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          DEFAULT: '#006B5E',
          hover: '#008575',
          deep: '#004D43',
          dark: '#003D35',
          soft: '#CCFBF1',
          tint: '#EDF5F3',
          container: '#E2EFEC',
        },
        secondary: {
          DEFAULT: '#0F766E',
          container: '#CCFBF1',
          on: '#003D35',
        },
        tertiary: {
          DEFAULT: '#C2410C',
          accent: '#EA580C',
          amber: '#D97706',
          container: '#FFEDD5',
          on: '#7C2D12',
        },
        surface: {
          DEFAULT: '#F4F8F7',
          low: '#EDF5F3',
          container: '#E2EFEC',
          card: '#FFFFFF',
        },
        navy: '#006B5E',
        crimson: '#C2410C',
        canvas: '#F4F8F7',
      },
      fontFamily: {
        display: ['Kanit', 'Noto Sans Thai', 'sans-serif'],
        body: ['Sarabun', 'IBM Plex Sans Thai', 'Leelawadee UI', 'sans-serif'],
        mono: ['Fira Code', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
    },
  },
  plugins: [],
};
