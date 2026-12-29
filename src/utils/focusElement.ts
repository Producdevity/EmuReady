/**
 * A ref that gives the focus to its element when it appears. It must be the same function on every
 * render, otherwise React sets it again and takes the focus back.
 */
export function focusElement(element: HTMLElement | null) {
  element?.focus()
}
