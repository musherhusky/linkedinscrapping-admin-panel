import { useState, useEffect } from 'react';

// Apply the theme by toggling the `dark` class on <html> (Tailwind class strategy).
function applyTheme(theme) {
  const root = document.documentElement;
  if (theme === 'dark') root.classList.add('dark');
  else root.classList.remove('dark');
}

// Read the persisted theme, defaulting to 'light'.
export function getInitialTheme() {
  try { return localStorage.getItem('theme') === 'dark' ? 'dark' : 'light'; }
  catch { return 'light'; }
}

// Called once at startup (main.jsx) so the class is set before first paint.
export function initTheme() {
  applyTheme(getInitialTheme());
}

// Hook: current theme + a persisting toggle.
export function useTheme() {
  const [theme, setTheme] = useState(getInitialTheme);

  useEffect(() => { applyTheme(theme); }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => {
      const next = prev === 'dark' ? 'light' : 'dark';
      try { localStorage.setItem('theme', next); } catch { /* ignore */ }
      return next;
    });
  };

  return { theme, toggleTheme };
}
