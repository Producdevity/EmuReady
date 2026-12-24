import { describe, expect, it } from 'vitest'
import { getBrandLetters } from './brand-letters'

const brand = (name: string, devices: number) => ({ name, _count: { devices } })

describe('getBrandLetters', () => {
  it('finds the page on which each first letter starts', () => {
    const brands = [brand('Anbernic', 40), brand('AYN', 19), brand('asus', 1), brand('Google', 30)]

    expect(getBrandLetters(brands, 60)).toEqual([
      { letter: 'A', page: 1 },
      { letter: 'G', page: 2 },
    ])
  })

  it('leaves out brands without devices', () => {
    expect(getBrandLetters([brand('AMD', 0), brand('Retroid', 5)], 60)).toEqual([
      { letter: 'R', page: 1 },
    ])
  })
})
