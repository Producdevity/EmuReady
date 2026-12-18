import { describe, expect, it } from 'vitest'
import { Role } from '@orm/client'
import { adultGamesWhere, canSeeAdultGames } from './game-visibility.policy'

describe('canSeeAdultGames', () => {
  it('hides adult games from signed-out visitors and users who did not opt in', () => {
    expect(canSeeAdultGames(null)).toBe(false)
    expect(canSeeAdultGames({ role: Role.USER, showNsfw: false })).toBe(false)
    expect(canSeeAdultGames({ role: Role.DEVELOPER, showNsfw: null })).toBe(false)
  })

  it('shows adult games to users who opted in', () => {
    expect(canSeeAdultGames({ role: Role.USER, showNsfw: true })).toBe(true)
  })

  it('shows adult games to moderators and above, who review them', () => {
    expect(canSeeAdultGames({ role: Role.MODERATOR, showNsfw: false })).toBe(true)
    expect(canSeeAdultGames({ role: Role.SUPER_ADMIN })).toBe(true)
  })
})

describe('adultGamesWhere', () => {
  it('leaves adult games out unless they are explicitly shown', () => {
    expect(adultGamesWhere(undefined)).toEqual({ isErotic: false })
    expect(adultGamesWhere(null)).toEqual({ isErotic: false })
    expect(adultGamesWhere(false)).toEqual({ isErotic: false })
    expect(adultGamesWhere(true)).toEqual({})
  })
})
