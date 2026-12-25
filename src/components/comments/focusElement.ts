/** A ref that takes the focus as soon as it is set, for the place a closed form came from. */
export function focusElement(element: HTMLElement | null) {
  element?.focus()
}
