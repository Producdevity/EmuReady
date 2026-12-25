import { afterEach, expect, it, vi } from 'vitest'
import { scrollToElement } from './scroll-to-element'

afterEach(() => vi.unstubAllGlobals())

it.each([
  { matches: false, behavior: 'smooth' },
  { matches: true, behavior: 'instant' },
])('scrolls $behavior when less motion is $matches', ({ matches, behavior }) => {
  vi.stubGlobal('matchMedia', () => ({ matches }))
  const element = document.createElement('div')
  const scrollIntoView = vi.spyOn(element, 'scrollIntoView')

  scrollToElement(element, 'start')

  expect(scrollIntoView).toHaveBeenCalledWith({ behavior, block: 'start' })
})
