import { isDeepStrictEqual } from 'node:util'
import {
  type ConfigField,
  type CustomFieldConfig,
} from '@/features/emulators/custom-field-config/shared/config.schemas'
import { Prisma, type PrismaClient } from '@orm/client'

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

const emulatorSelect = {
  id: true,
  name: true,
  customFieldCategories: { select: { id: true, name: true, displayOrder: true } },
  customFieldDefinitions: {
    select: {
      id: true,
      name: true,
      label: true,
      type: true,
      category: { select: { name: true } },
      options: true,
      defaultValue: true,
      placeholder: true,
      rangeMin: true,
      rangeMax: true,
      rangeUnit: true,
      rangeDecimals: true,
      isRequired: true,
      displayOrder: true,
      categoryOrder: true,
    },
  },
} satisfies Prisma.EmulatorSelect

export type ExistingEmulator = Prisma.EmulatorGetPayload<{ select: typeof emulatorSelect }>

interface Change {
  attribute: string
  from: unknown
  to: unknown
}

function listFieldChanges(
  existing: ExistingEmulator['customFieldDefinitions'][number],
  field: ConfigField,
): Change[] {
  const current = {
    ...existing,
    category: existing.category?.name ?? null,
    options: existing.options ?? [],
  }
  return MANAGED_ATTRIBUTES.filter(
    (attribute) => !isDeepStrictEqual(current[attribute], field[attribute]),
  ).map((attribute) => ({ attribute, from: current[attribute], to: field[attribute] }))
}

export function planCustomFieldSync(existing: ExistingEmulator, config: CustomFieldConfig) {
  const categoryByName = new Map(existing.customFieldCategories.map((item) => [item.name, item]))
  const fieldByName = new Map(existing.customFieldDefinitions.map((item) => [item.name, item]))
  const managedNames = new Set(config.fields.map((field) => field.name))

  const typeConflicts = config.fields.flatMap((field) => {
    const current = fieldByName.get(field.name)
    return current && current.type !== field.type
      ? [`${field.name} is ${current.type}, expected ${field.type}`]
      : []
  })
  if (typeConflicts.length > 0) {
    throw new Error(
      `${existing.name}: refusing to change the type of existing custom fields: ${typeConflicts.join('; ')}`,
    )
  }

  return {
    emulatorId: existing.id,
    emulatorName: existing.name,
    categoriesToCreate: config.categories.filter((item) => !categoryByName.has(item.name)),
    categoriesToUpdate: config.categories.flatMap((item) => {
      const current = categoryByName.get(item.name)
      return current && current.displayOrder !== item.displayOrder
        ? [{ id: current.id, item, from: current.displayOrder }]
        : []
    }),
    fieldsToCreate: config.fields.filter((field) => !fieldByName.has(field.name)),
    fieldsToUpdate: config.fields.flatMap((field) => {
      const current = fieldByName.get(field.name)
      const changes = current ? listFieldChanges(current, field) : []
      return current && changes.length > 0 ? [{ id: current.id, field, changes }] : []
    }),
    untouchedFields: existing.customFieldDefinitions
      .filter((field) => !managedNames.has(field.name))
      .map((field) => field.name),
  }
}

type CustomFieldSyncPlan = ReturnType<typeof planCustomFieldSync>

function printPlan(plan: CustomFieldSyncPlan) {
  console.info(
    `${plan.emulatorName}: ${plan.categoriesToCreate.length} categories to create, ` +
      `${plan.categoriesToUpdate.length} to update; ${plan.fieldsToCreate.length} fields to create, ` +
      `${plan.fieldsToUpdate.length} to update`,
  )
  for (const category of plan.categoriesToCreate) console.info(`  + category ${category.name}`)
  for (const { item, from } of plan.categoriesToUpdate) {
    console.info(`  ~ category ${item.name}: displayOrder ${from} -> ${item.displayOrder}`)
  }
  for (const field of plan.fieldsToCreate) {
    console.info(
      `  + ${field.category} / ${field.name} (${field.type}) default ${JSON.stringify(field.defaultValue)}`,
    )
  }
  for (const { field, changes } of plan.fieldsToUpdate) {
    for (const change of changes) {
      console.info(
        `  ~ ${field.name}.${change.attribute}: ${JSON.stringify(change.from)} -> ${JSON.stringify(change.to)}`,
      )
    }
  }
  if (plan.untouchedFields.length > 0) {
    console.info(`  = left alone: ${plan.untouchedFields.join(', ')}`)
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
 * Creates and updates the listed categories and fields. Fields an admin added are left alone, and
 * an existing field's type is never changed, because reports store values of that type.
 */
export async function syncCustomFieldConfigs(
  prisma: PrismaClient,
  configs: readonly EmulatorCustomFieldConfig[],
  options: { dryRun?: boolean } = {},
) {
  await prisma.$transaction(
    async (tx) => {
      const plans: CustomFieldSyncPlan[] = []
      for (const item of configs) {
        const existing = await tx.emulator.findUnique({
          where: { name: item.emulator },
          select: emulatorSelect,
        })
        if (!existing) throw new Error(`Emulator "${item.emulator}" not found`)
        plans.push(planCustomFieldSync(existing, item.config))
      }

      for (const plan of plans) {
        printPlan(plan)
        if (!options.dryRun) await applyPlan(tx, plan)
      }
    },
    { timeout: 60_000 },
  )
  console.info(options.dryRun ? 'Dry run: nothing was written' : 'Custom fields are in sync')
}
