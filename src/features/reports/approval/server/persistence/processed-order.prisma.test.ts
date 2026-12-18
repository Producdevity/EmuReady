import { describe, expect, it } from 'vitest'
import { handheldProcessedOrderBy, pcProcessedOrderBy } from './processed-order.prisma'

describe('processed report order', () => {
  it('sorts by newest processedAt by default', () => {
    expect(handheldProcessedOrderBy({ sortField: null, sortDirection: null })).toEqual({
      processedAt: 'desc',
    })
    expect(pcProcessedOrderBy({ sortField: undefined, sortDirection: 'asc' })).toEqual({
      processedAt: 'asc',
    })
  })

  it.each([
    ['createdAt', { createdAt: 'asc' }],
    ['status', { status: 'asc' }],
    ['game.title', { game: { title: 'asc' } }],
    ['game.system.name', { game: { system: { name: 'asc' } } }],
    ['emulator.name', { emulator: { name: 'asc' } }],
    ['author.name', { author: { name: 'asc' } }],
  ] as const)('sorts both kinds by %s the same way', (sortField, expected) => {
    expect(handheldProcessedOrderBy({ sortField, sortDirection: 'asc' })).toEqual(expected)
    expect(pcProcessedOrderBy({ sortField, sortDirection: 'asc' })).toEqual(expected)
  })

  it('sorts hardware by brand, then model', () => {
    expect(handheldProcessedOrderBy({ sortField: 'device', sortDirection: 'asc' })).toEqual([
      { device: { brand: { name: 'asc' } } },
      { device: { modelName: 'asc' } },
    ])
    expect(pcProcessedOrderBy({ sortField: 'cpu', sortDirection: 'desc' })).toEqual([
      { cpu: { brand: { name: 'desc' } } },
      { cpu: { modelName: 'desc' } },
    ])
    expect(pcProcessedOrderBy({ sortField: 'gpu', sortDirection: 'asc' })).toEqual([
      { gpu: { brand: { name: 'asc' } } },
      { gpu: { modelName: 'asc' } },
    ])
  })
})
