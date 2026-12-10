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
})
