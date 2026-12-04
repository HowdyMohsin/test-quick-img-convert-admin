/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./app/**/*.{js,ts,jsx,tsx}', './components/**/*.{js,ts,jsx,tsx}', './lib/**/*.{js,ts}'],
  // Theme follows the operating system automatically: dark: variants
  // apply when the system is in dark mode and flip back live when the
  // system theme changes. No toggle — the owner wants auto only.
  darkMode: 'media',
  theme: {
    extend: {
      colors: {
        // Theme-aware tokens: values come from CSS variables defined in
        // globals.css, which flip under prefers-color-scheme: dark. Every
        // class using these tokens (bg-surface, text-ink, …) flips
        // automatically; the light values are identical to before.
        primary: 'rgb(var(--color-primary) / <alpha-value>)',
        ink: 'rgb(var(--color-ink) / <alpha-value>)',
        muted: 'rgb(var(--color-muted) / <alpha-value>)',
        surface: 'rgb(var(--color-surface) / <alpha-value>)',
        soft: 'rgb(var(--color-soft) / <alpha-value>)',
        line: 'rgb(var(--color-line) / <alpha-value>)',
        success: '#16A34A', warn: '#D97706', danger: '#DC2626',
      },
      borderRadius: { card: '12px', lg2: '16px', xl2: '24px' },
      fontFamily: { sans: ['Inter', 'system-ui', 'sans-serif'] },
    },
  },
  plugins: [],
};
