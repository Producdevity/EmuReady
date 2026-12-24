import { type z } from 'zod'
import {
  TEMPLATE_NAME_MAX_LENGTH,
  type CreateCustomFieldTemplateSchema,
  type UpdateCustomFieldTemplateSchema,
  type ApplyCustomFieldTemplateSchema,
} from '@/features/emulators/custom-field-templates/shared/template.schemas'
import { AppError, ResourceError } from '@/lib/errors'
import { createMutationSuccess, SignedInt32Schema } from '@/schemas/common'
import { type Actor } from '@/server/auth/actor'
import { type PrismaClient } from '@orm/client'
import { type TemplateTarget } from './persistence/template.prisma'
import { parseStoredTemplateField } from './template.mapper'
import { assertCanReadTemplates, assertCanWriteTemplates } from './template.policy'
import { CustomFieldTemplateRepository } from './template.repository'

export class CustomFieldTemplateService {
  constructor(private readonly repository: CustomFieldTemplateRepository) {}

  list(actor: Actor) {
    assertCanReadTemplates(actor)
    return this.repository.list()
  }

  async get(actor: Actor, id: string) {
    assertCanReadTemplates(actor)
    const template = await this.repository.get(id)
    if (!template) return ResourceError.customFieldTemplate.notFound()
    return template
  }

  async create(actor: Actor, input: z.output<typeof CreateCustomFieldTemplateSchema>) {
    assertCanWriteTemplates(actor)
    await this.repository.create(input)
    return createMutationSuccess()
  }

  async update(actor: Actor, input: z.output<typeof UpdateCustomFieldTemplateSchema>) {
    assertCanWriteTemplates(actor)
    await this.repository.update(input)
    return createMutationSuccess()
  }

  async delete(actor: Actor, id: string) {
    assertCanWriteTemplates(actor)
    await this.repository.delete(id)
    return createMutationSuccess()
  }

  async duplicate(actor: Actor, id: string) {
    assertCanWriteTemplates(actor)
    return this.repository.transaction(async (repository) => {
      const original = await repository.get(id)
      if (!original) return ResourceError.customFieldTemplate.notFound()
      const prefix = 'Copy of '
      await repository.create({
        name: `${prefix}${original.name.slice(0, TEMPLATE_NAME_MAX_LENGTH - prefix.length).trimEnd()}`,
        description: original.description,
        fields: original.fields.map(parseStoredTemplateField),
      })
      return createMutationSuccess()
    }, 'duplicate')
  }

  async apply(actor: Actor, input: z.output<typeof ApplyCustomFieldTemplateSchema>) {
    assertCanWriteTemplates(actor)
    return this.repository.transaction(async (repository) => {
      const target = await repository.getTarget(input.emulatorId)
      if (!target) return ResourceError.emulator.notFound()
      const templates = await repository.listByIds(input.templateIds)
      if (templates.length !== input.templateIds.length)
        return AppError.notFound('One or more templates')
      const templateOrder = new Map(input.templateIds.map((id, index) => [id, index]))
      templates.sort((a, b) => (templateOrder.get(a.id) ?? 0) - (templateOrder.get(b.id) ?? 0))
      const allFields = templates.flatMap((template) => template.fields)
      if (new Set(allFields.map((field) => field.name)).size !== allFields.length) {
        return AppError.badRequest('Templates contain duplicate field names')
      }
      const existingNames = new Set(target.customFieldDefinitions.map((field) => field.name))
      const fields = allFields
        .filter((field) => !existingNames.has(field.name))
        .map(parseStoredTemplateField)
      if (!fields.length)
        return AppError.badRequest(
          'All fields from the selected templates already exist for this emulator',
        )

      const categories = new Map(
        target.customFieldCategories.map((category) => [category.name, category.id]),
      )
      let categoryOrder =
        target.customFieldCategories.reduce(
          (max, category) => Math.max(max, category.displayOrder),
          -1,
        ) + 1
      let displayOrder =
        target.customFieldDefinitions.reduce(
          (max, field) => Math.max(max, field.displayOrder),
          -1,
        ) + 1
      const newCategoryCount = new Set(
        fields.flatMap((field) =>
          field.categoryName && !categories.has(field.categoryName) ? [field.categoryName] : [],
        ),
      ).size
      if (!SignedInt32Schema.safeParse(displayOrder + fields.length - 1).success)
        return AppError.badRequest(
          'Custom field ordering has no remaining space. Reorder existing fields before applying templates.',
        )
      if (
        newCategoryCount > 0 &&
        !SignedInt32Schema.safeParse(categoryOrder + newCategoryCount - 1).success
      )
        return AppError.badRequest(
          'Category ordering has no remaining space. Reorder existing categories before applying templates.',
        )
      const categoryOrders = placeAfterExistingFields(target, fields)
      if (
        ![...categoryOrders.values()].every((order) => SignedInt32Schema.safeParse(order).success)
      )
        return AppError.badRequest(
          'Field ordering within a category has no remaining space. Reorder existing fields before applying templates.',
        )
      for (const field of fields) {
        if (field.categoryName && !categories.has(field.categoryName)) {
          const category = await repository.createCategory(
            input.emulatorId,
            field.categoryName,
            categoryOrder++,
          )
          categories.set(field.categoryName, category.id)
        }
        await repository.createField(input.emulatorId, field, {
          categoryId: field.categoryName ? (categories.get(field.categoryName) ?? null) : null,
          categoryOrder: categoryOrders.get(field) ?? 0,
          displayOrder: displayOrder++,
        })
      }
      return {
        createdFields: fields.length,
        skippedFields: allFields.length - fields.length,
        templateNames: templates.map((template) => template.name),
      }
    }, 'apply')
  }
}

/** Keeps each template's order within a category and puts its fields after the emulator's own. */
function placeAfterExistingFields<T extends { categoryName: string | null; categoryOrder: number }>(
  target: TemplateTarget,
  fields: readonly T[],
): Map<T, number> {
  const categoryNames = new Map(
    target.customFieldCategories.map((category) => [category.id, category.name]),
  )
  const nextOrder = new Map<string | null, number>()
  for (const existing of target.customFieldDefinitions) {
    const category = existing.categoryId ? (categoryNames.get(existing.categoryId) ?? null) : null
    nextOrder.set(category, Math.max(nextOrder.get(category) ?? 0, existing.categoryOrder + 1))
  }
  const orders = new Map<T, number>()
  for (const field of [...fields].sort((a, b) => a.categoryOrder - b.categoryOrder)) {
    const category = field.categoryName || null
    const order = nextOrder.get(category) ?? 0
    nextOrder.set(category, order + 1)
    orders.set(field, order)
  }
  return orders
}

export function createCustomFieldTemplateService(prisma: PrismaClient): CustomFieldTemplateService {
  return new CustomFieldTemplateService(new CustomFieldTemplateRepository(prisma))
}
