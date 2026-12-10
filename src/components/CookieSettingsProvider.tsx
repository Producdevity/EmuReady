'use client'

import { createContext, useContext, useMemo, useState, type PropsWithChildren } from 'react'

const CookieSettingsContext = createContext({
  isOpen: false,
  open: () => {},
  close: () => {},
})

export function CookieSettingsProvider(props: PropsWithChildren) {
  const [isOpen, setIsOpen] = useState(false)
  const value = useMemo(
    () => ({ isOpen, open: () => setIsOpen(true), close: () => setIsOpen(false) }),
    [isOpen],
  )

  return (
    <CookieSettingsContext.Provider value={value}>{props.children}</CookieSettingsContext.Provider>
  )
}

export function useCookieSettings() {
  return useContext(CookieSettingsContext)
}
