import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import useDebouncedValue from './useDebouncedValue'

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

it('takes over the newest value once it has rested for the delay', () => {
  const { result, rerender } = renderHook(({ value }) => useDebouncedValue(value, 500), {
    initialProps: { value: 'initial' },
  })
  expect(result.current).toBe('initial')

  rerender({ value: 'first' })
  act(() => {
    vi.advanceTimersByTime(300)
  })
  rerender({ value: 'second' })
  act(() => {
    vi.advanceTimersByTime(499)
  })
  expect(result.current).toBe('initial')

  act(() => {
    vi.advanceTimersByTime(1)
  })
  expect(result.current).toBe('second')
})
