import { renderHook, act } from '@testing-library/react'
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import useDebouncedValue from './useDebouncedValue'

describe('useDebouncedValue', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  describe('basic debouncing', () => {
    it('should return initial value immediately', () => {
      const { result } = renderHook(() => useDebouncedValue('initial', 500))

      expect(result.current).toBe('initial')
    })

    it('should debounce value changes', () => {
      const { result, rerender } = renderHook(
        ({ value, delay }) => useDebouncedValue(value, delay),
        {
          initialProps: { value: 'initial', delay: 500 },
        },
      )

      expect(result.current).toBe('initial')

      rerender({ value: 'updated', delay: 500 })

      expect(result.current).toBe('initial')

      act(() => {
        vi.advanceTimersByTime(300)
      })
      expect(result.current).toBe('initial')

      act(() => {
        vi.advanceTimersByTime(200)
      })
      expect(result.current).toBe('updated')
    })

    it('should reset the timer when value changes rapidly', () => {
      const { result, rerender } = renderHook(
        ({ value, delay }) => useDebouncedValue(value, delay),
        {
          initialProps: { value: 'initial', delay: 500 },
        },
      )

      rerender({ value: 'first', delay: 500 })

      act(() => {
        vi.advanceTimersByTime(300)
      })

      rerender({ value: 'second', delay: 500 })

      act(() => {
        vi.advanceTimersByTime(300)
      })

      expect(result.current).toBe('initial')

      act(() => {
        vi.advanceTimersByTime(200)
      })

      expect(result.current).toBe('second')
    })
  })

  describe('performance and edge cases', () => {
    it('should handle delay changes', () => {
      const { result, rerender } = renderHook(
        ({ value, delay }) => useDebouncedValue(value, delay),
        {
          initialProps: { value: 'initial', delay: 500 },
        },
      )

      rerender({ value: 'updated', delay: 100 })

      act(() => {
        vi.advanceTimersByTime(100)
      })

      expect(result.current).toBe('updated')
    })
  })
})
