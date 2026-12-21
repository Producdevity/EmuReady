import { describe, expect, it } from 'vitest'
import { ApiCallBuffer, MAX_CLIENTS_PER_DAY } from './api-call-buffer'

const DAY = '2026-12-21'
const NEXT_DAY = '2026-12-22'
const ENDPOINT = '/api/mobile/trpc/games.get'
const NEW_ENDPOINT = '/api/mobile/trpc/listings.get'

function fillDay(buffer: ApiCallBuffer) {
  for (let index = 0; index < MAX_CLIENTS_PER_DAY; index += 1) {
    buffer.add(DAY, `app${index}`, ENDPOINT)
  }
}

describe('ApiCallBuffer', () => {
  it('adds up calls of the same day, client and endpoint', () => {
    const buffer = new ApiCallBuffer()
    buffer.add(DAY, 'GameNative', ENDPOINT)
    buffer.add(DAY, 'GameNative', ENDPOINT)
    buffer.add(DAY, 'Playnite', ENDPOINT)
    buffer.add(NEXT_DAY, 'GameNative', ENDPOINT)

    expect(buffer.takeAll()).toEqual([
      { day: DAY, client: 'GameNative', endpoint: ENDPOINT, calls: 2 },
      { day: DAY, client: 'Playnite', endpoint: ENDPOINT, calls: 1 },
      { day: NEXT_DAY, client: 'GameNative', endpoint: ENDPOINT, calls: 1 },
    ])
    expect(buffer.takeAll()).toEqual([])
  })

  it('merges counts that are put back with newer ones', () => {
    const buffer = new ApiCallBuffer()
    buffer.add(DAY, 'GameNative', ENDPOINT)
    const taken = buffer.takeAll()
    buffer.add(DAY, 'GameNative', ENDPOINT)
    buffer.putBack(taken)

    expect(buffer.takeAll()).toEqual([
      { day: DAY, client: 'GameNative', endpoint: ENDPOINT, calls: 2 },
    ])
  })

  it('counts new names under "other" once a day has reached its limit', () => {
    const buffer = new ApiCallBuffer()
    fillDay(buffer)
    buffer.takeAll()

    buffer.add(DAY, 'one-too-many', ENDPOINT)
    buffer.add(DAY, 'and-another', ENDPOINT)
    buffer.add(DAY, 'app0', NEW_ENDPOINT)

    expect(buffer.takeAll()).toEqual([
      { day: DAY, client: 'other', endpoint: ENDPOINT, calls: 2 },
      { day: DAY, client: 'app0', endpoint: NEW_ENDPOINT, calls: 1 },
    ])
  })

  it('starts a new limit every day', () => {
    const buffer = new ApiCallBuffer()
    fillDay(buffer)
    buffer.takeAll()

    buffer.add(NEXT_DAY, 'new-app', ENDPOINT)

    expect(buffer.takeAll()).toEqual([
      { day: NEXT_DAY, client: 'new-app', endpoint: ENDPOINT, calls: 1 },
    ])
  })
})
