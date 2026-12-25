import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import * as motion from '@/utils/prefers-less-motion'
import { SliderPosition, springEase } from './slider-position'

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance'] })
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

it('starts fast, passes its goal a little and ends on it', () => {
  expect(springEase(0)).toBeCloseTo(0)
  expect(springEase(0.3)).toBeGreaterThan(0.6)
  expect(springEase(0.65)).toBeGreaterThan(1)
  expect(springEase(1)).toBeCloseTo(1)
})

it('follows a pointer at once', () => {
  const position = new SliderPosition(0.2)
  const listener = vi.fn()
  position.subscribe(listener)

  position.follow(0.35)

  expect(listener).toHaveBeenCalledExactlyOnceWith(0.35)
})

it('springs to a stop in 340 ms', () => {
  const position = new SliderPosition(0)

  position.springTo(0.5)
  expect(position.value).toBe(0)
  vi.advanceTimersByTime(100)
  expect(position.value).toBeGreaterThan(0.2)
  expect(position.value).not.toBe(0.5)
  vi.advanceTimersByTime(280)
  expect(position.value).toBe(0.5)
})

it('catches up with a pointer that moves on during the spring', () => {
  const position = new SliderPosition(0)

  position.springTo(0.5)
  vi.advanceTimersByTime(100)
  position.follow(0.8)
  vi.advanceTimersByTime(280)
  expect(position.value).toBe(0.8)

  position.follow(0.7)
  expect(position.value).toBe(0.7)
})

it('does not animate for people who prefer less motion', () => {
  vi.spyOn(motion, 'prefersLessMotion').mockReturnValue(true)
  const position = new SliderPosition(0)

  position.springTo(1)

  expect(position.value).toBe(1)
})
