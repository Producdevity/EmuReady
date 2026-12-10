import { type KeyboardEvent } from 'react'

/** Stops Enter in a text field from sending an unfinished report. */
export function useFormKeyDown() {
  function handleKeyDown(event: KeyboardEvent<HTMLFormElement>) {
    if (event.key === 'Enter' && event.target instanceof HTMLInputElement) event.preventDefault()
  }

  return { handleKeyDown }
}
