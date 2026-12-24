import { type LucideIcon, Moon, Sun, SunMoon } from 'lucide-react'

type ThemeValue = 'system' | 'light' | 'dark'

const themes: { value: ThemeValue; label: string; icon: LucideIcon }[] = [
  { value: 'system', label: 'System', icon: SunMoon },
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
]

export default themes
