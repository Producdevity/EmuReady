import {
  type CreateCustomField,
  type ReorderCustomFields,
  type UpdateCustomField,
} from '@/features/emulators/custom-field-definitions/shared/definition.schemas'
import { findIncompatibleChange } from '@/features/emulators/shared/custom-field-attributes.schemas'
import { AppError, ResourceError } from '@/lib/errors'
import { createMutationSuccess, MAX_INT32 } from '@/schemas/common'
import { requireActorPermission, type Actor } from '@/server/auth/actor'
import { assertCanManageCustomFields } from '@/server/policies/custom-fields.policy'
import { PERMISSIONS } from '@/utils/permission-system'
import { formatCountLabel } from '@/utils/text'
import { type PrismaClient } from '@orm/client'
import { toCustomField } from './definition.mapper'
import { CustomFieldDefinitionRepository } from './definition.repository'
import {
  type CustomFieldLayoutRecord,
  type ManagedCustomFieldRecord,
} from './persistence/definition.prisma'

function describeUse(field: ManagedCustomFieldRecord) {
  const count = field._count.listingValues + field._count.pcListingValues
  if (count === 0) return null
  return `${formatCountLabel('report', count)} already ${count === 1 ? 'uses' : 'use'} it`
}

function assertCategoryExists(layout: CustomFieldLayoutRecord, categoryId: string | null) {
  if (
    categoryId !== null &&
    !layout.customFieldCategories.some((category) => category.id === categoryId)
  ) {
    return AppError.badRequest('This category does not belong to the emulator.')
  }
}

function getNextOrder(orders: number[]) {
  const highest = orders.reduce((max, order) => Math.max(max, order), -1)
  return Math.min(highest + 1, MAX_INT32)
}

function getNextCategoryOrder(layout: CustomFieldLayoutRecord, categoryId: string | null) {
  return getNextOrder(
    layout.customFieldDefinitions
      .filter((field) => field.categoryId === categoryId)
      .map((field) => field.categoryOrder),
  )
}

export class CustomFieldDefinitionService {
  constructor(private readonly repository: CustomFieldDefinitionRepository) {}

  async listByEmulator(emulatorId: string) {
    const fields = await this.repository.listByEmulator(emulatorId)
    return fields.map(toCustomField)
  }

  create(actor: Actor, input: CreateCustomField) {
    requireActorPermission(actor, PERMISSIONS.MANAGE_CUSTOM_FIELDS)
    return this.repository.transaction(async (repository) => {
      const { emulatorId, ...field } = input
      const layout = await repository.lockLayout(emulatorId)
      if (!layout) return ResourceError.emulator.notFound()
      assertCanManageCustomFields(actor, layout.verifiedDevelopers)
      assertCategoryExists(layout, field.categoryId)
      await repository.create(emulatorId, field, {
        displayOrder: getNextOrder(layout.customFieldDefinitions.map((item) => item.displayOrder)),
        categoryOrder: getNextCategoryOrder(layout, field.categoryId),
      })
      return createMutationSuccess()
    }, 'create')
  }

  update(actor: Actor, input: UpdateCustomField) {
    requireActorPermission(actor, PERMISSIONS.MANAGE_CUSTOM_FIELDS)
    return this.repository.transaction(async (repository) => {
      const { id, ...field } = input
      await repository.lock(id)
      const previous = await repository.getManaged(id)
      if (!previous) return ResourceError.customField.notFound()
      assertCanManageCustomFields(actor, previous.emulator.verifiedDevelopers)

      const use = describeUse(previous)
      const change = use ? findIncompatibleChange(toCustomField(previous), field) : null
      if (change) {
        return AppError.badRequest(`You can't ${change} "${previous.label}" because ${use}.`)
      }

      if (field.categoryId === previous.categoryId) {
        await repository.update(id, field)
        return createMutationSuccess()
      }
      const layout = await repository.lockLayout(previous.emulatorId)
      if (!layout) return ResourceError.emulator.notFound()
      assertCategoryExists(layout, field.categoryId)
      await repository.update(id, field, getNextCategoryOrder(layout, field.categoryId))
      return createMutationSuccess()
    }, 'update')
  }

  delete(actor: Actor, id: string) {
    requireActorPermission(actor, PERMISSIONS.MANAGE_CUSTOM_FIELDS)
    return this.repository.transaction(async (repository) => {
      await repository.lock(id)
      const field = await repository.getManaged(id)
      if (!field) return ResourceError.customField.notFound()
      assertCanManageCustomFields(actor, field.emulator.verifiedDevelopers)
      const use = describeUse(field)
      if (use) {
        return AppError.badRequest(`You can't delete "${field.label}" because ${use}.`)
      }
      await repository.delete(id)
      return createMutationSuccess()
    }, 'delete')
  }

  reorder(actor: Actor, input: ReorderCustomFields) {
    requireActorPermission(actor, PERMISSIONS.MANAGE_CUSTOM_FIELDS)
    return this.repository.transaction(async (repository) => {
      const layout = await repository.lockLayout(input.emulatorId)
      if (!layout) return ResourceError.emulator.notFound()
      assertCanManageCustomFields(actor, layout.verifiedDevelopers)
      assertCategoryExists(layout, input.categoryId)

      const fields = new Map(layout.customFieldDefinitions.map((field) => [field.id, field]))
      const ordered = new Set(input.fieldIds)
      const isOutdated =
        input.fieldIds.some((id) => !fields.has(id)) ||
        layout.customFieldDefinitions.some(
          (field) => field.categoryId === input.categoryId && !ordered.has(field.id),
        )
      if (isOutdated)
        return AppError.conflict('The custom fields have changed. Reload the page and try again.')

      for (const [order, id] of input.fieldIds.entries()) {
        const field = fields.get(id)
        if (field?.categoryId === input.categoryId && field.categoryOrder === order) continue
        await repository.place(id, input.categoryId, order)
      }
      return createMutationSuccess()
    }, 'reorder')
  }
}

export function createCustomFieldDefinitionService(
  prisma: PrismaClient,
): CustomFieldDefinitionService {
  return new CustomFieldDefinitionService(new CustomFieldDefinitionRepository(prisma))
}
