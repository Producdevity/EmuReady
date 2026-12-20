import { type z } from 'zod'
import { AppError, ResourceError } from '@/lib/errors'
import {
  type CreateCustomFieldCategorySchema,
  type UpdateCustomFieldCategoryOrderSchema,
  type UpdateCustomFieldCategorySchema,
} from '@/schemas/customFieldCategory'
import { type PrismaRepositoryClient } from '@/server/persistence/prisma.repository'
import { canManageEmulator } from '@/server/policies/emulator-management.policy'
import { VerifiedDeveloperRepository } from '@/server/repositories/verified-developers.repository'
import { type Role } from '@orm/client'
import { CustomFieldCategoryRepository } from './category.repository'

type Manager = { id: string; role: Role }

export class CustomFieldCategoryService {
  constructor(
    private readonly repository: CustomFieldCategoryRepository,
    private readonly developers: Pick<VerifiedDeveloperRepository, 'isVerified'>,
  ) {}

  listByEmulator(emulatorId: string) {
    return this.repository.listByEmulator(emulatorId)
  }

  async byId(id: string) {
    const category = await this.repository.findWithFields(id)
    if (!category) return AppError.notFound('Category')
    return category
  }

  async create(manager: Manager, input: z.output<typeof CreateCustomFieldCategorySchema>) {
    await this.assertCanManage(manager, input.emulatorId)

    if (await this.repository.findIdByName(input.emulatorId, input.name)) {
      return AppError.alreadyExists('Category', `name "${input.name}"`)
    }

    return this.repository.create({
      emulatorId: input.emulatorId,
      name: input.name,
      displayOrder: input.displayOrder,
    })
  }

  async update(manager: Manager, input: z.output<typeof UpdateCustomFieldCategorySchema>) {
    const category = await this.repository.findIdentity(input.id)
    if (!category) return AppError.notFound('Category')

    await this.assertCanManage(manager, category.emulatorId)

    if (input.name) {
      const sameName = await this.repository.findIdByName(category.emulatorId, input.name)
      if (sameName && sameName.id !== input.id) {
        return AppError.alreadyExists('Category', `name "${input.name}"`)
      }
    }

    return this.repository.update(input.id, {
      name: input.name,
      displayOrder: input.displayOrder,
    })
  }

  async delete(manager: Manager, id: string) {
    const category = await this.repository.findForDelete(id)
    if (!category) return AppError.notFound('Category')

    await this.assertCanManage(manager, category.emulatorId)

    return this.repository.delete(id)
  }

  async reorder(manager: Manager, input: z.output<typeof UpdateCustomFieldCategoryOrderSchema>) {
    const first = input[0]
    if (!first) return AppError.badRequest('No categories provided for reordering')

    const category = await this.repository.findIdentity(first.id)
    if (!category) return AppError.notFound('Category')

    await this.assertCanManage(manager, category.emulatorId)

    await this.repository.reorder(input)
    return { success: true }
  }

  private async assertCanManage(manager: Manager, emulatorId: string) {
    if (!(await canManageEmulator(manager, emulatorId, this.developers))) {
      return ResourceError.customField.canOnlyManageVerified()
    }
  }
}

export function createCustomFieldCategoryService(prisma: PrismaRepositoryClient) {
  return new CustomFieldCategoryService(
    new CustomFieldCategoryRepository(prisma),
    new VerifiedDeveloperRepository(prisma),
  )
}
