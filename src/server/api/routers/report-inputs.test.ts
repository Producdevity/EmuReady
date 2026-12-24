import { describe, expect, it } from 'vitest'
import { type z } from 'zod'
import {
  UpdateHandheldReportAdminSchema,
  UpdatePcReportAdminSchema,
} from '@/features/reports/approval/shared/report-admin-edit.schemas'
import {
  CreateHandheldReportSchema,
  CreatePcReportSchema,
} from '@/features/reports/create/shared/report-create.schemas'
import {
  UpdateHandheldReportSchema,
  UpdatePcReportSchema,
} from '@/features/reports/edit/shared/report-edit.schemas'
import {
  GetHandheldReportsSchema,
  GetPcReportsSchema,
} from '@/features/reports/list/shared/report-list-query.schemas'
import { ApprovalStatus, PcOs } from '@orm'

const id = '123e4567-e89b-12d3-a456-426614174000'
const target = { gameId: id, emulatorId: id }
const result = { performanceId: 5 }
const system = { memorySize: 16, os: PcOs.LINUX, osVersion: '6.12' }

interface Kind {
  kind: string
  schemas: { create: z.ZodType; edit: z.ZodType; adminEdit: z.ZodType; list: z.ZodType }
  hardware: object
  editable: object
  hardwareFilters: object
}

const kinds: Kind[] = [
  {
    kind: 'handheld',
    schemas: {
      create: CreateHandheldReportSchema,
      edit: UpdateHandheldReportSchema,
      adminEdit: UpdateHandheldReportAdminSchema,
      list: GetHandheldReportsSchema,
    },
    hardware: { deviceId: id },
    editable: {},
    hardwareFilters: { deviceIds: null, socIds: null },
  },
  {
    kind: 'pc',
    schemas: {
      create: CreatePcReportSchema,
      edit: UpdatePcReportSchema,
      adminEdit: UpdatePcReportAdminSchema,
      list: GetPcReportsSchema,
    },
    hardware: { cpuId: id, ...system },
    editable: system,
    hardwareFilters: {
      cpuIds: null,
      gpuIds: null,
      osFilter: null,
      memoryMin: null,
      memoryMax: null,
    },
  },
]

describe.each(kinds)('$kind report inputs', ({ schemas, hardware, editable, hardwareFilters }) => {
  const inputs = {
    create: { ...target, ...result, ...hardware },
    edit: { id, ...result, ...editable },
    adminEdit: { id, ...target, ...result, ...hardware, status: ApprovalStatus.APPROVED },
  }

  it.each(['create', 'edit', 'adminEdit'] as const)(
    'takes missing and null notes and settings on %s',
    (operation) => {
      const schema = schemas[operation]
      const cleared = { notes: null, customFieldValues: null }
      expect(schema.parse({ ...inputs[operation], ...cleared })).toMatchObject(cleared)
      expect(schema.safeParse(inputs[operation]).success).toBe(true)
    },
  )

  it('takes cleared list filters', () => {
    const cleared = {
      systemIds: null,
      emulatorIds: null,
      performanceIds: null,
      searchTerm: null,
      sortField: null,
      sortDirection: null,
      approvalStatus: null,
      myListings: null,
      ...hardwareFilters,
    }
    expect(schemas.list.parse(cleared)).toMatchObject(cleared)
  })
})
