import { describe, expect, it } from 'vitest'
import { ApiCallBuffer, MAX_CLIENT_VERSIONS_PER_DAY } from './api-call-buffer'

const DAY = '2026-12-21'
const NEXT_DAY = '2026-12-22'
const ENDPOINT = '/api/mobile/trpc/games.get'
const NEW_ENDPOINT = '/api/mobile/trpc/listings.get'
const GAME_NATIVE = { name: 'GameNative', version: '1.4.2' }
const OLD_GAME_NATIVE = { name: 'GameNative', version: '1.3.0' }
const PLAYNITE = { name: 'Playnite', version: '' }

function counted(client: { name: string; version: string }, calls: number, day = DAY) {
  return { day, client: client.name, version: client.version, endpoint: ENDPOINT, calls }
}

function fillDay(buffer: ApiCallBuffer) {
  for (let index = 0; index < MAX_CLIENT_VERSIONS_PER_DAY; index += 1) {
    buffer.add(DAY, { name: 'App', version: `${index}` }, ENDPOINT)
  }
}

describe('ApiCallBuffer', () => {
  it('adds up calls of the same day, client, version and endpoint', () => {
    const buffer = new ApiCallBuffer()
    buffer.add(DAY, GAME_NATIVE, ENDPOINT)
    buffer.add(DAY, GAME_NATIVE, ENDPOINT)
    buffer.add(DAY, OLD_GAME_NATIVE, ENDPOINT)
    buffer.add(DAY, PLAYNITE, ENDPOINT)
    buffer.add(NEXT_DAY, GAME_NATIVE, ENDPOINT)

    expect(buffer.takeAll()).toEqual([
      counted(GAME_NATIVE, 2),
      counted(OLD_GAME_NATIVE, 1),
      counted(PLAYNITE, 1),
      counted(GAME_NATIVE, 1, NEXT_DAY),
    ])
    expect(buffer.takeAll()).toEqual([])
  })

  it('merges counts that are put back with newer ones', () => {
    const buffer = new ApiCallBuffer()
    buffer.add(DAY, GAME_NATIVE, ENDPOINT)
    const taken = buffer.takeAll()
    buffer.add(DAY, GAME_NATIVE, ENDPOINT)
    buffer.putBack(taken)

    expect(buffer.takeAll()).toEqual([counted(GAME_NATIVE, 2)])
  })

  it('counts new names and versions under "other" once a day has reached its limit', () => {
    const buffer = new ApiCallBuffer()
    fillDay(buffer)
    buffer.takeAll()

    buffer.add(DAY, GAME_NATIVE, ENDPOINT)
    buffer.add(DAY, { name: 'App', version: 'one-too-many' }, ENDPOINT)
    buffer.add(DAY, { name: 'App', version: '0' }, NEW_ENDPOINT)

    expect(buffer.takeAll()).toEqual([
      counted({ name: 'other', version: '' }, 2),
      { ...counted({ name: 'App', version: '0' }, 1), endpoint: NEW_ENDPOINT },
    ])
  })

  it('starts a new limit every day', () => {
    const buffer = new ApiCallBuffer()
    fillDay(buffer)
    buffer.takeAll()

    buffer.add(NEXT_DAY, GAME_NATIVE, ENDPOINT)

    expect(buffer.takeAll()).toEqual([counted(GAME_NATIVE, 1, NEXT_DAY)])
  })
})
