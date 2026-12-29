import { type z } from 'zod'
import { AppError, ResourceError } from '@/lib/errors'
import {
  type CreateCustomFieldCategorySchema,
  type UpdateCustomFieldCategoryOrderSchema,
  type UpdateCustomFieldCategorySchema,
} from '@/schemas/customFieldCategory'
import { type RoleHolder } from '@/server/auth/actor'
import { type PrismaRepositoryClient } from '@/server/persistence/prisma.repository'
import { canManageEmulator } from '@/server/policies/emulator-management.policy'
import { VerifiedDeveloperRepository } from '@/server/repositories/verified-developers.repository'
import { CustomFieldCategoryRepository } from './category.repository'

class CustomFieldCategoryService {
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

  async create(manager: RoleHolder, input: z.output<typeof CreateCustomFieldCategorySchema>) {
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

  async update(manager: RoleHolder, input: z.output<typeof UpdateCustomFieldCategorySchema>) {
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

  async delete(manager: RoleHolder, id: string) {
    const category = await this.repository.findIdentity(id)
    if (!category) return AppError.notFound('Category')

    await this.assertCanManage(manager, category.emulatorId)

    return this.repository.delete(id)
  }

  async reorder(manager: RoleHolder, input: z.output<typeof UpdateCustomFieldCategoryOrderSchema>) {
    if (input.length === 0) return AppError.badRequest('No categories provided for reordering')

    const ids = new Set(input.map((order) => order.id))
    const categories = await this.repository.findIdentities([...ids])
    if (categories.length < ids.size) return AppError.notFound('Category')

    const [{ emulatorId }] = categories
    if (categories.some((category) => category.emulatorId !== emulatorId)) {
      return AppError.badRequest('All categories must belong to the same emulator')
    }
    await this.assertCanManage(manager, emulatorId)

    await this.repository.reorder(input)
    return { success: true }
  }

  private async assertCanManage(manager: RoleHolder, emulatorId: string) {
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
