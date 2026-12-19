/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#eff6ff',
          100: '#dbeafe',
          200: '#bfdbfe',
          500: '#2563eb',
          600: '#1d4ed8',
          700: '#1e40af',
          900: '#0f2744',
          950: '#09182c',
        },
        gold: {
          400: '#fbbf24',
          500: '#d97706',
          600: '#b45309',
        },
      },
    },
  },
  plugins: [],
};
