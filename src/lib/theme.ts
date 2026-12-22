import { useEffect } from 'react'
import type { Theme } from './types'

/** Postavlja data-theme na <html> i prati sistemsku temu kad je izabrano "system" */
export function useApplyTheme(theme: Theme) {
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const apply = () => {
      const dark = theme === 'dark' || (theme === 'system' && mq.matches)
      document.documentElement.dataset.theme = dark ? 'dark' : 'light'
      try { localStorage.setItem('fochouse-theme', theme) } catch { /* ignore */ }
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#14160E' : '#F5F3E7')
    }
    apply()
    mq.addEventListener('change', apply)
    return () => mq.removeEventListener('change', apply)
  }, [theme])
}
