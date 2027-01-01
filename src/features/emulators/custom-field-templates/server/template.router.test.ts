import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  actor,
  TEMPLATE_ID,
  template,
} from '@/features/emulators/custom-field-templates/tests/fixtures'
import { prisma } from '@/server/db'
import { CustomFieldType, Role } from '@orm'
import { customFieldTemplateRouter } from './template.router'

const database = vi.hoisted(() => ({
  customFieldTemplate: {
    findMany: vi.fn(),
    findUnique: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
  },
}))
vi.mock('@/server/db', () => ({ prisma: database }))

function caller(role: Role) {
  return customFieldTemplateRouter.createCaller({
    prisma,
    headers: new Headers(),
    session: {
      user: { id: actor.userId, email: null, name: null, role, permissions: [], showNsfw: false },
    },
  })
}

beforeEach(() => {
  vi.resetAllMocks()
  const record = { ...template(), updatedAt: new Date('2026-01-02') }
  database.customFieldTemplate.findMany.mockResolvedValue([record])
  database.customFieldTemplate.findUnique.mockResolvedValue(record)
  database.customFieldTemplate.create.mockResolvedValue({ id: TEMPLATE_ID })
  database.customFieldTemplate.update.mockResolvedValue({ id: TEMPLATE_ID })
  database.customFieldTemplate.delete.mockResolvedValue({ id: TEMPLATE_ID })
})

describe('template transport', () => {
  it('gives admins every attribute the editor needs', async () => {
    const result = await caller(Role.ADMIN).get()
    expect(result[0]?.fields[0]).toMatchObject({
      defaultValue: 1.5,
      rangeMin: 0.25,
      rangeMax: 4,
      rangeUnit: 'x',
      rangeDecimals: 2,
      categoryName: 'Graphics',
      categoryOrder: 3,
    })
    expect(result[0]?.fields[1]?.placeholder).toBe('Enter a driver')
  })

  it('refuses moderators before reading templates', async () => {
    await expect(caller(Role.MODERATOR).get()).rejects.toMatchObject({ code: 'FORBIDDEN' })
    await expect(caller(Role.MODERATOR).byId({ id: TEMPLATE_ID })).rejects.toMatchObject({
      code: 'FORBIDDEN',
    })
    expect(database.customFieldTemplate.findMany).not.toHaveBeenCalled()
    expect(database.customFieldTemplate.findUnique).not.toHaveBeenCalled()
  })

  it('returns a not-found error instead of an empty editor for a missing template', async () => {
    database.customFieldTemplate.findUnique.mockResolvedValue(null)
    await expect(caller(Role.ADMIN).byId({ id: TEMPLATE_ID })).rejects.toThrow(
      'Custom field template not found',
    )
  })

  it('keeps writes restricted to super admins and returns a success receipt', async () => {
    const input = {
      name: 'Template',
      fields: [
        { name: 'enabled', label: 'Enabled', type: CustomFieldType.BOOLEAN, defaultValue: false },
      ],
    }
    await expect(caller(Role.ADMIN).create(input)).rejects.toThrow()
    expect(database.customFieldTemplate.create).not.toHaveBeenCalled()
    await expect(caller(Role.SUPER_ADMIN).create(input)).resolves.toEqual({ success: true })
    expect(database.customFieldTemplate.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          fields: { create: [expect.objectContaining({ defaultValue: false })] },
        }),
      }),
    )
  })
})
