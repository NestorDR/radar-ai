/**
 * Theme hook keeping dark mode (slate-blue) as the default and syncing user toggles
 * to both `<html class="dark">` and `localStorage`.
 */

import { useEffect, useState } from 'react'

export type ThemeMode = 'dark' | 'light'

// Keep in sync with the pre-paint inline script in index.html.
const THEME_STORAGE_KEY = 'radar-theme'

function getInitialTheme(): ThemeMode {
  try {
    return localStorage.getItem(THEME_STORAGE_KEY) === 'light' ? 'light' : 'dark'
  } catch {
    return 'dark'
  }
}

export function useTheme(): { theme: ThemeMode; toggleTheme: () => void } {
  // useState with a lazy initializer reads localStorage once on mount without extra renders.
  const [theme, setTheme] = useState<ThemeMode>(getInitialTheme)

  // useEffect syncs React state changes out to the DOM root class and localStorage side-effects.
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark')
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme)
    } catch {
      // Ignore storage quota or private-browsing errors.
    }
  }, [theme])

  function toggleTheme() {
    setTheme((current) => (current === 'dark' ? 'light' : 'dark'))
  }

  return { theme, toggleTheme }
}
