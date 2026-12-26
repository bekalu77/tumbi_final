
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
          500: '#ea580c', // Friendly warm burnt orange/amber
          600: '#c2410c',
          700: '#9a3412',
          800: '#7c2d12',
          900: '#431407',
          950: '#290b02',
        },
        dark: {
          bg: '#121212', // Premium deep dark background
          card: '#1e1e1e', // Rich dark card background
          border: '#2c2c2c', // Subtle border
          text: '#f3f4f6', // Clean light text
          subtext: '#9ca3af', // Muted text
        }
      }
    },
  },
  plugins: [],
}
