
/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: [
    "./index.html",
    "./{components,services,src}/**/*.{js,ts,jsx,tsx}",
    "./App.tsx",
  ],
  theme: {
    extend: {
      colors: {
        tumbi: {
          50: '#fff7ed',
          100: '#ffedd5',
          200: '#fed7aa',
          300: '#fdba74',
          400: '#fb923c',
          500: '#f97316', // Vibrant construction orange matching the logo
          600: '#ea580c',
          700: '#c2410c',
          800: '#9a3412',
          900: '#7c2d12',
          950: '#431407',
        },
        dark: {
          bg: '#1a1a1a', // Main background
          card: '#2c2c2c', // Card background
          border: '#3a3a3a', // Border color
          text: '#e0e0e0', // Primary text
          subtext: '#a0a0a0', // Secondary text
        }
      }
    },
  },
  plugins: [],
}
