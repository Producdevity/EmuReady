import { describe, expect, it } from 'vitest'
import { ApprovalStatus } from '@orm/client'
import { type FoundIgdbGame } from './game-catalog.repository'
import { bestMatch } from './igdb-game-match'

const WANTED = { igdbId: 7, title: 'Puyo!!', systemId: 'ds' }

function found(id: string, game: Partial<FoundIgdbGame>): FoundIgdbGame {
  return {
    id,
    title: 'Puyo',
    titleKey: 'puyo',
    status: ApprovalStatus.APPROVED,
    isErotic: false,
    systemId: 'ds',
    igdbId: null,
    ...game,
  }
}

const sameIgdbGame = found('same IGDB game', { igdbId: 7, title: 'Renamed' })
const exactTitle = found('exact title', { title: 'Puyo!!' })
const sameKey = found('same key', {})
const rejected = found('rejected', {
  igdbId: 7,
  title: 'Puyo!!',
  status: ApprovalStatus.REJECTED,
})

describe('bestMatch', () => {
  it.each([
    { better: sameIgdbGame, worse: exactTitle },
    { better: sameIgdbGame, worse: sameKey },
    { better: exactTitle, worse: sameKey },
    { better: sameKey, worse: rejected },
  ])('prefers $better.id over $worse.id, in any order of the rows', ({ better, worse }) => {
    expect(bestMatch([better, worse], WANTED)).toBe(better)
    expect(bestMatch([worse, better], WANTED)).toBe(better)
  })

  it('returns a rejected game when there is no other, and null without games', () => {
    expect(bestMatch([rejected], WANTED)).toBe(rejected)
    expect(bestMatch([], WANTED)).toBeNull()
  })
})
