import { describe, expect, it } from 'vitest'
import { countReportChanges } from './countReportChanges'

const stored = {
  gameId: 'game',
  gpuId: null as string | null,
  memorySize: 16 as number | string,
  notes: '',
  customFieldValues: [{ customFieldDefinitionId: 'version', value: '1.2' as unknown }],
}

describe('countReportChanges', () => {
  it('counts nothing for settings that stay unanswered', () => {
    expect(
      countReportChanges(stored, {
        ...stored,
        memorySize: '16',
        customFieldValues: [
          { customFieldDefinitionId: 'scale', value: null },
          { customFieldDefinitionId: 'version', value: '1.2' },
        ],
      }),
    ).toBe(0)
  })

  it('counts each changed field and setting', () => {
    expect(
      countReportChanges(stored, {
        ...stored,
        gpuId: 'gpu',
        memorySize: '32',
        customFieldValues: [
          { customFieldDefinitionId: 'scale', value: 5 },
          { customFieldDefinitionId: 'version', value: '' },
        ],
      }),
    ).toBe(4)
  })
})
