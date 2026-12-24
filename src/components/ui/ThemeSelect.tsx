'use client'

import { useTheme } from 'next-themes'
import themes from '@/data/themes'
import useMounted from '@/hooks/useMounted'
import { SegmentedControl } from './form'

interface Props {
  className?: string
}

export function ThemeSelect(props: Props) {
  const { theme, setTheme } = useTheme()
  const mounted = useMounted()
  const chosen = mounted ? themes.find((option) => option.value === theme) : undefined

  return (
    <SegmentedControl
      label="Theme"
      size="sm"
      options={themes}
      value={chosen?.value ?? null}
      onChange={setTheme}
      className={props.className}
    />
  )
}
