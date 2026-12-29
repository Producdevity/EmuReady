/** Focusing the dialog itself reads out its title and keeps the touch keyboard closed. */
export function focusDialog(event: Event) {
  event.preventDefault()
  if (event.currentTarget instanceof HTMLElement) event.currentTarget.focus()
}
