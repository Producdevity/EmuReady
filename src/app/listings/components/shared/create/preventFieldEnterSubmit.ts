function blockFieldEnter(event: KeyboardEvent) {
  if (event.key !== 'Enter') return
  if (event.target instanceof HTMLInputElement || event.target instanceof HTMLSelectElement) {
    event.preventDefault()
  }
}

/**
 * Form ref that stops Enter in a field from sending an unfinished report. Chrome also submits
 * from a select.
 */
export function preventFieldEnterSubmit(form: HTMLFormElement | null) {
  if (!form) return
  form.addEventListener('keydown', blockFieldEnter)
  return () => form.removeEventListener('keydown', blockFieldEnter)
}
