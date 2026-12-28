import { describe, expect, it } from 'vitest'
import { CustomFieldType, PcOs } from '@orm'
import {
  handheldReportFormSchema,
  pcReportFormSchema,
  type ReportFormValues,
} from './report-create-form.schemas'

const id = '123e4567-e89b-12d3-a456-426614174000'

/** The form always holds the hardware of both kinds. */
const EMPTY_HARDWARE = {
  deviceId: '',
  cpuId: '',
  gpuId: null,
  memorySize: 16,
  os: PcOs.WINDOWS,
  osVersion: '',
}
const report = { gameId: id, emulatorId: id, performanceId: 1, ...EMPTY_HARDWARE }

const requiredField = {
  id: '123e4567-e89b-12d3-a456-426614174010',
  emulatorId: id,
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

const kinds: {
  kind: string
  schema: typeof handheldReportFormSchema | typeof pcReportFormSchema
  values: ReportFormValues
  hardware: object
  missing: string[]
}[] = [
  {
    kind: 'handheld',
    schema: handheldReportFormSchema,
    values: { ...report, deviceId: id },
    hardware: { deviceId: id },
    missing: ['Device is required'],
  },
  {
    kind: 'pc',
    schema: pcReportFormSchema,
    values: { ...report, cpuId: id, osVersion: '11' },
    hardware: { cpuId: id, gpuId: null, memorySize: 16, os: PcOs.WINDOWS, osVersion: '11' },
    missing: ['CPU is required', 'OS version is required'],
  },
]

describe.each(kinds)('$kind create form', ({ schema, values, hardware, missing }) => {
  it('keeps only the hardware of its own kind', () => {
    expect(schema([]).parse(values)).toEqual({
      gameId: id,
      emulatorId: id,
      performanceId: 1,
      ...hardware,
    })
  })

  it('names every missing answer', () => {
    const empty = { ...report, gameId: '', emulatorId: '', performanceId: undefined }
    const messages = schema([])
      .safeParse(empty)
      .error?.issues.map((issue) => issue.message)
    expect(messages?.toSorted()).toEqual(
      [
        'Game is required',
        'Emulator is required',
        'Performance rating is required',
        ...missing,
      ].toSorted(),
    )
  })

  it("requires the emulator's required settings", () => {
    const strict = schema([requiredField])

    expect(strict.safeParse({ ...values, customFieldValues: [] }).error?.issues).toEqual([
      expect.objectContaining({
        path: ['customFieldValues', 0, 'value'],
        message: 'Renderer is required',
      }),
    ])
    expect(
      strict.safeParse({
        ...values,
        customFieldValues: [{ customFieldDefinitionId: requiredField.id, value: 'Vulkan' }],
      }).success,
    ).toBe(true)
  })
})

it('reads the text of the memory field as a number', () => {
  const pcValues = { ...report, cpuId: id, osVersion: '11' }
  expect(pcReportFormSchema([]).parse({ ...pcValues, memorySize: '32' })).toMatchObject({
    memorySize: 32,
  })
  expect(
    pcReportFormSchema([]).safeParse({ ...pcValues, memorySize: '' }).error?.issues[0]?.message,
  ).toBe('Memory size is required')
})
