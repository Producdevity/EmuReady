import {
  PrismaRepository,
  type PrismaRepositoryClient,
} from '@/server/persistence/prisma.repository'
import { type Prisma } from '@orm/client'
import {
  CATEGORY_DELETE_SELECT,
  CATEGORY_DISPLAY_ORDER,
  CATEGORY_ID_SELECT,
  CATEGORY_IDENTITY_SELECT,
  CATEGORY_SELECT,
  CATEGORY_WITH_FIELDS_SELECT,
} from './persistence/category.prisma'

export class CustomFieldCategoryRepository extends PrismaRepository {
  constructor(prisma: PrismaRepositoryClient) {
    super(prisma)
  }

  listByEmulator(emulatorId: string) {
    return this.prisma.customFieldCategory.findMany({
      where: { emulatorId },
      orderBy: CATEGORY_DISPLAY_ORDER,
      select: CATEGORY_WITH_FIELDS_SELECT,
    })
  }

  findWithFields(id: string) {
    return this.prisma.customFieldCategory.findUnique({
      where: { id },
      select: CATEGORY_WITH_FIELDS_SELECT,
    })
  }

  findIdentity(id: string) {
    return this.prisma.customFieldCategory.findUnique({
      where: { id },
      select: CATEGORY_IDENTITY_SELECT,
    })
  }

  findForDelete(id: string) {
    return this.prisma.customFieldCategory.findUnique({
      where: { id },
      select: CATEGORY_DELETE_SELECT,
    })
  }

  findIdByName(emulatorId: string, name: string) {
    return this.prisma.customFieldCategory.findUnique({
      where: { emulatorId_name: { emulatorId, name } },
      select: CATEGORY_ID_SELECT,
    })
  }

  create(data: Prisma.CustomFieldCategoryUncheckedCreateInput) {
    return this.prisma.customFieldCategory.create({ data, select: CATEGORY_SELECT })
  }

  update(id: string, data: Prisma.CustomFieldCategoryUpdateInput) {
    return this.prisma.customFieldCategory.update({
      where: { id },
      data,
      select: CATEGORY_SELECT,
    })
  }

  /** Fields of the deleted category stay and become uncategorized. */
  delete(id: string) {
    return this.inTransaction(async (tx) => {
      await tx.customFieldDefinition.updateMany({
        where: { categoryId: id },
        data: { categoryId: null },
      })
      return tx.customFieldCategory.delete({ where: { id }, select: CATEGORY_SELECT })
    })
  }

  async reorder(orders: { id: string; displayOrder: number }[]) {
    await this.inTransaction(async (tx) => {
      for (const order of orders) {
        await tx.customFieldCategory.update({
          where: { id: order.id },
          data: { displayOrder: order.displayOrder },
          select: CATEGORY_ID_SELECT,
        })
      }
    })
  }
}
