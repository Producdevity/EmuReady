/** The element's style reads `--kept-height`, its greatest height since it opened. */
export function keepHeight(element: HTMLElement | null) {
  if (!element) return
  let highest = 0
  const observer = new ResizeObserver(() => {
    if (element.offsetHeight <= highest) return
    highest = element.offsetHeight
    element.style.setProperty('--kept-height', `${highest}px`)
  })
  observer.observe(element)
  return () => observer.disconnect()
}
