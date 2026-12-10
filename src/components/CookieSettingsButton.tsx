'use client'

import { type PropsWithChildren } from 'react'
import { useCookieSettings } from './CookieSettingsProvider'

interface Props extends PropsWithChildren {
  className?: string
}

export function CookieSettingsButton(props: Props) {
  const cookieSettings = useCookieSettings()

  return (
    <button type="button" onClick={cookieSettings.open} className={props.className}>
      {props.children}
    </button>
  )
}
