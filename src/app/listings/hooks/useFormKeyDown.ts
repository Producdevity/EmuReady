import { type KeyboardEvent } from 'react'

/** Stops Enter in a field from sending an unfinished report. Chrome also submits from a select. */
export function useFormKeyDown() {
  function handleKeyDown(event: KeyboardEvent<HTMLFormElement>) {
    if (event.key !== 'Enter') return
    const isField =
      event.target instanceof HTMLInputElement || event.target instanceof HTMLSelectElement
    if (isField) event.preventDefault()
  }

  return { handleKeyDown }
}
