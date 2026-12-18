import { describe, expect, it } from 'vitest'
import { brandedName, graphicsLabel } from './hardware-label'

const gpu = { modelName: 'GeForce RTX 4090', brand: { name: 'NVIDIA' } }

describe('hardware labels', () => {
  it('puts the brand before the model', () => {
    expect(brandedName(gpu)).toBe('NVIDIA GeForce RTX 4090')
  })

  it('names integrated graphics when a report has no GPU', () => {
    expect(graphicsLabel(gpu)).toBe('NVIDIA GeForce RTX 4090')
    expect(graphicsLabel(null)).toBe('Integrated Graphics')
  })
})
