import { Moon, Sun } from 'lucide-react'
import { useTheme } from 'next-themes'
import useMounted from './useMounted'

/** The other one of light and dark, as one action. */
export function useThemeSwitch() {
  const { resolvedTheme, setTheme } = useTheme()
  const isDark = useMounted() && resolvedTheme === 'dark'
  const next = isDark ? 'light' : 'dark'

  return {
    label: next === 'dark' ? 'Switch to dark' : 'Switch to light',
    icon: next === 'dark' ? Moon : Sun,
    switchTheme: () => setTheme(next),
  }
}
