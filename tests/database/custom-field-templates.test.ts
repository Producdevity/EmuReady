import { afterAll, expect, it } from 'vitest'
import { CustomFieldTemplateRepository } from '@/features/emulators/custom-field-templates/server/template.repository'
import { CreateCustomFieldTemplateSchema } from '@/features/emulators/custom-field-templates/shared/template.schemas'
import { CustomFieldType } from '@orm/client'
import { createRepositoryFixtures } from './repository.fixtures'

const fixtures = createRepositoryFixtures('custom-field-templates')
const { db } = fixtures
const repository = new CustomFieldTemplateRepository(db)

afterAll(async () => {
  await db.customFieldTemplate.deleteMany({ where: { name: { startsWith: fixtures.prefix } } })
  await fixtures.cleanup()
})

it('replaces the fields of a catalog template and keeps every attribute', async () => {
  const name = fixtures.nextName('template')
  const clock = {
    name: 'clock',
    label: 'Clock',
    type: CustomFieldType.RANGE,
    defaultValue: 0,
    rangeMin: -3,
    rangeMax: 3,
    rangeUnit: '%',
    rangeDecimals: 2,
    categoryName: 'CPU',
    categoryOrder: 3,
    displayOrder: 7,
  }
  const driver = {
    name: 'driver',
    label: 'Driver',
    type: CustomFieldType.TEXT,
    placeholder: 'Enter driver',
    categoryName: 'Graphics',
    categoryOrder: 4,
    displayOrder: 11,
  }
  const sync = (fields: object[]) =>
    repository.syncCatalogTemplate(CreateCustomFieldTemplateSchema.parse({ name, fields }))
  const old = { name: 'old', label: 'Old', type: CustomFieldType.TEXT }

  const created = await sync([old, { ...clock, label: 'Old clock' }])
  const synced = await sync([clock, driver])

  expect(synced.id).toBe(created.id)
  const fields = await db.customFieldTemplateField.findMany({
    where: { templateId: synced.id },
    orderBy: { displayOrder: 'asc' },
  })
  expect(fields).toHaveLength(2)
  expect(fields).toMatchObject([clock, driver])
})
