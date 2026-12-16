import { describe, expect, it } from 'vitest'
import { createCacheKey } from './utils'

describe('createCacheKey', () => {
  it('joins the namespace and parts', () => {
    expect(createCacheKey('tgdb:searchGames', 'zelda', 'none', 2)).toBe(
      'tgdb:searchGames:zelda:none:2',
    )
  })

  it('writes missing parts as null', () => {
    expect(createCacheKey('ns', null, undefined, false)).toBe('ns:null:null:false')
  })
})
