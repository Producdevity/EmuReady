import { useEffect, useEffectEvent } from 'react'
import { z } from 'zod'
import storageKeys from '@/data/storageKeys'
import { useLocalStorage } from '@/hooks/useLocalStorage'

const TYPING = 'input:not([type="checkbox"]), textarea, select, [contenteditable="true"]'
const OPEN_LAYER = '[role="dialog"], [role="alertdialog"]'

/** Runs an action by its key, except while someone types or has a menu or dialog open. */
export function useShortcuts(actions: Partial<Record<string, () => void>>) {
  const [isOn, setIsOn] = useLocalStorage(storageKeys.reviewShortcuts, true, z.boolean())

  const onKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (!isOn || event.repeat || event.ctrlKey || event.metaKey || event.altKey) return
    if (event.target instanceof Element && event.target.closest(`${TYPING}, ${OPEN_LAYER}`)) return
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
