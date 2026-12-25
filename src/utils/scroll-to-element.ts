import { prefersLessMotion } from './prefers-less-motion'

export function scrollToElement(element: Element | null, block: ScrollLogicalPosition) {
  element?.scrollIntoView({ behavior: prefersLessMotion() ? 'instant' : 'smooth', block })
}
