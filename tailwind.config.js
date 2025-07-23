/**
 * CLAUDE.md対応: Phase 1 - Tailwind CSS設定
 * 
 * 効率的なスタイリングのためのTailwind設定
 */

/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        'las-primary': '#2563eb',
        'las-secondary': '#64748b',
        'las-accent': '#059669',
      },
      fontFamily: {
        'mono': ['Monaco', 'Menlo', 'Ubuntu Mono', 'monospace'],
      }
    },
  },
  plugins: [],
}