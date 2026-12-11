import { describe, expect, it } from 'vitest'
import { assertSeedableDatabase } from '../../prisma/seedTarget'

describe('assertSeedableDatabase', () => {
  it('accepts a local database', () => {
    expect(() =>
      assertSeedableDatabase('postgresql://dev:secret@localhost:5432/emuready', undefined),
    ).not.toThrow()
  })

  it.each([
    'host=remote.example.com',
    'hostaddr=203.0.113.10',
    'port=6543',
    'user=postgres.project',
  ])('refuses a local URL whose query parameters change the target (%s)', (parameter) => {
    expect(() =>
      assertSeedableDatabase(
        `postgresql://dev:secret@localhost:5432/emuready?${parameter}`,
        undefined,
      ),
    ).toThrow('as query parameters')
  })

  it('refuses a URL it cannot parse without repeating the password', () => {
    let thrown: unknown
    try {
      assertSeedableDatabase('postgresql://user:secret@remote.example.com:bad/db', undefined)
    } catch (error) {
      thrown = error
    }
    expect(thrown).toBeInstanceOf(Error)
    expect(thrown).toMatchObject({
      message: 'DATABASE_URL is not a valid PostgreSQL connection URL.',
    })
    expect(JSON.stringify(thrown, Object.getOwnPropertyNames(thrown))).not.toContain('secret')
  })

  it('refuses a socket URL', () => {
    expect(() =>
      assertSeedableDatabase('socket:/var/run/postgresql?db=emuready', undefined),
    ).toThrow('postgres:// or postgresql://')
  })
})
