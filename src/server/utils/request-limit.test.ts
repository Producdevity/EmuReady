import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { RequestLimit } from './request-limit'

const WINDOW = 60_000

let now = 0

beforeEach(() => {
  now = 1_000
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  vi.spyOn(performance, 'now').mockImplementation(() => now)
})
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

function pass(time: number) {
  now += time
  vi.advanceTimersByTime(time)
}

it('refuses more requests than fit in the window, for each user', () => {
  const limit = new RequestLimit({ max: 2, windowMs: WINDOW })
  limit.consume('one')
  limit.consume('one')

  expect(() => limit.consume('one')).toThrow('Rate limit exceeded')
  expect(() => limit.consume('two')).not.toThrow()
})

it('starts again when the window ends, counted from the first request', () => {
  const limit = new RequestLimit({ max: 2, windowMs: WINDOW })
  limit.consume('one')
  pass(WINDOW - 1)
  limit.consume('one')
  expect(() => limit.consume('one')).toThrow()

  pass(2)
  expect(() => limit.consume('one')).not.toThrow()
})

it('gives a request back only to the window it was counted in', () => {
  const limit = new RequestLimit({ max: 1, windowMs: WINDOW })
  limit.take('one')
  const giveBackFirst = limit.prepareGiveBack('one')
  pass(WINDOW + 1)
  limit.take('one')
  const giveBackSecond = limit.prepareGiveBack('one')

  giveBackFirst()
  expect(limit.take('one').isAllowed).toBe(false)
  giveBackSecond()
  expect(limit.take('one').isAllowed).toBe(true)
})
