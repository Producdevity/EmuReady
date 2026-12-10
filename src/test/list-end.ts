import { act } from '@testing-library/react'
import { vi } from 'vitest'

/** Replaces IntersectionObserver, so a test can decide when the end of a list comes into view. */
export function mockListEnd() {
  const observers = new Set<IntersectionObserverCallback>()

  vi.stubGlobal(
    'IntersectionObserver',
    class implements IntersectionObserver {
      readonly root = null
      readonly rootMargin = ''
      readonly scrollMargin = ''
      readonly thresholds = []

      constructor(
        private readonly callback: IntersectionObserverCallback,
        private readonly options?: IntersectionObserverInit,
      ) {}

      observe() {
        // Popover positioning observes too, but against the page instead of a list.
        if (this.options?.root instanceof Element) observers.add(this.callback)
      }
      unobserve() {
        observers.delete(this.callback)
      }
      disconnect() {
        observers.delete(this.callback)
      }
      takeRecords(): IntersectionObserverEntry[] {
        return []
      }
    },
  )

  return {
    isWatched: () => observers.size > 0,
    async reach() {
      const target = document.createElement('div')
      const rect = target.getBoundingClientRect()
      const entry: IntersectionObserverEntry = {
        target,
        time: 0,
        isIntersecting: true,
        intersectionRatio: 1,
        boundingClientRect: rect,
        intersectionRect: rect,
        rootBounds: null,
      }
      await act(async () => {
        for (const callback of observers) callback([entry], new IntersectionObserver(callback))
      })
    },
  }
}
