/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#1a1a2e',
        paper: '#f5f5f0',
        accent: '#16213e',
      },
    },
  },
  plugins: [],
}
