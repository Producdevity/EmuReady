import { afterAll, describe, expect, it } from 'vitest'
import { createCustomFieldCategoryService } from '@/features/emulators/custom-field-categories/server/category.service'
import { CustomFieldType, Role } from '@orm/client'
import { createRepositoryFixtures } from './repository.fixtures'

const fixtures = createRepositoryFixtures('custom-field-categories')
const { db, prefix } = fixtures
const service = createCustomFieldCategoryService(db)

afterAll(async () => {
  await db.customFieldDefinition.deleteMany({
    where: { emulator: { name: { startsWith: prefix } } },
  })
  await fixtures.cleanup()
})

async function setup() {
  const catalog = await fixtures.createReportCatalog()
  const moderator = await fixtures.createUser({ role: Role.MODERATOR })
  return { emulatorId: catalog.emulator.id, moderator }
}

describe('custom field categories', () => {
  it('keeps category names unique per emulator', async () => {
    const { emulatorId, moderator } = await setup()

    const first = await service.create(moderator, {
      emulatorId,
      name: `${prefix}-a`,
      displayOrder: 4,
    })

    expect(first.displayOrder).toBe(4)
    await expect(
      service.create(moderator, { emulatorId, name: `${prefix}-a`, displayOrder: 0 }),
    ).rejects.toMatchObject({ kind: 'CONFLICT' })
  })

  it('lists categories by display order with their fields ordered', async () => {
    const { emulatorId, moderator } = await setup()
    const late = await service.create(moderator, {
      emulatorId,
      name: `${prefix}-late`,
      displayOrder: 2,
    })
    const early = await service.create(moderator, {
      emulatorId,
      name: `${prefix}-early`,
      displayOrder: 1,
    })
    for (const [name, categoryOrder] of [
      ['second', 2],
      ['first', 1],
    ] as const) {
      await db.customFieldDefinition.create({
        data: {
          emulatorId,
          categoryId: early.id,
          name,
          label: name,
          type: CustomFieldType.TEXT,
          categoryOrder,
        },
      })
    }

    const listed = await service.listByEmulator(emulatorId)

    expect(listed.map((category) => category.id)).toEqual([early.id, late.id])
    expect(listed[0].fields.map((field) => field.name)).toEqual(['first', 'second'])
    expect(await service.byId(early.id)).toMatchObject({ id: early.id })
    await expect(service.byId(crypto.randomUUID())).rejects.toMatchObject({ kind: 'NOT_FOUND' })
  })

  it('refuses a rename onto another category name but allows keeping its own', async () => {
    const { emulatorId, moderator } = await setup()
    const one = await service.create(moderator, {
      emulatorId,
      name: `${prefix}-one`,
      displayOrder: 0,
    })
    await service.create(moderator, { emulatorId, name: `${prefix}-two`, displayOrder: 1 })

    await expect(
      service.update(moderator, { id: one.id, name: `${prefix}-two` }),
    ).rejects.toMatchObject({ kind: 'CONFLICT' })
    expect(await service.update(moderator, { id: one.id, name: `${prefix}-one` })).toMatchObject({
      name: `${prefix}-one`,
    })
  })

  it('keeps the fields of a deleted category and makes them uncategorized', async () => {
    const { emulatorId, moderator } = await setup()
    const category = await service.create(moderator, {
      emulatorId,
      name: `${prefix}-gone`,
      displayOrder: 0,
    })
    const field = await db.customFieldDefinition.create({
      data: {
        emulatorId,
        categoryId: category.id,
        name: 'kept',
        label: 'Kept',
        type: CustomFieldType.TEXT,
      },
    })

    await service.delete(moderator, category.id)

    expect(await db.customFieldCategory.findUnique({ where: { id: category.id } })).toBeNull()
    expect(await db.customFieldDefinition.findUnique({ where: { id: field.id } })).toMatchObject({
      categoryId: null,
    })
  })

  it('reorders categories in one go and rejects an empty or unknown list', async () => {
    const { emulatorId, moderator } = await setup()
    const a = await service.create(moderator, { emulatorId, name: `${prefix}-ra`, displayOrder: 0 })
    const b = await service.create(moderator, { emulatorId, name: `${prefix}-rb`, displayOrder: 1 })

    await service.reorder(moderator, [
      { id: a.id, displayOrder: 7 },
      { id: b.id, displayOrder: 3 },
    ])

    expect((await service.listByEmulator(emulatorId)).map((category) => category.id)).toEqual([
      b.id,
      a.id,
    ])
    await expect(service.reorder(moderator, [])).rejects.toMatchObject({ kind: 'BAD_REQUEST' })
    await expect(
      service.reorder(moderator, [{ id: crypto.randomUUID(), displayOrder: 1 }]),
    ).rejects.toMatchObject({ kind: 'NOT_FOUND' })
  })

  it('refuses a developer an order that also names a category of another emulator', async () => {
    const { emulatorId, moderator } = await setup()
    const { emulatorId: otherEmulatorId } = await setup()
    const developer = await fixtures.createUser({ role: Role.DEVELOPER })
    await db.verifiedDeveloper.create({
      data: { userId: developer.id, emulatorId, verifiedBy: moderator.id },
    })
    const own = await service.create(developer, {
      emulatorId,
      name: `${prefix}-own`,
      displayOrder: 0,
    })
    const other = await service.create(moderator, {
      emulatorId: otherEmulatorId,
      name: `${prefix}-other`,
      displayOrder: 1,
    })

    await expect(
      service.reorder(developer, [
        { id: own.id, displayOrder: 5 },
        { id: other.id, displayOrder: 9 },
      ]),
    ).rejects.toMatchObject({ kind: 'BAD_REQUEST' })
    await expect(
      service.reorder(developer, [{ id: other.id, displayOrder: 9 }]),
    ).rejects.toMatchObject({ kind: 'FORBIDDEN' })
    expect(await service.byId(own.id)).toMatchObject({ displayOrder: 0 })
    expect(await service.byId(other.id)).toMatchObject({ displayOrder: 1 })
  })

  it('lets only moderators or verified developers of the emulator manage categories', async () => {
    const { emulatorId, moderator } = await setup()
    const member = await fixtures.createUser({ role: Role.USER })
    const developer = await fixtures.createUser({ role: Role.USER })
    await db.verifiedDeveloper.create({
      data: { userId: developer.id, emulatorId, verifiedBy: moderator.id },
    })

    await expect(
      service.create(member, { emulatorId, name: `${prefix}-denied`, displayOrder: 0 }),
    ).rejects.toMatchObject({ kind: 'FORBIDDEN' })
    expect(
      await service.create(developer, { emulatorId, name: `${prefix}-allowed`, displayOrder: 0 }),
    ).toMatchObject({ name: `${prefix}-allowed` })
  })
})
