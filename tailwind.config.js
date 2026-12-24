/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        forest: {
          50: '#f3f7f4',
          100: '#e2ece4',
          200: '#c5d9ca',
          300: '#9cbea5',
          400: '#6f9b7b',
          500: '#4e7d5c',
          600: '#3b6448',
          700: '#2f503a',
          800: '#26402f',
          900: '#1f3427',
          950: '#101d15',
        },
        earth: {
          50: '#faf7f2',
          100: '#f3ece0',
          200: '#e5d7c0',
          300: '#d4bd98',
          400: '#c09c6d',
          500: '#b18450',
          600: '#a37044',
          700: '#875839',
          800: '#6f4833',
          900: '#5b3c2c',
          950: '#311f16',
        },
      },
      fontFamily: {
        serif: ['"Cormorant Garamond"', 'Georgia', 'serif'],
        sans: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
