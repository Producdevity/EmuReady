import { randomUUID } from 'node:crypto'
import { afterAll, beforeAll, expect, it, vi } from 'vitest'
import { createPrismaClient } from '@/server/prisma-client'
import { CUSTOM_FIELD_CONFIGS } from '../../prisma/seeders/custom-fields/emulators'
import { syncCustomFieldConfigs } from '../../prisma/seeders/custom-fields/sync'

const db = createPrismaClient()
const prefix = `custom-field-sync-${randomUUID()}`
const configs = CUSTOM_FIELD_CONFIGS.map((item) => ({
  ...item,
  emulator: `${prefix}-${item.emulator}`,
}))
const oneConfig = configs.slice(0, 1)
const ownEmulator = { emulator: { name: { startsWith: prefix } } }

function byText(a: unknown[], b: unknown[]) {
  return a.join('\u0000').localeCompare(b.join('\u0000'))
}

async function readCustomFields() {
  const query = { where: ownEmulator, orderBy: { id: 'asc' } } as const
  return {
    categories: await db.customFieldCategory.findMany(query),
    fields: await db.customFieldDefinition.findMany(query),
  }
}

beforeAll(async () => {
  vi.spyOn(console, 'info').mockImplementation(() => undefined)
  await db.emulator.createMany({ data: configs.map((item) => ({ name: item.emulator })) })
})

afterAll(async () => {
  await db.customFieldDefinition.deleteMany({ where: ownEmulator })
  await db.customFieldCategory.deleteMany({ where: ownEmulator })
  await db.emulator.deleteMany({ where: ownEmulator.emulator })
  await db.$disconnect()
  vi.restoreAllMocks()
})

it('writes nothing in a dry run, before and after a real run', async () => {
  await syncCustomFieldConfigs(db, oneConfig, { dryRun: true })
  expect(await readCustomFields()).toEqual({ categories: [], fields: [] })

  await syncCustomFieldConfigs(db, oneConfig)
  const field = await db.customFieldDefinition.findFirstOrThrow({ where: ownEmulator })
  await db.customFieldDefinition.update({ where: { id: field.id }, data: { label: 'Edited' } })
  const edited = await readCustomFields()

  await syncCustomFieldConfigs(db, oneConfig, { dryRun: true })
  expect(await readCustomFields()).toEqual(edited)

  await syncCustomFieldConfigs(db, oneConfig)
  expect(
    await db.customFieldDefinition.findUniqueOrThrow({ where: { id: field.id } }),
  ).toMatchObject({ label: field.label })
})

it('creates every configured field', async () => {
  await syncCustomFieldConfigs(db, configs)
  const fields = await db.customFieldDefinition.findMany({
    where: ownEmulator,
    select: {
      emulator: { select: { name: true } },
      name: true,
      category: { select: { name: true } },
    },
  })
  for (const item of configs) {
    const saved = fields.filter((field) => field.emulator.name === item.emulator)
    expect(saved.map((field) => [field.name, field.category?.name ?? null]).sort(byText)).toEqual(
      item.config.fields.map((field) => [field.name, field.category]).sort(byText),
    )
  }
})
