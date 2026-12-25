/**
 * A ref for a surface whose content changes while people search or filter it. Its style sets a
 * minimum height from `--kept-height`, the greatest height it has had since it opened.
 */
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
