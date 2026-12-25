import { useEffect, useEffectEvent } from 'react'
import * as z from 'zod'
import storageKeys from '@/data/storageKeys'
import { useLocalStorage } from '@/hooks/useLocalStorage'

const FIELD = 'input, textarea, select, [contenteditable="true"]'
const OPEN_LAYER = '[role="dialog"], [role="alertdialog"]'

/** Runs an action by its key, except while a field has the focus or a menu or dialog is open. */
export function useShortcuts(actions: Partial<Record<string, () => void>>) {
  const [isOn, setIsOn] = useLocalStorage(storageKeys.reviewShortcuts, true, z.boolean())

  const onKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (!isOn || event.repeat || event.ctrlKey || event.metaKey || event.altKey) return
    if (document.activeElement?.matches(FIELD) || document.querySelector(OPEN_LAYER)) return
    const action = actions[event.key.toLowerCase()]
    if (!action) return
    event.preventDefault()
    action()
  })

  useEffect(() => {
    const listener = (event: KeyboardEvent) => onKeyDown(event)
    document.addEventListener('keydown', listener)
    return () => document.removeEventListener('keydown', listener)
  }, [])

  return { isOn, toggle: () => setIsOn(!isOn) }
}
