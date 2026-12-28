import { describe, expect, it } from 'vitest'
import { matchDevice } from './device-matcher'

const NAMES = [
  ['AYN', 'Odin 2'],
  ['AYN', 'Odin 2 Pro'],
  ['AYN', 'Odin 2 Max'],
  ['AYN', 'Thor Lite'],
  ['AYN', 'Thor Pro'],
  ['Motorola', 'Edge+ (2020)'],
  ['Motorola', 'Edge+ (2023)'],
  ['RedMagic', '11 Pro'],
  ['RedMagic', '12 Pro+'],
  ['Retroid', 'Pocket 5'],
  ['Retroid', 'Pocket Flip 2 - DM'],
  ['Retroid', 'Pocket Flip 2 - SD'],
  ['Samsung', 'Galaxy A32 4G'],
  ['Samsung', 'Galaxy S24+'],
  ['Samsung', 'Galaxy S24+ (SD)'],
  ['Samsung', 'Galaxy S25 Ultra (SD)'],
  ['Xiaomi', 'Poco X6'],
] as const

const CATALOG = NAMES.map(([brandName, modelName]) => ({ id: modelName, brandName, modelName }))

function match(manufacturer: string, model: string) {
  return matchDevice({ manufacturer, model }, CATALOG)
}

describe('matchDevice', () => {
  it.each([
    ['its own name', 'Moorechip', 'Retroid Pocket 5', 'Pocket 5'],
    ['its model without the brand', 'ayn', 'thor lite', 'Thor Lite'],
    ['a corrected code', 'nubia', 'NX809J', '11 Pro'],
    ['a corrected Google name', 'samsung', 'SM-S938B', 'Galaxy S25 Ultra (SD)'],
    ['a name with a year', 'motorola', 'Edge+ (2023)', 'Edge+ (2023)'],
  ])('recognizes a device by %s', (_, manufacturer, model, expected) => {
    expect(match(manufacturer, model)).toEqual({ isCertain: true, ids: [expected] })
  })

  it.each([
    ['memory sizes', 'AYN', 'Odin2', ['Odin 2', 'Odin 2 Pro', 'Odin 2 Max']],
    ['chips', 'samsung', 'SM-S926B', ['Galaxy S24+', 'Galaxy S24+ (SD)']],
    [
      'names that begin the same',
      'Moorechip',
      'Retroid Pocket Flip2',
      ['Pocket Flip 2 - DM', 'Pocket Flip 2 - SD'],
    ],
  ])('leaves the choice between %s to the user', (_, manufacturer, model, expected) => {
    expect(match(manufacturer, model)).toEqual({ isCertain: false, ids: expected })
  })

  it('is not certain when only the network differs in the names', () => {
    expect(match('Xiaomi', '23122PCD1G')).toEqual({ isCertain: false, ids: ['Poco X6'] })
  })

  it('keeps 4G and 5G devices apart', () => {
    expect(match('samsung', 'SM-A326B').ids).toEqual([])
    expect(match('samsung', 'SM-A325F').ids).toEqual(['Galaxy A32 4G'])
  })

  it.each([
    ['an emulator', 'Google', 'sdk_gphone64_arm64'],
    ['only the brand', 'AYN', 'AYN'],
    ['symbols', '', '???'],
  ])('finds nothing for %s', (_, manufacturer, model) => {
    expect(match(manufacturer, model)).toEqual({ isCertain: false, ids: [] })
  })

  it('finds nothing when a name fits too many devices', () => {
    const catalog = Array.from({ length: 9 }, (_, index) => ({
      id: `${index}`,
      brandName: 'Samsung',
      modelName: `Galaxy A${index}`,
    }))
    expect(matchDevice({ manufacturer: 'samsung', model: 'Galaxy' }, catalog).ids).toEqual([])
  })
})
