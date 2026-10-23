/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        'plx-bg': 'var(--plx-bg)',
        'plx-surface': 'var(--plx-surface)',
        'plx-card': 'var(--plx-card)',
        'plx-card-header': 'var(--plx-card-header)',
        'plx-border': 'var(--plx-border)',
        'plx-border-hover': 'var(--plx-border-hover)',
        'plx-border-focus': 'var(--plx-border-focus)',
        'plx-text': 'var(--plx-text)',
        'plx-text-muted': 'var(--plx-text-muted)',
        'plx-accent': 'var(--plx-accent)',
        'plx-accent-glow': 'var(--plx-accent-glow)',
        'prism-primary': 'var(--prism-primary)',
        'prism-secondary': 'var(--prism-secondary)',
        'prism-tertiary': 'var(--prism-tertiary)',
        'prism-quaternary': 'var(--prism-quaternary)',
        'prism-success': 'var(--prism-success)',
        'prism-warning': 'var(--prism-warning)',
        'prism-danger': 'var(--prism-danger)',
        'plx-guide-line': 'var(--plx-guide-line)'
      },
      fontFamily: {
        display: ['var(--plx-font-display)', 'system-ui', 'sans-serif'],
        mono: ['var(--plx-font-mono)', 'monospace'],
      }
    },
  },
  plugins: [],
}
