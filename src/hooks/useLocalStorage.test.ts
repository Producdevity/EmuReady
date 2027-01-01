import { renderHook, render, screen, act } from '@testing-library/react'
import { createElement } from 'react'
import { renderToString } from 'react-dom/server'
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import * as z from 'zod'
import toast from '@/lib/toast'
import { useLocalStorage } from './useLocalStorage'

const StringSchema = z.string()
const NumberSchema = z.number()

const localStorageMock = (() => {
  let store: Record<string, string> = {}

  return {
    getItem: vi.fn((key: string) => store[key] || null),
    setItem: vi.fn((key: string, value: string) => {
      store[key] = value
    }),
    removeItem: vi.fn((key: string) => {
      delete store[key]
    }),
    clear: vi.fn(() => {
      store = {}
    }),
  }
})()

vi.mock('@/lib/toast', () => ({ default: { warning: vi.fn() } }))

Object.defineProperty(window, 'localStorage', {
  value: localStorageMock,
  configurable: true,
  writable: true,
})

describe('useLocalStorage', () => {
  beforeEach(() => {
    localStorageMock.clear()
    vi.clearAllMocks()
  })

  afterEach(() => {
    localStorageMock.clear()
  })

  describe('saving', () => {
    it('starts with the initial value and saves a new one', () => {
      const { result } = renderHook(() => useLocalStorage('test-key', 'initial', StringSchema))
      expect(result.current[0]).toBe('initial')

      act(() => result.current[1]('new-value'))

      expect(result.current[0]).toBe('new-value')
      expect(localStorageMock.setItem).toHaveBeenCalledWith('test-key', '"new-value"')
    })

    it('does not rewrite or dispatch an event for an unchanged stored value', () => {
      localStorageMock.setItem('unchanged', '5')
      const changed = vi.fn()
      window.addEventListener('storage', changed)
      try {
        const { result } = renderHook(() => useLocalStorage('unchanged', 0, NumberSchema))
        localStorageMock.setItem.mockClear()
        act(() => result.current[1](5))
        expect(localStorageMock.setItem).not.toHaveBeenCalled()
        expect(changed).not.toHaveBeenCalled()
      } finally {
        window.removeEventListener('storage', changed)
      }
    })

    it('keeps failed background writes local without displaying a save-error toast', () => {
      const warning = vi.spyOn(console, 'warn').mockImplementation(() => {})
      const { result } = renderHook(() => useLocalStorage('background', 0, NumberSchema))
      localStorageMock.setItem.mockImplementationOnce(() => {
        throw new Error('Storage blocked')
      })
      try {
        act(() => {
          expect(() => result.current[1](5, { notifyOnError: false })).toThrow('Storage blocked')
        })
        expect(result.current[0]).toBe(5)
        expect(toast.warning).not.toHaveBeenCalled()
      } finally {
        warning.mockRestore()
      }
    })
  })

  describe('unusable storage', () => {
    it.each([
      { problem: 'broken JSON', stored: 'invalid-json{' },
      { problem: 'a value of another kind', stored: '"not-a-number"' },
    ])('falls back to the initial value for $problem', ({ stored }) => {
      const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
      localStorageMock.setItem('number', stored)

      const { result } = renderHook(() => useLocalStorage('number', 5, NumberSchema))

      expect(result.current[0]).toBe(5)
      consoleError.mockRestore()
    })

    it('falls back to the initial value when the browser refuses to read', () => {
      const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
      const getItem = vi.spyOn(localStorageMock, 'getItem').mockImplementation(() => {
        throw new Error('Storage blocked')
      })

      const { result } = renderHook(() => useLocalStorage('number', 5, NumberSchema))

      expect(result.current[0]).toBe(5)
      getItem.mockRestore()
      consoleError.mockRestore()
    })
  })

  describe('external storage subscription', () => {
    it('keeps two mounted consumers of the same key in sync', () => {
      const first = renderHook(() => useLocalStorage('shared', 0, NumberSchema))
      const second = renderHook(() => useLocalStorage('shared', 0, NumberSchema))
      act(() => first.result.current[1](7))
      expect(first.result.current[0]).toBe(7)
      expect(second.result.current[0]).toBe(7)
    })

    it('uses the latest value across consecutive functional writes from different consumers', () => {
      const first = renderHook(() => useLocalStorage('counter', 0, NumberSchema))
      const second = renderHook(() => useLocalStorage('counter', 0, NumberSchema))
      act(() => {
        first.result.current[1]((previous) => previous + 1)
        second.result.current[1]((previous) => previous + 1)
      })
      expect(first.result.current[0]).toBe(2)
      expect(second.result.current[0]).toBe(2)
    })

    it('preserves consecutive functional updates when persistence is disabled', () => {
      const { result } = renderHook(() => useLocalStorage('local-counter', 0, NumberSchema, false))
      act(() => {
        result.current[1]((previous) => previous + 1)
        result.current[1]((previous) => previous + 1)
      })
      expect(result.current[0]).toBe(2)
      expect(localStorageMock.setItem).not.toHaveBeenCalled()
    })

    it('updates on matching storage events from another document', () => {
      const { result } = renderHook(() => useLocalStorage('watched', 'initial', StringSchema))
      localStorageMock.setItem('watched', JSON.stringify('another-tab'))
      act(() => {
        window.dispatchEvent(new StorageEvent('storage', { key: 'unrelated' }))
      })
      expect(result.current[0]).toBe('initial')
      act(() => {
        window.dispatchEvent(new StorageEvent('storage', { key: 'watched' }))
      })
      expect(result.current[0]).toBe('another-tab')
    })

    it('does not revive a failed local draft after external values change back', () => {
      localStorageMock.setItem('failed-draft', '0')
      const { result } = renderHook(() => useLocalStorage('failed-draft', 0, NumberSchema))
      const consoleWarn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      const setItem = vi.spyOn(localStorageMock, 'setItem').mockImplementationOnce(() => {
        throw new Error('Quota exceeded')
      })
      act(() => {
        expect(() => result.current[1](7)).toThrow('Quota exceeded')
      })
      expect(result.current[0]).toBe(7)
      expect(toast.warning).toHaveBeenCalledOnce()
      act(() => {
        localStorageMock.setItem('failed-draft', '1')
        window.dispatchEvent(new StorageEvent('storage', { key: 'failed-draft' }))
      })
      expect(result.current[0]).toBe(1)
      act(() => {
        localStorageMock.setItem('failed-draft', '0')
        window.dispatchEvent(new StorageEvent('storage', { key: 'failed-draft' }))
      })
      expect(result.current[0]).toBe(0)
      setItem.mockRestore()
      consoleWarn.mockRestore()
    })

    it('does not reuse a draft from a different key', () => {
      const { result, rerender } = renderHook(
        ({ key }) => useLocalStorage(key, 'initial', StringSchema),
        { initialProps: { key: 'first' } },
      )
      act(() => result.current[1]('first-draft'))
      localStorageMock.setItem('second', JSON.stringify('second-value'))
      rerender({ key: 'second' })
      expect(result.current[0]).toBe('second-value')
    })

    it('hydrates from the server value before displaying saved client preferences', () => {
      localStorageMock.setItem('hydration', JSON.stringify('client-value'))
      function Preference() {
        return useLocalStorage('hydration', 'server-value', StringSchema)[0]
      }
      const element = createElement(Preference)
      const markup = renderToString(element)
      expect(markup).toBe('server-value')
      const container = document.createElement('div')
      container.innerHTML = markup
      document.body.append(container)
      const recoverableError = vi.fn()
      render(element, { container, hydrate: true, onRecoverableError: recoverableError })
      expect(screen.getByText('client-value')).toBeInTheDocument()
      expect(recoverableError).not.toHaveBeenCalled()
    })
  })
})
