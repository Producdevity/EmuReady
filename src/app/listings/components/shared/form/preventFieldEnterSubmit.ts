function blockFieldEnter(event: KeyboardEvent) {
  if (event.key === 'Enter' && event.target instanceof HTMLInputElement) event.preventDefault()
}

/** Form ref that stops Enter in a field from sending an unfinished report. */
export function preventFieldEnterSubmit(form: HTMLFormElement | null) {
  if (!form) return
  form.addEventListener('keydown', blockFieldEnter)
  return () => form.removeEventListener('keydown', blockFieldEnter)
}
