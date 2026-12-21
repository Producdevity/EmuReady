import { describe, expect, it } from 'vitest'
import { CustomFieldType, PcOs } from '@orm'
import createDynamicPcListingSchema from './createDynamicPcListingSchema'

const report = {
  gameId: '123e4567-e89b-12d3-a456-426614174000',
  emulatorId: '123e4567-e89b-12d3-a456-426614174001',
  performanceId: 1,
  cpuId: '123e4567-e89b-12d3-a456-426614174002',
  memorySize: 16,
  os: PcOs.WINDOWS,
  osVersion: '11',
}

const requiredField = {
  id: '123e4567-e89b-12d3-a456-426614174010',
  emulatorId: report.emulatorId,
  name: 'renderer',
  label: 'Renderer',
  type: CustomFieldType.TEXT,
  isRequired: true,
  displayOrder: 0,
  categoryId: null,
  categoryOrder: 0,
  options: null,
  placeholder: null,
  rangeMin: null,
  rangeMax: null,
  rangeUnit: null,
  rangeDecimals: null,
}

describe('createDynamicPcListingSchema', () => {
  it('accepts a report for an emulator without settings', () => {
    expect(createDynamicPcListingSchema([]).safeParse(report).success).toBe(true)
  })

  it("requires the emulator's required settings", () => {
    const schema = createDynamicPcListingSchema([requiredField])

    expect(schema.safeParse({ ...report, customFieldValues: [] }).error?.issues).toEqual([
      expect.objectContaining({
        path: ['customFieldValues', 0, 'value'],
        message: 'Renderer is required',
      }),
    ])
    expect(
      schema.safeParse({
        ...report,
        customFieldValues: [{ customFieldDefinitionId: requiredField.id, value: 'Vulkan' }],
      }).success,
    ).toBe(true)
  })
})
