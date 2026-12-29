'use client'

import { Palette } from 'lucide-react'
import { useTheme } from 'next-themes'
import { COLOR_CHOICES } from '@/data/themes'
import useMounted from '@/hooks/useMounted'
import { cn } from '@/lib/utils'
import { Select } from './form'

interface Props {
  className?: string
}

export function ColorSelect(props: Props) {
  const { theme, setTheme } = useTheme()
  const isMounted = useMounted()
  const chosen = COLOR_CHOICES.find((choice) => choice.value === theme)

  return (
    <div className={cn('w-44', props.className)}>
      <Select
        label="Colors"
        size="sm"
        leftIcon={<Palette className="size-4.5" />}
        options={COLOR_CHOICES}
        value={isMounted ? chosen?.value : null}
        placeholder="Loading..."
        onChange={setTheme}
      />
    </div>
  )
}
