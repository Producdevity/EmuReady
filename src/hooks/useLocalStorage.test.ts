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

  describe('basic functionality', () => {
    it('should return initial value when localStorage is empty', () => {
      const { result } = renderHook(() =>
        useLocalStorage('test-key', 'initial-value', StringSchema),
      )

      const [value] = result.current
      expect(value).toBe('initial-value')
    })

    it('should return stored value from localStorage', () => {
      localStorageMock.setItem('test-key', JSON.stringify('stored-value'))

      const { result } = renderHook(() =>
        useLocalStorage('test-key', 'initial-value', StringSchema),
      )

      const [value] = result.current
      expect(value).toBe('stored-value')
    })

    it('should update localStorage when value is set', () => {
      const { result } = renderHook(() =>
        useLocalStorage('test-key', 'initial-value', StringSchema),
      )

      act(() => {
        const [, setValue] = result.current
        setValue('new-value')
      })

      expect(localStorageMock.setItem).toHaveBeenCalledWith('test-key', JSON.stringify('new-value'))
    })
  })

  describe('function setValue', () => {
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

  describe('error handling', () => {
    it('should handle JSON parse errors gracefully', () => {
      const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

      localStorageMock.setItem('test-key', 'invalid-json{')

      const { result } = renderHook(() => useLocalStorage('test-key', 'fallback', StringSchema))

      const [value] = result.current
      expect(value).toBe('fallback')

      consoleErrorSpy.mockRestore()
    })

    it('should handle localStorage setItem errors', () => {
      const consoleWarnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})

      const originalSetItem = localStorageMock.setItem
      const setItemSpy = vi.spyOn(localStorageMock, 'setItem')
      setItemSpy.mockImplementation(() => {
        throw new Error('localStorage save error')
      })

      const { result } = renderHook(() => useLocalStorage('test-key', 'initial', StringSchema))

      expect(() => {
        act(() => {
          const [, setValue] = result.current
          setValue('new-value')
        })
      }).toThrow('localStorage save error')

      setItemSpy.mockRestore()
      localStorageMock.setItem = originalSetItem
      consoleWarnSpy.mockRestore()
    })

    it('should handle localStorage getItem errors during hydration', () => {
      const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

      const originalGetItem = localStorageMock.getItem
      const getItemSpy = vi.spyOn(localStorageMock, 'getItem')
      getItemSpy.mockImplementation(() => {
        throw new Error('localStorage read error')
      })

      const { result } = renderHook(() => useLocalStorage('test-key', 'fallback', StringSchema))

      const [value] = result.current
      expect(value).toBe('fallback')

      getItemSpy.mockRestore()
      localStorageMock.getItem = originalGetItem
      consoleErrorSpy.mockRestore()
    })
  })

  describe('disabled mode', () => {
    it('should not use localStorage when disabled', () => {
      const { result } = renderHook(() =>
        useLocalStorage('test-key', 'initial', StringSchema, false),
      )

      act(() => {
        const [, setValue] = result.current
        setValue('new-value')
      })

      const [value] = result.current
      expect(value).toBe('new-value')
      expect(localStorageMock.setItem).not.toHaveBeenCalled()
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

    it('rejects stored JSON that does not match the preference schema', () => {
      const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
      localStorageMock.setItem('number', JSON.stringify('not-a-number'))
      const { result } = renderHook(() => useLocalStorage('number', 5, NumberSchema))
      expect(result.current[0]).toBe(5)
      consoleError.mockRestore()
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
