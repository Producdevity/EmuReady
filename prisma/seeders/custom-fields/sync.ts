import { isDeepStrictEqual } from 'node:util'
import { toConfigFieldInput } from '@/features/emulators/custom-field-config/server/config.mapper'
import { CONFIG_EMULATOR_SELECT } from '@/features/emulators/custom-field-config/server/persistence/config.prisma'
import {
  type ConfigField,
  type CustomFieldConfig,
} from '@/features/emulators/custom-field-config/shared/config.schemas'
import { findIncompatibleChange } from '@/features/emulators/shared/custom-field-attributes.schemas'
import { parseCustomFieldOptions } from '@/utils/custom-fields'
import { CustomFieldType } from '@orm'
import { Prisma, type PrismaClient } from '@orm/client'
import { groupFields } from './config'

const MANAGED_ATTRIBUTES = [
  'label',
  'category',
  'options',
  'defaultValue',
  'placeholder',
  'rangeMin',
  'rangeMax',
  'rangeUnit',
  'rangeDecimals',
  'isRequired',
  'displayOrder',
  'categoryOrder',
] as const

const ORDER_ATTRIBUTES = new Set<string>(['displayOrder', 'categoryOrder'])

const emulatorSelect = {
  id: true,
  name: true,
  customFieldCategories: { select: { id: true, name: true, displayOrder: true } },
  customFieldDefinitions: CONFIG_EMULATOR_SELECT.customFieldDefinitions,
} satisfies Prisma.EmulatorSelect

export type ExistingEmulator = Prisma.EmulatorGetPayload<{ select: typeof emulatorSelect }>

interface Change {
  attribute: string
  from: unknown
  to: unknown
}

type ExistingField = ExistingEmulator['customFieldDefinitions'][number]

/** The stored field as the config editor reads it, without rejecting older invalid settings. */
function toComparableField(field: ExistingField) {
  return { ...toConfigFieldInput(field), options: parseCustomFieldOptions(field) ?? [] }
}

function listFieldChanges(
  current: ReturnType<typeof toComparableField>,
  field: ConfigField,
): Change[] {
  return MANAGED_ATTRIBUTES.filter(
    (attribute) => !isDeepStrictEqual(current[attribute], field[attribute]),
  ).map((attribute) => ({ attribute, from: current[attribute], to: field[attribute] }))
}

function toVisibleOrder(
  categories: readonly { name: string; displayOrder: number }[],
  fields: readonly Parameters<typeof groupFields>[1][number][],
  shared: { categories: ReadonlySet<string>; fields: ReadonlySet<string> },
) {
  const groups = groupFields(categories, fields)
  return {
    categories: groups.flatMap(([category]) =>
      category !== null && shared.categories.has(category) ? [category] : [],
    ),
    fields: groups.flatMap(([, items]) =>
      items.map((item) => item.name).filter((name) => shared.fields.has(name)),
    ),
  }
}

/** `answeredOptions` holds, per SELECT field name, the values reports chose. */
export function planCustomFieldSync(
  existing: ExistingEmulator,
  config: CustomFieldConfig,
  answeredOptions: ReadonlyMap<string, ReadonlySet<string>> = new Map(),
) {
  const categoryByName = new Map(existing.customFieldCategories.map((item) => [item.name, item]))
  const currentFields = existing.customFieldDefinitions.map(toComparableField)
  const fieldByName = new Map(currentFields.map((item) => [item.name, item]))
  const usedFields = new Set(
    existing.customFieldDefinitions
      .filter((field) => field._count.listingValues + field._count.pcListingValues > 0)
      .map((field) => field.name),
  )
  const managedNames = new Set(config.fields.map((field) => field.name))

  const conflicts = config.fields.flatMap((field) => {
    const current = fieldByName.get(field.name)
    if (!current) return []
    if (current.type !== field.type)
      return [`${field.name} is ${current.type}, expected ${field.type}`]
    if (!usedFields.has(field.name)) return []
    const change = findIncompatibleChange(current, field, answeredOptions.get(field.name))
    return change ? [`cannot ${change} ${field.name} because reports use it`] : []
  })
  if (conflicts.length > 0) {
    throw new Error(
      `${existing.name}: refusing to change custom fields that would break existing reports: ${conflicts.join('; ')}`,
    )
  }

  const shared = {
    categories: new Set(
      config.categories.map((item) => item.name).filter((name) => categoryByName.has(name)),
    ),
    fields: new Set([...managedNames].filter((name) => fieldByName.has(name))),
  }
  const orderChanged = !isDeepStrictEqual(
    toVisibleOrder(existing.customFieldCategories, currentFields, shared),
    toVisibleOrder(config.categories, config.fields, shared),
  )

  return {
    emulatorId: existing.id,
    emulatorName: existing.name,
    orderChanged,
    categoriesToCreate: config.categories.filter((item) => !categoryByName.has(item.name)),
    categoriesToUpdate: config.categories.flatMap((item) => {
      const current = categoryByName.get(item.name)
      return current && current.displayOrder !== item.displayOrder ? [{ id: current.id, item }] : []
    }),
    fieldsToCreate: config.fields.filter((field) => !fieldByName.has(field.name)),
    fieldsToUpdate: config.fields.flatMap((field) => {
      const current = fieldByName.get(field.name)
      const changes = current ? listFieldChanges(current, field) : []
      return current && changes.length > 0 ? [{ id: current.id, field, changes }] : []
    }),
    untouchedFields: currentFields
      .filter((field) => !managedNames.has(field.name))
      .map((field) => field.name),
  }
}

type CustomFieldSyncPlan = ReturnType<typeof planCustomFieldSync>

async function findAnsweredOptions(tx: Prisma.TransactionClient, emulatorId: string) {
  const where = { customFieldDefinition: { emulatorId, type: CustomFieldType.SELECT } }
  const select = { value: true, customFieldDefinition: { select: { name: true } } }
  const answers = [
    ...(await tx.listingCustomFieldValue.findMany({ where, select })),
    ...(await tx.pcListingCustomFieldValue.findMany({ where, select })),
  ]
  const answered = new Map<string, Set<string>>()
  for (const answer of answers) {
    if (typeof answer.value !== 'string') continue
    const name = answer.customFieldDefinition.name
    answered.set(name, (answered.get(name) ?? new Set()).add(answer.value))
  }
  return answered
}

function printPlan(plan: CustomFieldSyncPlan) {
  const changes = plan.fieldsToUpdate.flatMap(({ field, changes }) =>
    changes
      .filter((change) => !ORDER_ATTRIBUTES.has(change.attribute))
      .map((change) => ({ name: field.name, ...change })),
  )
  const changedFields = new Set(changes.map((change) => change.name)).size
  const summary = [
    plan.categoriesToCreate.length > 0
      ? `${plan.categoriesToCreate.length} categories to create`
      : null,
    plan.fieldsToCreate.length > 0 ? `${plan.fieldsToCreate.length} fields to create` : null,
    changedFields > 0 ? `${changedFields} fields to change` : null,
    plan.orderChanged ? 'order changes' : null,
  ].filter((part) => part !== null)
  console.info(`${plan.emulatorName}: ${summary.length > 0 ? summary.join(', ') : 'in sync'}`)

  for (const category of plan.categoriesToCreate) console.info(`  + category ${category.name}`)
  for (const field of plan.fieldsToCreate) {
    console.info(
      `  + ${field.category ?? 'Uncategorized'} / ${field.name} (${field.type}) default ${JSON.stringify(field.defaultValue)}`,
    )
  }
  for (const change of changes) {
    console.info(
      `  ~ ${change.name}.${change.attribute}: ${JSON.stringify(change.from)} -> ${JSON.stringify(change.to)}`,
    )
  }
  if (plan.untouchedFields.length > 0) {
    console.info(`  = not in code, left alone: ${plan.untouchedFields.join(', ')}`)
  }
}

function toFieldData(field: ConfigField, categoryIdByName: ReadonlyMap<string, string>) {
  const categoryId = field.category === null ? null : categoryIdByName.get(field.category)
  if (categoryId === undefined) throw new Error(`Missing custom field category: ${field.category}`)

  return {
    categoryId,
    label: field.label,
    options: field.options.length > 0 ? field.options : Prisma.JsonNull,
    defaultValue: field.defaultValue ?? Prisma.JsonNull,
    placeholder: field.placeholder,
    rangeMin: field.rangeMin,
    rangeMax: field.rangeMax,
    rangeUnit: field.rangeUnit,
    rangeDecimals: field.rangeDecimals,
    isRequired: field.isRequired,
    displayOrder: field.displayOrder,
    categoryOrder: field.categoryOrder,
  }
}

async function applyPlan(tx: Prisma.TransactionClient, plan: CustomFieldSyncPlan) {
  const { emulatorId } = plan
  await tx.customFieldCategory.createMany({
    data: plan.categoriesToCreate.map(({ name, displayOrder }) => ({
      emulatorId,
      name,
      displayOrder,
    })),
  })
  for (const { id, item } of plan.categoriesToUpdate) {
    await tx.customFieldCategory.update({
      where: { id },
      data: { displayOrder: item.displayOrder },
    })
  }

  const categories = await tx.customFieldCategory.findMany({
    where: { emulatorId },
    select: { id: true, name: true },
  })
  const categoryIdByName = new Map(categories.map((category) => [category.name, category.id]))

  await tx.customFieldDefinition.createMany({
    data: plan.fieldsToCreate.map((field) => ({
      emulatorId,
      name: field.name,
      type: field.type,
      ...toFieldData(field, categoryIdByName),
    })),
  })
  for (const { id, field } of plan.fieldsToUpdate) {
    await tx.customFieldDefinition.update({
      where: { id },
      data: toFieldData(field, categoryIdByName),
    })
  }
}

export interface EmulatorCustomFieldConfig {
  emulator: string
  config: CustomFieldConfig
}

/**
 * Creates and updates the listed categories and fields of the emulators this database has. Fields
 * an admin added are left alone. An existing field's type never changes, and a field that reports
 * use keeps every option a report chose and the whole range those reports may hold. An emulator
 * whose change would break its reports is skipped.
 */
export async function syncCustomFieldConfigs(
  prisma: PrismaClient,
  configs: readonly EmulatorCustomFieldConfig[],
  options: { dryRun?: boolean } = {},
) {
  await prisma.$transaction(
    async (tx) => {
      if (options.dryRun) await tx.$executeRaw`SET TRANSACTION READ ONLY`
      const plans: CustomFieldSyncPlan[] = []
      const missing: string[] = []
      const refused: string[] = []
      for (const item of configs) {
        const existing = await tx.emulator.findUnique({
          where: { name: item.emulator },
          select: emulatorSelect,
        })
        if (!existing) {
          missing.push(item.emulator)
          continue
        }
        try {
          const answered = await findAnsweredOptions(tx, existing.id)
          plans.push(planCustomFieldSync(existing, item.config, answered))
        } catch (error) {
          refused.push(error instanceof Error ? error.message : String(error))
        }
      }
      if (missing.length > 0) console.warn(`Skipped, not in this database: ${missing.join(', ')}`)
      for (const message of refused) console.error(`Skipped. ${message}`)

      for (const plan of plans) {
        printPlan(plan)
        if (!options.dryRun) await applyPlan(tx, plan)
      }
    },
    { timeout: 60_000 },
  )
  console.info(options.dryRun ? 'Dry run: nothing was written' : 'Custom fields are in sync')
}
