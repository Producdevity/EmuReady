import { afterEach, expect, it, vi } from 'vitest'
import { keepHeight } from './keepHeight'

afterEach(() => vi.unstubAllGlobals())

it('keeps the greatest height of a surface until it closes', () => {
  const disconnect = vi.fn()
  let resize = () => {}
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(callback: () => void) {
        resize = callback
      }
      observe = vi.fn()
      disconnect = disconnect
    },
  )
  const surface = document.createElement('div')
  const setHeight = (height: number) => {
    Object.defineProperty(surface, 'offsetHeight', { value: height, configurable: true })
    resize()
    return surface.style.getPropertyValue('--kept-height')
  }

  const close = keepHeight(surface)
  expect(setHeight(300)).toBe('300px')
  expect(setHeight(120)).toBe('300px')
  expect(setHeight(410)).toBe('410px')

  close?.()
  expect(disconnect).toHaveBeenCalledOnce()
})
