export default {
  darkMode: 'class',
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Space Grotesk', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      colors: {
        bg: 'var(--bg)',
        panel: 'var(--panel)',
        panel2: 'var(--panel2)',
        line: 'var(--line)',
        line2: 'var(--line2)',
        ink: 'var(--ink)',
        ink2: 'var(--ink2)',
        mut: 'var(--mut)',
        acc: {
          DEFAULT: 'var(--acc)',
          h: 'var(--acc-h)',
          soft: 'var(--acc-soft)',
          deep: 'var(--acc-deep)',
          fill: 'var(--acc-fill)',
          'fill-h': 'var(--acc-fill-h)',
        },
        cy: 'var(--cy)',
        good: 'var(--good)',
        bad: 'var(--bad)',
        warn: 'var(--warn)',
      },
      borderRadius: {
        tile: 'var(--ct-rad)',
        btn: '9px',
        input: '9px',
        nav: '10px',
      },
      boxShadow: {
        tile: 'var(--tile-sh)',
      },
    },
  },
  plugins: [],
}
