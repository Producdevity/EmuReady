import { describe, expect, it } from 'vitest'
import { importEdenConfig } from '@/shared/emulator-config/eden/importer'
import { convertToEdenConfig, serializeEdenConfig } from './eden.converter'

const resolutionField = {
  id: 'resolution',
  name: 'resolution',
  label: 'Resolution',
}

const upstreamResolutions = [
  { value: '0.25x', setup: 0 },
  { value: '0.5x', setup: 1 },
  { value: '0.75x', setup: 2 },
  { value: '1.0x', setup: 3 },
  { value: '1.25x', setup: 4 },
  { value: '1.5x', setup: 5 },
  { value: '2.0x', setup: 6 },
  { value: '3.0x', setup: 7 },
  { value: '4.0x', setup: 8 },
  { value: '5.0x', setup: 9 },
  { value: '6.0x', setup: 10 },
  { value: '7.0x', setup: 11 },
  { value: '8.0x', setup: 12 },
]

describe('Eden resolution INI contract', () => {
  it.each(upstreamResolutions)('exports and imports $value at enum index $setup', (resolution) => {
    const config = convertToEdenConfig({
      customFieldValues: [{ customFieldDefinition: resolutionField, value: resolution.value }],
    })
    const ini = serializeEdenConfig(config)
    expect(config.Renderer?.resolution_setup?.value).toBe(resolution.setup)
    expect(ini).toMatch(new RegExp(`^resolution_setup=${resolution.setup}$`, 'm'))
    expect(importEdenConfig(ini, [resolutionField]).values).toEqual([
      { id: resolutionField.id, value: resolution.value },
    ])
  })

  it('uses native resolution for missing fields and pixel-size labels', () => {
    for (const customFieldValues of [
      [],
      [{ customFieldDefinition: resolutionField, value: '1920x1080' }],
    ]) {
      const config = convertToEdenConfig({ customFieldValues })
      expect(config.Renderer?.resolution_setup?.value).toBe(3)
    }
  })

  it.each(upstreamResolutions)('accepts the raw numeric enum index $setup', (resolution) => {
    const config = convertToEdenConfig({
      customFieldValues: [{ customFieldDefinition: resolutionField, value: resolution.setup }],
    })
    expect(config.Renderer?.resolution_setup?.value).toBe(resolution.setup)
  })

  it.each([
    ['Native', 3],
    ['1X (720p/1080p)', 3],
    ['2X (1440p/4K)', 6],
    ['2.5 x', 6],
    ['10', 10],
    ['100x', 12],
    ['invalid', 3],
  ])('reads the older answer "%s" of the misspelled field as index %s', (value, setup) => {
    const config = convertToEdenConfig({
      customFieldValues: [{ customFieldDefinition: { name: 'rosolution' }, value }],
    })
    expect(config.Renderer?.resolution_setup).toMatchObject({ use_global: false, value: setup })
  })

  it.each(['2', '2x'])('keeps the string %s as a multiplier', (value) => {
    const config = convertToEdenConfig({
      customFieldValues: [{ customFieldDefinition: resolutionField, value }],
    })
    expect(config.Renderer?.resolution_setup?.value).toBe(6)
  })

  it('caps an overflowing multiplier at the largest supported scale', () => {
    const config = convertToEdenConfig({
      customFieldValues: [{ customFieldDefinition: resolutionField, value: `${'9'.repeat(310)}x` }],
    })
    expect(config.Renderer?.resolution_setup?.value).toBe(12)
  })
})
