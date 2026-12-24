import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  CATEGORY_ID,
  customFieldInput,
  EMULATOR_ID,
  FIELD_ID,
  layoutRecord,
  managedRecord,
  OTHER_FIELD_ID,
} from '@/features/emulators/custom-field-definitions/tests/fixtures'
import { MAX_INT32 } from '@/schemas/common'
import { type UserActor } from '@/server/auth/actor'
import { prisma } from '@/server/db'
import { PERMISSIONS } from '@/utils/permission-system'
import { CustomFieldType, Role } from '@orm'
import { CustomFieldDefinitionRepository } from './definition.repository'
import { CustomFieldDefinitionService } from './definition.service'

vi.mock('@/server/db', () => ({ prisma: {} }))

const admin: UserActor = {
  type: 'user',
  userId: 'admin-id',
  role: Role.ADMIN,
  permissions: [PERMISSIONS.MANAGE_CUSTOM_FIELDS],
  showNsfw: false,
}
const developer: UserActor = { ...admin, userId: 'developer-id', role: Role.DEVELOPER }

function setup() {
  const repository = new CustomFieldDefinitionRepository(prisma)
  vi.spyOn(repository, 'transaction').mockImplementation((operation) => operation(repository))
  return {
    lock: vi.spyOn(repository, 'lock').mockResolvedValue(undefined),
    lockLayout: vi.spyOn(repository, 'lockLayout').mockResolvedValue(layoutRecord()),
    getManaged: vi.spyOn(repository, 'getManaged').mockResolvedValue(managedRecord()),
    create: vi.spyOn(repository, 'create').mockResolvedValue({ id: FIELD_ID }),
    update: vi.spyOn(repository, 'update').mockResolvedValue({ id: FIELD_ID }),
    remove: vi.spyOn(repository, 'delete').mockResolvedValue({ id: FIELD_ID }),
    place: vi.spyOn(repository, 'place').mockResolvedValue({ id: FIELD_ID }),
    service: new CustomFieldDefinitionService(repository),
  }
}

beforeEach(() => vi.restoreAllMocks())

describe('creating a custom field', () => {
  it('adds the field at the end of its category', async () => {
    const s = setup()
    const field = customFieldInput({ categoryId: CATEGORY_ID })

    await s.service.create(admin, { emulatorId: EMULATOR_ID, ...field })

    expect(s.create).toHaveBeenCalledWith(EMULATOR_ID, field, { displayOrder: 8, categoryOrder: 3 })
  })

  it('adds the field even when the highest possible order is taken', async () => {
    const s = setup()
    const full = { categoryId: null, displayOrder: MAX_INT32, categoryOrder: MAX_INT32 }
    s.lockLayout.mockResolvedValue({
      ...layoutRecord(),
      customFieldDefinitions: [{ id: FIELD_ID, ...full }],
    })
    const field = customFieldInput()

    await s.service.create(admin, { emulatorId: EMULATOR_ID, ...field })

    expect(s.create).toHaveBeenCalledWith(EMULATOR_ID, field, {
      displayOrder: MAX_INT32,
      categoryOrder: MAX_INT32,
    })
  })

  it('refuses a category of another emulator', async () => {
    const s = setup()

    await expect(
      s.service.create(admin, {
        emulatorId: EMULATOR_ID,
        ...customFieldInput({ categoryId: OTHER_FIELD_ID }),
      }),
    ).rejects.toThrow('This category does not belong to the emulator.')
    expect(s.create).not.toHaveBeenCalled()
  })
})

describe('updating a custom field', () => {
  it.each([
    ['change the type of', { type: CustomFieldType.TEXT, defaultValue: null }],
    ['change the unit of', { rangeUnit: 'x' }],
    ['narrow the range of', { rangeMax: 90 }],
  ])('refuses to %s a field that reports use', async (change, overrides) => {
    const s = setup()
    s.getManaged.mockResolvedValue(
      managedRecord({ _count: { listingValues: 2, pcListingValues: 1 } }),
    )

    await expect(
      s.service.update(admin, { id: FIELD_ID, ...customFieldInput(overrides) }),
    ).rejects.toThrow(`You can't ${change} "Resolution" because 3 reports already use it.`)
    expect(s.update).not.toHaveBeenCalled()
  })

  it('saves the same change while no report uses the field', async () => {
    const s = setup()
    const field = customFieldInput({ rangeMax: 90 })

    await s.service.update(admin, { id: FIELD_ID, ...field })

    expect(s.update).toHaveBeenCalledWith(FIELD_ID, field)
  })

  it('moves the field to the end of a new category', async () => {
    const s = setup()
    const field = customFieldInput({ categoryId: CATEGORY_ID })

    await s.service.update(admin, { id: FIELD_ID, ...field })

    expect(s.update).toHaveBeenCalledWith(FIELD_ID, field, 3)
  })
})

describe('deleting a custom field', () => {
  it.each([
    [{ listingValues: 1, pcListingValues: 0 }, '1 report already uses it'],
    [{ listingValues: 0, pcListingValues: 2 }, '2 reports already use it'],
  ])('keeps a field with report values: %o', async (count, reason) => {
    const s = setup()
    s.getManaged.mockResolvedValue(managedRecord({ _count: count }))

    await expect(s.service.delete(admin, FIELD_ID)).rejects.toThrow(
      `You can't delete "Resolution" because ${reason}.`,
    )
    expect(s.remove).not.toHaveBeenCalled()
  })

  it('locks the field before it counts the report values', async () => {
    const s = setup()

    await s.service.delete(admin, FIELD_ID)

    expect(s.lock.mock.invocationCallOrder[0]).toBeLessThan(
      s.getManaged.mock.invocationCallOrder[0] ?? 0,
    )
    expect(s.remove).toHaveBeenCalledWith(FIELD_ID)
  })
})

describe('ordering custom fields', () => {
  it('places only the fields whose position changes', async () => {
    const s = setup()

    await s.service.reorder(admin, {
      emulatorId: EMULATOR_ID,
      categoryId: null,
      fieldIds: [FIELD_ID, OTHER_FIELD_ID],
    })

    expect(s.place.mock.calls).toEqual([[OTHER_FIELD_ID, null, 1]])
  })

  it('refuses an order that misses a field of the category', async () => {
    const s = setup()

    await expect(
      s.service.reorder(admin, {
        emulatorId: EMULATOR_ID,
        categoryId: CATEGORY_ID,
        fieldIds: [FIELD_ID],
      }),
    ).rejects.toThrow('The custom fields have changed. Reload the page and try again.')
    expect(s.place).not.toHaveBeenCalled()
  })
})

describe('developer access', () => {
  it('lets a developer manage only the emulators they are verified for', async () => {
    const s = setup()
    await expect(s.service.delete(developer, FIELD_ID)).rejects.toMatchObject({ code: 'FORBIDDEN' })

    s.getManaged.mockResolvedValue(
      managedRecord({
        emulator: { name: 'Eden', verifiedDevelopers: [{ userId: developer.userId }] },
      }),
    )
    await s.service.delete(developer, FIELD_ID)

    expect(s.remove).toHaveBeenCalledTimes(1)
  })
})
