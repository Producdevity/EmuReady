import { randomUUID } from 'node:crypto'
import { afterAll, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { CustomFieldDefinitionRepository } from '@/features/emulators/custom-field-definitions/server/definition.repository'
import { CustomFieldDefinitionService } from '@/features/emulators/custom-field-definitions/server/definition.service'
import { type UserActor } from '@/server/auth/actor'
import { createPrismaClient } from '@/server/prisma-client'
import { PERMISSIONS } from '@/utils/permission-system'
import { CustomFieldType, Role } from '@orm/client'
import { getBackendPid, waitUntilBlockedBy } from './locks'
import { removeUnusedCustomFields } from '../../prisma/seeders/customFieldCategoryUtils'

const databaseUrl = new URL(process.env.DATABASE_URL ?? '')
if (
  !['localhost', '127.0.0.1'].includes(databaseUrl.hostname) ||
  databaseUrl.pathname !== '/emuready_test'
) {
  throw new Error('Database tests require the disposable localhost emuready_test database')
}

const db = createPrismaClient()
const service = new CustomFieldDefinitionService(new CustomFieldDefinitionRepository(db))
const prefix = `custom-fields-${randomUUID()}`
const actor: UserActor = {
  type: 'user',
  userId: 'admin-id',
  role: Role.ADMIN,
  permissions: [PERMISSIONS.MANAGE_CUSTOM_FIELDS],
  showNsfw: false,
}

async function createFixtures() {
  return db.$transaction(async (tx) => {
    const system = await tx.system.create({ data: { name: prefix } })
    const brand = await tx.deviceBrand.create({ data: { name: prefix } })
    const device = await tx.device.create({ data: { brandId: brand.id, modelName: prefix } })
    const game = await tx.game.create({ data: { title: prefix, systemId: system.id } })
    const emulator = await tx.emulator.create({ data: { name: prefix } })
    const category = await tx.customFieldCategory.create({
      data: { emulatorId: emulator.id, name: 'Graphics' },
    })
    const performance = await tx.performanceScale.create({ data: { label: prefix, rank: 1 } })
    const listing = await tx.listing.create({
      data: {
        gameId: game.id,
        deviceId: device.id,
        emulatorId: emulator.id,
        performanceId: performance.id,
      },
    })
    return { system, brand, device, game, emulator, category, performance, listing }
  })
}

let fixtures: Awaited<ReturnType<typeof createFixtures>>

function createField(name: string, categoryId: string | null = null) {
  return service.create(actor, {
    emulatorId: fixtures.emulator.id,
    name,
    label: name,
    type: CustomFieldType.TEXT,
    options: [],
    defaultValue: null,
    placeholder: null,
    rangeMin: null,
    rangeMax: null,
    rangeUnit: null,
    rangeDecimals: null,
    isRequired: false,
    categoryId,
  })
}

function listFields() {
  return service.listByEmulator(fixtures.emulator.id)
}

async function getFieldId(name: string) {
  const field = (await listFields()).find((item) => item.name === name)
  if (!field) throw new Error(`Missing field ${name}`)
  return field.id
}

beforeAll(async () => {
  fixtures = await createFixtures()
})

beforeEach(async () => {
  await db.customFieldDefinition.deleteMany({ where: { emulatorId: fixtures.emulator.id } })
})

afterAll(async () => {
  if (fixtures) {
    await db.listing.delete({ where: { id: fixtures.listing.id } })
    await db.customFieldDefinition.deleteMany({ where: { emulatorId: fixtures.emulator.id } })
    await db.customFieldCategory.delete({ where: { id: fixtures.category.id } })
    await db.emulator.delete({ where: { id: fixtures.emulator.id } })
    await db.game.delete({ where: { id: fixtures.game.id } })
    await db.device.delete({ where: { id: fixtures.device.id } })
    await db.deviceBrand.delete({ where: { id: fixtures.brand.id } })
    await db.system.delete({ where: { id: fixtures.system.id } })
    await db.performanceScale.delete({ where: { id: fixtures.performance.id } })
  }
  await db.$disconnect()
})

it('saves the order of a category, including a field that comes from another one', async () => {
  await createField('driver')
  await createField('renderer', fixtures.category.id)
  await createField('resolution', fixtures.category.id)
  const [driver, renderer, resolution] = await Promise.all(
    ['driver', 'renderer', 'resolution'].map(getFieldId),
  )

  await service.reorder(actor, {
    emulatorId: fixtures.emulator.id,
    categoryId: fixtures.category.id,
    fieldIds: [resolution, driver, renderer],
  })

  expect(
    (await listFields()).map((field) => [field.name, field.categoryId, field.categoryOrder]),
  ).toEqual([
    ['resolution', fixtures.category.id, 0],
    ['driver', fixtures.category.id, 1],
    ['renderer', fixtures.category.id, 2],
  ])
})

it('saves the last order when two people reorder the same category at once', async () => {
  for (const name of ['a', 'b', 'c']) await createField(name)
  const [a, b, c] = await Promise.all(['a', 'b', 'c'].map(getFieldId))
  const category = { emulatorId: fixtures.emulator.id, categoryId: null }
  let second: Promise<unknown> | undefined

  await db.$transaction(async (tx) => {
    const first = new CustomFieldDefinitionService(new CustomFieldDefinitionRepository(tx))
    await first.reorder(actor, { ...category, fieldIds: [b, a, c] })
    second = service.reorder(actor, { ...category, fieldIds: [a, c, b] })
    await waitUntilBlockedBy(db, await getBackendPid(tx))
  })
  await second

  expect((await listFields()).map((field) => [field.name, field.categoryOrder])).toEqual([
    ['a', 0],
    ['c', 1],
    ['b', 2],
  ])
})

it('keeps a field when a report saves a value while it is being deleted', async () => {
  await createField('driver')
  const customFieldDefinitionId = await getFieldId('driver')
  let deletion: Promise<unknown> | undefined

  await db.$transaction(async (tx) => {
    await tx.listingCustomFieldValue.create({
      data: { listingId: fixtures.listing.id, customFieldDefinitionId, value: 'Turnip' },
    })
    deletion = service.delete(actor, customFieldDefinitionId).catch((error: unknown) => error)
    await waitUntilBlockedBy(db, await getBackendPid(tx))
  })

  expect(await deletion).toMatchObject({
    message: 'You can\'t delete "driver" because 1 report already uses it.',
  })
  expect(
    await db.listingCustomFieldValue.count({ where: { listingId: fixtures.listing.id } }),
  ).toBe(1)
})

it('lets a seeder remove only the fields that no report uses', async () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
  for (const name of ['seeded', 'unused', 'used']) await createField(name)
  await db.listingCustomFieldValue.create({
    data: {
      listingId: fixtures.listing.id,
      customFieldDefinitionId: await getFieldId('used'),
      value: 'Turnip',
    },
  })

  expect(await removeUnusedCustomFields(db, fixtures.emulator.id, ['seeded'])).toBe(1)

  expect((await listFields()).map((field) => field.name).sort()).toEqual(['seeded', 'used'])
  expect(warn).toHaveBeenCalledWith('Kept custom fields that reports still use: used')
  warn.mockRestore()
})

it('keeps a field when a report saves a value while a seeder removes unused ones', async () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
  await createField('driver')
  const customFieldDefinitionId = await getFieldId('driver')
  let removal: Promise<number> | undefined

  await db.$transaction(async (tx) => {
    await tx.listingCustomFieldValue.create({
      data: { listingId: fixtures.listing.id, customFieldDefinitionId, value: 'Turnip' },
    })
    removal = removeUnusedCustomFields(db, fixtures.emulator.id, [])
    await waitUntilBlockedBy(db, await getBackendPid(tx))
  })

  expect(await removal).toBe(0)
  expect(
    await db.listingCustomFieldValue.count({ where: { listingId: fixtures.listing.id } }),
  ).toBe(1)
  warn.mockRestore()
})
