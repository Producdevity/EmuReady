'use client'

import { Pointer } from 'lucide-react'
import * as z from 'zod'
import { BUTTON_STYLES, DEFAULT_BUTTON_STYLE } from '@/data/button-styles'
import storageKeys from '@/data/storageKeys'
import { useLocalStorage } from '@/hooks/useLocalStorage'
import { Select } from './form'

const ButtonStyleSchema = z.enum(BUTTON_STYLES.map((style) => style.value))

const OPTIONS = BUTTON_STYLES.map((style) => ({
  ...style,
  sample: (
    <span
      aria-hidden
      data-button-style={style.value}
      className="contrast-line size-7.5 shrink-0 rounded-full bg-button-face shadow-button"
    />
  ),
}))

export function ButtonStyleSelect() {
  const [buttonStyle, setButtonStyle, isHydrated] = useLocalStorage<
    z.output<typeof ButtonStyleSchema>
  >(storageKeys.buttonStyle, DEFAULT_BUTTON_STYLE, ButtonStyleSchema)

  return (
    <Select
      label="Button style"
      size="sm"
      leftIcon={<Pointer className="size-4.5" />}
      options={OPTIONS}
      value={isHydrated ? buttonStyle : null}
      placeholder="Loading..."
      onChange={setButtonStyle}
    />
  )
}
