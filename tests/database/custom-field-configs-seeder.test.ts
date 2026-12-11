import { afterAll, beforeAll, expect, it, vi } from 'vitest'
import { createPrismaClient } from '@/server/prisma-client'
import customFieldConfigsSeeder, {
  CUSTOM_FIELD_CONFIGS,
} from '../../prisma/seeders/customFieldConfigsSeeder'

const databaseUrl = new URL(process.env.DATABASE_URL ?? '')
if (
  !['localhost', '127.0.0.1'].includes(databaseUrl.hostname) ||
  databaseUrl.pathname !== '/emuready_test'
) {
  throw new Error('Database tests require the disposable localhost emuready_test database')
}

const db = createPrismaClient()
const emulatorIds: string[] = []

async function readCustomFields() {
  const where = { emulatorId: { in: emulatorIds } }
  return {
    categories: await db.customFieldCategory.findMany({ where, orderBy: { id: 'asc' } }),
    fields: await db.customFieldDefinition.findMany({ where, orderBy: { id: 'asc' } }),
  }
}

beforeAll(async () => {
  vi.spyOn(console, 'info').mockImplementation(() => undefined)
  for (const item of CUSTOM_FIELD_CONFIGS) {
    const emulator = await db.emulator.create({ data: { name: item.emulator } })
    emulatorIds.push(emulator.id)
  }
})

afterAll(async () => {
  const where = { emulatorId: { in: emulatorIds } }
  await db.customFieldDefinition.deleteMany({ where })
  await db.customFieldCategory.deleteMany({ where })
  await db.emulator.deleteMany({ where: { id: { in: emulatorIds } } })
  await db.$disconnect()
  vi.restoreAllMocks()
})

it('writes nothing in a dry run, before and after a real run', async () => {
  await customFieldConfigsSeeder(db, { dryRun: true })
  expect(await readCustomFields()).toEqual({ categories: [], fields: [] })

  await customFieldConfigsSeeder(db)
  const field = await db.customFieldDefinition.findFirstOrThrow({
    where: { emulatorId: { in: emulatorIds } },
  })
  await db.customFieldDefinition.update({ where: { id: field.id }, data: { label: 'Edited' } })
  const edited = await readCustomFields()

  await customFieldConfigsSeeder(db, { dryRun: true })
  expect(await readCustomFields()).toEqual(edited)

  await customFieldConfigsSeeder(db)
  expect(
    await db.customFieldDefinition.findUniqueOrThrow({ where: { id: field.id } }),
  ).toMatchObject({ label: field.label })
})

it('creates every configured field', async () => {
  await customFieldConfigsSeeder(db)
  const fields = await db.customFieldDefinition.findMany({
    where: { emulatorId: { in: emulatorIds } },
    select: {
      emulator: { select: { name: true } },
      name: true,
      category: { select: { name: true } },
    },
  })
  for (const item of CUSTOM_FIELD_CONFIGS) {
    const saved = fields.filter((field) => field.emulator.name === item.emulator)
    expect(saved.map((field) => [field.name, field.category?.name]).sort()).toEqual(
      item.config.fields.map((field) => [field.name, field.category]).sort(),
    )
  }
})
