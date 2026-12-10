import { describe, expect, it } from 'vitest'
import { getSocLabel } from './soc-label'

describe('getSocLabel', () => {
  it('adds the manufacturer to the name', () => {
    expect(getSocLabel({ manufacturer: 'Qualcomm', name: 'Snapdragon 8 Gen 2' })).toBe(
      'Qualcomm Snapdragon 8 Gen 2',
    )
  })

  it('does not repeat a manufacturer that the name already starts with', () => {
    expect(getSocLabel({ manufacturer: 'AMD', name: 'AMD Z1 Extreme' })).toBe('AMD Z1 Extreme')
  })

  it('names a chip once when it is called the same as its manufacturer', () => {
    expect(getSocLabel({ manufacturer: 'Qualcomm', name: 'Qualcomm' })).toBe('Qualcomm')
  })

  it('keeps the manufacturer when the name only starts with the same letters', () => {
    expect(getSocLabel({ manufacturer: 'Arm', name: 'Armada 370' })).toBe('Arm Armada 370')
  })
})
