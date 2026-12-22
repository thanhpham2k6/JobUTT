/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          50: '#F4F3FA',
          100: '#E8E5F5',
          200: '#CFC9E8',
          600: '#3D2E7A',
          700: '#2D1F5E',
          800: '#19143C',
          900: '#110D2B',
        },
        utt: {
          50: '#FFF5F0',
          100: '#FFE7DB',
          200: '#FFCBB2',
          300: '#FFA15B',
          400: '#FF703C',
          500: '#F57234',
          600: '#E94B02',
          700: '#D43D00',
          800: '#B53400',
        },
      },
    },
  },
  plugins: [],
};
