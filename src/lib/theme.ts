import type { AppTheme } from './types'

// index.html reads KEY too, before the first paint, so a light theme does not flash dark while the app loads.
const KEY = 'dreampocket.theme'
const DARK = 'dreampocket.dark'
const CHROME: Record<AppTheme, string> = { midnight: '#080f1c', black: '#000000', daylight: '#eef1f0' }
const isTheme = (v: string | null | undefined): v is AppTheme => !!v && v in CHROME
const read = (key: string) => { try { return localStorage.getItem(key) } catch { return null } }

export const currentTheme = (): AppTheme => {
  const v = document.documentElement.dataset.theme
  return isTheme(v) ? v : 'midnight'
}
/** Where a light and dark switch goes next. Remembers which dark theme was in use. */
export const oppositeTheme = (theme: AppTheme): AppTheme => (theme !== 'daylight' ? 'daylight' : read(DARK) === 'black' ? 'black' : 'midnight')

/** Switches in one step. Without pausing transitions, every surface would fade at its own speed. */
export function applyTheme(theme: AppTheme) {
  const root = document.documentElement
  if (root.dataset.theme !== theme) {
    const pause = document.createElement('style')
    pause.textContent = '*,*::before,*::after{transition:none !important}'
    document.head.append(pause)
    root.dataset.theme = theme
    void getComputedStyle(document.body).opacity
    requestAnimationFrame(() => pause.remove())
  }
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', CHROME[theme])
  try {
    localStorage.setItem(KEY, theme)
    if (theme !== 'daylight') localStorage.setItem(DARK, theme)
  } catch { /* Storage can be blocked. The theme still applies to this visit. */ }
}
