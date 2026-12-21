import { afterAll, beforeAll, expect, it } from 'vitest'
import { CustomFieldConfigRepository } from '@/features/emulators/custom-field-config/server/config.repository'
import { ConfigFieldSchema } from '@/features/emulators/custom-field-config/shared/config.schemas'
import { CustomFieldType } from '@orm/client'
import { createRepositoryFixtures } from './repository.fixtures'

const fixtures = createRepositoryFixtures('custom-field-config')
const { db } = fixtures
const repository = new CustomFieldConfigRepository(db)

let emulatorId: string
let otherEmulatorId: string

beforeAll(async () => {
  emulatorId = (await fixtures.createReportCatalog()).emulator.id
  otherEmulatorId = (await fixtures.createReportCatalog()).emulator.id
})

afterAll(async () => {
  const ownEmulator = { emulator: { name: { startsWith: fixtures.prefix } } }
  await db.customFieldDefinition.deleteMany({ where: ownEmulator })
  await db.customFieldCategory.deleteMany({ where: ownEmulator })
  await fixtures.cleanup()
})

function textField(name: string) {
  return ConfigFieldSchema.parse({ name, label: name, type: CustomFieldType.TEXT })
}

it('saves over a field in place, keeping false and clearing what the new type does not use', async () => {
  const range = ConfigFieldSchema.parse({
    name: 'async_shader',
    label: 'Shader threads',
    type: CustomFieldType.RANGE,
    defaultValue: 2,
    rangeMin: 0,
    rangeMax: 8,
    rangeUnit: 'threads',
    rangeDecimals: 0,
  })
  const category = await repository.saveCategory(emulatorId, { name: 'Shaders', displayOrder: 0 })
  const { id } = await repository.saveField(emulatorId, range, category.id)

  const toggle = ConfigFieldSchema.parse({
    name: 'async_shader',
    label: 'Async shader',
    type: CustomFieldType.BOOLEAN,
    defaultValue: false,
  })
  await repository.saveField(emulatorId, toggle, null, id)

  expect(await db.customFieldDefinition.findUniqueOrThrow({ where: { id } })).toMatchObject({
    label: 'Async shader',
    type: CustomFieldType.BOOLEAN,
    defaultValue: false,
    categoryId: null,
    rangeMin: null,
    rangeMax: null,
    rangeUnit: null,
    rangeDecimals: null,
  })
})

it('copies a pasted field under a new id and removes only fields of the chosen emulator', async () => {
  const original = await repository.saveField(otherEmulatorId, textField('driver'), null)
  const pasted = ConfigFieldSchema.parse({ ...textField('driver'), id: original.id })

  const copy = await repository.saveField(emulatorId, pasted, null)
  await repository.removeFields(emulatorId, [copy.id, original.id])

  expect(copy.id).not.toBe(original.id)
  const left = await db.customFieldDefinition.findMany({
    where: { id: { in: [copy.id, original.id] } },
    select: { id: true, emulatorId: true },
  })
  expect(left).toEqual([{ id: original.id, emulatorId: otherEmulatorId }])
})

it('swaps the names of two categories and two fields', async () => {
  const graphics = await repository.saveCategory(emulatorId, { name: 'Graphics', displayOrder: 0 })
  const advanced = await repository.saveCategory(emulatorId, { name: 'Advanced', displayOrder: 1 })
  const renderer = await repository.saveField(emulatorId, textField('renderer'), null)
  const backend = await repository.saveField(emulatorId, textField('backend'), null)

  await repository.stageRenames(emulatorId, [graphics.id, advanced.id], [renderer.id, backend.id])
  await repository.saveCategory(emulatorId, { name: 'Advanced', displayOrder: 0 }, graphics.id)
  await repository.saveCategory(emulatorId, { name: 'Graphics', displayOrder: 1 }, advanced.id)
  await repository.saveField(emulatorId, textField('backend'), null, renderer.id)
  await repository.saveField(emulatorId, textField('renderer'), null, backend.id)

  const nameOfCategory = async (id: string) =>
    (await db.customFieldCategory.findUniqueOrThrow({ where: { id } })).name
  const nameOfField = async (id: string) =>
    (await db.customFieldDefinition.findUniqueOrThrow({ where: { id } })).name
  expect(await nameOfCategory(graphics.id)).toBe('Advanced')
  expect(await nameOfCategory(advanced.id)).toBe('Graphics')
  expect(await nameOfField(renderer.id)).toBe('backend')
  expect(await nameOfField(backend.id)).toBe('renderer')
})
