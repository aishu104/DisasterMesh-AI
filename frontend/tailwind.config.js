/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          950: '#050b16',
          900: '#091426',
          800: '#0f203c',
          700: '#162d52',
        },
      },
    },
  },
  plugins: [],
};
