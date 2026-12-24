import { TRPCError } from '@trpc/server'
import { type CustomFieldInput } from '@/features/emulators/custom-field-definitions/shared/definition.schemas'
import { AppError, ResourceError } from '@/lib/errors'
import { CUSTOM_FIELD_FORM_ORDER } from '@/server/persistence/custom-field.prisma'
import {
  PrismaWriteRepository,
  type PrismaRepositoryClient,
} from '@/server/persistence/prisma.repository'
import { isPrismaError, PRISMA_ERROR_CODES } from '@/server/utils/prisma-errors'
import { Prisma } from '@orm/client'
import { toCustomFieldData } from './definition.mapper'
import {
  CUSTOM_FIELD_LAYOUT_SELECT,
  CUSTOM_FIELD_SELECT,
  MANAGED_CUSTOM_FIELD_SELECT,
  MOBILE_CUSTOM_FIELD_SELECT,
} from './persistence/definition.prisma'

type WriteContext = {
  action: 'create' | 'update' | 'delete' | 'reorder'
  name?: string
}

export class CustomFieldDefinitionRepository extends PrismaWriteRepository<WriteContext> {
  constructor(prisma: PrismaRepositoryClient) {
    super(prisma)
  }

  listByEmulator(emulatorId: string) {
    return this.prisma.customFieldDefinition.findMany({
      where: { emulatorId },
      select: CUSTOM_FIELD_SELECT,
      orderBy: CUSTOM_FIELD_FORM_ORDER,
    })
  }

  listByEmulatorForMobile(emulatorId: string) {
    return this.prisma.customFieldDefinition.findMany({
      where: { emulatorId },
      select: MOBILE_CUSTOM_FIELD_SELECT,
      orderBy: CUSTOM_FIELD_FORM_ORDER,
    })
  }

  getManaged(id: string) {
    return this.prisma.customFieldDefinition.findUnique({
      where: { id },
      select: MANAGED_CUSTOM_FIELD_SELECT,
    })
  }

  /** Locks the emulator first, so nobody else changes the layout before the transaction ends. */
  async lockLayout(emulatorId: string) {
    await this.prisma.$queryRaw(
      Prisma.sql`SELECT "id" FROM "Emulator" WHERE "id" = ${emulatorId} FOR NO KEY UPDATE`,
    )
    return this.prisma.emulator.findUnique({
      where: { id: emulatorId },
      select: CUSTOM_FIELD_LAYOUT_SELECT,
    })
  }

  /**
   * Report values reference the field, so this lock keeps new ones out until the transaction ends.
   * The emulator comes first, as in `lockLayout`, so the two can't wait for each other.
   */
  async lock(id: string) {
    await this.prisma.$queryRaw(
      Prisma.sql`
        SELECT emulator."id" FROM "Emulator" emulator
        JOIN "CustomFieldDefinition" field ON field."emulatorId" = emulator."id"
        WHERE field."id" = ${id}
        FOR NO KEY UPDATE OF emulator
      `,
    )
    await this.prisma.$queryRaw(
      Prisma.sql`SELECT "id" FROM "CustomFieldDefinition" WHERE "id" = ${id} FOR UPDATE`,
    )
  }

  create(
    emulatorId: string,
    field: CustomFieldInput,
    order: { displayOrder: number; categoryOrder: number },
  ) {
    return this.executeWrite(
      () =>
        this.prisma.customFieldDefinition.create({
          data: { emulatorId, ...toCustomFieldData(field), ...order },
          select: { id: true },
        }),
      { action: 'create', name: field.name },
    )
  }

  update(id: string, field: CustomFieldInput, categoryOrder?: number) {
    return this.executeWrite(
      () =>
        this.prisma.customFieldDefinition.update({
          where: { id },
          data: { ...toCustomFieldData(field), categoryOrder },
          select: { id: true },
        }),
      { action: 'update', name: field.name },
    )
  }

  delete(id: string) {
    return this.executeWrite(
      () => this.prisma.customFieldDefinition.delete({ where: { id }, select: { id: true } }),
      { action: 'delete' },
    )
  }

  place(id: string, categoryId: string | null, categoryOrder: number) {
    return this.executeWrite(
      () =>
        this.prisma.customFieldDefinition.update({
          where: { id },
          data: { categoryId, categoryOrder },
          select: { id: true },
        }),
      { action: 'reorder' },
    )
  }

  transaction<T>(
    operation: (repository: CustomFieldDefinitionRepository) => Promise<T>,
    action: WriteContext['action'],
  ) {
    return this.executeWrite(
      () => this.inTransaction((tx) => operation(new CustomFieldDefinitionRepository(tx))),
      { action },
    )
  }

  protected translateWriteError(error: unknown, context: WriteContext): never {
    if (error instanceof TRPCError) throw error
    if (isPrismaError(error, PRISMA_ERROR_CODES.TRANSACTION_FAILED))
      return AppError.conflict('The custom fields changed while saving. Reload and try again.')
    if (isPrismaError(error, PRISMA_ERROR_CODES.RECORD_NOT_FOUND))
      return ResourceError.customField.notFound()
    if (isPrismaError(error, PRISMA_ERROR_CODES.UNIQUE_CONSTRAINT_VIOLATION))
      return ResourceError.customField.alreadyExists(context.name ?? 'this name')
    if (isPrismaError(error, PRISMA_ERROR_CODES.FOREIGN_KEY_CONSTRAINT_VIOLATION))
      return AppError.conflict('The emulator or category no longer exists. Reload and try again.')
    return AppError.databaseError(
      `custom field ${context.action}`,
      error instanceof Error ? error : undefined,
    )
  }
}
