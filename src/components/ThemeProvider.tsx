'use client'

import { ThemeProvider as NextThemeProvider } from 'next-themes'
import { type PropsWithChildren } from 'react'
import storageKeys from '@/data/storageKeys'
import { COLOR_SETS } from '@/data/themes'

function ThemeProvider(props: PropsWithChildren) {
  return (
    <NextThemeProvider
      storageKey={storageKeys.theme}
      attribute="class"
      themes={COLOR_SETS.map((set) => set.value)}
      defaultTheme="system"
      enableSystem
      disableTransitionOnChange
    >
      {props.children}
    </NextThemeProvider>
  )
}

export default ThemeProvider
