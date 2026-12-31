import { readFile } from 'node:fs/promises'
import { afterAll, expect, it } from 'vitest'
import { CustomFieldType } from '@orm'
import { type Prisma } from '@orm/client'
import { createRepositoryFixtures } from './repository.fixtures'
import { CUSTOM_FIELD_CONFIGS } from '../../prisma/seeders/custom-fields/emulators'

const fixtures = createRepositoryFixtures('range-field-limits')
const migration = new URL(
  '../../prisma/migrations/20261231130000_set_range_field_limits/migration.sql',
  import.meta.url,
)

const rangeSelect = {
  rangeMin: true,
  rangeMax: true,
  rangeUnit: true,
  rangeDecimals: true,
  defaultValue: true,
  updatedAt: true,
} satisfies Prisma.CustomFieldDefinitionSelect

function getConfiguredField(emulator: string, name: string) {
  const field = CUSTOM_FIELD_CONFIGS.find((item) => item.emulator === emulator)?.config.fields.find(
    (item) => item.name === name,
  )
  if (!field) throw new Error(`${emulator} has no ${name}`)
  return field
}

async function createField(
  tx: Prisma.TransactionClient,
  emulatorName: string,
  data: Pick<Prisma.CustomFieldDefinitionUncheckedCreateInput, 'name' | 'defaultValue'> &
    Partial<Prisma.CustomFieldDefinitionUncheckedCreateInput>,
) {
  const emulator = await tx.emulator.upsert({
    where: { name: emulatorName },
    create: { name: emulatorName },
    update: {},
  })
  await tx.customFieldDefinition.deleteMany({ where: { emulatorId: emulator.id, name: data.name } })
  return tx.customFieldDefinition.create({
    data: { type: CustomFieldType.RANGE, label: data.name, ...data, emulatorId: emulator.id },
    select: { id: true, ...rangeSelect },
  })
}

function readField(tx: Prisma.TransactionClient, id: string) {
  return tx.customFieldDefinition.findUniqueOrThrow({
    where: { id },
    select: { id: true, ...rangeSelect },
  })
}

async function runMigration(tx: Prisma.TransactionClient) {
  const sql = await readFile(migration, 'utf8')
  const statements = sql.split(/;\s*$/m).filter((statement) => statement.trim())
  let changed = 0
  for (const statement of statements) changed += await tx.$executeRawUnsafe(statement)
  return changed
}

afterAll(async () => {
  await fixtures.cleanup()
  await fixtures.db.$disconnect()
})

it.each([
  { found: 'without limits', limits: {} },
  { found: 'with the old 0 to 100 placeholder', limits: { rangeMin: 0, rangeMax: 100 } },
])('gives fields $found the limits in code, once', async ({ limits }) => {
  await fixtures.rollback(async (tx) => {
    const created = []
    for (const { emulator, config } of CUSTOM_FIELD_CONFIGS) {
      for (const field of config.fields.filter((item) => item.type === CustomFieldType.RANGE)) {
        const { id } = await createField(tx, emulator, {
          name: field.name,
          defaultValue: field.defaultValue ?? undefined,
          ...limits,
        })
        created.push({ id, field })
      }
    }

    expect(await runMigration(tx)).toBe(33)

    let limited = 0
    for (const { id, field } of created) {
      const saved = await readField(tx, id)
      if (
        saved.rangeMin === (limits.rangeMin ?? null) &&
        saved.rangeMax === (limits.rangeMax ?? null)
      )
        continue
      limited += 1
      const { rangeMin, rangeMax, rangeUnit, rangeDecimals, defaultValue } = field
      expect(saved, field.name).toMatchObject({
        rangeMin,
        rangeMax,
        rangeUnit,
        rangeDecimals,
        defaultValue,
      })
    }
    expect(limited).toBe(33)
    expect(await runMigration(tx)).toBe(0)
  })
})

it('turns defaults stored as text into the numbers in code, once', async () => {
  await fixtures.rollback(async (tx) => {
    const fields = [
      ['AetherSX2', 'upscale_multiplier', '1'],
      ['Flycast', 'resolution', '1'],
      ['NethersX2', 'upscale_multiplier', '1'],
      ['RPCS3', 'resolution_scale', '100'],
    ] as const
    const created = []
    for (const [emulator, name, defaultValue] of fields) {
      const { rangeMin, rangeMax } = getConfiguredField(emulator, name)
      const field = await createField(tx, emulator, { name, defaultValue, rangeMin, rangeMax })
      created.push({ id: field.id, expected: getConfiguredField(emulator, name).defaultValue })
    }

    expect(await runMigration(tx)).toBe(4)

    for (const { id, expected } of created) {
      expect((await readField(tx, id)).defaultValue).toBe(expected)
    }
    expect(await runMigration(tx)).toBe(0)
  })
})

it('leaves edited fields, other types and other emulators alone', async () => {
  await fixtures.rollback(async (tx) => {
    const created = [
      await createField(tx, 'Dolphin', {
        name: 'internal_resolution',
        defaultValue: 1,
        rangeMin: 1,
        rangeMax: 6,
      }),
      await createField(tx, 'Xemu', {
        name: 'resolution_scale',
        defaultValue: '1',
        type: CustomFieldType.TEXT,
      }),
      await createField(tx, 'PCSX2', {
        name: 'internal_resolution',
        defaultValue: 1,
        rangeMin: 0,
        rangeMax: 100,
        rangeUnit: '%',
      }),
      await createField(tx, 'RPCS3', {
        name: 'resolution_scale',
        defaultValue: '150',
        rangeMin: 25,
        rangeMax: 800,
      }),
      await createField(tx, fixtures.nextName('emulator'), {
        name: 'resolution_scale',
        defaultValue: 1,
      }),
    ]

    expect(await runMigration(tx)).toBe(0)

    for (const field of created) expect(await readField(tx, field.id)).toEqual(field)
  })
})
