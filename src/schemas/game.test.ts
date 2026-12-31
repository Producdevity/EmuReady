import { describe, expect, it } from 'vitest'
import { CreateGameSchema, MAX_GAME_TITLE_LENGTH, UpdateGameSchema } from './game'

describe.each([
  ['a new game', CreateGameSchema.shape.title],
  ['an edited game', UpdateGameSchema.shape.title],
])('the title of %s', (_, title) => {
  it('has a limited length', () => {
    expect(title.safeParse('a'.repeat(MAX_GAME_TITLE_LENGTH)).success).toBe(true)
    expect(title.safeParse('a'.repeat(MAX_GAME_TITLE_LENGTH + 1)).success).toBe(false)
  })
})
